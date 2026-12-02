import Phaser from 'phaser';
import { hexToPixel, pixelToHex } from '../sim/campaign/hex';
import { hexesWithin, index, inBounds, MAP, TERRAIN_IDS, type World } from '../sim/campaign/world';
import { HEX_W, WORLD_H, WORLD_W, WorldRenderer } from '../render/WorldRenderer';
import { bake } from '../ui/bake';
import { Button } from '../ui/Button';
import { TITLE_FONT, UI, UI_FONT } from '../ui/theme';
import { SettlementPanel } from '../ui/SettlementPanel';
import { IndexedDbSaveStorage } from '../platform/IndexedDbSaveStorage';
import { SaveManager } from '../platform/SaveManager';
import { advanceTurn } from '../sim/campaign/turns';
import { createOverworld, migrateOverworld, worldFor, type OverworldState } from '../sim/campaign/state';
import { factionStock } from '../sim/campaign/inventory';
import { populationCapacity } from '../sim/campaign/buildings';

const FACTION_NAME = 'Pintado'; // the starting human faction (placeholder until the acts and stories are organised)

/**
 * The campaign overworld (Civilization-style): a large hex world you pan and zoom (drag, wheel, two-finger pinch) and tap to inspect.
 * The world camera and a fixed interface camera are separate, so the interface does not zoom with the map. Placeholder art; the rules are in
 * src/sim/campaign (hex, world). Armies, settlements, turns and the rest are added step by step (docs/CAMPAIGN_REDESIGN_PLAN.md).
 */
export class WorldScene extends Phaser.Scene {
  world!: World;
  game_state!: OverworldState;
  settlementPanel?: SettlementPanel;
  private saves = new SaveManager(new IndexedDbSaveStorage());
  private marker?: Phaser.GameObjects.Image;
  selected?: { col: number; row: number };
  private terrainView!: WorldRenderer;
  private ui!: Phaser.Cameras.Scene2D.Camera;
  private worldObjects: Phaser.GameObjects.GameObject[] = [];
  private uiObjects: Phaser.GameObjects.GameObject[] = [];
  private cursor?: Phaser.GameObjects.Image;
  private topBar!: Phaser.GameObjects.Text;
  private panel!: Phaser.GameObjects.Text;
  private drag?: { x: number; y: number; moved: boolean };
  private pinch?: { dist: number; zoom: number };
  btns: Button[] = [];

  constructor() { super('World'); }

  create(): void { void this.start(); }

  /** This session's overworld, else the newest overworld save (old 12-hex saves are ignored, never deleted), else a new one. */
  private async start(): Promise<void> {
    let st = this.registry.get('overworld') as OverworldState | undefined;
    if (!st) { try { const l = await this.saves.loadNewest<unknown>(); const m = l ? migrateOverworld(l.envelope.state) : undefined; if (m) st = m; } catch { /* a bad save must not stop a new campaign */ } }
    if (!this.scene.isActive()) return;
    st = st ?? createOverworld((this.registry.get('worldSeed') as number | undefined) ?? (Date.now() % 100000));
    this.game_state = st; this.registry.set('overworld', st); this.registry.set('worldSeed', st.seed);
    this.build();
  }

  private async autosave(): Promise<void> { try { await this.saves.autosave(this.game_state.seed, this.game_state); } catch { /* the next action saves again */ } }

