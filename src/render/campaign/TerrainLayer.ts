import Phaser from 'phaser';
import mapJson from '../../data/map.json';
import { hash01 } from '../../sim/core/hash';
import { hexToPixel } from '../../sim/campaign/hex';
import { index, type TerrainId, type World } from '../../sim/campaign/world';
import { assetEntry, isDelivered, MANIFEST, texelsPerPixel, textureKey } from './assetRegistry';

/**
 * Campaign terrain from art assets (visual overhaul, prototype 1). Reads the authoritative world (terrain, elevation) and never changes it; the hex
 * geometry is the campaign's own (`hexToPixel`, map.json hexSize). The angled miniature look comes from the art: flat ground textures masked to the
 * hexes with soft edges (so neighbouring terrains blend instead of meeting at hard hex lines), plus standing objects (trees, rocks, hills, mountains,
 * reeds) scattered deterministically (seed + hex index) with engine contact shadows (light from the upper left, art bible section 3).
 * Everything static is baked into a few chunk canvases (a phone must not redraw it every frame). Missing art is drawn with an obvious striped
 * placeholder pattern and reported by `missing`, never passed off as final.
 */
const R = mapJson.hexSize, HEX_W = Math.sqrt(3) * R;
const TERRAIN = mapJson.terrains as Record<TerrainId, { name: string; color: string; elevation: number }>;
/** Paint order: later terrains overlap the soft edges of earlier ones (water under land, highlands on top). */
const ORDER: TerrainId[] = ['river', 'coast', 'swamp', 'plains', 'forest', 'hills', 'mountains'];
const GROUND: Record<TerrainId, string> = { plains: 'terrain_plains_ground', forest: 'terrain_forest_ground', hills: 'terrain_hills_ground', mountains: 'terrain_mountains_ground', river: 'terrain_river_water', coast: 'terrain_coast_ground', swamp: 'terrain_swamp_ground' };
/**
 * Which standing objects a terrain scatters: [asset id, count per hex (fractional = chance), spread across the hex 0..1, smallest and largest scale].
 * Each object gets its own repeatable size and position (seed + hex index), so a terrain never reads as one stamp per hex. Objects are never mirrored:
 * the light must keep coming from the upper left (art bible section 3).
 */
const SCATTER: Record<TerrainId, [string, number, number, number, number][]> = {
  plains: [['deco_rocks_a', 0.12, 0.7, 0.7, 1.0], ['deco_palms_a', 0.1, 0.6, 0.8, 1.1]],
  forest: [['deco_forest_trees_a', 3, 0.66, 0.78, 1.12]],
  hills: [['deco_hill_mound_a', 0.6, 0.35, 0.75, 1.1], ['deco_rocks_a', 0.45, 0.6, 0.7, 1.05]],
  mountains: [['deco_mountain_a', 1, 0.3, 0.92, 1.25], ['deco_mountain_a', 0.35, 0.75, 0.55, 0.72]],
  river: [], coast: [['deco_palms_a', 0.5, 0.55, 0.8, 1.15]],
  swamp: [['deco_swamp_reeds_a', 2, 0.62, 0.75, 1.1]],
};
export const TERRAIN_ASSETS = [...new Set([...Object.values(GROUND), ...Object.values(SCATTER).flat().map(([id]) => id)])];
const PAD_TOP = 140, PAD = 30, FEATHER = 9;

export interface Region { col0: number; row0: number; cols: number; rows: number }

export class TerrainLayer {
  readonly images: Phaser.GameObjects.Image[] = [];
  /** Asset ids this layer used but which are not delivered yet (drawn as placeholders). */
  readonly missing = new Set<string>();
  private readonly k = texelsPerPixel();
  private readonly patterns = new Map<string, HTMLCanvasElement | HTMLImageElement>();

  /** `clear`: hex keys ("col,row") that get no scattered objects, because a settlement, Portal or other set piece stands there. */
  constructor(private readonly scene: Phaser.Scene, private readonly world: World, private readonly region: Region, private readonly clear: ReadonlySet<string> = new Set(), private readonly chunk = 8) {}

