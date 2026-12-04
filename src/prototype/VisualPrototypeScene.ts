import Phaser from 'phaser';
import mapJson from '../data/map.json';
import { hexToPixel } from '../sim/campaign/hex';
import { generateWorld, index, type TerrainId, type World } from '../sim/campaign/world';
import { assetEntry, isDelivered, MANIFEST, missingOf, preloadArt, texelsOf, textureKey } from '../render/campaign/assetRegistry';
import { TERRAIN_ASSETS, TerrainLayer, type Region } from '../render/campaign/TerrainLayer';
import { SettlementLayer } from '../render/campaign/SettlementLayer';

/** Typography (art bible section 10): Cinzel for headings, Inter for body, labels and tabular numbers. Bundled offline in public/fonts. */
const H_FONT = 'Cinzel, Georgia, serif', B_FONT = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';
const C = { navy: 0x121a2b, charcoal: 0x1e1f26, gold: 0xb79a5b, goldBright: 0xd9a848, parchment: '#e8dcc0', cream: '#f4ecd8', dim: '#a89f8a' };
const R = mapJson.hexSize, HEX_W = Math.sqrt(3) * R;

/** The seven approval prototypes (BV-93 section 8) and the briefs that feed them. */
const PROTOS: { n: number; title: string; brief: string; ids: () => string[] }[] = [
  { n: 1, title: 'Campaign terrain', brief: 'batch-02-terrain-prototype.md', ids: () => TERRAIN_ASSETS.concat('portal_active') },
  { n: 2, title: 'Small Village', brief: 'batch-03-lusong-village.md', ids: () => byProto(2) },
  { n: 3, title: 'Human army miniature', brief: 'batch-04 (after batch 3)', ids: () => byProto(3).filter((id) => !id.startsWith('concept')) },
  { n: 4, title: 'Kapre miniature', brief: 'batch-05', ids: () => byProto(4) },
  { n: 5, title: 'Construction interface', brief: 'batch-06', ids: () => byProto(5) },
  { n: 6, title: 'Landscape HUD', brief: 'batch-06', ids: () => byProto(6) },
  { n: 7, title: 'Army walking animation', brief: 'batch-04', ids: () => byProto(7) },
];
const byProto = (n: number): string[] => MANIFEST.assets.filter((a) => a.prototype === n).map((a) => a.id);

/**
 * Visual overhaul prototype scene (BV-93). Renders the REAL campaign world (the campaign's own generator and hex geometry, read-only) with the art
 * pipeline, separate from the game: WorldScene and every campaign file stay untouched. Missing art is shown as a striped placeholder and counted on
 * screen; nothing here is presented as finished art until the director approves it.
 */
export class VisualPrototypeScene extends Phaser.Scene {
  world!: World;
  mode = 1;
  region!: Region;
  terrain?: TerrainLayer;
  private ui!: Phaser.Cameras.Scene2D.Camera;
  private uiObjs: Phaser.GameObjects.GameObject[] = [];
  private modeObjs: Phaser.GameObjects.GameObject[] = [];
  private grid?: Phaser.GameObjects.Image;
  private drag?: { x: number; y: number };
  /** Measured time to bake the terrain region (ms), shown on screen and read by tests. */
  bakeMs = 0;

  constructor() { super('VisualPrototype'); }

  preload(): void { preloadArt(this, MANIFEST.assets.filter((a) => a.kind !== 'concept' && a.kind !== 'parts').map((a) => a.id)); }

