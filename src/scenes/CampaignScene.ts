import Phaser from 'phaser';
import { IndexedDbSaveStorage } from '../platform/IndexedDbSaveStorage';
import { SaveManager } from '../platform/SaveManager';
import { layer, preloadBattlefield } from '../render/battlefield';
import { applyBattleResult, armyOf, battleSetup, CAMPAIGN_DATA, createCampaign, endTurn, hexDef, legalMoves, moveArmy, soldiersIn } from '../sim/campaign/CampaignSim';
import type { BattleRequest, CampaignState, HexDef, Owner } from '../sim/campaign/types';
import { getDef } from '../sim/battle/defs';
import type { FieldState } from '../sim/field/types';
import { bake } from '../ui/bake';
import { Button } from '../ui/Button';
import { TITLE_FONT, UI, UI_FONT } from '../ui/theme';

const R = 84; // hex radius (pointy-top)
const W = Math.sqrt(3) * R, H = 2 * R;
const OWNER_FILL: Record<string, number> = { player: 0x2f6f55, aswang: 0x5b3a72, none: 0x4d4a42 };
const TERRAIN_NAME: Record<string, string> = { plains: 'Plains', forest: 'Forest', mountain: 'Mountain', coast: 'Coast' };
const TERRAIN_MARK: Record<string, string> = { plains: '', forest: '♣', mountain: '▲', coast: '≈' };
const hexPoints = (): Phaser.Math.Vector2[] => Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 180) * (60 * i - 30); return new Phaser.Math.Vector2(W / 2 + R * Math.cos(a), H / 2 + R * Math.sin(a)); });
const V = (x: number, y: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x, y);

/** The campaign map (Phase 3): 12 hexes, one army, one move per turn, battles launched from the map and written back, autosave each turn. */
export class CampaignScene extends Phaser.Scene {
  private state!: CampaignState;
  private saves = new SaveManager(new IndexedDbSaveStorage());
  private pending?: { request: BattleRequest; field: FieldState };
  private selected?: string;
  private target?: string;
  private nodes: Phaser.GameObjects.GameObject[] = [];
  private info!: Phaser.GameObjects.Text;
  private actionBtn!: Button;
  private endBtn!: Button;
  private newBtn!: Button;
  private armed = 0;
  private note = '';
  btns: Button[] = [];

  constructor() { super('Campaign'); }

  init(data?: { result?: { request: BattleRequest; field: FieldState } }): void { this.pending = data?.result; this.selected = undefined; this.target = undefined; this.nodes = []; this.note = ''; }

  preload(): void { preloadBattlefield(this); }

  create(): void {
    const { width, height } = this.scale.gameSize;
    this.cameras.main.setBackgroundColor(0x0b0f14);
    layer(this, 'bf-sky', 0, height - 139, 0, 1).setDepth(-10).setDisplaySize(Math.max(width, 1640), height - 139).setAlpha(0.5);
    this.info = this.add.text(width - 560, 70, 'Loading the campaign…', { fontFamily: UI_FONT, fontSize: '20px', color: UI.text, stroke: '#0c0a12', strokeThickness: 4, lineSpacing: 3, wordWrap: { width: 520 } }).setDepth(5);
    this.add.text(36, 28, 'CAMPAIGN', { fontFamily: TITLE_FONT, fontSize: '40px', fontStyle: 'bold', color: UI.goldText, stroke: '#140f1c', strokeThickness: 7 }).setDepth(5);
    const bw = 250, by = height - 66;
    this.actionBtn = new Button(this, width - 560 + bw / 2, height - 200, 'MOVE', () => this.act(), { width: bw, fontSize: 30 }).setDepth(5);
    this.endBtn = new Button(this, width - 560 + bw + 20 + bw / 2, height - 200, 'END TURN', () => this.nextTurn(), { width: bw, fontSize: 30 }).setDepth(5);
    const menu = new Button(this, width - 560 + bw / 2, by, 'MENU', () => this.scene.start('MainMenu'), { width: bw, fontSize: 28 }).setDepth(5);
    this.newBtn = new Button(this, width - 560 + bw + 20 + bw / 2, by, 'NEW CAMPAIGN', () => this.newCampaign(), { width: bw, fontSize: 24 }).setDepth(5);
    this.btns = [this.actionBtn, this.endBtn, menu, this.newBtn];
    void this.start();
  }

