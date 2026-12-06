import Phaser from 'phaser';
import { hexToPixel, pixelToHex } from '../sim/campaign/hex';
import { hexesWithin, index, inBounds, MAP, TERRAIN_IDS, type World } from '../sim/campaign/world';
import { HEX_W, WORLD_H, WORLD_W } from '../render/WorldRenderer';
import { TERRAIN_ASSETS, TerrainLayer } from '../render/campaign/TerrainLayer';
import { hasSettlementArt, SETTLEMENT_ASSETS, SettlementLayer } from '../render/campaign/SettlementLayer';
import { assetEntry, isDelivered, partFrame, preloadArt, texelsOf, textureKey } from '../render/campaign/assetRegistry';
import { regionsOf } from '../render/campaign/regionNames';
import { BORDER_MARGIN, createMapBorder } from '../render/campaign/MapBorder';
import { bake } from '../ui/bake';
import { Button } from '../ui/Button';
import { TITLE_FONT, UI, UI_FONT } from '../ui/theme';
import { SettlementPanel } from '../ui/SettlementPanel';
import { IndexedDbSaveStorage } from '../platform/IndexedDbSaveStorage';
import { SaveManager } from '../platform/SaveManager';
import { advanceTurn } from '../sim/campaign/turns';
import { activeFaction, ensureReportCycle, isNight, isPlayerTurn, resumeTurns, type TurnEvent } from '../sim/campaign/turnManager';
import { acknowledgeReport, reportToShow } from '../sim/campaign/turnReport/recorder';
import { REPORT_ID, showTurnReport } from '../ui/overlay/turnReportView';
import { BRIEFING_ID, RESULT_ID, showBattleResult, showBriefing } from '../ui/overlay/battleBriefingView';
import { briefingForPending, commitBattle, type BattleBriefing, createBattlePreview, simulateBattle, withdrawBeforeBattle } from '../sim/campaign/battlePrep';
import { closeOverlay, overlayOpen } from '../ui/overlay/overlay';
import { SETUP_RULES } from '../sim/campaign/gameSetup';
import { GAME_OVER_TEXT, markGameOverShown } from '../sim/campaign/gameOver';
import { FACTIONS } from '../sim/battle/defs';
import { createOverworld, migrateOverworld, worldFor, type OverworldState } from '../sim/campaign/state';
import { factionCeiling, factionStock } from '../sim/campaign/inventory';
import { portalStatusFor } from '../sim/campaign/intel';
import { MESSENGER } from '../render/gameArt';
import { crestKey, HUD, hudText, iconKey, plateKey, scrollKey, topBarKey, type IconId } from '../ui/hud/hudStyle';
import { IconButton } from '../ui/hud/IconButton';
import { addGleam, artFaction, displayText, glowKey, medallionKey, ribbonKey, sparkKey, slotKey, socketKey, spineKey, vignetteKey } from '../ui/hud/premium';
import { incomeProjection } from '../sim/campaign/strategy';
import { Minimap, type MiniCell, type MiniDot } from '../ui/hud/Minimap';
import { ContextPanel, type CtxAction, type CtxSpec } from '../ui/hud/ContextPanel';
import { Drawer, type DrawerRow, type DrawerSpec } from '../ui/hud/Drawer';
import { deriveAlerts } from '../ui/hud/alerts';
import { actionsFor, cards, factionRows, markDiplomacyRead, nameOf as dipName, playerDeclareWar, playerPropose, playerRespond, unreadCount, type Card, type CardPriority } from '../sim/campaign/diplomacyView';
import { armyName } from '../ui/ArmyPanel';
import { foundSettlement, siteProblems } from '../sim/campaign/founding';
import { tierDef } from '../sim/campaign/catalog';

/** A faction's colour (its first unit's banner colour), as the territory borders use it. */
const factionColor = (f: string): number => rosterOf(f)[0]?.color ?? 0x888888;

type NavId = 'settlements' | 'armies' | 'recruit' | 'territory' | 'reports';
/** (B) The empire management views, in rail order. Diplomacy has its own button under the notification bell (the rail has no room for a sixth). */
/** The faction medallion at the top-left (BV-117): diameter and top-left corner. */
const MEDAL = { x: 4, y: 4, d: 104 } as const;
const NAV: { id: NavId; icon: IconId; label: string }[] = [
  { id: 'settlements', icon: 'settlements', label: 'TOWNS' }, { id: 'armies', icon: 'armies', label: 'ARMIES' }, { id: 'recruit', icon: 'recruit', label: 'RECRUIT' },
  { id: 'territory', icon: 'territory', label: 'LANDS' }, { id: 'reports', icon: 'reports', label: 'REPORTS' },
];
import { settlementTexture } from '../render/SettlementArt';
import { detailFor, labelsVisible, markerScale } from '../render/settlementVisual';
import { playerMayManage, populationCapacity } from '../sim/campaign/buildings';
import { applyBattleResult, attackTargets, battleSetupFor, portalHealth, portalMaxHp } from '../sim/campaign/battles';
import { armiesAt, armiesList, armyMarkerLabel, MAX_SQUADS, moveArmy, reachable, totalSoldiers } from '../sim/campaign/armies';
import { ArmyPanel } from '../ui/ArmyPanel';
import { ART_H, improvementTexture } from '../render/ImprovementArt';
import { depositMarker } from '../sim/campaign/deposits';
import { fogActive, fogAt, visibleSet, type FogState } from '../sim/campaign/fog';
import { IMPROVEMENTS, availableTo, eligibleTerrain, buildImprovement, canBuildImprovement, canPlaceUnplaced, canUpgradeImprovement, ensureTerritory, improvementActive, improvementDef, placeUnplaced, unplacedOf, ringOf, territoryOwner, upgradeImprovement } from '../sim/campaign/territory';
import { rosterOf } from '../sim/battle/defs';
import { battlerForArmy, battlerSprite, ensureBattlers } from '../render/campaign/armyBattler';
import { artPx, textureKey as unitTextureKey } from '../render/unitArt';


/**
 * The campaign overworld (Civilization-style): a large hex world you pan and zoom (drag, wheel, two-finger pinch) and tap to inspect.
 * The world camera and a fixed interface camera are separate, so the interface does not zoom with the map. Placeholder art; the rules are in
 * src/sim/campaign (hex, world). Armies, settlements, turns and the rest are added step by step (docs/CAMPAIGN_REDESIGN_PLAN.md).
 */
export class WorldScene extends Phaser.Scene {
  world!: World;
  game_state!: OverworldState;
  settlementPanel?: SettlementPanel;
  /** Campaign Mode keeps the original save slots; Conquest Mode has its own, so neither can overwrite the other. */
  private saves = new SaveManager(new IndexedDbSaveStorage());
  private settleImgs: { id: string; img?: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text }[] = [];
  private settleView = { detail: '' as string, zoom: 0 };
  /** Visual only: the settlements show their night look (lit windows). It is not campaign state and changes no rule. */
  night = new URLSearchParams(location.search).has('night');
  selectedArmy?: string;
  armyPanel!: ArmyPanel;
  private armyMarkers: Phaser.GameObjects.GameObject[] = [];
  private reachImgs: Phaser.GameObjects.Image[] = [];
  private corruptImgs: Phaser.GameObjects.GameObject[] = [];
  private improvImgs: Phaser.GameObjects.Image[] = [];
  private terrImgs: Phaser.GameObjects.Image[] = [];
  /** The one build / upgrade button of the selected hex (each terrain has exactly one improvement), if any. */
  territoryBtns: Button[] = [];
  recoverBtns: Button[] = [];
  private armyMsg = '';
  /** True while AI turns or a day/night transition play: the player's actions are ignored. Camera pan and zoom stay free. */
  locked = false;
  /** Test hook: skip the turn banners and the day/night fade (the state is identical either way). */
  instantTurns = false;
  private turnInfo!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private nightOverlay!: Phaser.GameObjects.Rectangle;
  private nightFog!: Phaser.GameObjects.Rectangle;
  private endBtn!: Button;
  private toast?: Phaser.GameObjects.Text;
  private toastIcon?: Phaser.GameObjects.Image;
  private toastBg?: Phaser.GameObjects.Image;
  private toastCx = 0;
  private bannerIcon?: Phaser.GameObjects.Image;
  private overObjs: Phaser.GameObjects.GameObject[] = [];
  private saving = false;
  private playbackTimer?: Phaser.Time.TimerEvent;
  selected?: { col: number; row: number };
  private terrainView!: TerrainLayer;
  private settleLayer?: SettlementLayer;
  private resRow: { icon: Phaser.GameObjects.Image; text: Phaser.GameObjects.Text; delta: Phaser.GameObjects.Text; socket: Phaser.GameObjects.Image; shown?: string; count?: Phaser.Tweens.Tween }[] = [];
  private medal: { portrait?: Phaser.GameObjects.Image; crest?: Phaser.GameObjects.Image; faction?: string } = {};
  /** Names of the land's regions (made up from the world seed), each shown once its label hex has been explored. */
  regionLabels: { at: { col: number; row: number }; text: Phaser.GameObjects.Text; known: boolean }[] = [];
  private ui!: Phaser.Cameras.Scene2D.Camera;
  private worldObjects: Phaser.GameObjects.GameObject[] = [];
  /** Fog of war: the player's current vision and one overlay image per hex (created once, retextured on change). */
  private fogVis = new Set<number>(); private fogImgs: Phaser.GameObjects.Image[] = [];
  private uiObjects: Phaser.GameObjects.GameObject[] = [];
  private cursor?: Phaser.GameObjects.Image;
  private topBar!: Phaser.GameObjects.Text;
  /** BV-106 HUD: the chrome (top bar, navigation rail, bell, campaign controls), rebuilt on resize; the context panel; one drawer. */
  private hudObjs: Phaser.GameObjects.GameObject[] = [];
  private ctx!: ContextPanel;
  private drawer!: Drawer;
  private navBtns: Partial<Record<NavId, IconButton>> = {};
  /** Diplomacy: its button, the faction whose War declaration awaits a second tap, and the last letter announced. */
  private diploBtn?: IconButton; private warConfirm?: string; private lastDiploNote = '';
  private bell?: IconButton;
  private turnDial: { round?: Phaser.GameObjects.Text; label?: Phaser.GameObjects.Text; day?: Phaser.GameObjects.Image } = {};
  private minimap?: Minimap;
  private minimapQueued = false;
  private endGlow?: Phaser.GameObjects.Image;
  private endEmbers?: Phaser.GameObjects.Particles.ParticleEmitter;
  private embersOn = false;
  private ribbon: { bg?: Phaser.GameObjects.Image; text?: Phaser.GameObjects.Text } = {};
  private status: { crest?: Phaser.GameObjects.Image; chip?: Phaser.GameObjects.Arc; name?: Phaser.GameObjects.Text; round?: Phaser.GameObjects.Text; day?: Phaser.GameObjects.Image; pill?: Phaser.GameObjects.Text; plate?: Phaser.GameObjects.Image } = {};
  /** Region name by hex index (context panel titles). */
  private regionAt = new Map<number, string>();
  /** Reports: this session's campaign history, newest last (turns, AI messages, battles, your messages). Presentation only, not saved. */
  reports: { round: number; title: string; text: string; at?: { col: number; row: number } }[] = [];
  private drag?: { x: number; y: number; moved: boolean };
  private pinch?: { dist: number; zoom: number };
  btns: (Button | IconButton)[] = [];

  constructor() { super('World'); }

  private alive = false;
  /** A finished battle handed back by the battle scene. */
  private incoming?: { id: string; field: import('../sim/field/types').FieldState };
  init(data?: { overworldResult?: { id: string; field: import('../sim/field/types').FieldState } }): void { this.incoming = data?.overworldResult; }
  /** The painted terrain and village art (visual overhaul). */
  preload(): void { preloadArt(this, [...TERRAIN_ASSETS, ...SETTLEMENT_ASSETS]); }

  create(): void {
    // Phaser reuses this scene object when it is started again: forget everything of the previous run (its display objects are already destroyed).
    this.worldObjects = []; this.recoverBtns = []; this.uiObjects = []; this.settleImgs = []; this.settleView = { detail: '', zoom: 0 }; this.armyMarkers = []; this.regionLabels = []; this.labelZoom = 0; this.reachImgs = []; this.corruptImgs = []; this.improvImgs = []; this.terrImgs = []; this.fogImgs = []; this.fogVis = new Set(); this.territoryBtns = []; this.btns = []; this.hudObjs = []; this.navBtns = {}; this.bell = undefined; this.status = {}; this.minimapQueued = false; this.reports = []; this.regionAt = new Map();
    this.selectedArmy = undefined; this.selected = undefined; this.armyMsg = ''; this.locked = false; this.nightNow = false; this.settlementPanel = undefined; this.drag = undefined; this.pinch = undefined; this.playbackTimer = undefined;
    this.alive = true; this.events.once('shutdown', () => { closeOverlay(REPORT_ID); closeOverlay(BRIEFING_ID); closeOverlay(RESULT_ID); this.alive = false; this.world = undefined as unknown as World; this.game_state = undefined as unknown as OverworldState; }); void this.start(); }