  private build(): void {
    const { width, height } = this.scale.gameSize;
    this.world = worldFor(this.game_state);
    const cam = this.cameras.main;
    cam.setBackgroundColor(0x1a2430);
    cam.setBounds(-120, -120, WORLD_W + 240, WORLD_H + 240);
    this.terrainView = new WorldRenderer(this, this.world, (img) => { this.worldObjects.push(img); this.ui?.ignore(img); });
    this.ui = this.cameras.add(0, 0, width, height); this.ui.setName('ui');
    for (const o of this.worldObjects) this.ui.ignore(o);
    this.buildInterface(width, height);
    const first = Object.values(this.game_state.settlements)[0]!, s = hexToPixel(first, MAP.hexSize);
    cam.setZoom(1); cam.centerOn(s.x, s.y);
    this.drawMarkers();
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
    this.panel = this.addUi(this.add.text(18, height - 196, '', { fontFamily: UI_FONT, fontSize: '19px', color: UI.text, stroke: '#0c0a12', strokeThickness: 4, lineSpacing: 4, backgroundColor: '#0b0816cc', padding: { x: 12, y: 8 } }).setDepth(11));
    const back = this.addUi(new Button(this, width - 110, height - 56, 'MENU', () => this.scene.start('MainMenu'), { width: 180, fontSize: 26 }).setDepth(12));
    const zin = this.addUi(new Button(this, width - 60, 130, '+', () => this.zoomTo(this.cameras.main.zoom * 1.25), { width: 96, fontSize: 40 }).setDepth(12));
    const zout = this.addUi(new Button(this, width - 60, 238, '−', () => this.zoomTo(this.cameras.main.zoom / 1.25), { width: 96, fontSize: 40 }).setDepth(12));
    const end = this.addUi(new Button(this, width - 110, height - 120, 'END TURN', () => { advanceTurn(this.game_state); this.world = worldFor(this.game_state); this.refreshView(); void this.autosave(); }, { width: 180, fontSize: 24 }).setDepth(12));
    this.btns = [back, zin, zout, end]; void bar;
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
    this.terrainView.show(mx - hw - 60, my - hh - 60, mx + hw + 60, my + hh + 60);
    const g = this.game_state, f = g.faction, pop = Object.values(g.settlements).filter((s) => s.faction === f);
    this.topBar.setText(`Turn ${g.turn}  |  ${FACTION_NAME}  |  Gold ${factionStock(g, f, 'gold')}  Food ${factionStock(g, f, 'food')}  Lumber ${factionStock(g, f, 'lumber')}  Iron ${factionStock(g, f, 'iron')}  Pop ${pop.reduce((n, s) => n + s.population, 0)}/${pop.reduce((n, s) => n + populationCapacity(s), 0)}`);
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
    const w = this.cameras.main.getWorldPoint(p.x, p.y), h = pixelToHex(w.x, w.y, MAP.hexSize);
    if (!inBounds(this.world, h)) return;
    this.select(h);
    const st = Object.values(this.game_state.settlements).find((s) => s.col === h.col && s.row === h.row);
    if (st) this.openSettlement(st.id);
  }

  /** Open the building panel of a settlement. Changes autosave. */
  openSettlement(id: string): void {
    this.settlementPanel?.destroy();
    this.settlementPanel = new SettlementPanel(this, this.game_state, id, (o) => { this.uiObjects.push(o); this.cameras.main.ignore(o); }, () => { this.refreshView(); void this.autosave(); }, () => { this.settlementPanel = undefined; this.refreshView(); }, new URLSearchParams(location.search).has('dev'));
  }

  private drawMarkers(): void {
    this.marker?.destroy();
    const k = bake(this, 'world:village', 40, 40, (g) => { g.fillStyle(0x000000, 0.5).fillCircle(20, 22, 15); g.fillStyle(0xd9b45a, 1).fillCircle(20, 20, 14); g.fillStyle(0x3a2a14, 1).fillTriangle(8, 20, 20, 8, 32, 20).fillRect(11, 20, 18, 11); g.lineStyle(2, 0x140f1c, 1).strokeCircle(20, 20, 14); });
    const out: Phaser.GameObjects.Image[] = [];
    for (const s of Object.values(this.game_state.settlements)) { const p = hexToPixel(s, MAP.hexSize); const im = this.add.image(p.x, p.y, k).setDepth(4); this.ui.ignore(im); this.worldObjects.push(im); out.push(im); this.marker = im; }
  }

  /** Inspect a hex: the cursor moves to it and the panel describes it. */
  select(h: { col: number; row: number }): void {
    this.selected = h; const p = hexToPixel(h, MAP.hexSize);
    this.cursor?.setPosition(p.x - HEX_W / 2 - 8, p.y - MAP.hexSize - 8).setVisible(true);
    const i = index(this.world, h), t = MAP.terrains[this.world.terrain[i]!];
    const lines = [`Hex (${h.col}, ${h.row})   ${t.name}   elevation ${this.world.elevation[i]}`, `Owner: ${this.world.owner[i] ?? 'none'}   Settlement: ${this.world.settlement[i] ?? 'none'}`, `Armies: ${(this.world.armies[i] ?? []).length}   Resource: ${this.world.resource[i] ?? 'none'}   Objective: ${this.world.objective[i] ?? 'none'}`, `Exploration: ${['unexplored', 'explored', 'visible'][this.world.fog[i]!]}${MAP.fog.enabled ? '' : ' (fog of war off)'}`];
    this.panel.setText(lines.join('\n'));
  }

  /** Test hook: hexes the selected hex can reach in N steps (movement range display comes with the armies). */
  rangeFrom(n: number): number { return this.selected ? hexesWithin(this.world, this.selected, n).length : 0; }
  static readonly terrainCount = TERRAIN_IDS.length;
}
void TITLE_FONT;