  /** Source image for an asset, or a clearly marked placeholder (striped) when it has not been delivered. */
  private source(id: string, fallbackColor: string, w: number, h: number): HTMLCanvasElement | HTMLImageElement {
    const hit = this.patterns.get(id); if (hit) return hit;
    let src: HTMLCanvasElement | HTMLImageElement;
    if (isDelivered(assetEntry(id)) && this.scene.textures.exists(textureKey(id))) src = this.scene.textures.get(textureKey(id)).getSourceImage() as HTMLImageElement;
    else {
      this.missing.add(id);
      const c = document.createElement('canvas'); c.width = Math.max(8, Math.round(w)); c.height = Math.max(8, Math.round(h)); const g = c.getContext('2d')!;
      g.fillStyle = fallbackColor; g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 3 * this.k;
      for (let x = -c.height; x < c.width; x += 14 * this.k) { g.beginPath(); g.moveTo(x, c.height); g.lineTo(x + c.height, 0); g.stroke(); }
      src = c;
    }
    this.patterns.set(id, src); return src;
  }

  /** Called for every image this layer adds (the campaign map uses it to keep its UI camera from drawing the terrain). */
  onNew?: (img: Phaser.GameObjects.Image) => void;
  private readonly baked = new Set<string>();

  /** Bake the whole region: ground chunks (exact rectangles, no overlap, so no seams) under object chunks (transparent, padded for tall objects). */
  build(): void {
    const { col0, row0, cols, rows } = this.region;
    for (let r = row0; r < row0 + rows; r += this.chunk) for (let c = col0; c < col0 + cols; c += this.chunk) this.bakeAt(c, r, 'ground');
    for (let r = row0; r < row0 + rows; r += this.chunk) for (let c = col0; c < col0 + cols; c += this.chunk) this.bakeAt(c, r, 'objects');
  }

  /** Bake only the chunks touching this world-space rectangle, once each (the campaign map: a phone never bakes what nobody looks at). */
  show(left: number, top: number, right: number, bottom: number): void {
    const { col0, row0, cols, rows } = this.region, C = this.chunk;
    const cc = (x: number): number => Math.floor((Math.floor(x / HEX_W) - col0) / C), rc = (y: number): number => Math.floor((Math.floor(y / (1.5 * R)) - row0) / C);
    // One extra chunk below: tall objects (mountains, trees) of the next rows reach up into the view.
    const c0 = Math.max(0, cc(left) - 1), c1 = Math.min(Math.ceil(cols / C) - 1, cc(right) + 1), r0 = Math.max(0, rc(top) - 1), r1 = Math.min(Math.ceil(rows / C) - 1, rc(bottom) + 1);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { this.bakeAt(col0 + c * C, row0 + r * C, 'ground'); this.bakeAt(col0 + c * C, row0 + r * C, 'objects'); }
  }

  private bakeAt(c: number, r: number, part: 'ground' | 'objects'): void {
    const key = `${part}:${c},${r}`; if (this.baked.has(key)) return; this.baked.add(key);
    const { col0, row0, cols, rows } = this.region, nc = Math.min(this.chunk, col0 + cols - c), nr = Math.min(this.chunk, row0 + rows - r);
    if (part === 'ground') this.bakeGround(c, r, nc, nr, c === col0, r === row0, c + nc === col0 + cols, r + nr === row0 + rows);
    else this.bakeObjects(c, r, nc, nr);
  }

  private cellsAround(c0: number, r0: number, nc: number, nr: number, margin: number): { col: number; row: number; t: TerrainId; x: number; y: number }[] {
    const cells: { col: number; row: number; t: TerrainId; x: number; y: number }[] = [];
    for (let row = r0 - margin; row < r0 + nr + margin; row++) for (let col = c0 - margin; col < c0 + nc + margin; col++) {
      if (col < 0 || row < 0 || col >= this.world.cols || row >= this.world.rows) continue;
      const p = hexToPixel({ col, row }, R); cells.push({ col, row, t: this.world.terrain[index(this.world, { col, row })] as TerrainId, x: p.x, y: p.y });
    }
    return cells;
  }

