import Phaser from 'phaser';
import { hexToPixel, pixelToHex } from '../sim/campaign/hex';
import { hexesWithin, index, inBounds, MAP, TERRAIN_IDS, type World } from '../sim/campaign/world';
import { HEX_W, WORLD_H, WORLD_W } from '../render/WorldRenderer';
import { TERRAIN_ASSETS, TerrainLayer } from '../render/campaign/TerrainLayer';
import { hasSettlementArt, SETTLEMENT_ASSETS, SettlementLayer } from '../render/campaign/SettlementLayer';
import { assetEntry, isDelivered, partFrame, preloadArt, texelsOf, textureKey } from '../render/campaign/assetRegistry';
import { regionsOf } from '../render/campaign/regionNames';
import { bake } from '../ui/bake';
import { Button } from '../ui/Button';
import { TITLE_FONT, UI, UI_FONT } from '../ui/theme';
import { SettlementPanel } from '../ui/SettlementPanel';
import { IndexedDbSaveStorage } from '../platform/IndexedDbSaveStorage';
import { SaveManager } from '../platform/SaveManager';
import { advanceTurn } from '../sim/campaign/turns';
import { activeFaction, isNight, isPlayerTurn, resumeTurns, type TurnEvent } from '../sim/campaign/turnManager';
import { SETUP_RULES } from '../sim/campaign/gameSetup';
import { GAME_OVER_TEXT, markGameOverShown } from '../sim/campaign/gameOver';
import { FACTIONS } from '../sim/battle/defs';
import { createOverworld, migrateOverworld, worldFor, type OverworldState } from '../sim/campaign/state';
import { factionStock } from '../sim/campaign/inventory';
import { activePortals } from '../sim/campaign/corruption';
import { MESSENGER } from '../render/gameArt';
import { settlementTexture } from '../render/SettlementArt';
import { detailFor, labelsVisible, markerScale } from '../render/settlementVisual';
import { playerMayManage, populationCapacity } from '../sim/campaign/buildings';
import { applyBattleResult, attackTargets, battleSetupFor, startBattle } from '../sim/campaign/battles';
import { armiesAt, armiesList, armyMarkerLabel, moveArmy, reachable } from '../sim/campaign/armies';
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
  /** Campaign Mode keeps the original save slots; Conquer Mode has its own, so neither can overwrite the other. */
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
  private bannerIcon?: Phaser.GameObjects.Image;
  private overObjs: Phaser.GameObjects.GameObject[] = [];
  private saving = false;
  private playbackTimer?: Phaser.Time.TimerEvent;
  selected?: { col: number; row: number };
  private terrainView!: TerrainLayer;
  private settleLayer?: SettlementLayer;
  private resRow: { icon: Phaser.GameObjects.Image; text: Phaser.GameObjects.Text }[] = [];
  /** Names of the land's regions (made up from the world seed), each shown once its label hex has been explored. */
  regionLabels: { at: { col: number; row: number }; text: Phaser.GameObjects.Text; known: boolean }[] = [];
  private ui!: Phaser.Cameras.Scene2D.Camera;
  private worldObjects: Phaser.GameObjects.GameObject[] = [];
  /** Fog of war: the player's current vision and one overlay image per hex (created once, retextured on change). */
  private fogVis = new Set<number>(); private fogImgs: Phaser.GameObjects.Image[] = [];
  private uiObjects: Phaser.GameObjects.GameObject[] = [];
  private cursor?: Phaser.GameObjects.Image;
  private topBar!: Phaser.GameObjects.Text;
  private panel!: Phaser.GameObjects.Text;
  private drag?: { x: number; y: number; moved: boolean };
  private pinch?: { dist: number; zoom: number };
  btns: Button[] = [];

  constructor() { super('World'); }

  private alive = false;
  /** A finished battle handed back by the battle scene. */
  private incoming?: { id: string; field: import('../sim/field/types').FieldState };
  init(data?: { overworldResult?: { id: string; field: import('../sim/field/types').FieldState } }): void { this.incoming = data?.overworldResult; }
  /** The painted terrain and village art (visual overhaul). */
  preload(): void { preloadArt(this, [...TERRAIN_ASSETS, ...SETTLEMENT_ASSETS]); }

  create(): void {
    // Phaser reuses this scene object when it is started again: forget everything of the previous run (its display objects are already destroyed).
    this.worldObjects = []; this.recoverBtns = []; this.uiObjects = []; this.settleImgs = []; this.settleView = { detail: '', zoom: 0 }; this.armyMarkers = []; this.regionLabels = []; this.labelZoom = 0; this.reachImgs = []; this.corruptImgs = []; this.improvImgs = []; this.terrImgs = []; this.fogImgs = []; this.fogVis = new Set(); this.territoryBtns = []; this.btns = [];
    this.selectedArmy = undefined; this.selected = undefined; this.armyMsg = ''; this.locked = false; this.nightNow = false; this.settlementPanel = undefined; this.drag = undefined; this.pinch = undefined; this.playbackTimer = undefined;
    this.alive = true; this.events.once('shutdown', () => { this.alive = false; this.world = undefined as unknown as World; this.game_state = undefined as unknown as OverworldState; }); void this.start(); }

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
    const pb = st.pendingBattle; let wroteBack = false;
    if (pb) {
      if (this.incoming && this.incoming.id === pb.id) { wroteBack = applyBattleResult(st, pb, this.incoming.field).applied; this.incoming = undefined; }
      else { this.scene.start('Field', { setup: battleSetupFor(st, pb), overworld: { id: pb.id } }); return; } // a saved game that was left in the middle of a battle resumes it
    }
    const pending = isPlayerTurn(st) ? [] : resumeTurns(st); // a save made between turns or during an AI turn is completed once, repeating nothing
    this.build(); if (pending.length || wroteBack || this.registry.get('newGame')) void this.autosave(); this.registry.set('newGame', false); this.applyNight(isNight(st), true); this.checkGameOver();
  }

  private async autosave(): Promise<void> { try { await this.saves.autosave(this.game_state.seed, this.game_state); } catch { /* the next action saves again */ } }

  private build(): void {
    const { width, height } = this.scale.gameSize;
    this.world = worldFor(this.game_state);
    const cam = this.cameras.main;
    cam.setBackgroundColor(0x1a2430);
    cam.setBounds(-120, -120, WORLD_W + 240, WORLD_H + 240);
    // Visual overhaul (director: bring the painted world into the game): painted terrain, baked lazily around the view. No trees on settlement hexes.
    const clear = new Set(Object.values(this.game_state.settlements).map((s) => `${s.col},${s.row}`));
    this.terrainView = new TerrainLayer(this, this.world, { col0: 0, row0: 0, cols: this.world.cols, rows: this.world.rows }, clear);
    this.terrainView.onNew = (img) => { this.worldObjects.push(img); this.ui?.ignore(img); };
    this.regionLabels = regionsOf(this.world).map((r) => {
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
      onChange: () => { this.afterArmyChange(); },
      onDeselect: () => this.selectArmy(undefined), onSelect: (id) => this.selectArmy(id), onNext: () => this.nextArmy(),
      onSettlement: (id) => this.openSettlement(id),
      settlementAt: (a) => Object.values(this.game_state.settlements).find((s) => s.col === a.col && s.row === a.row)?.id,
      isPlayer: (a) => a.faction === this.game_state.faction, message: () => this.armyMsg,
    });
    this.drawFog(); this.drawImprovements(); this.drawTerritory(); this.drawCorruption(); this.drawSettlements(); this.drawArmies();
    this.select({ col: first.col, row: first.row });
    this.input.on('pointerdown', this.down, this); this.input.on('pointermove', this.move, this); this.input.on('pointerup', this.up, this);
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.zoomTo(cam.zoom * (dy > 0 ? 0.9 : 1.1)));
    this.scale.on('resize', this.onResize, this); this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));
    this.refreshView();
  }

  private addUi<T extends Phaser.GameObjects.GameObject>(o: T): T { this.uiObjects.push(o); this.cameras.main.ignore(o); return o; }

  private buildInterface(width: number, height: number): void {
    const bar = this.addUi(this.add.rectangle(0, 0, width, 54, 0x0b0816, 0.82).setOrigin(0, 0).setDepth(10));
    this.topBar = this.addUi(this.add.text(18, 14, '', { fontFamily: UI_FONT, fontSize: '22px', fontStyle: 'bold', color: UI.text, stroke: '#0c0a12', strokeThickness: 4 }).setDepth(11));
    // Painted resource icons (icon_resources) with their amounts; the plain text line above stays as the fallback when the icons are not loaded.
    this.resRow = [];
    if (partFrame(this, 'icon_resources', 'gold')) {
      this.topBar.setVisible(false);
      for (const r of ['gold', 'food', 'lumber', 'iron', 'population']) {
        const icon = this.addUi(this.add.image(0, 27, textureKey('icon_resources'), partFrame(this, 'icon_resources', r)).setDepth(11));
        icon.setScale(34 / icon.height);
        const text = this.addUi(this.add.text(0, 27, '', { fontFamily: UI_FONT, fontSize: '22px', fontStyle: 'bold', color: UI.text, stroke: '#0c0a12', strokeThickness: 4 }).setOrigin(0, 0.5).setDepth(11));
        this.resRow.push({ icon, text });
      }
    }
    this.panel = this.addUi(this.add.text(18, height - 196, '', { fontFamily: UI_FONT, fontSize: '19px', color: UI.text, stroke: '#0c0a12', strokeThickness: 4, lineSpacing: 4, backgroundColor: '#0b0816cc', padding: { x: 12, y: 8 } }).setDepth(11));
    const back = this.addUi(new Button(this, width - 110, height - 56, 'MENU', () => this.scene.start('MainMenu'), { width: 180, fontSize: 26 }).setDepth(12));
    const zin = this.addUi(new Button(this, width - 60, 130, '+', () => this.zoomTo(this.cameras.main.zoom * 1.25), { width: 96, fontSize: 40 }).setDepth(12));
    const zout = this.addUi(new Button(this, width - 60, 238, '−', () => this.zoomTo(this.cameras.main.zoom / 1.25), { width: 96, fontSize: 40 }).setDepth(12));
    this.turnInfo = this.addUi(this.add.text(width - 18, 15, '', { fontFamily: UI_FONT, fontSize: '19px', fontStyle: 'bold', color: UI.goldText, stroke: '#0c0a12', strokeThickness: 4 }).setOrigin(1, 0).setDepth(11));
    this.nightOverlay = this.addUi(this.add.rectangle(0, 0, width, height, parseInt(SETUP_RULES.visual.nightOverlay.slice(1), 16), 1).setOrigin(0, 0).setDepth(9).setBlendMode(Phaser.BlendModes.MULTIPLY).setAlpha(0));
    this.nightFog = this.addUi(this.add.rectangle(0, 0, width, height, 0xb8c8ff, 1).setOrigin(0, 0).setDepth(9).setAlpha(0));
    this.banner = this.addUi(this.add.text(width / 2, height / 2 - 40, '', { fontFamily: TITLE_FONT, fontSize: '54px', fontStyle: 'bold', color: '#f2e9d0', stroke: '#0c0a12', strokeThickness: 8, backgroundColor: '#0b0816cc', padding: { x: 28, y: 14 } }).setOrigin(0.5).setDepth(20).setVisible(false));
    const end = this.addUi(new Button(this, width - 110, height - 120, 'END TURN', () => this.endTurn(), { width: 180, fontSize: 24 }).setDepth(12));
    const save = this.addUi(new Button(this, width - 295, height - 56, 'SAVE', () => { void this.saveGame(); }, { width: 170, fontSize: 24 }).setDepth(12));
    this.btns = [back, zin, zout, end, save]; this.endBtn = end; void bar;
    this.cursor = this.add.image(0, 0, bake(this, 'world:cursor', HEX_W + 16, 2 * MAP.hexSize + 16, (g) => {
      const pts = Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 180) * (60 * i - 30); return new Phaser.Math.Vector2(HEX_W / 2 + 8 + MAP.hexSize * Math.cos(a), MAP.hexSize + 8 + MAP.hexSize * Math.sin(a)); });
      g.lineStyle(5, 0xf0d48a, 1).strokePoints(pts, true, true); g.lineStyle(2, 0x140f1c, 0.7).strokePoints(pts.map((p) => new Phaser.Math.Vector2(HEX_W / 2 + 8 + (p.x - HEX_W / 2 - 8) * 0.92, MAP.hexSize + 8 + (p.y - MAP.hexSize - 8) * 0.92)), true, true);
    })).setOrigin(0, 0).setDepth(5).setVisible(false);
    this.worldObjects.push(this.cursor); this.ui.ignore(this.cursor);
  }

  private onResize(): void { const { width, height } = this.scale.gameSize; this.ui.setSize(width, height); this.cameras.main.setSize(width, height); this.refreshView(); }

  /** Draw whatever part of the world the camera now sees. */
  private refreshView(): void {
    const cam = this.cameras.main, hw = cam.width / 2 / cam.zoom, hh = cam.height / 2 / cam.zoom, mx = cam.scrollX + cam.width / 2, my = cam.scrollY + cam.height / 2; // the view from the scroll and zoom (worldView lags a frame)
    this.updateSettlementZoom();
    this.terrainView.show(mx - hw - 60, my - hh - 60, mx + hw + 60, my + hh + 60);
    const g = this.game_state, f = g.faction, pop = Object.values(g.settlements).filter((s) => s.faction === f);
    const af = activeFaction(g), mine = af === g.setup.playerFaction, name = FACTIONS[af]?.name ?? af;
    this.turnInfo.setText(g.finalResult ? `GAME OVER  |  ${g.finalResult.kind === 'victory' ? 'VICTORY' : 'DEFEAT'}  |  Round ${g.finalResult.round}` : `Round ${g.turn}  |  ${name} (${mine ? 'you' : 'AI'})  |  ${isNight(g) ? 'Night' : 'Day'}`).setColor(g.finalResult ? (g.finalResult.kind === 'victory' ? '#9ee08a' : '#f08a8a') : af === 'aswang' ? '#c9a0ff' : UI.goldText);
    this.endBtn.setEnabled(!this.locked && isPlayerTurn(g));
    this.topBar.setText(`Gold ${factionStock(g, f, 'gold')}  Food ${factionStock(g, f, 'food')}  Lumber ${factionStock(g, f, 'lumber')}  Iron ${factionStock(g, f, 'iron')}  Pop ${pop.reduce((n, s) => n + s.population, 0)}/${pop.reduce((n, s) => n + populationCapacity(s), 0)}`);
    const amounts = [factionStock(g, f, 'gold'), factionStock(g, f, 'food'), factionStock(g, f, 'lumber'), factionStock(g, f, 'iron'), `${pop.reduce((n, s) => n + s.population, 0)}/${pop.reduce((n, s) => n + populationCapacity(s), 0)}`];
    let rx = 18;
    this.resRow.forEach((e, i) => { e.icon.setX(rx + e.icon.displayWidth / 2); rx += e.icon.displayWidth + 5; e.text.setText(String(amounts[i])).setX(rx); rx += e.text.width + 18; });
  }

  zoomTo(z: number, around?: { x: number; y: number }): void {
    const cam = this.cameras.main, nz = Phaser.Math.Clamp(z, MAP.zoom.min, MAP.zoom.max);
    const p = around ?? { x: cam.width / 2, y: cam.height / 2 }, before = cam.getWorldPoint(p.x, p.y);
    cam.setZoom(nz); const after = cam.getWorldPoint(p.x, p.y);
    cam.scrollX += before.x - after.x; cam.scrollY += before.y - after.y; this.refreshView();
  }

  private down(p: Phaser.Input.Pointer): void {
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
      const r = startBattle(this.game_state, sel.id, h);
      if (r.ok) { void this.autosave(); this.scene.start('Field', { setup: battleSetupFor(this.game_state, r.request), overworld: { id: r.request.id } }); return; }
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
    this.selectedArmy = id; this.armyMsg = ''; this.drawArmies(); this.drawReach(); this.armyPanel.show(id); this.panel.setVisible(!id);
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

  /** The selected hex's territory text and its single build / upgrade button (only on the player's own territory, on the player's turn). */
  private territoryInfo(i: number): string {
    const st = this.game_state, owner = territoryOwner(st, i);
    const dm = depositMarker(st, i, st.faction, this.fogOf({ col: i % this.world.cols, row: Math.floor(i / this.world.cols) })), dep = dm ? `\nIron deposit: ${dm.state === 'open' ? 'can be developed (Iron Diggings)' : dm.state === 'known' ? 'remembered, not in view' : `not available to you yet - ${dm.reasons.join(' ')}`}` : '';
    if (!owner) return `Territory: none${dep}`;
    const here = Object.values(st.settlements).find((s) => s.col + s.row * this.world.cols === i), occ = here ? st.occupations?.[here.id] : undefined;
    const occupied = occ ? `   OCCUPIED by ${FACTIONS[occ.faction]?.name ?? occ.faction}: ${occ.turns} of 3 turns` : '';
    const im = st.improvements?.[i], ring = ringOf(st, i);
    return `Territory: ${owner.name} (${FACTIONS[owner.faction]?.name ?? owner.faction}), ring ${ring}${occupied}   Improvement: ${im ? `${improvementDef(im.id).name} L${im.level}${im.build ? ` (building to L${im.build.toLevel}, ${im.build.turnsLeft} turns left)` : ''}${improvementActive(st, i) ? '' : ` - INACTIVE (${st.corruption?.[i]?.level ?? 'corrupted'} hex, produces nothing)`}` : 'none'}` + dep;
  }
  /** Recovery of legacy improvements a save migration could not place: one PLACE button per matching unplaced record that can go on the selected hex. */
  private refreshRecoverButtons(i: number): string {
    for (const b of this.recoverBtns) b.destroy(); this.recoverBtns = []; const st = this.game_state, owner = territoryOwner(st, i);
    if (!owner || owner.faction !== st.faction) return '';
    const list = unplacedOf(st, owner.id); if (!list.length) return '';
    const { height } = this.scale.gameSize; let y = height - 276;
    list.forEach((u) => {
      if (!canPlaceUnplaced(st, u.id, i, st.faction).ok || !isPlayerTurn(st) || this.selectedArmy || this.locked) return;
      const def = improvementDef(u.kind); this.recoverBtns.push(this.addUi(new Button(this, 18 + 180, y, `PLACE ${def.name.toUpperCase()} L${u.level} (RECOVERED)`, () => { if (placeUnplaced(st, u.id, i, st.faction).ok) { this.drawImprovements(); this.drawTerritory(); this.refreshView(); this.select(this.selected!); void this.autosave(); } }, { width: 360, fontSize: 20 }).setDepth(12))); y -= 50;
    });
    return `\nUnplaced (recovered) improvements of ${owner.name}: ${list.map((u) => `${improvementDef(u.kind).name} L${u.level}${u.build ? ` (work to L${u.build.toLevel} kept)` : ''}`).join(', ')} - they produce nothing until placed on an eligible hex of this settlement's territory.`;
  }
  private refreshTerritoryButton(i: number): string {
    for (const b of this.territoryBtns) b.destroy(); this.territoryBtns = []; const st = this.game_state, owner = territoryOwner(st, i);
    if (!owner || owner.faction !== st.faction || !isPlayerTurn(st) || this.selectedArmy || this.locked) return '';
    if (Object.values(st.settlements).some((s) => s.col + s.row * this.world.cols === i)) return '';
    const im = st.improvements?.[i], cost = (c: Record<string, number | undefined>): string => Object.entries(c).map(([r, n]) => `${n} ${r}`).join(', ');
    // an existing improvement offers its upgrade; an empty hex offers every improvement this faction may build there (e.g. Rice Terraces and a Gold Mine on Mountains)
    const options = im ? [improvementDef(im.id)] : IMPROVEMENTS.filter((d) => availableTo(d, st.faction) && eligibleTerrain(st, d, i));
    const { height } = this.scale.gameSize; let y = height - 226, why = '';
    for (const def of options) {
      const upgrade = !!im, check = upgrade ? canUpgradeImprovement(st, i, st.faction) : canBuildImprovement(st, i, def.id, st.faction), next = def.levels[upgrade ? im!.level : 0]!;
      if (upgrade && (im!.build || im!.level >= def.levels.length)) continue;
      const btn = this.addUi(new Button(this, 18 + 180, y, `${upgrade ? 'UPGRADE' : 'BUILD'} ${def.name.toUpperCase()} (${cost(next.cost as Record<string, number>)})`, () => {
        const r = upgrade ? upgradeImprovement(st, i, st.faction) : buildImprovement(st, i, def.id, st.faction);
        if (r.ok) { this.drawImprovements(); this.drawTerritory(); this.refreshView(); this.select(this.selected!); void this.autosave(); }
      }, { width: 360, fontSize: 20 }).setDepth(12)); btn.setEnabled(check.ok); this.territoryBtns.push(btn); y -= 50;
      if (!check.ok) why += `\n${check.reasons.join(' ')}`;
    }
    return why;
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
    // Active Portals (painted portal_active art with a pulsing glow), only where the player can see them.
    const pe = assetEntry('portal_active');
    if (isDelivered(pe) && this.textures.exists(textureKey(pe.id))) for (const portal of activePortals(this.game_state)) {
      if (!this.visibleHex(portal)) continue;
      const p = hexToPixel(portal, MAP.hexSize), keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => { this.ui.ignore(o); this.worldObjects.push(o); this.corruptImgs.push(o); return o; };
      const glow = keep(this.add.ellipse(p.x, p.y - 22, 96, 72, 0xc04fb5, 0.2).setDepth(3.6).setBlendMode(Phaser.BlendModes.ADD));
      this.tweens.add({ targets: glow, alpha: 0.4, scaleX: 1.12, scaleY: 1.12, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      keep(this.add.image(p.x, p.y + 8, textureKey(pe.id)).setOrigin(0.5, 1).setScale(1 / texelsOf(pe)).setDepth(3.7));
    }
  }

  /**
   * Army markers (director, BV-102): each army is drawn as its battle silhouette (the same figure and idle animation as in battle) standing on a
   * ring (gold: yours, red: others; brighter when selected), with the soldiers and squads counts beside it (BV-90). Until a figure's atlas has
   * loaded, the baked faction shield stands in. Rebuilt only when armies change.
   */
  private drawArmies(): void {
    for (const o of this.armyMarkers) o.destroy(); this.armyMarkers = [];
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
    this.settlementPanel?.destroy(); this.settlementPanel = undefined; this.armyPanel.hide(); this.selectedArmy = undefined; this.armyMsg = '';
    const events = advanceTurn(this.game_state); this.world = worldFor(this.game_state);
    const pb = this.game_state.pendingBattle; if (pb) { void this.autosave().then(() => { if (this.alive) this.scene.start('Field', { setup: battleSetupFor(this.game_state, pb), overworld: { id: pb.id } }); }); return; } // an enemy attacked the player: the player fights the defence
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
    if (this.instantTurns || !steps.length) { this.applyNight(isNight(g), true); this.afterArmyChange(); this.checkGameOver(); return; }
    this.locked = true; this.endBtn.setEnabled(false);
    const done = (): void => { this.playbackTimer?.remove(); this.banner.setVisible(false); this.bannerIcon?.destroy(); this.bannerIcon = undefined; this.locked = false; this.applyNight(isNight(g), true); this.refreshView(); this.checkGameOver(); };
    this.playbackTimer = this.time.delayedCall(steps.length * (v.bannerMs + v.transitionMs) + 1500, done); // failsafe: never stuck locked
    let i = 0;
    const next = (): void => {
      const e = steps[i++]; if (!e) { done(); return; }
      const mine = e.faction === g.setup.playerFaction, name = FACTIONS[e.faction]?.name ?? e.faction;
      this.turnInfo.setText(`Round ${e.round}  |  ${name} (${mine ? 'you' : 'AI'})  |  ${e.night ? 'Night' : 'Day'}`).setColor(e.faction === 'aswang' ? '#c9a0ff' : UI.goldText);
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
  private say(text: string): void {
    const { width, height } = this.scale.gameSize; this.toast?.destroy(); this.toastIcon?.destroy(); this.toastIcon = undefined;
    this.toast = this.addUi(this.add.text(width / 2, height - 150, text, { fontFamily: UI_FONT, fontSize: '22px', color: UI.text, stroke: '#0c0a12', strokeThickness: 4, backgroundColor: '#0b0816dd', padding: { x: 14, y: 8 } }).setOrigin(0.5).setDepth(30));
    // The player's messenger delivers the message (painted portrait beside the toast).
    this.toastIcon = this.messengerImage(this.game_state?.faction, 64);
    if (this.toastIcon) { this.toast.setX(width / 2 + 34); this.toastIcon.setPosition(this.toast.x - this.toast.width / 2 - 36, this.toast.y).setDepth(30); }
    const t = this.toast, ti = this.toastIcon;
    this.time.delayedCall(2500, () => { if (this.toast === t) { t.destroy(); ti?.destroy(); this.toast = undefined; this.toastIcon = undefined; } });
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
    this.settlementPanel?.destroy(); this.settlementPanel = undefined; this.armyPanel.hide(); this.selectedArmy = undefined;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => { this.overObjs.push(o); return this.addUi(o); };
    add(this.add.rectangle(0, 0, width, height, 0x07050d, 0.9).setOrigin(0, 0).setDepth(60).setInteractive());
    add(this.add.text(width / 2, height * 0.26, text.title, { fontFamily: TITLE_FONT, fontSize: '88px', fontStyle: 'bold', color: win ? '#f0d48a' : '#e08080', stroke: '#140f1c', strokeThickness: 10 }).setOrigin(0.5).setDepth(61));
    add(this.add.text(width / 2, height * 0.42, `${text.message}\nRound ${r.round}`, { fontFamily: UI_FONT, fontSize: '26px', color: UI.text, stroke: '#0c0a12', strokeThickness: 4, align: 'center', wordWrap: { width: width - 200 } }).setOrigin(0.5, 0).setDepth(61));
    add(new Button(this, width / 2 - 200, height * 0.72, 'MAIN MENU', () => this.scene.start('MainMenu'), { width: 360, height: 96, fontSize: 28 }).setDepth(62));
    add(new Button(this, width / 2 + 200, height * 0.72, 'NEW CONQUER GAME', () => this.scene.start('ConquerSetup'), { width: 360, height: 96, fontSize: 26 }).setDepth(62));
    void this.autosave(); void this.saves.manualSave(1, g.seed, g, true).catch(() => undefined);
    this.refreshView();
  }

  /** Open the building panel of a settlement. Changes autosave. */
  openSettlement(id: string): boolean {
    const may = playerMayManage(this.game_state, id); if (!may.ok) { this.say(may.reasons.join(' ')); return false; } // another faction's settlement is never managed by the player
    this.settlementPanel?.destroy();
    this.settlementPanel = new SettlementPanel(this, this.game_state, id, (o) => { this.uiObjects.push(o); this.cameras.main.ignore(o); }, () => { this.afterArmyChange(); }, () => { this.settlementPanel = undefined; this.refreshView(); }, new URLSearchParams(location.search).has('dev'));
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

  /** Inspect a hex: the cursor moves to it and the panel describes it. */
  select(h: { col: number; row: number }): void {
    this.selected = h; const p = hexToPixel(h, MAP.hexSize);
    this.cursor?.setPosition(p.x - HEX_W / 2 - 8, p.y - MAP.hexSize - 8).setVisible(true);
    const i = index(this.world, h), t = MAP.terrains[this.world.terrain[i]!], fog = this.fogOf(h);
    if (fog !== 'visible') { // nothing current is known about this hex: no owner, armies, corruption, improvement or territory (no leaks)
      for (const b of this.recoverBtns) b.destroy(); this.recoverBtns = []; this.refreshTerritoryButton(i);
      const mem = fog === 'explored' ? this.game_state.fogMemory?.[i] : undefined;
      this.panel.setText(fog === 'unexplored' ? `Hex (${h.col}, ${h.row})   Unexplored` : [`Hex (${h.col}, ${h.row})   ${t.name}   Explored (not currently visible)`, mem ? `Last seen: ${mem.name} (${FACTIONS[mem.faction]?.name ?? mem.faction})` : 'Current information unavailable'].join('\n')).setVisible(!this.selectedArmy);
      return;
    }
    const lines = [`Hex (${h.col}, ${h.row})   ${t.name}   elevation ${this.world.elevation[i]}`, `Corruption: ${this.game_state.corruption?.[i]?.level ?? 'pure'}   Owner: ${this.world.owner[i] ? FACTIONS[this.world.owner[i]!]?.name ?? this.world.owner[i] : 'none'}   Settlement: ${this.world.settlement[i] ?? 'none'}`, `Armies: ${(this.world.armies[i] ?? []).length}   Resource: ${this.world.resource[i] ?? 'none'}   Objective: ${this.world.objective[i] ?? 'none'}`, `Exploration: ${fogActive(this.game_state) ? 'visible' : 'fog of war off'}`];
    lines.push(this.territoryInfo(i)); const why = this.refreshTerritoryButton(i); if (why) lines.push(why.trim()); const rec = this.refreshRecoverButtons(i); if (rec) lines.push(rec.trim());
    this.panel.setText(lines.join('\n')).setVisible(!this.selectedArmy);
  }

  /** Test hook: hexes the selected hex can reach in N steps (movement range display comes with the armies). */
  rangeFrom(n: number): number { return this.selected ? hexesWithin(this.world, this.selected, n).length : 0; }
  static readonly terrainCount = TERRAIN_IDS.length;
}
void TITLE_FONT;
