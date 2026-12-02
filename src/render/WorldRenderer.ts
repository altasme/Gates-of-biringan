import Phaser from 'phaser';
import { hash01 } from '../sim/core/hash';
import { hexToPixel } from '../sim/campaign/hex';
import { generateWorld, index, MAP, TERRAIN_IDS, type TerrainId, type World } from '../sim/campaign/world';
import { bake } from '../ui/bake';

export const HEX_W = Math.sqrt(3) * MAP.hexSize;
export const WORLD_W = MAP.cols * HEX_W + HEX_W / 2, WORLD_H = (MAP.rows - 1) * 1.5 * MAP.hexSize + 2 * MAP.hexSize;
const PAD = 8;
const num = (c: string): number => parseInt(c.replace('#', ''), 16);
const shade = (c: number, k: number): number => { const r = Math.min(255, Math.max(0, Math.round(((c >> 16) & 255) * k))), g = Math.min(255, Math.max(0, Math.round(((c >> 8) & 255) * k))), b = Math.min(255, Math.max(0, Math.round((c & 255) * k))); return (r << 16) | (g << 8) | b; };

/**
 * PLACEHOLDER terrain renderer (the map art is done in the art chat, which replaces this through the texture-pack interface in
 * docs/CAMPAIGN_REDESIGN_PLAN.md). The world is baked in chunks of MAP.chunk x MAP.chunk hexes, only when first seen: flat colour, no outlines,
 * a little shading from elevation and a stable per-hex variation, and a simple mark per terrain. A chunk is one textured image, so a big world
 * costs a few draw calls whatever its size (see ui/bake.ts for why static drawing is baked).
 */
export class WorldRenderer {
  private readonly images = new Map<string, Phaser.GameObjects.Image>();
  constructor(private readonly scene: Phaser.Scene, private readonly world: World, private readonly onNew: (img: Phaser.GameObjects.Image) => void) {}

  private hexPoly(cx: number, cy: number, r: number): Phaser.Math.Vector2[] {
    return Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 180) * (60 * i - 30); return new Phaser.Math.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a)); });
  }

  private mark(g: Phaser.GameObjects.Graphics, t: TerrainId, cx: number, cy: number, id: number): void {
    const R = MAP.hexSize, j = (k: string): number => hash01(`${id}:${k}`) - 0.5;
    if (t === 'forest') for (let k = 0; k < 4; k++) { const x = cx + j(`fx${k}`) * R * 1.1, y = cy + j(`fy${k}`) * R * 0.9; g.fillStyle(0x28492f, 0.85).fillTriangle(x, y - 11, x - 8, y + 6, x + 8, y + 6); }
    else if (t === 'mountains') for (let k = 0; k < 2; k++) { const x = cx + (k - 0.5) * R * 0.7, y = cy + 6 + j(`m${k}`) * 8; g.fillStyle(0x6a655b, 1).fillTriangle(x, y - 22, x - 17, y + 10, x + 17, y + 10); g.fillStyle(0xe9e6dc, 0.9).fillTriangle(x, y - 22, x - 6, y - 8, x + 6, y - 8); }
    else if (t === 'hills') for (let k = 0; k < 2; k++) { const x = cx + (k - 0.5) * R * 0.8, y = cy + 4 + j(`h${k}`) * 6; g.fillStyle(0x8a8450, 1).fillEllipse(x, y, 34, 18); g.fillStyle(0xbab473, 0.7).fillEllipse(x - 3, y - 3, 22, 9); }
    else if (t === 'river') { g.lineStyle(2, 0xb6d8ea, 0.7); for (let k = 0; k < 2; k++) g.lineBetween(cx - 16, cy - 8 + k * 14, cx + 16, cy - 4 + k * 14); }
    else if (t === 'swamp') for (let k = 0; k < 3; k++) { const x = cx + j(`s${k}`) * R, y = cy + j(`t${k}`) * R * 0.8; g.lineStyle(2, 0x2f4a3a, 0.9).lineBetween(x, y + 5, x, y - 6).lineBetween(x - 3, y - 4, x, y - 6).lineBetween(x + 3, y - 4, x, y - 6); }
    else if (t === 'coast') for (let k = 0; k < 3; k++) g.fillStyle(0xf1e4bd, 0.6).fillCircle(cx + j(`c${k}`) * R, cy + j(`d${k}`) * R * 0.8, 2.2);
    else if (t === 'plains') for (let k = 0; k < 3; k++) g.lineStyle(1.5, 0x5f7b3c, 0.5).lineBetween(cx + j(`p${k}`) * R, cy + j(`q${k}`) * R * 0.7, cx + j(`p${k}`) * R + 5, cy + j(`q${k}`) * R * 0.7 - 5);
  }

  private bakeChunk(cx: number, cy: number): string {
    const C = MAP.chunk, R = MAP.hexSize, c0 = cx * C, r0 = cy * C;
    const w = C * HEX_W + HEX_W / 2 + PAD * 2, h = ((C - 1) * 1.5 + 2) * R + PAD * 2;
    const ox = c0 * HEX_W - PAD, oy = r0 * 1.5 * R - PAD;
    return bake(this.scene, `world:${this.world.seed}:${cx},${cy}`, w, h, (g) => {
      for (let row = r0; row < Math.min(this.world.rows, r0 + C); row++) for (let col = c0; col < Math.min(this.world.cols, c0 + C); col++) {
        const i = index(this.world, { col, row }), t = this.world.terrain[i] as TerrainId, p = hexToPixel({ col, row }, R);
        const k = 0.93 + this.world.elevation[i]! * 0.05 + (hash01(`${this.world.seed}:${i}`) - 0.5) * 0.06;
        const x = p.x - ox, y = p.y - oy;
        g.fillStyle(shade(num(MAP.terrains[t].color), k), 1).fillPoints(this.hexPoly(x, y, R * 1.035), true); // slightly enlarged: no seams, and no outlines
        this.mark(g, t, x, y, i);
      }
    });
  }

  /** Make sure every chunk touching this world-space rectangle is drawn. */
  show(left: number, top: number, right: number, bottom: number): void {
    const C = MAP.chunk, R = MAP.hexSize, cw = C * HEX_W, ch = C * 1.5 * R;
    const cx0 = Math.max(0, Math.floor(left / cw)), cx1 = Math.min(Math.ceil(MAP.cols / C) - 1, Math.floor(right / cw));
    const cy0 = Math.max(0, Math.floor(top / ch)), cy1 = Math.min(Math.ceil(MAP.rows / C) - 1, Math.floor(bottom / ch));
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const key = `${cx},${cy}`; if (this.images.has(key)) continue;
      const img = this.scene.add.image(cx * cw - PAD, cy * ch - PAD, this.bakeChunk(cx, cy)).setOrigin(0, 0).setDepth(0);
      this.images.set(key, img); this.onNew(img);
    }
  }

  get chunksDrawn(): number { return this.images.size; }
}

/** Test and tooling helper: a world and the terrain list the renderer must be able to draw. */
export const drawableTerrains = (): TerrainId[] => TERRAIN_IDS;
export const sampleWorld = (seed: number): World => generateWorld(seed);
