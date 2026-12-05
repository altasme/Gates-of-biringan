import Phaser from 'phaser';
import mapJson from '../data/map.json';
import { hexToPixel } from '../sim/campaign/hex';
import { generateWorld, index, type TerrainId, type World } from '../sim/campaign/world';
import { assetEntry, isDelivered, MANIFEST, missingOf, preloadArt, texelsOf, textureKey } from '../render/campaign/assetRegistry';
import { TERRAIN_ASSETS, TerrainLayer, type Region } from '../render/campaign/TerrainLayer';
import { SettlementLayer } from '../render/campaign/SettlementLayer';
import { ARMY_BATTLER, ArmyMiniature } from '../render/campaign/ArmyPuppet';
import { createUnitAnims, preloadUnitArt } from '../render/unitArt';
import { neighboursOf } from '../sim/campaign/world';
import { constructionScreen, hud } from './screens';

/** Typography (art bible section 10): Cinzel for headings, Inter for body, labels and tabular numbers. Bundled offline in public/fonts. */
const H_FONT = 'Cinzel, Georgia, serif', B_FONT = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';
const C = { navy: 0x121a2b, charcoal: 0x1e1f26, gold: 0xb79a5b, goldBright: 0xd9a848, parchment: '#e8dcc0', cream: '#f4ecd8', dim: '#a89f8a' };
const R = mapJson.hexSize, HEX_W = Math.sqrt(3) * R;