  /** Load the campaign (this session's, else the newest save, else a new one), apply a returning battle's result, then draw. */
  private async start(): Promise<void> {
    let s = this.registry.get('campaign') as CampaignState | undefined;
    if (!s) { try { const l = await this.saves.loadNewest<CampaignState>(); if (l && l.envelope.state.v === 1) s = l.envelope.state; } catch { /* a bad save must not stop a new campaign */ } }
    this.state = s ?? createCampaign(Date.now() % 100000);
    if (this.pending) {
      const { request, field } = this.pending; this.pending = undefined;
      applyBattleResult(this.state, request, field);
      const lb = this.state.lastBattle;
      if (lb) this.note = lb.result === 'victory' ? `Victory at ${hexDef(lb.hex).name}: ${lb.lost} soldiers lost, Cohesion +${lb.cohesionDelta}.` : `Defeat at ${hexDef(lb.hex).name}: the army was destroyed.`;
      await this.autosave();
    }
    this.registry.set('campaign', this.state);
    this.draw();
  }

  private async autosave(): Promise<void> { try { await this.saves.autosave(this.state.seed, this.state); } catch { this.note += ' (autosave failed)'; } }

  private ownerKey = (o: Owner | null): string => o ?? 'none';

  private hexKey(h: HexDef, flag: string): string {
    const hs = this.state.hexes[h.id]!;
    return bake(this, `hex:${h.terrain}:${this.ownerKey(hs.owner)}:${flag}`, W + 16, H + 16, (g) => {
      const pts = hexPoints().map((p) => V(p.x + 8, p.y + 8));
      g.fillStyle(0x000000, 0.45).fillPoints(pts.map((p) => V(p.x + 2, p.y + 5)), true);
      g.fillStyle(OWNER_FILL[this.ownerKey(hs.owner)] ?? 0x4d4a42, 1).fillPoints(pts, true);
      g.fillStyle(0xffffff, h.terrain === 'mountain' ? 0.16 : h.terrain === 'forest' ? 0.08 : 0.04).fillPoints(pts.map((p) => V(W / 2 + 8 + (p.x - W / 2 - 8) * 0.7, H / 2 + 8 + (p.y - H / 2 - 8) * 0.7)), true);
      g.lineStyle(flag === 'sel' ? 6 : flag === 'tgt' ? 6 : 3, flag === 'sel' ? 0xf0d48a : flag === 'tgt' ? 0xe85a5a : 0xb79a5b, flag === 'none' ? 0.7 : 1).strokePoints(pts, true, true);
    });
  }

  private pos(h: HexDef): { x: number; y: number } { return { x: 56 + h.col * W + (h.row & 1) * (W / 2), y: 110 + h.row * R * 1.5 }; }