  create(): void {
    const q = new URLSearchParams(location.search);
    this.world = generateWorld(Number(q.get('seed') ?? 1));
    this.region = this.pickRegion(18, 12);
    this.ui = this.cameras.add(0, 0, this.scale.width, this.scale.height).setName('ui');
    this.cameras.main.setBackgroundColor('#0b0f14');
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.drag = { x: p.x, y: p.y }; });
    this.input.on('pointerup', () => (this.drag = undefined));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (!this.drag || !p.isDown || this.mode > 2) return; const cam = this.cameras.main; cam.scrollX -= (p.x - this.drag.x) / cam.zoom; cam.scrollY -= (p.y - this.drag.y) / cam.zoom; this.drag = { x: p.x, y: p.y }; });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { if (this.mode <= 2) this.zoomTo(this.cameras.main.zoom * (dy > 0 ? 0.9 : 1.1)); });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= 7) this.setMode(n); if (e.key === 'g' && this.grid) this.grid.setVisible(!this.grid.visible); });
    this.setMode(Number(q.get('mode') ?? 1));
    this.scale.on('resize', () => { this.ui.setSize(this.scale.width, this.scale.height); this.setMode(this.mode); });
  }

  /** The window of the real map with the most terrain variety (deterministic), so prototype 1 shows every terrain. */
  private pickRegion(cols: number, rows: number): Region {
    let best: Region = { col0: 0, row0: 0, cols, rows }, score = -1;
    for (let r = 0; r + rows <= this.world.rows; r += 2) for (let c = 0; c + cols <= this.world.cols; c += 2) {
      const seen = new Map<TerrainId, number>();
      for (let y = r; y < r + rows; y++) for (let x = c; x < c + cols; x++) { const t = this.world.terrain[index(this.world, { col: x, row: y })] as TerrainId; seen.set(t, (seen.get(t) ?? 0) + 1); }
      const s = seen.size * 1000 + Math.min(...seen.values());
      if (s > score) { score = s; best = { col0: c, row0: r, cols, rows }; }
    }
    return best;
  }

  private addUi<T extends Phaser.GameObjects.GameObject>(o: T, mode = false): T { this.cameras.main.ignore(o); (mode ? this.modeObjs : this.uiObjs).push(o); return o; }
  private addWorld<T extends Phaser.GameObjects.GameObject>(o: T): T { this.ui.ignore(o); this.modeObjs.push(o); return o; }
  private zoomTo(z: number): void { this.cameras.main.setZoom(Phaser.Math.Clamp(z, mapJson.zoom.min, mapJson.zoom.max)); }

  setMode(n: number): void {
    this.mode = Phaser.Math.Clamp(n, 1, 7);
    for (const o of [...this.uiObjs, ...this.modeObjs]) o.destroy(); this.uiObjs = []; this.modeObjs = [];
    this.terrain?.destroy(); this.terrain = undefined; this.grid = undefined;
    const { width, height } = this.scale.gameSize;
    if (this.mode <= 2) this.buildTerrain(); else this.buildChecklist();
    // Tabs: one per approval prototype.
    const bar = this.addUi(this.add.rectangle(0, 0, width, 52, C.navy, 0.92).setOrigin(0, 0).setDepth(100));
    void bar;
    this.addUi(this.add.rectangle(0, 52, width, 2, C.gold, 0.8).setOrigin(0, 0).setDepth(100));
    const tw = Math.min(176, (width - 24) / 7);
    PROTOS.forEach((p, i) => {
      const x = 12 + i * tw, on = p.n === this.mode;
      const bg = this.addUi(this.add.rectangle(x, 8, tw - 6, 38, on ? 0x2b3a22 : C.charcoal, 1).setOrigin(0, 0).setStrokeStyle(1.5, on ? C.goldBright : C.gold, on ? 1 : 0.6).setDepth(101).setInteractive({ useHandCursor: true }));
      bg.on('pointerup', () => this.setMode(p.n));
      this.addUi(this.add.text(x + (tw - 6) / 2, 27, `${p.n}  ${p.title.toUpperCase()}`, { fontFamily: B_FONT, fontStyle: '600', fontSize: '11px', color: on ? C.cream : C.parchment, align: 'center', wordWrap: { width: tw - 14 } }).setOrigin(0.5).setDepth(102));
    });
    this.statusPanel(width, height);
  }

  /** Prototype 1: a region of the real campaign map drawn from terrain art, with a toggleable hex grid (key G) and pan and zoom. */
  private buildTerrain(): void {
    const cam = this.cameras.main;
    this.portalHex = this.pickHex((t) => t === 'plains' || t === 'hills', 'lowerRight'); this.villageHex = this.pickHex((t) => t === 'plains', 'river');
    const clear = new Set([this.portalHex, this.villageHex].filter((h): h is { col: number; row: number } => !!h).map((h) => `${h.col},${h.row}`));
    const t0 = performance.now(); this.terrain = new TerrainLayer(this, this.world, this.region, clear); this.terrain.build(); this.bakeMs = Math.round(performance.now() - t0);
    for (const img of this.terrain.images) this.addWorld(img);
    const a = hexToPixel({ col: this.region.col0, row: this.region.row0 }, R), b = hexToPixel({ col: this.region.col0 + this.region.cols - 1, row: this.region.row0 + this.region.rows - 1 }, R);
    cam.setBounds(a.x - HEX_W, a.y - R * 2.6, b.x - a.x + HEX_W * 2.5, b.y - a.y + R * 4);
    cam.setZoom(1); cam.centerOn((a.x + b.x) / 2, (a.y + b.y) / 2);
    this.placePortal(); this.placeVillage();
    if (this.mode === 2 && this.villageHex) { const v = hexToPixel(this.villageHex, R); cam.setZoom(2.1); cam.centerOn(v.x, v.y - 8); }
    // Hex grid overlay (interaction aid, off by default: the grid must not dominate the art).
    const key = `proto:grid:${this.region.col0},${this.region.row0}`;
    if (!this.textures.exists(key)) {
      const g = this.make.graphics({}, false), ox = a.x - HEX_W, oy = a.y - R * 1.2;
      g.lineStyle(1.5, 0xf4ecd8, 0.35);
      for (let r = this.region.row0; r < this.region.row0 + this.region.rows; r++) for (let c = this.region.col0; c < this.region.col0 + this.region.cols; c++) {
        const p = hexToPixel({ col: c, row: r }, R); const pts = Array.from({ length: 6 }, (_, i) => { const t = (Math.PI / 180) * (60 * i - 30); return new Phaser.Math.Vector2(p.x - ox + R * Math.cos(t), p.y - oy + R * Math.sin(t)); });
        g.strokePoints(pts, true);
      }
      g.generateTexture(key, Math.ceil(b.x - a.x + HEX_W * 2.5), Math.ceil(b.y - a.y + R * 2.6)); g.destroy();
      this.grid = this.addWorld(this.add.image(ox, oy, key).setOrigin(0, 0).setDepth(50).setVisible(new URLSearchParams(location.search).has('grid')));
    } else this.grid = this.addWorld(this.add.image(a.x - HEX_W, a.y - R * 1.2, key).setOrigin(0, 0).setDepth(50).setVisible(new URLSearchParams(location.search).has('grid')));
  }

  /**
   * A Portal for review only: the prototype has no campaign state, so it stands on a fixed land hex near the region's lower right (the real map
   * will draw Portals from the campaign's Portal list once request R6 is agreed). Engine effects: contact shadow and a slow magenta glow pulse.
   */
  private placePortal(): void {
    const hex = this.portalHex;
    if (!hex) return;
    const p = hexToPixel(hex, R), e = assetEntry('portal_active');
    if (!this.textures.exists('proto:softShadow')) { const c = this.textures.createCanvas('proto:softShadow', 128, 128)!, g = c.getContext(), gr = g.createRadialGradient(64, 64, 2, 64, 64, 63); gr.addColorStop(0, 'rgba(43,42,64,0.55)'); gr.addColorStop(1, 'rgba(43,42,64,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); c.refresh(); }
    this.addWorld(this.add.image(p.x + 10, p.y + 4, 'proto:softShadow').setDisplaySize(104, 34).setDepth(2));
    const glow = this.addWorld(this.add.ellipse(p.x, p.y - 30, 120, 90, 0xc04fb5, 0.18).setDepth(2).setBlendMode(Phaser.BlendModes.ADD));
    this.tweens.add({ targets: glow, alpha: 0.38, scaleX: 1.12, scaleY: 1.12, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (isDelivered(e) && this.textures.exists(textureKey(e.id))) this.addWorld(this.add.image(p.x, p.y + 6, textureKey(e.id)).setOrigin(0.5, 1).setScale(1 / texelsOf(e)).setDepth(3));
    this.addWorld(this.add.text(p.x, p.y + 14, 'Portal: placed for the prototype only', { fontFamily: B_FONT, fontSize: '9px', color: '#f0c0ec', stroke: '#140f1c', strokeThickness: 3 }).setOrigin(0.5, 0).setDepth(4));
  }
  portalHex?: { col: number; row: number };
  villageHex?: { col: number; row: number };
  settlements?: SettlementLayer;

  /** A deterministic hex of the region for review-only set pieces: 'lowerRight' scans from the lower right; 'river' takes the matching hex nearest a river. */
  private pickHex(ok: (t: TerrainId) => boolean, where: 'lowerRight' | 'river'): { col: number; row: number } | undefined {
    const { col0, row0, cols, rows } = this.region, at = (c: number, r: number): TerrainId => this.world.terrain[index(this.world, { col: c, row: r })] as TerrainId;
    if (where === 'lowerRight') { for (let r = row0 + rows - 3; r >= row0; r--) for (let c = col0 + cols - 3; c >= col0; c--) if (ok(at(c, r))) return { col: c, row: r }; return undefined; }
    let best: { col: number; row: number } | undefined, bd = Infinity;
    for (let r = row0 + 2; r < row0 + rows - 2; r++) for (let c = col0 + 1; c < col0 + cols - 2; c++) {
      if (!ok(at(c, r))) continue;
      for (let r2 = row0; r2 < row0 + rows; r2++) for (let c2 = col0; c2 < col0 + cols; c2++) if (at(c2, r2) === 'river') { const a = hexToPixel({ col: c, row: r }, R), b = hexToPixel({ col: c2, row: r2 }, R), d = Math.hypot(a.x - b.x, a.y - b.y); if (d > HEX_W * 0.9 && d < bd) { bd = d; best = { col: c, row: r }; } }
    }
    return best;
  }

  /** A Small Village of The Kingdom of Lusong, composed from its parts by the settlement layer (review only: the prototype has no campaign state). */
  private placeVillage(): void {
    this.settlements?.destroy(); this.settlements = new SettlementLayer(this);
    if (!this.villageHex) return;
    const p = hexToPixel(this.villageHex, R);
    this.settlements.add({ faction: 'tagalog', tier: 'smallVillage', x: p.x, y: p.y, seed: 0 });
    for (const o of this.settlements.objects) this.addWorld(o);
    this.addWorld(this.add.text(p.x, p.y + 30, 'Small Village (Lusong): placed for the prototype only', { fontFamily: B_FONT, fontSize: '7px', color: '#f4ecd8', stroke: '#140f1c', strokeThickness: 3 }).setOrigin(0.5, 0).setDepth(9));
  }

  /** Prototypes 2 to 7 until their art arrives: what they need, its status in the manifest and which brief produces it. */
  private buildChecklist(): void {
    const { width, height } = this.scale.gameSize, p = PROTOS[this.mode - 1]!;
    this.cameras.main.setScroll(0, 0).setZoom(1).removeBounds();
    const panelW = Math.min(820, width - 80), x0 = (width - panelW) / 2, y0 = 92;
    this.addUi(this.add.rectangle(x0, y0, panelW, height - y0 - 120, C.charcoal, 0.96).setOrigin(0, 0).setStrokeStyle(2, C.gold, 0.9), true);
    this.addUi(this.add.text(x0 + 28, y0 + 22, `PROTOTYPE ${p.n} · ${p.title.toUpperCase()}`, { fontFamily: H_FONT, fontStyle: '700', fontSize: '26px', color: C.cream }), true);
    this.addUi(this.add.text(x0 + 28, y0 + 62, `Waiting for art: brief ${p.brief}. Integrated on this tab as soon as the images pass intake.`, { fontFamily: B_FONT, fontSize: '15px', color: C.dim, wordWrap: { width: panelW - 56 } }), true);
    p.ids().forEach((id, i) => {
      const a = assetEntry(id), y = y0 + 104 + i * 30, ok = isDelivered(a);
      this.addUi(this.add.text(x0 + 28, y, ok ? '●' : '○', { fontFamily: B_FONT, fontSize: '16px', color: ok ? '#7fc77a' : '#c98a8a' }), true);
      this.addUi(this.add.text(x0 + 52, y, id, { fontFamily: B_FONT, fontStyle: '600', fontSize: '15px', color: C.parchment }), true);
      this.addUi(this.add.text(x0 + panelW - 28, y, `${a.kind} · ${a.status.toUpperCase()}`, { fontFamily: B_FONT, fontStyle: '700', fontSize: '13px', color: ok ? '#7fc77a' : C.dim }).setOrigin(1, 0), true);
    });
  }

  /** Always on screen: which art in this view is a placeholder. Placeholders are never presented as finished art (spec 2.3). */
  private statusPanel(width: number, height: number): void {
    const p = PROTOS[this.mode - 1]!, ids = p.ids(), miss = this.mode <= 2 && this.terrain ? [...new Set([...this.terrain.missing, ...(this.settlements?.missing ?? [])])].filter((id) => ids.includes(id) || this.mode === 1) : missingOf(ids).map((a) => a.id);
    const delivered = ids.length - missingOf(ids).length;
    const txt = miss.length ? `PLACEHOLDERS IN VIEW (${miss.length}): striped art is not final. ${miss.slice(0, 8).join(', ')}${miss.length > 8 ? ', …' : ''}` : 'All art in this view is delivered (status: prototype, awaiting director approval).';
    this.addUi(this.add.rectangle(0, height - 64, width, 64, C.navy, 0.92).setOrigin(0, 0).setDepth(100));
    this.addUi(this.add.rectangle(0, height - 64, width, 2, C.gold, 0.8).setOrigin(0, 0).setDepth(100));
    this.addUi(this.add.text(16, height - 54, `PROTOTYPE ${p.n} · ${p.title.toUpperCase()}   ${delivered}/${ids.length} assets delivered${this.mode === 1 ? `   ·   ${this.region.cols}x${this.region.rows} hexes baked in ${this.bakeMs} ms   ·   drag, wheel, G = hex grid` : ''}`, { fontFamily: H_FONT, fontStyle: '600', fontSize: '14px', color: C.cream }).setDepth(101));
    this.addUi(this.add.text(16, height - 30, txt, { fontFamily: B_FONT, fontSize: '13px', color: miss.length ? '#e0a0a0' : '#9fd49a', wordWrap: { width: width - 32 } }).setDepth(101));
  }
}