  /** This session's overworld for the chosen mode, else that mode's newest overworld save (old 12-hex saves are ignored, never deleted), else a new Campaign game. */
  private async start(): Promise<void> {
    const mode = (this.registry.get('gameMode') as 'campaign' | 'conquer' | undefined) ?? 'campaign';
    this.saves = new SaveManager(new IndexedDbSaveStorage(), mode === 'conquer' ? 'conquer' : '');
    let st = this.registry.get('overworld') as OverworldState | undefined;
    if (st && (st.setup.mode === 'conquer') !== (mode === 'conquer')) st = undefined; // a session state of the other mode is never reused
    if (!st) { try { const l = await this.saves.loadNewest<unknown>(); const m = l ? migrateOverworld(l.envelope.state) : undefined; if (m) st = m; } catch { /* a bad save must not stop a new campaign */ } }
    if (!this.alive) return; // the scene was left while the save was loading
    if (st && mode === 'campaign' && st.setup.mode === 'conquer') st.setup = { ...st.setup, mode: 'campaign' }; // saves from before the mode split were made by the Campaign button, in the original slots
    st = st ?? createOverworld((this.registry.get('worldSeed') as number | undefined) ?? (Date.now() % 100000));
    this.game_state = st; this.registry.set('overworld', st); this.registry.set('worldSeed', st.seed);
    const pb = st.pendingBattle; let wroteBack = false, briefAfterBuild = false;
    if (pb) {
      if (this.incoming && this.incoming.id === pb.id) { wroteBack = applyBattleResult(st, pb, this.incoming.field).applied; this.incoming = undefined; }
      else briefAfterBuild = true; // a saved game left at a battle: it is briefed again once the map is up
    }
    const pending = isPlayerTurn(st) ? [] : resumeTurns(st); // a save made between turns or during an AI turn is completed once, repeating nothing
    this.build(); if (pending.length || wroteBack || this.registry.get('newGame')) void this.autosave(); this.registry.set('newGame', false); this.applyNight(isNight(st), true); this.checkGameOver(); ensureReportCycle(st); this.maybeShowReport(); if (briefAfterBuild) this.briefPending();
  }

  /** The briefing of a battle that is already committed (a defence the AI started, or a saved game left at one). */
  private briefPending(): void {
    const b = briefingForPending(this.game_state); if (!b) return;
    this.openBriefing(b, undefined);
  }
  /** The shared pre-battle briefing. `previewId` is set for the player's own attack (not committed yet); a defence is already committed. */
  private openBriefing(b: BattleBriefing, previewId: string | undefined): void {
    const g = this.game_state;
    showBriefing(b, {
      onFight: () => { if (previewId && !this.commitPreview(previewId)) return; this.launchField(); },
      onSimulate: () => { if (previewId && !this.commitPreview(previewId)) return; const pb = g.pendingBattle; if (!pb) return; simulateBattle(g, pb); this.afterBattleResolved(true); },
      onRetreat: (to) => { const r = withdrawBeforeBattle(g, to); if (!r.ok) { this.say(r.reasons.join(' ')); this.briefPending(); return; } this.afterBattleResolved(false); },
      ...(previewId ? { onCancel: () => { /* nothing was committed: back to the map */ } } : {}),
    });
  }
  private commitPreview(previewId: string): boolean {
    const c = commitBattle(this.game_state, previewId);
    if (!c.ok) { this.say(c.reasons.join(' ')); this.refreshView(); return false; }
    return true;
  }
  private launchField(): void {
    const pb = this.game_state.pendingBattle; if (!pb) return;
    void this.autosave().then(() => { if (this.alive) this.scene.start('Field', { setup: battleSetupFor(this.game_state, pb), overworld: { id: pb.id, canWithdraw: pb.type === 'FIELD_BATTLE' && pb.playerSide === 'attacker' } }); });
  }
  /** A battle was simulated or avoided: show the result, then let the interrupted turns resume exactly where they stopped. */
  private afterBattleResolved(showResult: boolean): void {
    const g = this.game_state, go = (): void => this.resumeAfterBattle();
    if (showResult) showBattleResult(g.lastBattle, g.setup.playerFaction, go); else go();
  }
  private resumeAfterBattle(): void {
    const g = this.game_state; const events = isPlayerTurn(g) ? [] : resumeTurns(g);
    this.world = worldFor(g);
    if (g.pendingBattle) { void this.autosave().then(() => { if (this.alive) this.briefPending(); }); return; } // another defence is waiting
    this.drawFog(); this.drawImprovements(); this.drawArmies(); this.drawReach(); this.drawTerritory(); this.drawCorruption(); this.drawSettlements(); if (this.selected) this.select(this.selected); void this.autosave();
    this.playTurns(events);
  }

  /** The end-of-turn report: once, on the player's own turn, never while a defensive battle is waiting, never over the game-over screen. */
  private maybeShowReport(): void {
    const g = this.game_state; if (!g || overlayOpen(REPORT_ID) || g.finalResult) return;
    const r = reportToShow(g, isPlayerTurn(g)); if (!r) return;
    showTurnReport(r, () => { acknowledgeReport(g); void this.autosave(); });
  }

  private async autosave(): Promise<void> { try { await this.saves.autosave(this.game_state.seed, this.game_state); } catch { /* the next action saves again */ } }

