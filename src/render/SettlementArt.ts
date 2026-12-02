import Phaser from 'phaser';
import { bake } from '../ui/bake';
import { settlementVisual, type FactionArt } from './settlementVisual';
import type { TierId } from '../sim/campaign/catalog';

export const SETTLE_SIZE = 88;
const col = (hex: string): number => parseInt(hex.replace('#', ''), 16);
type G = Phaser.GameObjects.Graphics;

/** One house in the faction's architectural style. (x, y) is its base centre. Lit windows at night. */
function house(g: G, f: FactionArt, x: number, y: number, s: number, night: boolean): void {
  const wall = col(f.wall), roof = col(f.roof), trim = col(f.trim), w = 14 * s, h = (f.style === 'spire' ? 13 : 8) * s;
  g.fillStyle(0x000000, 0.28).fillEllipse(x + 1, y + 1, w + 4, 5 * s);
  if (f.style === 'cone') { g.fillStyle(wall, 1).fillRect(x - w / 2 + 1, y - h, w - 2, h); g.fillStyle(roof, 1).fillTriangle(x - w / 2 - 2, y - h + 1, x + w / 2 + 2, y - h + 1, x, y - h - 12 * s); }
  else if (f.style === 'dome') { g.fillStyle(wall, 1).fillRect(x - w / 2, y - h, w, h); g.fillStyle(roof, 1).fillEllipse(x, y - h, w, 11 * s); g.fillStyle(wall, 1).fillRect(x - w / 2, y - h, w, 2); g.fillStyle(trim, 1).fillRect(x - 0.5, y - h - 8 * s, 1.5, 3 * s); }
  else if (f.style === 'low') { g.fillStyle(wall, 1).fillRect(x - w / 2, y - h, w, h); g.fillStyle(roof, 1).fillPoints([new Phaser.Math.Vector2(x - w / 2 - 3, y - h + 1), new Phaser.Math.Vector2(x - w / 2 + 3, y - h - 5 * s), new Phaser.Math.Vector2(x + w / 2 - 3, y - h - 5 * s), new Phaser.Math.Vector2(x + w / 2 + 3, y - h + 1)], true); }
  else if (f.style === 'spire') { g.fillStyle(wall, 1).fillRect(x - w / 2 + 2, y - h, w - 4, h); g.fillStyle(roof, 1).fillTriangle(x - w / 2, y - h + 1, x + w / 2, y - h + 1, x, y - h - 15 * s); g.fillStyle(trim, 0.9).fillTriangle(x - 2, y - h - 7 * s, x + 2, y - h - 7 * s, x, y - h - 17 * s); }
  else { g.fillStyle(wall, 1).fillRect(x - w / 2, y - h, w, h); g.fillStyle(roof, 1).fillTriangle(x - w / 2 - 3, y - h + 1, x + w / 2 + 3, y - h + 1, x, y - h - 10 * s); }
  g.fillStyle(night ? 0xffd878 : f.style === 'spire' ? col(f.trim) : 0x2a1a10, night || f.style === 'spire' ? 0.95 : 0.7).fillRect(x - 1.5 * s, y - h * 0.6, 3 * s, 3.5 * s);
  g.lineStyle(1, 0x140f1c, 0.55).strokeRect(x - w / 2, y - h, w, h);
}

/** The faction's non-colour ownership marker, drawn on its banner. */
function emblem(g: G, f: FactionArt, cx: number, cy: number, r: number): void {
  const c = 0xf4ecd0, bg = col(f.banner); g.fillStyle(c, 1);
  switch (f.emblem) {
    case 'sun': g.fillCircle(cx, cy, r * 0.5); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g.lineStyle(1.2, c, 1).lineBetween(cx + Math.cos(a) * r * 0.65, cy + Math.sin(a) * r * 0.65, cx + Math.cos(a) * r, cy + Math.sin(a) * r); } break;
    case 'diamond': g.fillPoints([new Phaser.Math.Vector2(cx, cy - r), new Phaser.Math.Vector2(cx + r * 0.8, cy), new Phaser.Math.Vector2(cx, cy + r), new Phaser.Math.Vector2(cx - r * 0.8, cy)], true); break;
    case 'crescent': g.fillCircle(cx, cy, r); g.fillStyle(bg, 1).fillCircle(cx + r * 0.42, cy - r * 0.1, r * 0.8); break;
    case 'peak': g.fillTriangle(cx - r, cy + r * 0.8, cx + r, cy + r * 0.8, cx, cy - r); g.fillStyle(bg, 1).fillTriangle(cx - r * 0.25, cy - r * 0.25, cx + r * 0.25, cy - r * 0.25, cx, cy - r * 0.8); break;
    case 'eye': g.fillEllipse(cx, cy, r * 2, r * 1.1); g.fillStyle(bg, 1).fillCircle(cx, cy, r * 0.38); g.fillStyle(0xd05050, 1).fillCircle(cx, cy, r * 0.16); break;
  }
}