  private stampCache?: HTMLCanvasElement;
  /** One feathered hex (blurred once, then stamped per hex): the soft terrain edges at a fraction of the cost of blurring whole masks. */
  private stamp(): HTMLCanvasElement {
    if (this.stampCache) return this.stampCache;
    const k = this.k, half = Math.ceil((R * 1.14 + 3 * FEATHER) * k), c = document.createElement('canvas'); c.width = c.height = half * 2; const g = c.getContext('2d')!;
    g.filter = `blur(${FEATHER * k}px)`; g.fillStyle = '#fff'; g.beginPath();
    for (let i = 0; i <= 6; i++) { const a = (Math.PI / 180) * (60 * i - 30), x = half + R * 1.14 * k * Math.cos(a), y = half + R * 1.14 * k * Math.sin(a); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.fill(); this.stampCache = c; return c;
  }

  private shadowCache?: HTMLCanvasElement;
  /** One soft contact shadow, blurred once and scaled per object (art bible section 3: cool, offset down-right). */
  private shadow(): HTMLCanvasElement {
    if (this.shadowCache) return this.shadowCache;
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d')!;
    g.filter = 'blur(9px)'; g.fillStyle = 'rgba(43,42,64,0.55)'; g.beginPath(); g.ellipse(64, 32, 44, 16, 0, 0, Math.PI * 2); g.fill();
    this.shadowCache = c; return c;
  }

  /** Ground of one chunk: its exact world rectangle (outer chunks grow to the region's edge hexes), computed with a hidden margin so the soft edges never meet a canvas border. */
  private bakeGround(c0: number, r0: number, nc: number, nr: number, left: boolean, top: boolean, right: boolean, bottom: boolean): void {
    const k = this.k, M = 3 * FEATHER + 4;
    const x0 = left ? c0 * HEX_W - HEX_W / 2 - PAD : c0 * HEX_W, x1 = right ? (c0 + nc) * HEX_W + HEX_W / 2 + PAD : (c0 + nc) * HEX_W;
    const y0 = top ? r0 * 1.5 * R - R - PAD : r0 * 1.5 * R, y1 = bottom ? (r0 + nr) * 1.5 * R + R / 2 + PAD : (r0 + nr) * 1.5 * R;
    const ox = x0 - M, oy = y0 - M, W = Math.ceil((x1 - x0 + 2 * M) * k), H = Math.ceil((y1 - y0 + 2 * M) * k);
    const X = (x: number): number => (x - ox) * k, Y = (y: number): number => (y - oy) * k;
    const cells = this.cellsAround(c0, r0, nc, nr, 2);
    const work = document.createElement('canvas'); work.width = W; work.height = H; const g = work.getContext('2d')!;
    // Per terrain, a feathered mask of its hexes filled with its texture (world-aligned, so the texture flows across hexes and chunks).
    for (const t of ORDER) {
      const mine = cells.filter((q) => q.t === t); if (!mine.length) continue;
      const mask = document.createElement('canvas'); mask.width = W; mask.height = H; const m = mask.getContext('2d')!;
      // Solid hex (full coverage, no gaps inside a terrain) plus the feathered stamp (soft edge spilling onto the neighbours).
      const st = this.stamp(); m.fillStyle = '#fff';
      for (const q of mine) { const rot = hash01(`${this.world.seed}:${q.col},${q.row}:edge`) * Math.PI / 3, sc = 0.94 + hash01(`${this.world.seed}:${q.col},${q.row}:edgeS`) * 0.14; m.save(); m.translate(X(q.x), Y(q.y)); m.rotate(rot); m.scale(sc, sc); m.drawImage(st, -st.width / 2, -st.height / 2); m.restore(); m.beginPath(); for (let i = 0; i <= 6; i++) { const ang = (Math.PI / 180) * (60 * i - 30), px = X(q.x) + R * 1.01 * k * Math.cos(ang), py = Y(q.y) + R * 1.01 * k * Math.sin(ang); if (i === 0) m.moveTo(px, py); else m.lineTo(px, py); } m.fill(); }
      const tex = this.source(GROUND[t], TERRAIN[t].color, 256 * k, 256 * k);
      const pat = m.createPattern(tex, 'repeat')!; const scale = (256 * k) / (tex.width || 256 * k);
      pat.setTransform(new DOMMatrix().translateSelf(-ox * k, -oy * k).scaleSelf(scale, scale));
      m.globalCompositeOperation = 'source-in'; m.fillStyle = pat; m.fillRect(0, 0, W, H);
      m.globalCompositeOperation = 'source-atop'; m.fillStyle = `rgba(255,236,190,${0.025 * TERRAIN[t].elevation})`; m.fillRect(0, 0, W, H);
      g.drawImage(mask, 0, 0);
    }
    const out = document.createElement('canvas'); out.width = Math.ceil((x1 - x0) * k) + 1; out.height = Math.ceil((y1 - y0) * k) + 1;
    out.getContext('2d')!.drawImage(work, -M * k, -M * k);
    this.addChunk(`terrainGround:${this.world.seed}:${c0},${r0}:${k}`, out, x0, y0, 0);
  }

  /** Standing objects of the chunk's own hexes, back to front, each with a soft contact shadow down-right (light from the upper left). */
  private bakeObjects(c0: number, r0: number, nc: number, nr: number): void {
    const k = this.k, ox = c0 * HEX_W - PAD - HEX_W, oy = r0 * 1.5 * R - PAD - PAD_TOP;
    const W = Math.ceil((nc * HEX_W + HEX_W * 2.5 + PAD * 2) * k), H = Math.ceil((((nr - 1) * 1.5 + 2) * R + PAD * 2 + PAD_TOP) * k);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!;
    const X = (x: number): number => (x - ox) * k, Y = (y: number): number => (y - oy) * k;
    const objs: { id: string; x: number; y: number; s: number }[] = [];
    for (const q of this.cellsAround(c0, r0, nc, nr, 0)) {
      if (this.clear.has(`${q.col},${q.row}`)) continue;
      const i = index(this.world, q);
      SCATTER[q.t].forEach(([id, n, spread, s0, s1], e) => {
        const h = (x: string): number => hash01(`${this.world.seed}:${i}:${e}:${x}`);
        const whole = Math.floor(n) + (h('n') < n % 1 ? 1 : 0);
        for (let j = 0; j < whole; j++) objs.push({ id, x: q.x + (h(`${j}x`) - 0.5) * HEX_W * spread, y: q.y + (h(`${j}y`) - 0.35) * R * spread, s: s0 + h(`${j}s`) * (s1 - s0) });
      });
    }
    objs.sort((a, b) => a.y - b.y);
    for (const o of objs) {
      const e = assetEntry(o.id), want = e.size ?? { h: 30 }, anchor = e.anchor ?? [0.5, 1];
      const src = this.source(o.id, '#7a5a8a', (want.w ?? want.h ?? 30) * k, (want.h ?? want.w ?? 30) * k);
      const sw = src.width as number, sh = src.height as number, ph = this.missing.has(o.id);
      const scale = (want.h ? (want.h * k) / sh : ((want.w ?? 30) * k) / sw) * o.s, dw = sw * scale, dh = sh * scale;
      const sh2 = this.shadow(), sw2 = dw * 0.95, shh = dh * 0.24 + 5 * k; g.drawImage(sh2, X(o.x) + dw * 0.12 - sw2 / 2, Y(o.y) + 2 * k - shh / 2, sw2, shh);
      if (ph) { g.save(); g.globalAlpha = 0.85; g.beginPath(); g.moveTo(X(o.x), Y(o.y) - dh); g.lineTo(X(o.x) + dw / 2, Y(o.y)); g.lineTo(X(o.x) - dw / 2, Y(o.y)); g.closePath(); g.clip(); }
      g.drawImage(src, X(o.x) - dw * anchor[0], Y(o.y) - dh * anchor[1], dw, dh);
      if (ph) g.restore();
    }
    this.addChunk(`terrainObjects:${this.world.seed}:${c0},${r0}:${k}`, cv, ox, oy, 1 + r0 / 1000);
  }

  private addChunk(key: string, cv: HTMLCanvasElement, x: number, y: number, depth: number): void {
    if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    this.scene.textures.addCanvas(key, cv);
    const img = this.scene.add.image(x, y, key).setOrigin(0, 0).setScale(1 / this.k).setDepth(depth);
    this.images.push(img); this.onNew?.(img);
  }

  destroy(): void { for (const i of this.images) i.destroy(); this.images.length = 0; this.baked.clear(); }
}

/** All terrain art ids the manifest knows (for checklists). */
export const terrainManifestIds = (): string[] => MANIFEST.assets.filter((a) => a.prototype === 1).map((a) => a.id);