  private draw(): void {
    for (const n of this.nodes) n.destroy();
    this.nodes = [];
    const s = this.state, army = this.selected ? armyOf(s, s.armies.find((a) => a.hex === this.selected && a.owner === 'player')?.id ?? '') : undefined;
    const moves = army ? legalMoves(s, army.id) : [];
    for (const h of CAMPAIGN_DATA.hexes) {
      const hs = s.hexes[h.id]!, p = this.pos(h);
      const flag = this.selected === h.id ? 'sel' : this.target === h.id ? 'tgt' : moves.includes(h.id) ? 'tgt' : 'none';
      const img = this.add.image(p.x, p.y, this.hexKey(h, flag)).setOrigin(0, 0).setDepth(2);
      img.setInteractive(new Phaser.Geom.Polygon(hexPoints().flatMap((q) => [q.x + 8, q.y + 8])), Phaser.Geom.Polygon.Contains);
      img.on('pointerup', () => this.tap(h.id));
      const mark = TERRAIN_MARK[h.terrain] ?? '';
      const name = this.add.text(p.x + W / 2, p.y + H / 2 - 22, h.name, { fontFamily: UI_FONT, fontSize: '15px', fontStyle: 'bold', color: UI.text, align: 'center', wordWrap: { width: W - 22 }, stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0.5).setDepth(3);
      const sub = this.add.text(p.x + W / 2, p.y + H / 2 + 6, `${mark} ${TERRAIN_NAME[h.terrain]}`, { fontFamily: UI_FONT, fontSize: '13px', color: UI.textDim, stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0.5).setDepth(3);
      this.nodes.push(img, name, sub);
      if (hs.owner === 'aswang' && hs.garrison > 0) this.nodes.push(this.add.text(p.x + W / 2, p.y + H / 2 + 28, `☠ garrison ${hs.garrison}`, { fontFamily: UI_FONT, fontSize: '13px', fontStyle: 'bold', color: '#e0a8f0', stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0.5).setDepth(3));
      if (h.stronghold) this.nodes.push(this.add.text(p.x + W / 2, p.y + 20, '★', { fontSize: '22px', color: '#e0a8f0', stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0.5).setDepth(3));
      if (h.settlement && hs.owner === 'player') this.nodes.push(this.add.text(p.x + W / 2, p.y + 20, '⌂', { fontSize: '22px', color: '#f0d48a', stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0.5).setDepth(3));
    }
    for (const a of s.armies) {
      const p = this.pos(hexDef(a.hex)), tok = this.add.circle(p.x + W / 2, p.y + H / 2 + 52, 20, a.moved ? 0x6d6a60 : 0xf0d48a).setStrokeStyle(3, 0x140f1c).setDepth(4);
      const n = this.add.text(tok.x, tok.y, String(soldiersIn(a)), { fontFamily: UI_FONT, fontSize: '17px', fontStyle: 'bold', color: '#140f1c' }).setOrigin(0.5).setDepth(5);
      this.nodes.push(tok, n);
    }
    this.refresh(army?.id, moves);
  }

  private refresh(armyId: string | undefined, moves: string[]): void {
    const s = this.state, lines = [`Turn ${s.turn}${s.phase === 'won' ? '   CAMPAIGN WON: the Gates of Biringan are yours' : s.phase === 'lost' ? '   CAMPAIGN LOST: no army remains' : ''}`, `Goal: take the ${hexDef(CAMPAIGN_DATA.winHex).name} (★)`];
    if (this.note) lines.push('', this.note);
    const sel = this.selected ? hexDef(this.selected) : undefined, tgt = this.target ? hexDef(this.target) : undefined;
    if (sel) { const hs = s.hexes[sel.id]!; lines.push('', `${sel.name}: ${TERRAIN_NAME[sel.terrain]}, ${hs.owner ?? 'unclaimed'}`); }
    const a = armyId ? armyOf(s, armyId) : undefined;
    if (a) lines.push(`Army: ${soldiersIn(a)} soldiers${a.commander ? ' + Commander' : ''}, Cohesion ${Math.round(a.cohesion)}${a.moved ? ' (moved)' : ''}`, Object.entries(a.units).map(([u, c]) => `${getDef(u).name} ${c}`).join(', '));
    if (tgt) { const th = s.hexes[tgt.id]!; lines.push('', `Target: ${tgt.name}${th.owner === 'aswang' && th.garrison > 0 ? ` (Aswang garrison ${th.garrison}: a battle)` : th.owner === 'aswang' ? ' (empty, will be taken)' : ' (will be claimed)'}`); }
    if (!sel) lines.push('', 'Tap your army (the gold token) to select it, then tap a neighbouring hex.');
    this.info.setText(lines.join('\n'));
    const can = !!a && !!tgt && moves.includes(tgt.id) && s.phase === 'playing';
    this.actionBtn.setEnabled(can); this.actionBtn.setLabel(can && s.hexes[tgt!.id]!.owner === 'aswang' && s.hexes[tgt!.id]!.garrison > 0 ? 'ATTACK' : 'MOVE');
    this.endBtn.setEnabled(s.phase === 'playing');
  }

  private tap(id: string): void {
    const s = this.state; this.note = '';
    const here = s.armies.find((a) => a.hex === id && a.owner === 'player');
    if (here) { this.selected = id; this.target = undefined; }
    else if (this.selected) { const army = s.armies.find((a) => a.hex === this.selected && a.owner === 'player'); this.target = army && legalMoves(s, army.id).includes(id) ? id : undefined; }
    this.draw();
  }

  private act(): void {
    const s = this.state, army = s.armies.find((a) => a.hex === this.selected && a.owner === 'player');
    if (!army || !this.target) return;
    const r = moveArmy(s, army.id, this.target);
    if (r.kind === 'battle') { this.registry.set('campaign', s); this.scene.start('Field', { setup: battleSetup(s, r.request), request: r.request }); return; }
    if (r.kind === 'illegal') { this.note = r.reason; this.draw(); return; }
    this.note = r.captured ? `${hexDef(army.hex).name} claimed.` : 'Moved.';
    this.selected = army.hex; this.target = undefined;
    void this.autosave(); this.draw();
  }

  private nextTurn(): void { endTurn(this.state); this.note = `Turn ${this.state.turn} begins.`; this.target = undefined; void this.autosave(); this.draw(); }

  private newCampaign(): void {
    if (this.time.now - this.armed > 4000) { this.armed = this.time.now; this.newBtn.setLabel('SURE? TAP AGAIN'); return; }
    this.newBtn.setLabel('NEW CAMPAIGN'); this.state = createCampaign(Date.now() % 100000); this.registry.set('campaign', this.state); this.selected = undefined; this.target = undefined; this.note = 'A new campaign begins.'; void this.autosave(); this.draw();
  }
}