/** The seven approval prototypes (BV-93 section 8) and the briefs that feed them. */
const PROTOS: { n: number; title: string; brief: string; ids: () => string[] }[] = [
  { n: 1, title: 'Campaign terrain', brief: 'batch-02-terrain-prototype.md', ids: () => TERRAIN_ASSETS.concat('portal_active') },
  { n: 2, title: 'Small Village', brief: 'batch-03-lusong-village.md', ids: () => byProto(2) },
  { n: 3, title: 'Human army miniature', brief: 'batch-04-lusong-army.md', ids: () => byProto(3).filter((id) => !id.startsWith('concept')).concat('army_lusong_parts') },
  { n: 4, title: 'Kapre miniature', brief: 'batch-05-kapre.md', ids: () => byProto(4) },
  { n: 5, title: 'Construction interface', brief: 'batch-06-construction-and-hud.md', ids: () => byProto(5) },
  { n: 6, title: 'Landscape HUD', brief: 'batch-06-construction-and-hud.md', ids: () => byProto(6) },
  { n: 7, title: 'Army walking animation', brief: 'batch-04-lusong-army.md', ids: () => byProto(7) },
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

  preload(): void { preloadArt(this, MANIFEST.assets.filter((a) => a.kind !== 'concept').map((a) => a.id)); preloadUnitArt(this, Object.values(ARMY_BATTLER)); }

  create(): void {
    createUnitAnims(this, Object.values(ARMY_BATTLER));
    const q = new URLSearchParams(location.search);
    this.world = generateWorld(Number(q.get('seed') ?? 1));
    this.region = this.pickRegion(18, 12);
    this.ui = this.cameras.add(0, 0, this.scale.width, this.scale.height).setName('ui');
    this.cameras.main.setBackgroundColor('#0b0f14');
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.drag = { x: p.x, y: p.y }; });
    this.input.on('pointerup', () => (this.drag = undefined));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (!this.drag || !p.isDown || ![1, 2, 3, 4, 7].includes(this.mode)) return; const cam = this.cameras.main; cam.scrollX -= (p.x - this.drag.x) / cam.zoom; cam.scrollY -= (p.y - this.drag.y) / cam.zoom; this.drag = { x: p.x, y: p.y }; });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { if ([1, 2, 3, 4, 7].includes(this.mode)) this.zoomTo(this.cameras.main.zoom * (dy > 0 ? 0.9 : 1.1)); });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= 7) this.setMode(n); if (e.key === 'g' && this.grid) this.grid.setVisible(!this.grid.visible); });
    this.events.on('proto:select', (id: string) => { this.selectedBuilding = id; this.setMode(5); });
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
    this.terrain?.destroy(); this.terrain = undefined; this.grid = undefined; this.puppets = []; this.refFigure = undefined; this.walk = undefined; this.cameras.main.stopFollow();
    const { width, height } = this.scale.gameSize;
    if ([1, 2, 3, 4, 5, 6, 7].includes(this.mode)) this.buildTerrain(); else this.buildChecklist();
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
    this.portalHex = this.pickHex((t) => t === 'plains' || t === 'hills', 'lowerRight'); const vOn = (new URLSearchParams(location.search).get('villageOn') ?? 'plains') as TerrainId; this.villageHex = vOn === 'plains' ? this.pickHex((t) => t === 'plains', 'river') : this.pickInside(vOn);
    const clear = new Set([this.portalHex, this.villageHex].filter((h): h is { col: number; row: number } => !!h).map((h) => `${h.col},${h.row}`));
    const t0 = performance.now(); this.terrain = new TerrainLayer(this, this.world, this.region, clear); this.terrain.build(); this.bakeMs = Math.round(performance.now() - t0);
    for (const img of this.terrain.images) this.addWorld(img);
    const a = hexToPixel({ col: this.region.col0, row: this.region.row0 }, R), b = hexToPixel({ col: this.region.col0 + this.region.cols - 1, row: this.region.row0 + this.region.rows - 1 }, R);
    cam.setBounds(a.x - HEX_W, a.y - R * 2.6, b.x - a.x + HEX_W * 2.5, b.y - a.y + R * 4);
    cam.setZoom(1); cam.centerOn((a.x + b.x) / 2, (a.y + b.y) / 2);
    this.placePortal(); this.placeVillage();
    if (this.mode === 2 && this.villageHex) { const v = hexToPixel(this.villageHex, R); cam.setZoom(2.1); cam.centerOn(v.x, v.y - 8); }
    if (this.mode === 3) this.showMiniature();
    if (this.mode === 7) this.startWalk(this.faction.army);
    if (this.mode === 4) this.startWalk('army_kapre_base', true);
    if (this.mode === 5 || this.mode === 6) {
      const v = this.villageHex ? hexToPixel(this.villageHex, R) : { x: 0, y: 0 };
      const host = { scene: this as Phaser.Scene, ui: <T extends Phaser.GameObjects.GameObject>(o: T): T => this.addUi(o, true), width: this.scale.gameSize.width, height: this.scale.gameSize.height };
      if (this.mode === 5) { cam.setZoom(2); cam.centerOn(v.x, v.y); constructionScreen(host, this.selectedBuilding); }
      else {
        this.showMiniature(); cam.setZoom(1.5); cam.centerOn(v.x + 60, v.y + 10);
        const hx = this.besideVillage() ?? this.villageHex, t = hx ? (this.world.terrain[index(this.world, hx)] as TerrainId) : 'plains';
        hud(host, (mapJson.terrains as Record<string, { name: string }>)[t]!.name);
      }
    }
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

  /** Review only (?villageOn=forest|swamp|...): the hex of that terrain with the most same-terrain neighbours, so the village sits deep inside it. */
  private pickInside(t: TerrainId): { col: number; row: number } | undefined {
    const { col0, row0, cols, rows } = this.region, at = (h: { col: number; row: number }): TerrainId => this.world.terrain[index(this.world, h)] as TerrainId;
    let best: { col: number; row: number } | undefined, score = -1;
    for (let r = row0 + 2; r < row0 + rows - 2; r++) for (let c = col0 + 2; c < col0 + cols - 2; c++) {
      if (at({ col: c, row: r }) !== t) continue;
      const n = neighboursOf(this.world, { col: c, row: r }).filter((h) => at(h) === t).length;
      if (n > score) { score = n; best = { col: c, row: r }; }
    }
    return best;
  }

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

  /** Review faction from `?faction=` (tagalog, pintado, moro, cordillera; default tagalog): its village, army art id and display name; `?army=` overrides the army. */
  private get faction(): { key: string; army: string; name: string } {
    const all: Record<string, { army: string; name: string }> = { tagalog: { army: 'army_lusong_base', name: 'Lusong' }, pintado: { army: 'army_pintado_base', name: 'Pintado' }, moro: { army: 'army_sultanates_base', name: 'Sultanates' }, cordillera: { army: 'army_highland_base', name: 'Highland' } };
    const q = new URLSearchParams(location.search), k = q.get('faction') ?? 'tagalog', f = all[k] ?? all.tagalog!;
    // `?army=<unit>` shows another army piece on tabs 3 and 7, e.g. army=tikbalang draws army_tikbalang_piece (review only).
    const army = q.get('army'); if (army && /^[a-z_]+$/.test(army)) return { key: all[k] ? k : 'tagalog', army: `army_${army}_base`, name: f.name };
    return { key: all[k] ? k : 'tagalog', ...f };
  }

  /** A Small Village of the review faction, composed from its parts by the settlement layer (review only: the prototype has no campaign state). */
  private placeVillage(): void {
    this.settlements?.destroy(); this.settlements = new SettlementLayer(this);
    if (!this.villageHex) return;
    const p = hexToPixel(this.villageHex, R);
    this.settlements.add({ faction: this.faction.key, tier: 'smallVillage', x: p.x, y: p.y, seed: 0, terrain: this.world.terrain[index(this.world, this.villageHex)] as TerrainId, ground: !new URLSearchParams(location.search).has('noground') });
    for (const o of this.settlements.objects) this.addWorld(o);
    this.addWorld(this.add.text(p.x, p.y + 30, `Small Village (${this.faction.name}): placed for the prototype only`, { fontFamily: B_FONT, fontSize: '7px', color: '#f4ecd8', stroke: '#140f1c', strokeThickness: 3 }).setOrigin(0.5, 0).setDepth(9));
  }

  puppets: ArmyMiniature[] = [];
  private refFigure?: ArmyMiniature;
  /** Prototype 5: the building shown in the preview (picked by tapping a card). */
  selectedBuilding = 'granary';
  private walk?: { route: { col: number; row: number }[]; i: number; t: number; dir: 1 | -1; pause: number; plate: Phaser.GameObjects.Container };

  /** The army count plate (contract BV-90: big number = soldiers, small "Ns" = squads). Values here are a labelled SAMPLE, not campaign data. */
  private plate(x: number, y: number, soldiers: number, squads: number): Phaser.GameObjects.Container {
    const key = 'proto:plate';
    if (!this.textures.exists(key)) { const g = this.make.graphics({}, false); g.fillStyle(0x0b0816, 0.88).fillRoundedRect(0, 0, 34, 20, 5).lineStyle(1.5, C.goldBright, 1).strokeRoundedRect(0.75, 0.75, 32.5, 18.5, 5); g.generateTexture(key, 34, 20); g.destroy(); }
    const c = this.add.container(x, y, [
      this.add.image(0, 0, key).setOrigin(0, 0.5),
      this.add.text(4, 0, String(soldiers), { fontFamily: B_FONT, fontStyle: '700', fontSize: '12px', color: C.cream }).setOrigin(0, 0.5),
      this.add.text(31, 3, `${squads}s`, { fontFamily: B_FONT, fontStyle: '600', fontSize: '7px', color: C.parchment }).setOrigin(1, 0.5),
    ]).setDepth(8);
    return this.addWorld(c);
  }

  /** The hex beside the village (east if possible) where the review miniature stands. */
  private besideVillage(): { col: number; row: number } | undefined {
    if (!this.villageHex) return undefined;
    const ok = (h: { col: number; row: number }): boolean => { const t = this.world.terrain[index(this.world, h)] as TerrainId; return t !== 'river' && t !== 'mountains' && t !== 'coast'; };
    return neighboursOf(this.world, this.villageHex).filter(ok).sort((a, b) => hexToPixel(b, R).x - hexToPixel(a, R).x)[0];
  }

  /** Prototype 3: the Lusong standard-bearer on the map beside the village, idle, with its count plate. */
  private showMiniature(): void {
    const hex = this.besideVillage() ?? this.villageHex; if (!hex) return;
    const p = hexToPixel(hex, R), cam = this.cameras.main;
    const shadow = (x: number, y: number): void => { this.addWorld(this.add.image(x + 3, y - 2, 'proto:softShadow').setDisplaySize(18, 6).setDepth(6)); };
    this.softShadowTexture(); shadow(p.x, p.y + 10);
    const pup = this.addWorld(new ArmyMiniature(this, p.x, p.y + 10, this.faction.army).setDepth(7)); this.puppets.push(pup); this.standInNote(pup, this.faction.army);
    const sz = pup.artSize; this.plate(p.x + sz.w * 0.35 + 2, p.y + 10 - sz.h * 0.9, 24, 3);
    this.addWorld(this.add.text(p.x, p.y + 14, 'sample counts', { fontFamily: B_FONT, fontSize: '5px', color: C.cream, stroke: '#140f1c', strokeThickness: 2 }).setOrigin(0.5, 0).setDepth(9));
    cam.setZoom(1.6); cam.centerOn(p.x - 20, p.y - 10);
  }

  /** Review views say so when a figure's standing art is not delivered and a walk pose stands in for it. */
  private standInNote(pup: ArmyMiniature, artId: string): void {
    if (pup.standIn) this.addUi(this.add.text(16, 100, `Standing pose is a STAND-IN (a walk pose) until ${artId} is delivered.`, { fontFamily: B_FONT, fontSize: '13px', color: '#e0a0a0', backgroundColor: '#0b0816cc', padding: { x: 8, y: 4 } }).setDepth(100), true);
  }

  private softShadowTexture(): void {
    if (this.textures.exists('proto:softShadow')) return;
    const c = this.textures.createCanvas('proto:softShadow', 128, 128)!, g = c.getContext(), gr = g.createRadialGradient(64, 64, 2, 64, 64, 63);
    gr.addColorStop(0, 'rgba(43,42,64,0.55)'); gr.addColorStop(1, 'rgba(43,42,64,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); c.refresh();
  }

  /**
   * Prototype 7: the miniature walks a hex route out from the village and back: walk, turn (mirror), stop and idle. The ROUTE is a prototype
   * breadth-first path over land in this region (water and mountains avoided), drawn only to review the animation; it is not the campaign's movement
   * rule. In the game the route will come from the campaign's movement events (request R1), and the state stays authoritative.
   */
  private startWalk(artId: string, scaleRef = false): void {
    const from = this.besideVillage(); if (!from) return;
    const { col0, row0, cols, rows } = this.region, key = (h: { col: number; row: number }): string => `${h.col},${h.row}`;
    const vk = this.villageHex ? key(this.villageHex) : '';
    const land = (h: { col: number; row: number }): boolean => { if (h.col < col0 + 1 || h.row < row0 + 1 || h.col >= col0 + cols - 1 || h.row >= row0 + rows - 1 || key(h) === vk) return false; const t = this.world.terrain[index(this.world, h)] as TerrainId; return t !== 'river' && t !== 'mountains' && t !== 'swamp'; };
    const prev = new Map<string, string>([[key(from), '']]), q = [from]; let far = from; const depth = new Map([[key(from), 0]]);
    while (q.length) { const h = q.shift()!; const d = depth.get(key(h))!; if (d >= 12) continue; for (const n of neighboursOf(this.world, h)) if (land(n) && !prev.has(key(n))) { prev.set(key(n), key(h)); depth.set(key(n), d + 1); q.push(n); const score = (h: { col: number; row: number }): number => depth.get(key(h))! * 1000 + hexToPixel(h, R).x; if (score(n) > score(far)) far = n; } }
    const route: { col: number; row: number }[] = []; for (let k = key(far); k; k = prev.get(k)!) { const [c, r] = k.split(',').map(Number); route.unshift({ col: c!, row: r! }); }
    // Prefer a scripted loop that shows every walk direction: right, up-right, down-right, then (walking back) left, down-left and up-left.
    const tryFrom = (start: { col: number; row: number }): { col: number; row: number }[] | undefined => {
      const plan: [number, number][] = [[1, 0], [1, -1], [1, 1], [1, 1], [1, -1], [1, 0]];
      const out = [start];
      for (const [sx, sy] of plan) {
        const cur = out[out.length - 1]!, pc = hexToPixel(cur, R);
        const next = neighboursOf(this.world, cur).filter(land).filter((n) => { const pn = hexToPixel(n, R); return Math.sign(Math.round(pn.x - pc.x)) === sx && Math.sign(Math.round(pn.y - pc.y)) === sy; })[0];
        if (!next || out.some((h) => key(h) === key(next))) return undefined;
        out.push(next);
      }
      return out;
    };
    const starts = [...prev.keys()].map((k) => { const [c, r] = k.split(',').map(Number); return { col: c!, row: r! }; }).sort((x, y) => depth.get(key(x))! - depth.get(key(y))!);
    let scripted: { col: number; row: number }[] | undefined;
    for (const st of starts) { scripted = tryFrom(st); if (scripted) break; }
    if (scripted) route.splice(0, route.length, ...scripted);
    // Route line (an engine overlay, like the game's movement preview).
    const g = this.add.graphics().setDepth(5); g.lineStyle(2.5, C.goldBright, 0.85);
    for (let i = 1; i < route.length; i++) { const a = hexToPixel(route[i - 1]!, R), b = hexToPixel(route[i]!, R); for (let t = 0; t < 1; t += 0.18) g.lineBetween(a.x + (b.x - a.x) * t, a.y + 8 + (b.y - a.y) * t, a.x + (b.x - a.x) * Math.min(1, t + 0.1), a.y + 8 + (b.y - a.y) * Math.min(1, t + 0.1)); }
    for (const h of route) { const c = hexToPixel(h, R); g.fillStyle(C.goldBright, 0.9).fillCircle(c.x, c.y + 8, 2.2); }
    this.addWorld(g);
    this.softShadowTexture();
    const p0 = hexToPixel(route[0]!, R), sh = this.addWorld(this.add.image(p0.x, p0.y, 'proto:softShadow').setDisplaySize(18, 6).setDepth(6));
    const pup = this.addWorld(new ArmyMiniature(this, p0.x, p0.y + 10, artId).setDepth(7)); this.puppets.push(pup);
    if (scaleRef) {
      // The Lusong piece standing at the start of the route, for comparison (all army pieces are drawn the same size, BV-99).
      const ref = this.addWorld(new ArmyMiniature(this, p0.x - 28, p0.y + 12, 'army_lusong_base').setDepth(7.0001));
      this.addWorld(this.add.image(ref.x + 3, ref.y - 2, 'proto:softShadow').setDisplaySize(18, 6).setDepth(6));
      this.refFigure = ref;
    }
    this.standInNote(pup, artId);
    const plate = this.plate(p0.x + pup.artSize.w * 0.35 + 2, p0.y + 10 - pup.artSize.h * 0.9, 24, 3);
    this.walk = { route, i: 0, t: 0, dir: 1, pause: 900, plate };
    this.walkShadow = sh;
    const cam = this.cameras.main; cam.setZoom(1.9); cam.startFollow(pup, true, 0.08, 0.08, 0, 20);
    this.addUi(this.add.text(16, 70, 'Move hex by hex like a chess piece, turn and stop along a prototype route (not the campaign movement rule). Counts are a sample.', { fontFamily: B_FONT, fontSize: '13px', color: C.cream, backgroundColor: '#0b0816cc', padding: { x: 8, y: 4 } }).setDepth(100), true);
  }
  private walkShadow?: Phaser.GameObjects.Image;

  override update(_t: number, dt: number): void {
    for (const pup of this.puppets) if (pup.active) pup.tick(dt);
    if (this.refFigure?.active) this.refFigure.tick(dt);
    const w = this.walk, pup = this.puppets[this.puppets.length - 1];
    if (!w || !pup?.active || (this.mode !== 7 && this.mode !== 4)) return;
    if (w.pause > 0) { w.pause -= dt; pup.gait = 'idle'; return; }
    const a = w.route[w.i]!, b = w.route[w.i + w.dir];
    if (!b) { w.dir = w.dir === 1 ? -1 : 1; w.pause = 1400; return; } // end of the route: stop, idle, then turn back
    const pa = hexToPixel(a, R), pb = hexToPixel(b, R);
    pup.heading(pb.x - pa.x, pb.y - pa.y);
    pup.gait = 'walk';
    // Chess-piece move (BV-98): one eased glide per hex; the figure lifts over the step and its ground shadow shrinks a little.
    w.t += dt / 560;
    const t = Math.min(1, w.t), e = t * t * (3 - 2 * t), x = pa.x + (pb.x - pa.x) * e, y = pa.y + (pb.y - pa.y) * e;
    pup.stepT = t;
    pup.setPosition(x, y + 10).setDepth(7 + y * 0.0001); this.walkShadow?.setPosition(x + 3, y + 8).setDisplaySize(18 * (1 - 0.2 * pup.lift), 6 * (1 - 0.2 * pup.lift));
    const sz = pup.artSize, off = sz.w * 0.35 + 2; // beside the piece's upper body, on the side it faces
    w.plate.setPosition(x + off * pup.facingDir - (pup.facingDir < 0 ? 34 : 0), y + 10 - sz.h * 0.9);
    if (t >= 1) { w.t = 0; w.i += w.dir; }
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
    const p = PROTOS[this.mode - 1]!, ids = p.ids(), miss = [1, 2, 3, 4, 7].includes(this.mode) && this.terrain ? [...new Set([...this.terrain.missing, ...(this.settlements?.missing ?? [])])].filter((id) => ids.includes(id) || this.mode === 1) : missingOf(ids).map((a) => a.id);
    const delivered = ids.length - missingOf(ids).length;
    const txt = miss.length ? `PLACEHOLDERS IN VIEW (${miss.length}): striped art is not final. ${miss.slice(0, 8).join(', ')}${miss.length > 8 ? ', …' : ''}` : 'All art in this view is delivered (status: prototype, awaiting director approval).';
    this.addUi(this.add.rectangle(0, height - 64, width, 64, C.navy, 0.92).setOrigin(0, 0).setDepth(100));
    this.addUi(this.add.rectangle(0, height - 64, width, 2, C.gold, 0.8).setOrigin(0, 0).setDepth(100));
    this.addUi(this.add.text(16, height - 54, `PROTOTYPE ${p.n} · ${p.title.toUpperCase()}   ${delivered}/${ids.length} assets delivered${this.mode === 1 ? `   ·   ${this.region.cols}x${this.region.rows} hexes baked in ${this.bakeMs} ms   ·   drag, wheel, G = hex grid` : ''}`, { fontFamily: H_FONT, fontStyle: '600', fontSize: '14px', color: C.cream }).setDepth(101));
    this.addUi(this.add.text(16, height - 30, txt, { fontFamily: B_FONT, fontSize: '13px', color: miss.length ? '#e0a0a0' : '#9fd49a', wordWrap: { width: width - 32 } }).setDepth(101));
  }
}