  private build(): void {
    const { width, height } = this.scale.gameSize;
    this.world = worldFor(this.game_state);
    const cam = this.cameras.main;
    // The world's edge is an old chart (director): a torn parchment sheet with an engraved sea and border, lying on a dark table.
    cam.setBackgroundColor(0x1d140c);
    const edge = BORDER_MARGIN - 40; cam.setBounds(-edge, -edge, WORLD_W + 2 * edge, WORLD_H + 2 * edge);
    const sheet = createMapBorder(this, this.game_state.seed, 'Kapuluan ng Biringan'); this.worldObjects.push(sheet);
    // Visual overhaul (director: bring the painted world into the game): painted terrain, baked lazily around the view. No trees on settlement hexes.
    const clear = new Set(Object.values(this.game_state.settlements).map((s) => `${s.col},${s.row}`));
    this.terrainView = new TerrainLayer(this, this.world, { col0: 0, row0: 0, cols: this.world.cols, rows: this.world.rows }, clear);
    this.terrainView.onNew = (img) => { this.worldObjects.push(img); this.ui?.ignore(img); };
    const regions = regionsOf(this.world); for (const r of regions) for (const h of r.hexes) this.regionAt.set(index(this.world, h), r.name);
    this.regionLabels = regions.map((r) => {
      const p = hexToPixel(r.at, MAP.hexSize), water = r.kind === 'river' || r.kind === 'lake', big = r.hexes.length >= 40 ? 22 : r.hexes.length >= 12 ? 18 : 15;
      const text = this.add.text(p.x, p.y - MAP.hexSize * 0.35, r.name, { fontFamily: TITLE_FONT, fontStyle: 'italic bold', fontSize: `${big}px`, color: water ? '#d6ecf7' : '#f6ecd2', stroke: '#1a1410', strokeThickness: 4 })
        .setOrigin(0.5).setDepth(5.8).setAlpha(0.92).setVisible(false); // over the land and villages, under the armies (5.9+) and the fog (9)
      this.worldObjects.push(text); return { at: r.at, text, known: false };
    });
    this.ui = this.cameras.add(0, 0, width, height); this.ui.setName('ui');
    for (const o of this.worldObjects) this.ui.ignore(o);
    this.buildInterface(width, height);
    const first = Object.values(this.game_state.settlements)[0]!, s = hexToPixel(first, MAP.hexSize);
    cam.setZoom(1); cam.centerOn(s.x, s.y);
    this.armyPanel = new ArmyPanel(this, this.game_state, (o) => { this.uiObjects.push(o); this.cameras.main.ignore(o); }, {
      present: () => this.renderContext(), color: (f) => factionColor(f),
      onChange: () => { this.afterArmyChange(); },
      onDeselect: () => this.selectArmy(undefined), onSelect: (id) => this.selectArmy(id), onNext: () => this.nextArmy(),
      onSettlement: (id) => { this.openSettlement(id); },
      settlementAt: (a) => Object.values(this.game_state.settlements).find((s) => s.col === a.col && s.row === a.row)?.id,
      isPlayer: (a) => a.faction === this.game_state.faction, message: () => this.armyMsg,
      canFoundHere: (a) => siteProblems(this.game_state, a.faction, a).length === 0,
      onFound: (a) => { const r = foundSettlement(this.game_state, a.faction, a); if (!r.ok) { this.armyMsg = r.reasons.join(' '); this.armyPanel.show(a.id); return; } this.say(`${r.settlement!.name} founded.`); this.afterArmyChange(); void this.autosave(); },
    });
    this.drawFog(); this.drawImprovements(); this.drawTerritory(); this.drawCorruption(); this.drawSettlements(); this.drawArmies();
    this.select({ col: first.col, row: first.row });
    this.input.on('pointerdown', this.down, this); this.input.on('pointermove', this.move, this); this.input.on('pointerup', this.up, this);
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.zoomTo(cam.zoom * (dy > 0 ? 0.9 : 1.1)));
    this.scale.on('resize', this.onResize, this); this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));
    this.refreshView();
  }

  private addUi<T extends Phaser.GameObjects.GameObject>(o: T): T { this.uiObjects.push(o); this.cameras.main.ignore(o); return o; }

  /** The HUD (BV-106, docs/visual-overhaul/HUD.md): screen-wide overlays and the context panel and drawer once; the chrome per screen size. */
  private buildInterface(width: number, height: number): void {
    this.nightOverlay = this.addUi(this.add.rectangle(0, 0, width, height, parseInt(SETUP_RULES.visual.nightOverlay.slice(1), 16), 1).setOrigin(0, 0).setDepth(9).setBlendMode(Phaser.BlendModes.MULTIPLY).setAlpha(0));
    this.nightFog = this.addUi(this.add.rectangle(0, 0, width, height, 0xb8c8ff, 1).setOrigin(0, 0).setDepth(9).setAlpha(0));
    this.banner = this.addUi(this.add.text(width / 2, height / 2 - 40, '', { fontFamily: TITLE_FONT, fontSize: '54px', fontStyle: 'bold', color: '#f2e9d0', stroke: '#0c0a12', strokeThickness: 8, backgroundColor: '#0b0816cc', padding: { x: 28, y: 14 } }).setOrigin(0.5).setDepth(20).setVisible(false));
    // Test hooks kept from the earlier HUD: the plain resource line and the turn line (hidden; the HUD draws the same facts).
    this.topBar = this.addUi(this.add.text(18, 14, '', { fontFamily: UI_FONT, fontSize: '22px' }).setVisible(false));
    this.turnInfo = this.addUi(this.add.text(width - 18, 15, '', { fontFamily: UI_FONT, fontSize: '19px' }).setOrigin(1, 0).setVisible(false));
    const reg = <T extends Phaser.GameObjects.GameObject>(o: T): T => this.addUi(o);
    this.ctx = new ContextPanel(this, reg, () => { const { width: w } = this.scale.gameSize, l = this.layout(w); return { x: l.ctxX, bottom: l.bottom, w: l.ctxW, top: l.top }; });
    this.drawer = new Drawer(this, reg, (side) => { const { width: w } = this.scale.gameSize, l = this.layout(w); return side === 'left' ? { x: l.ctxX, y: l.top, w: HUD.drawerW, h: l.bottom - l.top } : { x: w - HUD.space - HUD.drawerW, y: l.top, w: HUD.drawerW, h: l.bottom - l.top }; }, () => { this.markNav(); this.ctx.visible = true; this.renderContext(); this.placeToast(); });
    this.input.keyboard?.on('keydown-ESC', () => this.escape());
    this.buildChrome(width, height);
    this.cursor = this.add.image(0, 0, bake(this, 'world:cursor', HEX_W + 16, 2 * MAP.hexSize + 16, (g) => {
      const pts = Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 180) * (60 * i - 30); return new Phaser.Math.Vector2(HEX_W / 2 + 8 + MAP.hexSize * Math.cos(a), MAP.hexSize + 8 + MAP.hexSize * Math.sin(a)); });
      g.lineStyle(5, 0xf0d48a, 1).strokePoints(pts, true, true); g.lineStyle(2, 0x140f1c, 0.7).strokePoints(pts.map((p) => new Phaser.Math.Vector2(HEX_W / 2 + 8 + (p.x - HEX_W / 2 - 8) * 0.92, MAP.hexSize + 8 + (p.y - MAP.hexSize - 8) * 0.92)), true, true);
    })).setOrigin(0, 0).setDepth(5).setVisible(false);
    this.tweens.add({ targets: this.cursor, alpha: { from: 1, to: 0.55 }, duration: 850, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 }); // the selection breathes
    this.worldObjects.push(this.cursor); this.ui.ignore(this.cursor);
  }

  /** HUD regions for a screen width (height is always 720): top bar, navigation rail, context panel, campaign controls. */
  private layout(width: number): { top: number; bottom: number; railX: number; railTop: number; ctxX: number; ctxW: number; ctrlX: number; ctrlW: number } {
    const ctrlW = 4 * HUD.touch + 3 * HUD.space, ctrlX = width - HUD.space - ctrlW, railX = HUD.space, ctxX = railX + HUD.touch + HUD.space;
    return { top: HUD.topBarH + HUD.space, bottom: this.scale.gameSize.height - HUD.space, railX, railTop: MEDAL.y + MEDAL.d + HUD.space, ctxX, ctxW: Math.min(860, ctrlX - HUD.space * 2 - ctxX), ctrlX, ctrlW };
  }

  /** The HUD chrome: (A) top bar, (B) navigation rail, (C) notification bell, (F) campaign controls. */
  private buildChrome(width: number, height: number): void {
    for (const o of this.hudObjs) { this.tweens.killTweensOf(o); o.destroy(); } this.hudObjs = []; this.resRow = []; this.navBtns = {};
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => { this.hudObjs.push(o); return this.addUi(o); };
    const L = this.layout(width), d = HUD.depth;
    // A. Top bar: empire status and resources.
    // Premium layer (BV-117): a vignette over the map's edges, the navigation spine behind the rail.
    keep(this.add.image(0, 0, vignetteKey(this, width, height)).setOrigin(0, 0).setDepth(9.5));
    const spineH = L.railTop + NAV.length * (HUD.touch + HUD.space) + 34 - MEDAL.y;
    keep(this.add.image(L.railX + HUD.touch / 2, MEDAL.y, spineKey(this, HUD.touch + 14, spineH)).setOrigin(0.5, 0).setDepth(d.bar - 0.5));
    keep(this.add.image(0, 0, topBarKey(this, width)).setOrigin(0, 0).setDepth(d.bar));
    for (const r of ['gold', 'food', 'lumber', 'iron', 'population']) {
      const socket = keep(this.add.image(0, 28, socketKey(this, 100, 38)).setOrigin(0, 0.5).setDepth(d.bar + 0.5));
      const fr = partFrame(this, 'icon_resources', r);
      const icon = keep(fr ? this.add.image(0, 28, textureKey('icon_resources'), fr) : this.add.image(0, 28, iconKey(this, 'settlements'))).setDepth(d.bar + 1);
      icon.setScale(34 / icon.height);
      const text = keep(hudText(this, 0, 28, '', 'number').setOrigin(0, 0.5).setDepth(d.bar + 1));
      const delta = keep(this.add.text(0, 29, '', { fontFamily: UI_FONT, fontSize: '13px', fontStyle: 'bold', color: '#9fd67a', stroke: '#0a0910', strokeThickness: 3 }).setOrigin(0, 0.5).setDepth(d.bar + 1));
      this.resRow.push({ icon, text, delta, socket });
    }
    // The faction ribbon hangs from the bar's centre (its width follows the name in setStatus).
    this.ribbon = { bg: keep(this.add.image(width / 2, HUD.topBarH - 6, '__DEFAULT').setOrigin(0.5, 0).setDepth(d.bar - 0.2)), text: keep(displayText(this, width / 2, HUD.topBarH + 12, '', 19).setOrigin(0.5).setDepth(d.bar - 0.1)) };
    this.tweens.add({ targets: [this.ribbon.bg, this.ribbon.text], angle: { from: -0.7, to: 0.7 }, duration: 2800, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 }); // the banner sways a little
    // The faction medallion: the ruler's portrait in a gold ring hanging from the top bar's left end, the faction crest on its rim.
    const mx = L.railX + HUD.touch / 2, my = MEDAL.y + MEDAL.d / 2;
    this.medal = {
      portrait: keep(this.add.image(mx, my, '__DEFAULT').setDepth(d.bar + 1.2)),
      crest: keep(this.add.image(mx + MEDAL.d * 0.36, my + MEDAL.d * 0.36, '__DEFAULT').setDepth(d.bar + 1.4).setVisible(false)),
    };
    const medalKey = medallionKey(this, MEDAL.d); keep(this.add.image(mx, my + 1, medalKey).setDepth(d.bar + 1.3));
    addGleam(this, keep, mx, my + 1, medallionKey(this, MEDAL.d, undefined, false), d.bar + 1.35, 9000, 2500); // now and then a gleam runs across the gold
    this.status = {
      chip: keep(this.add.circle(0, 28, 9, 0x888888).setStrokeStyle(2, HUD.rimBright).setDepth(d.bar + 1)),
      crest: keep(this.add.image(0, 28, '__DEFAULT').setVisible(false).setDepth(d.bar + 1)),
      name: keep(hudText(this, 0, 28, '', 'title').setOrigin(0, 0.5).setDepth(d.bar + 1)),
      round: keep(hudText(this, 0, 28, '', 'number', 0, HUD.gold).setOrigin(0, 0.5).setDepth(d.bar + 1)),
      day: keep(this.add.image(0, 28, iconKey(this, 'sun')).setScale(0.8).setDepth(d.bar + 1)),
      plate: keep(this.add.image(0, 28, '__DEFAULT').setOrigin(1, 0.5).setDepth(d.bar + 1)),
      pill: keep(this.add.text(0, 28, '', { fontFamily: UI_FONT, fontSize: '15px', fontStyle: 'bold', color: HUD.gold, stroke: '#0a0910', strokeThickness: 3, padding: { x: 14, y: 6 } }).setOrigin(1, 0.5).setDepth(d.bar + 2)),
    };
    // B. Navigation rail: empire management views (each opens one drawer).
    NAV.forEach((n, i) => { this.navBtns[n.id] = keep(new IconButton(this, L.railX + HUD.touch / 2, L.railTop + HUD.touch / 2 + i * (HUD.touch + HUD.space), n.icon, n.label, () => this.toggleNav(n.id)).setDepth(d.control)); });
    // C. Notification center.
    this.bell = keep(new IconButton(this, width - HUD.space - HUD.touch / 2, L.top + HUD.touch / 2, 'bell', 'ALERTS', () => this.toggleAlerts()).setDepth(d.control));
    // Diplomacy: its own button under the bell (a drawer like the navigation views).
    this.diploBtn = keep(new IconButton(this, width - HUD.space - HUD.touch / 2, L.top + HUD.touch + HUD.space + HUD.touch / 2, 'diplomacy', 'DIPLOMACY', () => this.toggleDiplomacy()).setDepth(d.control));
    // F. Campaign controls: END TURN first (the strongest), then the compact row.
    const rowY = L.bottom - HUD.touch - HUD.space - HUD.touch / 2, sq = (i: number): number => L.ctrlX + HUD.touch / 2 + i * (HUD.touch + HUD.space);
    const zout = keep(new IconButton(this, sq(0), rowY, 'zoomOut', 'ZOOM OUT', () => this.zoomTo(this.cameras.main.zoom / 1.25)).setDepth(d.control));
    const zin = keep(new IconButton(this, sq(1), rowY, 'zoomIn', 'ZOOM IN', () => this.zoomTo(this.cameras.main.zoom * 1.25)).setDepth(d.control));
    const save = keep(new IconButton(this, sq(2), rowY, 'save', 'SAVE', () => { void this.saveGame(); }).setDepth(d.control));
    const menu = keep(new IconButton(this, sq(3), rowY, 'menu', 'MENU', () => this.scene.start('MainMenu')).setDepth(d.control));
    // A slow gold pulse behind END TURN while it is the player's move (shown in refreshView).
    this.endGlow = keep(this.add.image(L.ctrlX + L.ctrlW / 2, L.bottom - HUD.touch / 2, glowKey(this, L.ctrlW + 120, HUD.touch + 90)).setDepth(d.control - 0.3).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
    this.tweens.add({ targets: this.endGlow, alpha: 0.95, duration: 1100, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
    const end = keep(new Button(this, L.ctrlX + L.ctrlW / 2, L.bottom - HUD.touch / 2, 'END TURN', () => this.endTurn(), { width: L.ctrlW, height: HUD.touch, fontSize: 30, art: 'hud_end_turn', artEnd: 0.15 }).setDepth(d.control));
    this.btns = [menu, zin, zout, end, save]; this.endBtn = end; // order kept for the tests: [3] is END TURN
    // The strategic minimap in its gold frame, above the campaign controls on the right.
    const mmW = 232, mmH = 194, mmX = width - HUD.space - 8 - mmW, mmY = rowY - HUD.touch / 2 - 18 - mmH;
    this.minimap = new Minimap(this, keep, mmX, mmY, mmW, mmH, { cols: this.world.cols, rows: this.world.rows, width: WORLD_W, height: WORLD_H, hexSize: MAP.hexSize }, (wx, wy) => { this.cameras.main.centerOn(wx, wy); this.refreshView(); });
    if (this.game_state) this.drawMinimap();
    // The turn medallion on the plaque's left end: the round number on a dark dial, day or night on its crown (not a button: taps fall through to END TURN).
    const tx = L.ctrlX + 46, ty = L.bottom - HUD.touch / 2, TD = 100;
    keep(this.add.circle(tx, ty, TD * 0.41, 0x0c0f1e, 1).setDepth(d.control + 0.5));
    const turnKey = medallionKey(this, TD, 'hud_turn_medallion'); keep(this.add.image(tx, ty + 1, turnKey).setDepth(d.control + 0.6));
    addGleam(this, keep, tx, ty + 1, medallionKey(this, TD, 'hud_turn_medallion', false), d.control + 0.65, 9000, 7000);
    // Embers drift up from END TURN while it is the player's move (started and stopped in refreshView).
    this.endEmbers = keep(this.add.particles(L.ctrlX + L.ctrlW / 2 + 40, L.bottom - HUD.touch + 18, sparkKey(this), {
      x: { min: -150, max: 150 }, y: { min: -2, max: 8 }, speedY: { min: -40, max: -14 }, speedX: { min: -10, max: 10 }, lifespan: { min: 900, max: 1800 },
      scale: { start: 0.5, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: [0xffd27a, 0xffb347, 0xfff0c0], frequency: 150, blendMode: 'ADD', emitting: false,
    }).setDepth(d.control + 0.9)); this.embersOn = false;
    this.turnDial = {
      label: keep(this.add.text(tx, ty - 17, 'ROUND', { fontFamily: UI_FONT, fontSize: '11px', fontStyle: 'bold', color: '#c9a95e', stroke: '#05040a', strokeThickness: 2 }).setOrigin(0.5).setDepth(d.control + 0.7)),
      round: keep(displayText(this, tx, ty + 6, '1', 30).setOrigin(0.5).setDepth(d.control + 0.7)),
      day: keep(this.add.image(tx, ty - TD / 2 + 2, iconKey(this, 'sun')).setScale(0.62).setDepth(d.control + 0.8)),
    };
  }

  private onResize(): void {
    const { width, height } = this.scale.gameSize; this.ui.setSize(width, height); this.cameras.main.setSize(width, height);
    this.nightOverlay.setSize(width, height); this.nightFog.setSize(width, height); this.banner.setPosition(width / 2, height / 2 - 40);
    this.buildChrome(width, height); if (this.drawer.isOpen) this.drawer.close(); this.renderContext(); this.refreshView();
  }

  /** Draw whatever part of the world the camera now sees. */
  private refreshView(): void {
    const cam = this.cameras.main, hw = cam.width / 2 / cam.zoom, hh = cam.height / 2 / cam.zoom, mx = cam.scrollX + cam.width / 2, my = cam.scrollY + cam.height / 2; // the view from the scroll and zoom (worldView lags a frame)
    this.updateSettlementZoom();
    this.terrainView.show(mx - hw - 60, my - hh - 60, mx + hw + 60, my + hh + 60);
    const g = this.game_state, f = g.faction, pop = Object.values(g.settlements).filter((s) => s.faction === f);
    const af = activeFaction(g), mine = af === g.setup.playerFaction;
    this.setStatus(af, g.turn, isNight(g), mine);
    this.endBtn.setEnabled(!this.locked && isPlayerTurn(g)).setHighlighted(!this.locked && isPlayerTurn(g) && !g.finalResult);
    const ready = !this.locked && isPlayerTurn(g) && !g.finalResult; this.endGlow?.setVisible(ready);
    if (this.endEmbers && ready !== this.embersOn) { this.embersOn = ready; if (ready) this.endEmbers.start(); else this.endEmbers.stop(); }
    this.topBar.setText(`Gold ${factionStock(g, f, 'gold')}  Food ${factionStock(g, f, 'food')}  Lumber ${factionStock(g, f, 'lumber')}  Iron ${factionStock(g, f, 'iron')}  Pop ${pop.reduce((n, s) => n + s.population, 0)}/${pop.reduce((n, s) => n + populationCapacity(s), 0)}`);
    const amounts = [factionStock(g, f, 'gold'), factionStock(g, f, 'food'), factionStock(g, f, 'lumber'), factionStock(g, f, 'iron'), `${pop.reduce((n, s) => n + s.population, 0)}/${pop.reduce((n, s) => n + populationCapacity(s), 0)}`];
    // Resource sockets: icon, stock and the projected production per turn (the same projection the AI plans with), each in a recessed well.
    // Storage counts: what would not fit under the faction's ceiling is lost, so the socket shows the gain that will really land (amber when capped, FULL when none).
    const per = (['gold', 'food', 'lumber', 'iron'] as const).map((r) => { const inc = incomeProjection(g, f, r), room = Math.max(0, factionCeiling(g, f, r) - factionStock(g, f, r)); return { inc: Math.min(inc, room), capped: inc > room }; });
    let rx = MEDAL.x + MEDAL.d + 10;
    this.resRow.forEach((e, i) => {
      const p = per[i], val = String(amounts[i]), before = e.shown; e.text.setText(val);
      if (before !== undefined && before !== val) this.tickResource(e, before, val);
      e.shown = val;
      e.delta.setText(!p ? '' : p.capped && p.inc <= 0 ? 'FULL' : p.inc > 0 ? `+${p.inc}` : '').setColor(p?.capped ? '#e8a54a' : '#9fd67a');
      const w = Math.ceil((e.icon.displayWidth + 10 + e.text.width + (e.delta.text ? 6 + e.delta.width : 0) + 18) / 8) * 8;
      e.socket.setTexture(socketKey(this, w, 38)).setX(rx);
      e.icon.setX(rx + 6 + e.icon.displayWidth / 2); e.text.setX(rx + 6 + e.icon.displayWidth + 6); e.delta.setX(e.text.x + e.text.width + 5);
      rx += w + 8;
    });
    this.paintMedal(g.faction);
    this.refreshAlerts();
    this.minimap?.showView(mx - hw, my - hh, hw * 2, hh * 2);
  }

  /** A resource changed: the number counts to its new value and the socket's icon gives a small bounce (gold for a gain, red for a loss). */
  private tickResource(e: (typeof this.resRow)[number], from: string, to: string): void {
    const a = Number(from), b = Number(to);
    e.count?.stop();
    if (Number.isFinite(a) && Number.isFinite(b)) e.count = this.tweens.addCounter({ from: a, to: b, duration: 650, ease: 'Cubic.easeOut', onUpdate: (tw) => { if (e.text.active) e.text.setText(String(Math.round(tw.getValue() ?? b))); }, onComplete: () => { if (e.text.active) e.text.setText(to); } });
    const up = !(Number.isFinite(a) && Number.isFinite(b)) || b >= a, s0 = 34 / e.icon.height; // the icon's resting scale (as built), so bounces never compound
    this.tweens.add({ targets: e.icon, scale: s0 * 1.28, duration: 120, yoyo: true, ease: 'Quad.easeOut', onComplete: () => e.icon.setScale(s0) });
    e.text.setTint(up ? 0xfff0b0 : 0xff9a8a); this.time.delayedCall(700, () => { if (e.text.active) e.text.clearTint(); });
  }
  /** Repaint the minimap from what the map shows: explored terrain, known territory, seen settlements and armies, discovered Portals. */
  private drawMinimap(): void {
    // Many redraws can land in one frame (a turn moves every army): repaint once, on the next frame.
    if (this.minimapQueued || !this.minimap) return; this.minimapQueued = true;
    this.time.delayedCall(0, () => { this.minimapQueued = false; this.paintMinimap(); });
  }
  private paintMinimap(): void {
    const g = this.game_state, mm = this.minimap; if (!mm || !g || !this.world || !this.alive) return;
    const { cols, rows } = this.world, color = (f: string): number => factionColor(f), cells: MiniCell[] = [], dots: MiniDot[] = [];
    for (let i = 0; i < cols * rows; i++) {
      const h = { col: i % cols, row: Math.floor(i / cols) }, fog = this.fogOf(h), own = fog === 'unexplored' ? undefined : territoryOwner(g, i);
      cells.push({ terrain: parseInt(MAP.terrains[this.world.terrain[i] as keyof typeof MAP.terrains].color.slice(1), 16), fog, owner: own ? color(own.faction) : undefined });
    }
    for (const s of Object.values(g.settlements)) if (this.fogOf(s) !== 'unexplored') dots.push({ col: s.col, row: s.row, color: color(s.faction), kind: 'settlement', mine: s.faction === g.faction });
    for (const p of g.portals ?? []) if (this.portalShown(p.id, p) === 'active') dots.push({ col: p.col, row: p.row, color: 0xc04fb5, kind: 'portal', mine: false });
    for (const a of armiesList(g)) if (a.faction === g.faction || this.visibleHex(a)) dots.push({ col: a.col, row: a.row, color: color(a.faction), kind: 'army', mine: a.faction === g.faction });
    mm.draw(cells, dots);
  }

  /** The faction medallion: the ruler's portrait (a labelled placeholder until it is painted) and the faction crest on the rim. */
  private paintMedal(faction: string): void {
    const m = this.medal; if (!m.portrait || m.faction === faction) return; m.faction = faction;
    m.portrait.setTexture(slotKey(this, `portrait_ruler_${artFaction(faction)}`, MEDAL.d * 0.82, MEDAL.d * 0.82, true));
    const ck = crestKey(this, faction, 40); m.crest!.setVisible(!!ck); if (ck) m.crest!.setTexture(ck);
  }
  /** Top bar status (faction, round, day/night, whose turn); also the hidden turn line the tests read. */
  private setStatus(faction: string, round: number, night: boolean, mine: boolean): void {
    const g = this.game_state, name = FACTIONS[faction]?.name ?? faction, over = g.finalResult, W = this.scale.gameSize.width;
    this.turnInfo.setText(over ? `GAME OVER  |  ${over.kind === 'victory' ? 'VICTORY' : 'DEFEAT'}  |  Round ${over.round}` : `Round ${round}  |  ${name} (${mine ? 'you' : 'AI'})  |  ${night ? 'Night' : 'Day'}`);
    const st = this.status; if (!st.pill) return;
    st.pill.setText(over ? (over.kind === 'victory' ? 'VICTORY' : 'DEFEAT') : this.locked && !mine ? 'AI TURN' : mine ? 'YOUR TURN' : 'AI TURN')
      .setColor(over ? (over.kind === 'victory' ? '#a8ec90' : '#ff9a8a') : faction === 'aswang' ? '#d6b0ff' : mine ? '#f4d78a' : '#b8bfd0').setX(W - HUD.space - HUD.touch - HUD.space * 2);
    // The turn state sits on a small lacquered plate with a gold rim (painted kit), its colour carried by the lettering.
    st.plate!.setTexture(plateKey(this, st.pill.width, 34)).setPosition(st.pill.x + 2, 28);
    // Status icon: the result when the game is over, the hourglass while the other factions move, otherwise day or night.
    const statusIcon: IconId = over ? (over.kind === 'victory' ? 'victory' : 'defeat') : !mine ? 'hourglass' : night ? 'moon' : 'sun';
    st.day!.setTexture(iconKey(this, statusIcon, statusIcon === 'moon' ? 0xc9d4ff : UI.goldBright)).setX(st.pill.x - st.pill.width - 26);
    // Round and day/night live on the turn medallion by END TURN; the bar keeps the faction name, the status icon and the turn state.
    st.round!.setVisible(false); st.chip!.setVisible(false); st.crest!.setVisible(false);
    st.name!.setVisible(false);
    const rb = this.ribbon; if (rb.text) { rb.text.setText(FACTIONS[g.faction]?.name ?? g.faction); rb.bg!.setTexture(ribbonKey(this, Math.ceil((rb.text.width + 90) / 16) * 16, 38)); }
    const td = this.turnDial; if (td.round) { td.round.setText(String(over ? over.round : round)); td.day!.setTexture(iconKey(this, night ? 'moon' : 'sun', night ? 0xc9d4ff : UI.goldBright)); }
  }

  zoomTo(z: number, around?: { x: number; y: number }): void {
    const cam = this.cameras.main, nz = Phaser.Math.Clamp(z, MAP.zoom.min, MAP.zoom.max);
    const p = around ?? { x: cam.width / 2, y: cam.height / 2 }, before = cam.getWorldPoint(p.x, p.y);
    cam.setZoom(nz); const after = cam.getWorldPoint(p.x, p.y);
    cam.scrollX += before.x - after.x; cam.scrollY += before.y - after.y; this.refreshView();
  }

  private down(p: Phaser.Input.Pointer, over: unknown[] = []): void {
    if (this.minimap && over.includes(this.minimap.zone)) { this.drag = undefined; return; } // dragging on the minimap moves the view there, not the map
    const two = this.input.pointer1.isDown && this.input.pointer2.isDown;
    if (two) { this.pinch = { dist: Phaser.Math.Distance.Between(this.input.pointer1.x, this.input.pointer1.y, this.input.pointer2.x, this.input.pointer2.y), zoom: this.cameras.main.zoom }; this.drag = undefined; return; }
    this.drag = { x: p.x, y: p.y, moved: false };
  }

  private move(p: Phaser.Input.Pointer): void {
    const cam = this.cameras.main;
    if (this.pinch && this.input.pointer1.isDown && this.input.pointer2.isDown) {
      const a = this.input.pointer1, b = this.input.pointer2, d = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
      if (this.pinch.dist > 0) this.zoomTo(this.pinch.zoom * (d / this.pinch.dist), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      return;
    }
    if (!this.drag || !p.isDown) return;
    const dx = p.x - this.drag.x, dy = p.y - this.drag.y;
    if (!this.drag.moved && Math.hypot(dx, dy) < 10) return;
    this.drag.moved = true; cam.scrollX -= dx / cam.zoom; cam.scrollY -= dy / cam.zoom; this.drag.x = p.x; this.drag.y = p.y; this.refreshView();
  }

  private up(p: Phaser.Input.Pointer, over: unknown[]): void {
    if (this.pinch) { if (!this.input.pointer1.isDown && !this.input.pointer2.isDown) this.pinch = undefined; this.drag = undefined; return; }
    const d = this.drag; this.drag = undefined;
    if (!d || d.moved || over.length > 0) return; // a drag pans; a tap on the interface is the interface's
    this.tapWorld(this.cameras.main.getWorldPoint(p.x, p.y));
  }

  /** A tap at a world point: army marker, move, settlement or hex inspection (also the test hook). */
  tapWorld(w: { x: number; y: number }): void {
    if (this.locked || !isPlayerTurn(this.game_state)) return; // no actions during AI turns or transitions
    const h = pixelToHex(w.x, w.y, MAP.hexSize);
    if (!inBounds(this.world, h)) return;
    const seen = this.visibleHex(h), here = armiesList(this.game_state).filter((x) => x.col === h.col && x.row === h.row && (seen || x.faction === this.game_state.faction)), st = Object.values(this.game_state.settlements).find((s) => s.col === h.col && s.row === h.row && !!this.shownSettlement(s));
    const sel = this.selectedArmy ? this.game_state.armies[this.selectedArmy] : undefined;
    // 0. a tap on a hostile hex the selected army can attack starts a battle
    if (sel && sel.faction === this.game_state.faction && seen && attackTargets(this.game_state, sel).some((x) => x.col === h.col && x.row === h.row)) {
      const r = createBattlePreview(this.game_state, sel.id, h); // the encounter is only briefed here: nothing is committed until FIGHT or SIMULATE
      if (r.ok) { this.openBriefing(r.preview.briefing, r.preview.id); return; }
      this.armyMsg = r.reasons.join(' '); this.armyPanel.show(sel.id); return;
    }
    // 1. a tap on an army marker (or on an army hex with no settlement) selects that army
    const hit = here.find((x, i) => Math.hypot(w.x - this.markerPos(x, i).x, w.y - this.markerPos(x, i).y) <= 19) ?? (!st ? here[0] : undefined);
    if (hit) { this.select(h); this.selectArmy(hit.id === this.selectedArmy && here.length > 1 ? here[(here.indexOf(hit) + 1) % here.length]!.id : hit.id); return; }
    // 2. a tap on a reachable hex moves the selected army
    if (sel && sel.faction === this.game_state.faction && !(sel.col === h.col && sel.row === h.row)) {
      const r = moveArmy(this.game_state, sel.id, h);
      if (r.ok) { this.armyMsg = `Moved ${r.steps} hex${r.steps === 1 ? '' : 'es'}.`; this.afterArmyChange(); this.select(h); return; }
      if (!st) { this.armyMsg = seen ? r.reasons.join(' ') : 'Cannot move there.';  this.armyPanel.show(sel.id); this.select(h); return; } // a settlement out of reach still opens its panel
    }
    this.select(h);
    if (st) this.openSettlement(st.id);
  }

  /** Everything that depends on the armies: derived world layer, markers, range overlay, panel, top bar, autosave. Called only when something changed. */
  private afterArmyChange(): void {
    this.world = worldFor(this.game_state);
    if (this.selectedArmy && !this.game_state.armies[this.selectedArmy]) this.selectedArmy = undefined;
    this.drawFog(); this.drawImprovements(); this.drawTerritory(); this.drawCorruption(); this.drawSettlements(); this.drawArmies(); this.drawReach(); this.armyPanel.show(this.selectedArmy); this.refreshView(); void this.autosave();
  }

  selectArmy(id: string | undefined): void {
    this.selectedArmy = id; this.armyMsg = ''; this.drawArmies(); this.drawReach(); this.armyPanel.show(id); if (id) this.drawer.close();
    const a = id ? this.game_state.armies[id] : undefined; if (a) this.select({ col: a.col, row: a.row });
  }
  private nextArmy(): void {
    const a = this.selectedArmy ? this.game_state.armies[this.selectedArmy] : undefined; if (!a) return;
    const here = armiesAt(this.game_state, a); this.selectArmy(here[(here.findIndex((x) => x.id === a.id) + 1) % here.length]!.id);
  }

  /** Test hook: where an army's marker is in the world. */
  markerAt(id: string): { x: number; y: number } | undefined { const a = this.game_state.armies[id]; return a ? this.markerPos(a, armiesAt(this.game_state, a).findIndex((x) => x.id === id)) : undefined; }
  private markerPos(a: { col: number; row: number }, index: number): { x: number; y: number } {
    const p = hexToPixel(a, MAP.hexSize); return { x: p.x + 16 + index * 18, y: p.y + 18 };
  }

  /** What the player knows about a hex (everything with fog off). */
  private fogOf(h: { col: number; row: number }): FogState { return fogAt(this.game_state, this.game_state.faction, h, this.fogVis); }
  /** What the player may know of a Portal: its real state when the hex is in view, else what it last saw; undefined = not discovered (never leaks a hidden Portal). Fog off: the real state. */
  private portalShown(id: string, h: { col: number; row: number }): 'active' | 'destroyed' | undefined {
    const p = (this.game_state.portals ?? []).find((q) => q.id === id); if (!p) return undefined;
    if (!fogActive(this.game_state) || this.visibleHex(h)) return p.active ? 'active' : 'destroyed'; return portalStatusFor(this.game_state, this.game_state.faction, id);
  }
  private visibleHex(h: { col: number; row: number }): boolean { return this.fogOf(h) === 'visible'; }
  /** The fog overlay: opaque over unexplored hexes, a dark veil over explored ones, nothing over visible ones. Drawn above every map object so nothing hidden shows through; recomputed whenever vision can change. */
  private drawFog(): void {
    const st = this.game_state; this.fogVis = visibleSet(st, st.faction);
    for (const l of this.regionLabels) l.known = this.fogOf(l.at) !== 'unexplored';
    this.layoutRegionLabels();
    if (!fogActive(st)) { for (const im of this.fogImgs) im.destroy(); this.fogImgs = []; return; }
    const shape = (g: Phaser.GameObjects.Graphics, grow: number, alpha: number): void => { const pts = Array.from({ length: 6 }, (_, i) => { const r = (Math.PI / 180) * (60 * i - 30); return new Phaser.Math.Vector2(HEX_W / 2 + 4 + MAP.hexSize * grow * Math.cos(r), MAP.hexSize + 4 + MAP.hexSize * grow * Math.sin(r)); }); g.fillStyle(0x0b0912, alpha).fillPoints(pts, true, true); };
    const unx = bake(this, 'fog:unexplored', HEX_W + 8, 2 * MAP.hexSize + 8, (g) => shape(g, 1.05, 1)), exp = bake(this, 'fog:explored', HEX_W + 8, 2 * MAP.hexSize + 8, (g) => shape(g, 1, 0.55));
    const { cols, rows } = this.world;
    if (this.fogImgs.length !== cols * rows) {
      for (const im of this.fogImgs) im.destroy(); this.fogImgs = [];
      for (let i = 0; i < cols * rows; i++) { const p = hexToPixel({ col: i % cols, row: Math.floor(i / cols) }, MAP.hexSize), im = this.add.image(p.x, p.y, unx).setDepth(9); this.ui.ignore(im); this.worldObjects.push(im); this.fogImgs.push(im); }
    }
    for (let i = 0; i < cols * rows; i++) { const f = this.fogOf({ col: i % cols, row: Math.floor(i / cols) }), im = this.fogImgs[i]!; im.setVisible(f !== 'visible'); if (f !== 'visible') im.setTexture(f === 'explored' ? exp : unx); }
  }

  /** The settlement a hex shows the player: the live one when visible, the last-seen record when only explored, nothing when unexplored. */
  private shownSettlement(s: { id: string; col: number; row: number; faction: string; tier: string; name: string }): { faction: string; tier: string; name: string } | undefined {
    const st = this.game_state; if (!fogActive(st) || s.faction === st.faction || this.visibleHex(s)) return s;
    return this.fogOf(s) === 'explored' ? st.fogMemory?.[s.row * this.world.cols + s.col] : undefined;
  }

  /** Territory boundaries: a faction-coloured line on every hex edge where one settlement's territory meets another's or unowned land. One baked line texture per edge direction and colour; only boundary edges get an image. */
  private drawTerritory(): void {
    for (const im of this.terrImgs) im.destroy(); this.terrImgs = [];
    const st = this.game_state; ensureTerritory(st); const terr = st.territory ?? {}, cols = this.world.cols;
    const tex = (dir: number, color: number): string => bake(this, `terr:${dir}:${color}`, HEX_W + 8, 2 * MAP.hexSize + 8, (g) => {
      const c = (i: number) => { const a = (Math.PI / 180) * (60 * i - 30); return { x: HEX_W / 2 + 4 + MAP.hexSize * Math.cos(a), y: MAP.hexSize + 4 + MAP.hexSize * Math.sin(a) }; };
      const a = c(dir), b = c(dir + 1); g.lineStyle(5, color, 0.95).lineBetween(a.x, a.y, b.x, b.y); g.lineStyle(2, 0x140f1c, 0.55).lineBetween(a.x, a.y, b.x, b.y);
    });
    for (const [k, sid] of Object.entries(terr)) {
      const i = Number(k), h = { col: i % cols, row: Math.floor(i / cols) }, owner = st.settlements[sid]; if (!owner || !this.visibleHex(h)) continue; // borders only where the player currently sees
      const color = rosterOf(owner.faction)[0]?.color ?? 0x888888, p = hexToPixel(h, MAP.hexSize);
      for (const n of hexesWithin(this.world, h, 1)) {
        const ni = index(this.world, n); if (terr[ni] === sid) continue;
        const np = hexToPixel(n, MAP.hexSize), ang = Math.round(Math.atan2(np.y - p.y, np.x - p.x) / (Math.PI / 3)), dir = ((ang % 6) + 6) % 6;
        const im = this.add.image(p.x, p.y, tex(dir, color)).setDepth(1.5); this.ui.ignore(im); this.worldObjects.push(im); this.terrImgs.push(im);
      }
    }
  }

  /** The selected hex's build / upgrade improvement actions (only on the player's own territory, on the player's turn); returns why any is unavailable. */
  private territoryActions(i: number, out: CtxAction[]): string {
    const st = this.game_state, owner = territoryOwner(st, i);
    if (!owner || owner.faction !== st.faction || !isPlayerTurn(st) || this.selectedArmy || this.locked) return '';
    if (Object.values(st.settlements).some((s) => s.col + s.row * this.world.cols === i)) return '';
    const im = st.improvements?.[i], cost = (c: Record<string, number | undefined>): string => Object.entries(c).map(([r, n]) => `${n} ${r}`).join(', ');
    // an existing improvement offers its upgrade; an empty hex offers every improvement this faction may build there (e.g. Rice Terraces and a Gold Mine on Mountains)
    const options = im ? [improvementDef(im.id)] : IMPROVEMENTS.filter((d) => availableTo(d, st.faction) && eligibleTerrain(st, d, i));
    const why: string[] = [];
    for (const def of options) {
      const upgrade = !!im, check = upgrade ? canUpgradeImprovement(st, i, st.faction) : canBuildImprovement(st, i, def.id, st.faction), next = def.levels[upgrade ? im!.level : 0]!;
      if (upgrade && (im!.build || im!.level >= def.levels.length)) continue;
      out.push({ group: 'territory', enabled: check.ok, label: `${upgrade ? 'UPGRADE' : 'BUILD'} ${def.name.toUpperCase()}\n${cost(next.cost as Record<string, number>)}`, fn: () => {
        const r = upgrade ? upgradeImprovement(st, i, st.faction) : buildImprovement(st, i, def.id, st.faction);
        if (r.ok) { this.drawImprovements(); this.drawTerritory(); this.refreshView(); this.select(this.selected!); void this.autosave(); }
      } });
      if (!check.ok && !why.includes(check.reasons.join(' '))) why.push(check.reasons.join(' '));
    }
    return why.join(' ');
  }
  /** Recovery of legacy improvements a save migration could not place: one PLACE action per matching unplaced record that can go on the selected hex. */
  private recoverActions(i: number, out: CtxAction[]): string {
    const st = this.game_state, owner = territoryOwner(st, i);
    if (!owner || owner.faction !== st.faction) return '';
    const list = unplacedOf(st, owner.id); if (!list.length) return '';
    for (const u of list) {
      if (!canPlaceUnplaced(st, u.id, i, st.faction).ok || !isPlayerTurn(st) || this.selectedArmy || this.locked) continue;
      const def = improvementDef(u.kind);
      out.push({ group: 'recover', label: `PLACE ${def.name.toUpperCase()} L${u.level}\n(recovered)`, fn: () => { if (placeUnplaced(st, u.id, i, st.faction).ok) { this.drawImprovements(); this.drawTerritory(); this.refreshView(); this.select(this.selected!); void this.autosave(); } } });
    }
    return `Unplaced (recovered) improvements of ${owner.name}: ${list.map((u) => `${improvementDef(u.kind).name} L${u.level}${u.build ? ` (work to L${u.build.toLevel} kept)` : ''}`).join(', ')} - they produce nothing until placed on an eligible hex of this settlement's territory.`;
  }

  /** (B) Navigation: one drawer per management view; a second tap on the same icon closes it. */
  private toggleNav(id: NavId): void {
    if (this.locked) return;
    if (this.drawer.id === id) { this.drawer.close(); return; }
    this.openNav(id);
  }
  private openNav(id: NavId, keepPage = false): void {
    const g = this.game_state, me = g.faction, mine = Object.values(g.settlements).filter((s) => s.faction === me), go = (h: { col: number; row: number }): void => { const p = hexToPixel(h, MAP.hexSize); this.cameras.main.centerOn(p.x, p.y); this.refreshView(); };
    const color = factionColor(me);
    let spec: DrawerSpec;
    if (id === 'settlements') spec = { id, title: 'Settlements', rows: mine.map((s) => ({ title: s.name, chip: color, crest: me, text: `${tierDef(s.tier).name}  -  population ${s.population}/${populationCapacity(s)}  -  ${s.projects.length} project${s.projects.length === 1 ? '' : 's'}${s.status !== 'normal' ? `  -  ${s.status}` : ''}`, fn: () => { this.drawer.close(); go(s); this.select(s); this.openSettlement(s.id); } })), empty: 'You hold no settlement.' };
    else if (id === 'armies') spec = { id, title: 'Armies', rows: Object.values(g.armies).filter((a) => a.faction === me).map((a) => ({ title: armyName(a), chip: color, crest: me, text: `${totalSoldiers(a)} soldiers  -  ${a.squads.length}/${MAX_SQUADS} squads  -  movement ${a.remainingMovement}/${a.movementAllowance}  -  hex (${a.col}, ${a.row})`, fn: () => { this.drawer.close(); go(a); this.selectArmy(a.id); } })), empty: 'You have no army in the field. Form one in a settlement (RECRUIT).' };
    else if (id === 'recruit') spec = { id, title: 'Population & recruitment', rows: mine.map((s) => ({ title: s.name, chip: color, crest: me, text: `population ${s.population}/${populationCapacity(s)}  -  ${(s.recruiting ?? []).length} in training  -  ${(s.garrison ?? []).length} squads waiting`, fn: () => { this.drawer.close(); go(s); this.select(s); if (this.openSettlement(s.id)) this.settlementPanel?.setMode('recruit'); } })), empty: 'You hold no settlement.' };
    else if (id === 'territory') spec = { id, title: 'Territory', rows: mine.map((s) => { const hexes = Object.entries(g.territory ?? {}).filter(([, v]) => v === s.id).map(([k]) => Number(k)), ims = hexes.filter((k) => g.improvements?.[k]), bad = hexes.filter((k) => g.corruption?.[k]); return { title: s.name, chip: color, crest: me, text: `${hexes.length} hexes  -  ${ims.length} improvement${ims.length === 1 ? '' : 's'}${bad.length ? `  -  ${bad.length} corrupted` : ''}`, fn: () => { this.drawer.close(); go(s); this.select(s); } }; }), empty: 'You hold no territory.' };
    else spec = { id, title: 'Reports', subtitle: 'This session, newest first', rows: [...this.reports].reverse().map((r) => ({ title: `Round ${r.round}: ${r.title}`, text: r.text, fn: r.at ? () => { this.drawer.close(); go(r.at!); this.select(r.at!); } : undefined })), empty: 'Nothing has happened yet this session.' };
    this.drawer.open('left', spec, keepPage); this.ctx.visible = false; this.ctx.render(undefined); this.markNav(); this.placeToast();
  }
  private markNav(): void { for (const n of NAV) this.navBtns[n.id]?.setHighlighted(this.drawer.id === n.id); this.bell?.setHighlighted(this.drawer.id === 'alerts'); this.diploBtn?.setHighlighted(!!this.drawer.id?.startsWith('diplomacy')); }

  /** (C) Notification center: alerts by priority (fog respected) and this round's messages. */
  private alertList(): DrawerRow[] {
    const g = this.game_state, alerts = deriveAlerts(g, (h) => this.visibleHex(h));
    const rows: DrawerRow[] = alerts.map((a) => ({ title: a.title, text: a.text, stripe: HUD.priority[a.priority], mark: a.priority, fn: a.open === 'diplomacy' ? () => { this.drawer.close(); this.openDiplomacy(); } : a.at ? () => { this.drawer.close(); const p = hexToPixel(a.at!, MAP.hexSize); this.cameras.main.centerOn(p.x, p.y); this.select(a.at!); this.refreshView(); } : undefined }));
    for (const r of [...this.reports].reverse().filter((x) => x.round === g.turn && x.text && x.title === 'Message')) rows.push({ title: r.text, stripe: HUD.priority.info, mark: 'info' });
    return rows;
  }
  private toggleAlerts(): void {
    if (this.drawer.id === 'alerts') { this.drawer.close(); return; }
    this.drawer.open('right', { id: 'alerts', title: 'Alerts', rows: this.alertList(), empty: 'All is quiet.' }); this.ctx.visible = false; this.ctx.render(undefined); this.markNav(); this.placeToast();
  }
  private refreshAlerts(): void {
    if (!this.bell || !this.game_state) return;
    const a = deriveAlerts(this.game_state, (h) => this.visibleHex(h)), crit = a.filter((x) => x.priority === 'critical').length, threat = a.filter((x) => x.priority === 'threat').length;
    this.bell.setBadge(crit + threat || a.length, crit ? HUD.priority.critical : threat ? HUD.priority.threat : HUD.priority.event);
    if (this.drawer.id === 'alerts') this.drawer.open('right', { id: 'alerts', title: 'Alerts', rows: this.alertList(), empty: 'All is quiet.' }, true);
    const unread = unreadCount(this.game_state, this.game_state.faction); this.diploBtn?.setBadge(unread, unread && cards(this.game_state, this.game_state.faction).some((c) => c.unread && c.priority === 'critical') ? HUD.priority.critical : HUD.priority.event);
  }

  /** Diplomacy (Phase 3C): the discovered factions, then one faction's detail. The simulation owns every event; this only shows them and relays the player's choices. */
  private toggleDiplomacy(): void {
    if (this.locked) return;
    if (this.drawer.id?.startsWith('diplomacy')) { this.drawer.close(); this.warConfirm = undefined; return; }
    this.openDiplomacy();
  }
  private openDiplomacy(faction?: string, keepPage = false): void {
    const g = this.game_state, me = g.faction; if (!g.diplomacy) return;
    const stripe = (p: CardPriority): number => p === 'critical' ? HUD.priority.critical : p === 'important' ? HUD.priority.threat : p === 'event' ? HUD.priority.event : HUD.priority.info;
    const mark = (p: CardPriority): keyof typeof HUD.priority => p === 'important' ? 'threat' : p;
    const sign = (n: number): string => (n > 0 ? `+${n}` : `${n}`);
    const letter = (c: Card): DrawerRow => ({ title: `Round ${c.round}: ${c.title}${c.delta ? `  (${sign(c.delta)})` : ''}`, text: c.text, stripe: stripe(c.priority), mark: mark(c.priority), crest: c.faction });
    const rows: DrawerRow[] = []; let spec: DrawerSpec;
    if (!faction) {
      const list = factionRows(g, me), unread = unreadCount(g, me);
      for (const c of cards(g, me).filter((x) => x.offerId)) rows.push({ ...letter(c), title: c.title, fn: () => this.openDiplomacy(c.faction) });
      for (const r of list) rows.push({ title: `${r.name}   ${sign(r.score)} ${r.label}`, chip: factionColor(r.faction), crest: r.faction, stripe: r.status === 'War' ? HUD.priority.critical : undefined, text: `${r.status}${r.unjust ? ' (unjust)' : ''}${r.treaties.length ? '  -  ' + r.treaties.map((t) => t.name + (t.remaining !== undefined ? ` (${t.remaining} left)` : '')).join(', ') : ''}${r.unread ? `  -  ${r.unread} unread` : ''}`, fn: () => this.openDiplomacy(r.faction) });
      if (unread) rows.push({ title: 'Mark all letters read', text: 'The history is kept.', fn: () => { markDiplomacyRead(g); void this.autosave(); this.refreshAlerts(); this.openDiplomacy(undefined, true); } });
      spec = { id: 'diplomacy', title: 'Diplomacy', subtitle: list.length ? `${list.length} faction${list.length === 1 ? '' : 's'} met${unread ? `  -  ${unread} unread` : ''}` : undefined, rows, empty: 'You have not met any other faction yet. Explore to find them.' };
    } else {
      const row = factionRows(g, me).find((r) => r.faction === faction); if (!row) { this.openDiplomacy(); return; }
      // A waiting offer comes first, before even the back row, so its terms (shown in full: the rows grow, nothing is cut) and ACCEPT / Reject share the first page.
      for (const c of cards(g, me, faction).filter((x) => x.offerId)) {
        rows.push({ title: c.title, text: c.effects, stripe: HUD.priority.threat, mark: 'threat', crest: faction, full: true });
        rows.push({ title: 'Limits and duration', text: c.limits, stripe: HUD.priority.info, full: true });
        rows.push({ title: 'ACCEPT', text: 'Signs the agreement now.', stripe: HUD.priority.event, fn: () => this.diploAnswer(c.offerId!, true, faction) });
        rows.push({ title: 'Reject', text: 'Or close this screen to answer later; an offer stays open until answered.', stripe: HUD.priority.threat, fn: () => this.diploAnswer(c.offerId!, false, faction) });
      }
      rows.push({ title: '< All factions', fn: () => { this.warConfirm = undefined; this.openDiplomacy(); } });
      rows.push({ title: `${sign(row.score)}  ${row.label}`, text: `Relationship with ${row.name}. ${row.status === 'War' ? (row.unjust ? 'At war (declared unjustly).' : 'At war.') : 'At peace.'}`, chip: factionColor(faction), crest: faction, stripe: row.status === 'War' ? HUD.priority.critical : undefined });
      for (const t of row.treaties) rows.push({ title: `${t.name}${t.remaining !== undefined ? `  -  ${t.remaining} turn${t.remaining === 1 ? '' : 's'} left after this round` : ''}`, text: t.note, stripe: HUD.priority.event });
      for (const a of actionsFor(g, me, faction)) {
        if (a.enabled) rows.push({ title: a.id === 'war' && this.warConfirm === faction ? 'TAP AGAIN TO DECLARE WAR' : a.label, text: a.id === 'war' ? 'An open war: your armies may attack each other.' : 'Sent now; they answer on their turn.', stripe: a.id === 'war' ? HUD.priority.critical : HUD.priority.event, fn: () => this.diploAct(a.id, faction) });
        else rows.push({ title: a.label, text: a.id === 'gift' ? (a.reason ?? '') : `Unavailable: ${a.reason ?? ''}`, stripe: HUD.priority.info });
      }
      for (const c of cards(g, me, faction).filter((x) => !x.offerId).slice(0, 12)) rows.push(letter(c));
      spec = { id: `diplomacy:${faction}`, title: row.name, subtitle: `${sign(row.score)} ${row.label}  -  ${row.status}`, rows, empty: '' };
    }
    this.drawer.open('left', spec, keepPage); this.ctx.visible = false; this.ctx.render(undefined); this.markNav(); this.placeToast();
  }
  private diploAnswer(offerId: string, accept: boolean, faction: string): void {
    const r = playerRespond(this.game_state, this.game_state.faction, offerId, accept);
    if (!r.ok) this.say(r.reason ?? 'That offer is no longer open.'); else void this.autosave();
    this.refreshAlerts(); this.afterDiplomacyChange(); this.openDiplomacy(faction);
  }
  private diploAct(id: string, faction: string): void {
    const g = this.game_state, me = g.faction;
    if (id === 'war') {
      if (this.warConfirm !== faction) { this.warConfirm = faction; this.openDiplomacy(faction, true); return; } // a second tap confirms
      this.warConfirm = undefined; const r = playerDeclareWar(g, me, faction); if (!r.ok) this.say(r.reason ?? 'War could not be declared.'); else this.say(`You declared war on ${dipName(faction)}.`);
    } else { const r = playerPropose(g, me, faction, id as 'nap' | 'access' | 'trade' | 'alliance' | 'truce'); this.say(r.ok ? 'Your proposal has been sent.' : (r.reason ?? 'The offer could not be made.')); }
    void this.autosave(); this.refreshAlerts(); this.afterDiplomacyChange(); this.openDiplomacy(faction, true);
  }
  /** After any change of war or treaties the map's threat picture may differ. */
  private afterDiplomacyChange(): void { this.drawFog(); this.drawArmies(); this.drawReach(); this.refreshView(); }
  /** Announce the newest unread important letter once, after the turns have played (a message slip, not a modal). */
  private noteDiplomacy(): void {
    const g = this.game_state; if (!g?.diplomacy) return; const top = cards(g, g.faction).find((c) => c.unread && c.priority !== 'info' && c.priority !== 'event'); if (!top || top.id === this.lastDiploNote) return;
    this.lastDiploNote = top.id; this.say(`${top.title}: ${dipName(top.faction)}. See Diplomacy.`);
  }

  private report(round: number, title: string, text: string, at?: { col: number; row: number }): void { this.reports.push({ round, title, text, at }); if (this.reports.length > 200) this.reports.shift(); }

  /** Esc (desktop): close the top-most drawer, dialog or panel. */
  private escape(): void {
    if (this.drawer.isOpen) { this.drawer.close(); return; }
    if (this.armyPanel.closeOpenDialog()) return;
    if (this.settlementPanel) { this.settlementPanel.destroy(); this.settlementPanel = undefined; this.refreshView(); this.renderContext(); return; }
    if (this.selectedArmy) this.selectArmy(undefined);
  }

  /** Completed and in-construction improvements on their real hex (faction art per asset, level, state). Only on hexes the player currently sees; an improvement on a Corrupted or Blighted hex is drawn inactive, never removed. */
  private drawImprovements(): void {
    for (const im of this.improvImgs) im.destroy(); this.improvImgs = [];
    const st = this.game_state, cols = this.world.cols;
    for (const [k, imp] of Object.entries(st.improvements ?? {})) {
      const i = Number(k), h = { col: i % cols, row: Math.floor(i / cols) }; if (!this.visibleHex(h)) continue;
      const def = improvementDef(imp.id), p = hexToPixel(h, MAP.hexSize), key = improvementTexture(this, def.asset, imp.level, { building: !!imp.build, inactive: !improvementActive(st, i) && imp.level > 0 });
      const img = this.add.image(p.x, p.y + MAP.hexSize * 0.1 - ART_H * 0.05, key).setDepth(3.5); this.ui.ignore(img); this.worldObjects.push(img); this.improvImgs.push(img);
    }
    // Iron deposit markers (BV-86): only explored hexes; open = you could develop it, locked = a requirement is unmet, known = remembered while out of sight. Drawn with the improvements, under the fog.
    for (const k of Object.keys(st.deposits ?? {})) {
      const i = Number(k), h = { col: i % cols, row: Math.floor(i / cols) }, m = depositMarker(st, i, st.faction, this.fogOf(h)); if (!m) continue;
      const tex = bake(this, `deposit:${m.state}`, 30, 26, (g) => { const c = m.state === 'open' ? 0xe08a40 : m.state === 'locked' ? 0x8a8a92 : 0x6a6a74; g.fillStyle(0x16121c, 0.75).fillRoundedRect(1, 1, 28, 24, 6); g.lineStyle(2, c, 1).strokeRoundedRect(1, 1, 28, 24, 6); g.fillStyle(c, 1).fillTriangle(7, 20, 12, 9, 17, 20).fillTriangle(14, 20, 20, 6, 25, 20); if (m.state === 'open') g.fillStyle(0xfff0c0, 1).fillCircle(20, 9, 2); });
      const p = hexToPixel(h, MAP.hexSize), img = this.add.image(p.x + MAP.hexSize * 0.45, p.y - MAP.hexSize * 0.45, tex).setDepth(3.4).setAlpha(m.state === 'open' ? 1 : 0.8); this.ui.ignore(img); this.worldObjects.push(img); this.improvImgs.push(img);
    }
  }

  /** Corrupted and Blighted hexes get a distinct look: a translucent purple wash with cracks (Corrupted) or a darker, spiked wash (Blighted), under the settlements and armies. Only these hexes get an image; rebuilt when turns change them. */
  private drawCorruption(): void {
    for (const im of this.corruptImgs) { this.tweens.killTweensOf(im); im.destroy(); } this.corruptImgs = [];
    const cor = this.game_state.corruption; if (!cor) return;
    const tex = (kind: 'corrupted' | 'blighted'): string => bake(this, `corrupt:${kind}`, HEX_W + 8, 2 * MAP.hexSize + 8, (g) => {
      const pts = Array.from({ length: 6 }, (_, i) => { const r = (Math.PI / 180) * (60 * i - 30); return new Phaser.Math.Vector2(HEX_W / 2 + 4 + MAP.hexSize * Math.cos(r), MAP.hexSize + 4 + MAP.hexSize * Math.sin(r)); });
      g.fillStyle(kind === 'blighted' ? 0x1c0a2a : 0x6a2a8a, kind === 'blighted' ? 0.72 : 0.5).fillPoints(pts, true, true);
      g.lineStyle(2, kind === 'blighted' ? 0xa050d0 : 0xc080e8, 0.9);
      const c = { x: HEX_W / 2 + 4, y: MAP.hexSize + 4 }; for (let i = 0; i < (kind === 'blighted' ? 7 : 4); i++) { const a = i * 1.7 + 0.4; g.lineBetween(c.x + Math.cos(a) * 6, c.y + Math.sin(a) * 6, c.x + Math.cos(a + 0.3) * (kind === 'blighted' ? 30 : 22), c.y + Math.sin(a + 0.3) * (kind === 'blighted' ? 30 : 22)); }
    });
    for (const [k, level] of Object.entries(cor)) { const i = Number(k); if (!this.visibleHex({ col: i % MAP.cols, row: Math.floor(i / MAP.cols) })) continue; const p = hexToPixel({ col: i % MAP.cols, row: Math.floor(i / MAP.cols) }, MAP.hexSize), im = this.add.image(p.x, p.y, tex(level.level)).setDepth(2); this.ui.ignore(im); this.worldObjects.push(im); this.corruptImgs.push(im); }
    // Portals the player has discovered: a visible one shows its real state; one that is explored but out of view shows what the player last saw (dimmed). Undiscovered Portals are never drawn.
    const pe = assetEntry('portal_active');
    for (const portal of this.game_state.portals ?? []) {
      const status = this.portalShown(portal.id, portal); if (!status) continue; const live = this.visibleHex(portal);
      const p = hexToPixel(portal, MAP.hexSize), keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => { this.ui.ignore(o); this.worldObjects.push(o); this.corruptImgs.push(o); return o; };
      if (status === 'destroyed') { // a destroyed Portal stays on the map as a cold, cracked ring
        const g = keep(this.add.graphics().setDepth(3.6)); g.lineStyle(5, 0x6b6470, live ? 0.95 : 0.6).strokeEllipse(p.x, p.y - 4, 62, 40); g.lineStyle(4, 0x3a3540, live ? 0.95 : 0.6).lineBetween(p.x - 18, p.y - 14, p.x + 18, p.y + 6).lineBetween(p.x + 14, p.y - 16, p.x - 12, p.y + 8);
        continue;
      }
      if (!(isDelivered(pe) && this.textures.exists(textureKey(pe.id)))) continue;
      const glow = keep(this.add.ellipse(p.x, p.y - 22, 96, 72, 0xc04fb5, 0.2).setDepth(3.6).setBlendMode(Phaser.BlendModes.ADD).setVisible(live));
      if (live) keep(this.add.particles(p.x, p.y - 18, sparkKey(this), { x: { min: -24, max: 24 }, speedY: { min: -32, max: -12 }, speedX: { min: -6, max: 6 }, lifespan: { min: 1200, max: 2000 }, scale: { start: 0.45, end: 0 }, alpha: { start: 0.85, end: 0 }, tint: [0xc04fb5, 0xb070c8, 0xff7ae0], frequency: 230, blendMode: 'ADD' }).setDepth(3.75)); // motes rise from a live Portal
      if (live) this.tweens.add({ targets: glow, alpha: 0.4, scaleX: 1.12, scaleY: 1.12, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      keep(this.add.image(p.x, p.y + 8, textureKey(pe.id)).setOrigin(0.5, 1).setScale(1 / texelsOf(pe)).setDepth(3.7).setAlpha(live ? 1 : 0.6));
    }
  }

  /**
   * Army markers (director, BV-102): each army is drawn as its battle silhouette (the same figure and idle animation as in battle) standing on a
   * ring (gold: yours, red: others; brighter when selected), with the soldiers and squads counts beside it (BV-90). Until a figure's atlas has
   * loaded, the baked faction shield stands in. Rebuilt only when armies change.
   */
  private drawArmies(): void {
    for (const o of this.armyMarkers) o.destroy(); this.armyMarkers = []; this.drawMinimap();
    const stacks = new Map<string, number>();
    const shown = armiesList(this.game_state).filter((a) => a.faction === this.game_state.faction || this.visibleHex(a)); // other factions' armies only where the player currently sees
    const ready = ensureBattlers(this, shown.map(battlerForArmy), () => { if (this.scene.isActive()) this.drawArmies(); });
    for (const a of shown) {
      const k = `${a.col},${a.row}`, i = stacks.get(k) ?? 0; stacks.set(k, i + 1);
      const color = rosterOf(a.faction)[0]?.color ?? 0x888888, sel = a.id === this.selectedArmy, p = this.markerPos(a, i), mine = a.faction === this.game_state.faction;
      const lab = armyMarkerLabel(a), objs: Phaser.GameObjects.GameObject[] = [];
      const bid = battlerForArmy(a);
      if (ready && this.textures.exists(unitTextureKey(bid))) {
        const ring = bake(this, `army:ring:${mine ? 1 : 0}:${sel ? 1 : 0}`, 44, 18, (g) => {
          g.fillStyle(0x000000, 0.35).fillEllipse(22, 9, 34, 11);
          g.lineStyle(sel ? 3 : 2, mine ? (sel ? 0xffe6a0 : 0xf0d48a) : 0xd05050, sel ? 1 : 0.85).strokeEllipse(22, 9, sel ? 38 : 32, sel ? 14 : 11);
        });
        objs.push(this.add.image(p.x, p.y + 18, ring).setDepth(5.9));
        objs.push(battlerSprite(this, bid, p.x, p.y + 18, artPx(bid), mine ? 1 : -1).setDepth(6));
        objs.push(this.add.text(p.x + 13, p.y - 16, String(lab.soldiers), { fontFamily: UI_FONT, fontSize: '17px', fontStyle: 'bold', color: '#ffffff', stroke: '#0c0a12', strokeThickness: 4 }).setOrigin(0, 0.5).setDepth(7));
        objs.push(this.add.text(p.x + 14, p.y, `${lab.squads}s`, { fontFamily: UI_FONT, fontSize: '12px', color: '#f0d48a', stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0, 0.5).setDepth(7)); // BV-90: big number = SOLDIERS, small = SQUADS
      } else {
        const tex = bake(this, `army:${a.faction}:${sel ? 1 : 0}`, 46, 54, (g) => {
          if (sel) { g.lineStyle(5, 0xf0d48a, 1).strokeCircle(23, 27, 24); }
          g.fillStyle(0x000000, 0.5).fillRoundedRect(8, 10, 32, 38, 7); g.fillStyle(color, 1).fillRoundedRect(7, 7, 32, 38, 7); g.fillStyle(0xffffff, 0.18).fillRoundedRect(9, 9, 28, 12, 5);
          g.lineStyle(3, mine ? 0xf0d48a : 0xb04040, 1).strokeRoundedRect(7, 7, 32, 38, 7);
        });
        objs.push(this.add.image(p.x, p.y, tex).setDepth(6));
        objs.push(this.add.text(p.x, p.y + 1, String(lab.soldiers), { fontFamily: UI_FONT, fontSize: lab.soldiers > 99 ? '17px' : '22px', fontStyle: 'bold', color: '#ffffff', stroke: '#0c0a12', strokeThickness: 4 }).setOrigin(0.5).setDepth(7));
        objs.push(this.add.text(p.x + 15, p.y + 25, `${lab.squads}s`, { fontFamily: UI_FONT, fontSize: '13px', color: '#f0d48a', stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0.5).setDepth(7));
      }
      for (const o of objs) { this.ui.ignore(o); this.worldObjects.push(o); this.armyMarkers.push(o); }
    }
  }

  /** The selected army's movement range, recalculated only when the army, its position, squads or movement change. */
  private drawReach(): void {
    for (const im of this.reachImgs) im.destroy(); this.reachImgs = [];
    const a = this.selectedArmy ? this.game_state.armies[this.selectedArmy] : undefined; if (!a || a.faction !== this.game_state.faction) return;
    const atk = bake(this, 'world:attack', HEX_W + 8, 2 * MAP.hexSize + 8, (g) => { const pts = Array.from({ length: 6 }, (_, i) => { const r = (Math.PI / 180) * (60 * i - 30); return new Phaser.Math.Vector2(HEX_W / 2 + 4 + MAP.hexSize * 0.94 * Math.cos(r), MAP.hexSize + 4 + MAP.hexSize * 0.94 * Math.sin(r)); }); g.fillStyle(0xe05a4a, 0.34).fillPoints(pts, true, true); g.lineStyle(3, 0xff9a8a, 0.95).strokePoints(pts, true, true); });
    for (const h of attackTargets(this.game_state, a)) { if (!this.visibleHex(h)) continue; const p = hexToPixel(h, MAP.hexSize), im = this.add.image(p.x, p.y, atk).setDepth(3); this.ui.ignore(im); this.worldObjects.push(im); this.reachImgs.push(im); } // hostile hexes it can attack this turn
    const tex = bake(this, 'world:reach', HEX_W + 8, 2 * MAP.hexSize + 8, (g) => {
      const pts = Array.from({ length: 6 }, (_, i) => { const r = (Math.PI / 180) * (60 * i - 30); return new Phaser.Math.Vector2(HEX_W / 2 + 4 + MAP.hexSize * 0.94 * Math.cos(r), MAP.hexSize + 4 + MAP.hexSize * 0.94 * Math.sin(r)); });
      g.fillStyle(0x7fd37a, 0.34).fillPoints(pts, true, true); g.lineStyle(3, 0xc8f0a0, 0.9).strokePoints(pts, true, true);
    });
    for (const r of reachable(this.game_state, a).values()) { if (this.fogOf(r.hex) === 'unexplored') continue; const p = hexToPixel(r.hex, MAP.hexSize), im = this.add.image(p.x, p.y, tex).setDepth(3); this.ui.ignore(im); this.worldObjects.push(im); this.reachImgs.push(im); }
  }

  /** The player ends their turn: the engine runs every faction until the player's next turn, the result is saved at once (a stable state), then the turns are played as banners and the day/night fade. */
  endTurn(): void {
    if (this.locked || !isPlayerTurn(this.game_state)) return;
    this.settlementPanel?.destroy(); this.settlementPanel = undefined; this.drawer.close(); this.armyPanel.hide(); this.selectedArmy = undefined; this.armyMsg = '';
    const events = advanceTurn(this.game_state);
    for (const e of events) if (e.message && (e.type === 'aiAction' || e.type === 'aiFailed')) this.report(e.round, FACTIONS[e.faction]?.name ?? e.faction, e.message); this.world = worldFor(this.game_state);
    if (this.game_state.pendingBattle) { void this.autosave().then(() => { if (this.alive) this.briefPending(); }); return; } // an enemy attacked the player: the turns are paused and the player is briefed on the defence
    this.drawFog(); this.drawImprovements(); this.drawArmies(); this.drawReach(); this.drawTerritory(); this.drawCorruption(); this.drawSettlements(); if (this.selected) this.select(this.selected); void this.autosave();
    this.playTurns(events);
  }

  private nightNow = false;
  /** Show the night look (overlay, fog and lit settlement windows) or the day look; the overlay fades over the configured time unless `instant`. */
  private applyNight(on: boolean, instant = false): void {
    const v = SETUP_RULES.visual, dur = instant || this.instantTurns ? 0 : v.transitionMs;
    this.tweens.killTweensOf([this.nightOverlay, this.nightFog]);
    if (dur === 0) { this.nightOverlay.setAlpha(on ? v.nightAlpha : 0); this.nightFog.setAlpha(on ? 0.07 : 0); }
    else { this.tweens.add({ targets: this.nightOverlay, alpha: on ? v.nightAlpha : 0, duration: dur }); this.tweens.add({ targets: this.nightFog, alpha: on ? 0.07 : 0, duration: dur }); }
    if (on !== this.nightNow) { this.nightNow = on; this.night = on; if (this.settleImgs.length) this.drawSettlements(); }
  }

  /** Play the turn sequence: a banner per other faction's turn (the Aswang turn at night), then the player's turn. Always ends unlocked, even if a timer is lost. */
  private playTurns(events: TurnEvent[]): void {
    const steps = events.filter((e) => e.type === 'turnStart'), g = this.game_state, v = SETUP_RULES.visual;
    if (this.instantTurns || !steps.length) { this.applyNight(isNight(g), true); this.afterArmyChange(); this.checkGameOver(); this.maybeShowReport(); this.noteDiplomacy(); return; }
    this.locked = true; this.endBtn.setEnabled(false);
    const done = (): void => { this.playbackTimer?.remove(); this.banner.setVisible(false); this.bannerIcon?.destroy(); this.bannerIcon = undefined; this.locked = false; this.applyNight(isNight(g), true); this.refreshView(); this.checkGameOver(); this.maybeShowReport(); this.noteDiplomacy(); };
    this.playbackTimer = this.time.delayedCall(steps.length * (v.bannerMs + v.transitionMs) + 1500, done); // failsafe: never stuck locked
    let i = 0;
    const next = (): void => {
      const e = steps[i++]; if (!e) { done(); return; }
      const mine = e.faction === g.setup.playerFaction, name = FACTIONS[e.faction]?.name ?? e.faction;
      this.setStatus(e.faction, e.round, e.night, mine); this.report(e.round, mine ? 'Your turn' : `${name}'s turn${e.night ? ' (night)' : ''}`, '');
      this.applyNight(e.night); this.banner.setText(mine ? `Your turn - Round ${e.round}` : `${name.toUpperCase()}${e.faction === 'aswang' ? ' - NIGHT' : ''}`).setColor(e.faction === 'aswang' ? '#c9a0ff' : '#f2e9d0').setVisible(true);
      this.bannerIcon?.destroy(); this.bannerIcon = this.messengerImage(e.faction, 110); this.bannerIcon?.setPosition(this.banner.x - this.banner.width / 2 - 62, this.banner.y).setDepth(20);
      this.time.delayedCall(mine ? v.bannerMs * 0.7 : v.bannerMs, () => (mine ? done() : next()));
    };
    next();
  }

  /** Manual save: writes the current campaign state into this mode's manual slot through the verified, atomic save path. It changes nothing in the game and does not advance the turn. Only while the state is stable (not during AI turns or transitions). */
  async saveGame(): Promise<boolean> {
    if (this.locked || this.saving || !this.game_state) { this.say('Wait for the turn to finish before saving.'); return false; }
    this.saving = true;
    try { await this.saves.manualSave(0, this.game_state.seed, this.game_state, true); this.say(`Game saved (round ${this.game_state.turn}).`); return true; }
    catch { this.say('Save failed. Your game is unchanged; try again.'); return false; }
    finally { this.saving = false; }
  }
  /** The free strip under the top bar for the message slip: between the open drawer (if any) and the right-hand controls. */
  private toastLane(): { left: number; right: number } {
    const { width } = this.scale.gameSize, L = this.layout(width);
    const left = this.drawer.isOpen && this.drawer.side === 'left' ? L.ctxX + HUD.drawerW + HUD.space : L.ctxX;
    const right = this.drawer.isOpen && this.drawer.side === 'right' ? width - HUD.drawerW - HUD.space * 2 : width - HUD.touch - HUD.space * 2;
    return { left, right };
  }
  /** Keep a showing message slip clear of a drawer that opened or closed after it appeared. */
  private placeToast(): void {
    if (!this.toast) return; const { left, right } = this.toastLane(), dx = (left + right) / 2 - this.toastCx; if (Math.abs(dx) < 1) return;
    this.toastCx += dx; for (const o of [this.toast, this.toastIcon, this.toastBg]) if (o) this.tweens.add({ targets: o, x: o.x + dx, duration: HUD.ms, ease: 'Cubic.easeOut' });
  }
  /** A routine message: a slip under the top bar for 2.5 s (with your messenger), kept in Reports and this round's alerts. */
  private say(text: string): void {
    this.toast?.destroy(); this.toastIcon?.destroy(); this.toastIcon = undefined; this.toastBg?.destroy(); this.toastBg = undefined;
    if (this.game_state) this.report(this.game_state.turn, 'Message', text);
    const { left, right } = this.toastLane(), cx = (left + right) / 2; this.toastCx = cx;
    this.toast = this.addUi(this.add.text(cx, HUD.topBarH + 80, text, { fontFamily: UI_FONT, fontSize: '20px', color: HUD.text, stroke: '#0a0910', strokeThickness: 3, backgroundColor: '#0e1120f0', padding: { x: 16, y: 10 }, wordWrap: { width: Math.max(240, right - left - 80) } }).setOrigin(0.5, 0.5).setDepth(HUD.depth.toast));
    this.toastIcon = this.messengerImage(this.game_state?.faction, 56);
    if (this.toastIcon) { this.toast.setX(cx + 30); this.toastIcon.setPosition(this.toast.x - this.toast.width / 2 - 30, this.toast.y).setDepth(HUD.depth.toast); }
    // Painted message scroll (BV-108): the notice is written in ink on parchment between the rollers.
    const sh = Math.max(64, this.toast.height + 8), sw = this.toast.width + (this.toastIcon ? 60 : 0) + 2 * Math.round(sh * 0.36), sk = scrollKey(this, sw, sh);
    if (sk) {
      this.toast.setBackgroundColor('rgba(0,0,0,0)').setColor('#2a1808').setStroke('#f3e2b8', 2);
      this.toastBg = this.addUi(this.add.image(cx, this.toast.y, sk).setDepth(HUD.depth.toast - 0.1));
      if (this.toastIcon) this.toastBg.setX(this.toast.x - 30);
    }
    const t = this.toast, ti = this.toastIcon, tb = this.toastBg;
    // The scroll unrolls, the writing fades in; at the end all of it fades out.
    if (tb) { tb.setScale(0.2, 1); this.tweens.add({ targets: tb, scaleX: 1, duration: 260, ease: 'Back.easeOut' }); }
    for (const o of [t, ti]) if (o) { o.setAlpha(0); this.tweens.add({ targets: o, alpha: 1, delay: tb ? 150 : 0, duration: 180 }); }
    this.time.delayedCall(2300, () => { if (this.toast === t) this.tweens.add({ targets: [t, ti, tb].filter(Boolean), alpha: 0, duration: 200 }); });
    this.time.delayedCall(2500, () => { if (this.toast === t) { t.destroy(); ti?.destroy(); tb?.destroy(); this.toast = undefined; this.toastIcon = undefined; this.toastBg = undefined; } });
  }
  /** A faction's painted messenger portrait (UI camera); undefined if the faction has none or it is not loaded. */
  private messengerImage(faction: string | undefined, size: number): Phaser.GameObjects.Image | undefined {
    const id = faction ? MESSENGER[faction] : undefined; if (!id || !this.textures.exists(textureKey(id))) return undefined;
    const im = this.addUi(this.add.image(0, 0, textureKey(id))); im.setScale(size / im.height); return im;
  }

  /** The game-over screen: once per completed game, with the result kept on the state. Also saves the completed game (autosave and a separate manual slot) so a new game cannot lose it. */
  checkGameOver(): void {
    const g = this.game_state; if (!g?.finalResult || !markGameOverShown(g)) return;
    const { width, height } = this.scale.gameSize, r = g.finalResult, text = GAME_OVER_TEXT[r.reason], win = r.kind === 'victory';
    this.settlementPanel?.destroy(); this.settlementPanel = undefined; this.drawer.close(); this.armyPanel.hide(); this.selectedArmy = undefined;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => { this.overObjs.push(o); return this.addUi(o); };
    add(this.add.rectangle(0, 0, width, height, 0x07050d, 0.9).setOrigin(0, 0).setDepth(60).setInteractive());
    add(this.add.text(width / 2, height * 0.26, text.title, { fontFamily: TITLE_FONT, fontSize: '88px', fontStyle: 'bold', color: win ? '#f0d48a' : '#e08080', stroke: '#140f1c', strokeThickness: 10 }).setOrigin(0.5).setDepth(61));
    add(this.add.text(width / 2, height * 0.42, `${text.message}\nRound ${r.round}`, { fontFamily: UI_FONT, fontSize: '26px', color: UI.text, stroke: '#0c0a12', strokeThickness: 4, align: 'center', wordWrap: { width: width - 200 } }).setOrigin(0.5, 0).setDepth(61));
    add(new Button(this, width / 2 - 200, height * 0.72, 'MAIN MENU', () => this.scene.start('MainMenu'), { width: 360, height: 96, fontSize: 28 }).setDepth(62));
    add(new Button(this, width / 2 + 200, height * 0.72, 'NEW CONQUEST GAME', () => this.scene.start('ConquerSetup'), { width: 360, height: 96, fontSize: 26 }).setDepth(62));
    void this.autosave(); void this.saves.manualSave(1, g.seed, g, true).catch(() => undefined);
    this.refreshView();
  }

  /** Open the building panel of a settlement. Changes autosave. */
  openSettlement(id: string): boolean {
    const may = playerMayManage(this.game_state, id); if (!may.ok) { this.say(may.reasons.join(' ')); return false; } // another faction's settlement is never managed by the player
    this.settlementPanel?.destroy(); if (this.drawer.isOpen) this.drawer.close();
    this.settlementPanel = new SettlementPanel(this, this.game_state, id, (o) => { this.uiObjects.push(o); this.cameras.main.ignore(o); }, () => { this.afterArmyChange(); }, () => { this.settlementPanel = undefined; this.refreshView(); this.renderContext(); }, new URLSearchParams(location.search).has('dev'));
    return true;
  }

  /** Settlement art: one baked image per settlement (tier, faction, detail and day/night pick the texture) and a name label. Rebuilt when a settlement changes; only retextured/rescaled when the zoom crosses a threshold. */
  drawSettlements(): void {
    for (const s of this.settleImgs) { s.img?.destroy(); s.label.destroy(); } this.settleImgs = [];
    this.settleLayer?.destroy(); this.settleLayer = new SettlementLayer(this);
    const zoom = this.cameras.main.zoom, detail = detailFor(zoom);
    for (const s of Object.values(this.game_state.settlements)) {
      const shown = this.shownSettlement(s); if (!shown) continue;
      const p = hexToPixel(s, MAP.hexSize), tier = shown.tier as typeof s.tier;
      let img: Phaser.GameObjects.Image | undefined;
      // Painted village (visual overhaul) where the art exists; the older settlement icon for tiers and factions not painted yet.
      if (hasSettlementArt(shown.faction, tier)) this.settleLayer.add({ faction: shown.faction, tier, x: p.x, y: p.y + 6, seed: Number(s.id.replace(/\D/g, '')) || 0, terrain: this.world.terrain[index(this.world, s)] });
      else img = this.add.image(p.x - 6, p.y - 4, settlementTexture(this, shown.faction, tier, detail, this.night)).setDepth(4).setScale(markerScale(zoom));
      const label = this.add.text(p.x, p.y + 40, shown.name, { fontFamily: UI_FONT, fontSize: '15px', fontStyle: 'bold', color: UI.text, stroke: '#0c0a12', strokeThickness: 4 }).setOrigin(0.5, 0).setDepth(4).setVisible(labelsVisible(zoom));
      for (const o of img ? [img, label] : [label]) { this.ui.ignore(o); this.worldObjects.push(o); }
      this.settleImgs.push({ id: s.id, img, label });
    }
    for (const o of this.settleLayer.objects) { this.ui.ignore(o); this.worldObjects.push(o); }
    this.settleView = { detail, zoom };
  }

  private labelZoom = 0;
  /**
   * Region names: shown once their label hex is explored, kept a readable size on screen (they grow as the map zooms out, never below their own
   * size), and a name that would overlap a bigger region's name is left out at that zoom (regions come largest first).
   */
  private layoutRegionLabels(): void {
    const zoom = this.cameras.main.zoom, sc = Math.min(3, Math.max(1, 0.85 / zoom)), placed: Phaser.Geom.Rectangle[] = [];
    this.labelZoom = zoom;
    for (const l of this.regionLabels) {
      l.text.setScale(sc);
      if (!l.known) { l.text.setVisible(false); continue; }
      const b = l.text.getBounds(), pad = 6 * sc; b.setTo(b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2);
      const free = !placed.some((p) => Phaser.Geom.Intersects.RectangleToRectangle(p, b));
      l.text.setVisible(free); if (free) placed.push(b);
    }
  }

  /** On a zoom change: swap to the near or far texture, rescale markers and show or hide labels. No objects are created unless the detail level changes. */
  private updateSettlementZoom(): void {
    const zoom = this.cameras.main.zoom;
    if (zoom !== this.labelZoom) this.layoutRegionLabels(); if (zoom === this.settleView.zoom || !this.settleImgs.length) return;
    const detail = detailFor(zoom), sc = markerScale(zoom);
    for (const e of this.settleImgs) {
      const live = this.game_state.settlements[e.id], s = live && this.shownSettlement(live); if (!live || !s) continue;
      if (e.img && detail !== this.settleView.detail) e.img.setTexture(settlementTexture(this, s.faction, s.tier as typeof live.tier, detail, this.night));
      e.img?.setScale(sc); e.label.setVisible(labelsVisible(zoom));
    }
    this.settleView = { detail, zoom };
  }

  /** Day/night look of the settlements (visual only). */
  setNight(on: boolean): void { this.night = on; this.drawSettlements(); }

  /** Inspect a hex: the cursor moves to it and the context panel describes it. */
  select(h: { col: number; row: number }): void {
    this.selected = h; const p = hexToPixel(h, MAP.hexSize);
    this.cursor?.setPosition(p.x - HEX_W / 2 - 8, p.y - MAP.hexSize - 8).setVisible(true);
    this.renderContext();
  }

  /** (D + E) The one context panel: the selected army if any, else the selected hex (with its settlement, territory, Portal), and its valid actions. */
  private renderContext(): void {
    if (!this.ctx || !this.game_state) return;
    const spec = this.armyPanel?.contextSpec() ?? (this.selected ? this.hexSpec(this.selected) : undefined);
    this.ctx.render(spec);
    const of = (g: string): (Button | IconButton)[] => this.ctx.buttons.filter((b) => b.group === g).map((b) => b.btn);
    this.territoryBtns = of('territory') as Button[]; this.recoverBtns = of('recover') as Button[];
    if (this.armyPanel) this.armyPanel.btns = of('army');
  }

  private hexSpec(h: { col: number; row: number }): CtxSpec {
    const g = this.game_state, i = index(this.world, h), t = MAP.terrains[this.world.terrain[i]!], fog = this.fogOf(h), key = `hex:${i}`, region = this.regionAt.get(i);
    const place = `Hex (${h.col}, ${h.row})   elevation ${this.world.elevation[i]}`;
    // The card's picture: the settlement, the Portal or the land itself (BV-117).
    const land = `card_terrain_${this.world.terrain[i]}`, town = (f: string): string => (f === 'aswang' ? 'card_portal' : `card_settlement_${artFaction(f)}`);
    if (fog !== 'visible') { // nothing current is known about this hex: no owner, armies, corruption, improvement or territory (no leaks)
      const mem = fog === 'explored' ? g.fogMemory?.[i] : undefined;
      if (fog === 'unexplored') return { key, title: 'Unexplored land', subtitle: `Hex (${h.col}, ${h.row})`, lines: ['Nothing is known about this hex.'], actions: [] };
      return { key, title: mem ? mem.name : t.name, chip: mem ? factionColor(mem.faction) : undefined, crest: mem?.faction, portrait: mem ? town(mem.faction) : land, subtitle: 'Explored - not in sight now', lines: [mem ? `Last seen: ${mem.name} (${FACTIONS[mem.faction]?.name ?? mem.faction})` : `${t.name}${region ? ` - ${region}` : ''}. Current information unavailable.`], details: [place], actions: [] };
    }
    const actions: CtxAction[] = [], lines: string[] = [], details: string[] = [place];
    const st = Object.values(g.settlements).find((s) => s.col === h.col && s.row === h.row), shown = st ? this.shownSettlement(st) : undefined;
    const owner = territoryOwner(g, i), im = g.improvements?.[i], cor = g.corruption?.[i]?.level, portal = (g.portals ?? []).find((q) => q.col === h.col && q.row === h.row && this.portalShown(q.id, q) !== undefined);
    let title = `${t.name}${region ? ` - ${region}` : ''}`, subtitle = owner ? `Territory of ${owner.name} (${FACTIONS[owner.faction]?.name ?? owner.faction})` : 'Unclaimed land', chip: number | undefined, crest: string | undefined;
    if (st && shown) {
      const mine = st.faction === g.faction, occ = g.occupations?.[st.id];
      title = shown.name; chip = factionColor(shown.faction); crest = shown.faction; subtitle = `${tierDef(shown.tier as typeof st.tier).name} - ${FACTIONS[shown.faction]?.name ?? shown.faction}${mine ? '' : '  -  not yours'}`;
      if (mine) lines.push(`Population ${st.population}/${populationCapacity(st)}    Projects ${st.projects.length}    Squads waiting ${(st.garrison ?? []).length}`);
      if (occ) lines.push(`OCCUPIED by ${FACTIONS[occ.faction]?.name ?? occ.faction}: ${occ.turns} of 3 turns`);
      details.push(`${t.name}${region ? ` - ${region}` : ''}`);
      if (mine && isPlayerTurn(g) && !this.locked) { actions.push({ label: 'MANAGE', icon: 'manage', fn: () => { this.openSettlement(st.id); } }); actions.push({ label: 'RECRUIT', icon: 'recruit', fn: () => { if (this.openSettlement(st.id)) this.settlementPanel?.setMode('recruit'); } }); }
    }
    if (portal) {
      const st2 = this.portalShown(portal.id, portal)!, live = this.visibleHex(portal); title = `Aswang Portal (${portal.id.replace('portal-', 'No. ')})`; subtitle = `${st2 === 'active' ? 'ACTIVE' : 'DESTROYED'}${live ? '' : ' - as last seen'}`;
      lines.push(st2 === 'active' ? `Health ${live ? `${portalHealth(portal)}/${portalMaxHp()}` : 'unknown (not in view)'} (damage from failed assaults stays).  Raises one Aswang horde each Aswang turn and spreads corruption.` : 'Destroyed: it raises no more hordes and spreads no more corruption.');
    }
    if (cor) lines.push(`Corruption: ${cor}${im ? ' - the improvement here produces nothing' : ''}`);
    if (im) lines.push(`Improvement: ${improvementDef(im.id).name} L${im.level}${im.build ? ` (building to L${im.build.toLevel}, ${im.build.turnsLeft} turns left)` : ''}${improvementActive(g, i) ? '' : ' - INACTIVE'}`);
    const dm = depositMarker(g, i, g.faction, fog); if (dm) lines.push(`Iron deposit: ${dm.state === 'open' ? 'can be developed (Iron Diggings)' : dm.state === 'known' ? 'remembered, not in view' : `not available yet - ${dm.reasons.join(' ')}`}`);
    const armies = (this.world.armies[i] ?? []).length;
    details.push(`Armies here: ${armies}   Resource: ${this.world.resource[i] ?? 'none'}   Objective: ${this.world.objective[i] ?? 'none'}`, `Exploration: ${fogActive(g) ? 'visible' : 'fog of war off'}${owner ? `   Territory ring ${ringOf(g, i)}` : ''}`);
    const why = this.territoryActions(i, actions); if (why && !lines.some((l) => l.includes(why))) lines.push(why);
    const rec = this.recoverActions(i, actions); if (rec) details.push(rec);
    if (!lines.length) lines.push(owner ? 'No improvement on this hex.' : 'Open land.');
    const portrait = portal ? 'card_portal' : st && shown ? town(shown.faction) : land;
    return { key, title, subtitle, chip, crest, lines, details, actions, portrait };
  }

  /** Test hook: hexes the selected hex can reach in N steps (movement range display comes with the armies). */
  rangeFrom(n: number): number { return this.selected ? hexesWithin(this.world, this.selected, n).length : 0; }
  static readonly terrainCount = TERRAIN_IDS.length;
}
void TITLE_FONT;