function banner(g: G, f: FactionArt, x: number, y: number, scale: number): void {
  const w = 15 * scale, h = 11 * scale;
  g.lineStyle(1.6, 0x3a2a1a, 1).lineBetween(x, y + 4, x, y - h - 4);
  g.fillStyle(col(f.banner), 1).fillPoints([new Phaser.Math.Vector2(x, y - h - 4), new Phaser.Math.Vector2(x + w, y - h - 4 + h * 0.15), new Phaser.Math.Vector2(x + w - 3, y - h / 2 - 4), new Phaser.Math.Vector2(x + w, y - 4 - h * 0.15 + 1), new Phaser.Math.Vector2(x, y - 4)], true);
  g.lineStyle(1, 0x140f1c, 0.7).strokeRect(x, y - h - 4, w, h);
  emblem(g, f, x + w * 0.45, y - h / 2 - 4, Math.min(w, h) * 0.34);
}

function wallRing(g: G, f: FactionArt, towers: number, night: boolean): void {
  g.lineStyle(5, 0x000000, 0.3).strokeEllipse(45, 53, 66, 40);
  g.lineStyle(4, col(f.wall), 1).strokeEllipse(44, 52, 66, 40); g.lineStyle(1.5, 0x140f1c, 0.7).strokeEllipse(44, 52, 68, 42);
  const pts = [[11, 52], [77, 52], [44, 32], [44, 72]].slice(0, towers);
  for (const [x, y] of pts) { g.fillStyle(col(f.wall), 1).fillRect(x! - 4, y! - 11, 8, 11); g.fillStyle(col(f.roof), 1).fillTriangle(x! - 6, y! - 10, x! + 6, y! - 10, x!, y! - 19); g.lineStyle(1, 0x140f1c, 0.6).strokeRect(x! - 4, y! - 11, 8, 11); g.fillStyle(night ? 0xffd878 : 0x1a1208, 0.9).fillRect(x! - 1, y! - 8, 2, 3); }
}

/** Near detail: a cluster of houses growing with the tier, a hall, walls and towers for cities, banners. */
function drawNear(g: G, faction: string, tier: TierId, night: boolean): void {
  const v = settlementVisual(faction, tier), f = v.faction, t = v.tier;
  g.fillStyle(0x000000, 0.2).fillEllipse(44, 56, 70, 44); g.fillStyle(col(f.wall), 0.22).fillEllipse(44, 54, 66, 40); // ground patch ties the cluster to the terrain
  if (t.walls) wallRing(g, f, t.towers, night);
  const spots = [[44, 56], [30, 50], [58, 50], [24, 60], [64, 60], [36, 64], [52, 64], [44, 45], [16, 54], [72, 54], [34, 38], [54, 38]];
  const list: { x: number; y: number; s: number }[] = [];
  for (let i = 0; i < t.houses; i++) { const p = spots[(i + (t.hall ? 1 : 0)) % spots.length]!; list.push({ x: p[0]!, y: p[1]!, s: t.hall ? 0.8 : 0.9 + (i % 2) * 0.12 }); }
  list.sort((a, b) => a.y - b.y).forEach((h) => house(g, f, h.x, h.y, h.s, night));
  if (t.hall) house(g, f, 44, 54, t.hall, night);
  for (let i = 0; i < t.banners; i++) banner(g, f, [66, 24, 44][i]!, [30, 30, 20][i]! + (t.hall ? 4 : 10), v.tierRank >= 4 ? 1.15 : 0.9);
}

/** Far detail: only location, tier and owner: a big banner with its emblem, one silhouette sized by tier, and one pip per tier. */
function drawFar(g: G, faction: string, tier: TierId, night: boolean): void {
  const v = settlementVisual(faction, tier), f = v.faction;
  g.fillStyle(0x000000, 0.3).fillEllipse(44, 56, 56, 34); g.fillStyle(col(f.wall), 0.4).fillEllipse(44, 54, 54, 32);
  if (v.tier.walls) g.lineStyle(4, col(f.wall), 1).strokeEllipse(44, 54, 56, 32);
  house(g, f, 40, 60, 1.1 + v.tierRank * 0.28, night);
  banner(g, f, 60, 40, 1.55);
  for (let i = 0; i < v.pips; i++) { const x = 44 + (i - (v.pips - 1) / 2) * 9; g.fillStyle(0x140f1c, 1).fillCircle(x, 76, 4.2); g.fillStyle(0xf0d48a, 1).fillCircle(x, 76, 3); }
}

/** The baked texture of a settlement (cached by faction, tier, detail and night). */
export function settlementTexture(scene: Phaser.Scene, faction: string, tier: TierId, detail: 'near' | 'far', night: boolean): string {
  return bake(scene, `settle:${faction}:${tier}:${detail}:${night ? 1 : 0}`, SETTLE_SIZE, SETTLE_SIZE, (g) => (detail === 'near' ? drawNear(g, faction, tier, night) : drawFar(g, faction, tier, night)));
}
