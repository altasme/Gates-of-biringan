import Phaser from 'phaser';
import { bake } from '../ui/bake';
export { KNOWN_ASSETS } from './improvementAssets';

/**
 * Map art for tile improvements: one small baked picture per asset reference (see `asset` in improvements.json), level (1-3: more plots/logs/shafts) and state
 * (under construction = pale scaffold; inactive = grey with a purple cross, because the hex is Corrupted or Blighted). Drawn procedurally, so no image files are needed.
 * Every asset reference in the data has a picture here; an unknown one falls back to a plain marker (and a test checks that none does).
 */
export const ART_W = 72, ART_H = 60;
type G = Phaser.GameObjects.Graphics;
const cx = ART_W / 2, cy = ART_H / 2;

const paddies = (g: G, n: number, c: { soil: number; crop: number; water: number }): void => { // rows of flooded plots
  for (let i = 0; i < n + 1; i++) { const y = 12 + i * 12; g.fillStyle(c.soil, 1).fillRoundedRect(8, y, 56, 10, 3); g.fillStyle(c.water, 0.85).fillRect(11, y + 2, 50, 6); g.fillStyle(c.crop, 1); for (let x = 14; x < 60; x += 7) g.fillRect(x, y + 3, 2, 4); }
};
const gardens = (g: G, n: number): void => { // round garden plots with a palm
  for (let i = 0; i < n + 1; i++) { const x = 16 + i * 20, y = 34 - (i % 2) * 10; g.fillStyle(0x6b4a2a, 1).fillCircle(x, y, 10); g.fillStyle(0x58b04a, 1).fillCircle(x, y, 7); g.fillStyle(0xe8c04a, 1).fillCircle(x - 2, y - 1, 2); g.fillStyle(0xe06a5a, 1).fillCircle(x + 3, y + 2, 2); }
  g.lineStyle(3, 0x7a5230, 1).lineBetween(58, 46, 56, 20); g.fillStyle(0x3d9a4a, 1).fillTriangle(56, 20, 44, 26, 52, 16).fillTriangle(56, 20, 68, 26, 60, 16);
};
const fields = (g: G, n: number): void => { // crop rows with a blue irrigation channel
  g.fillStyle(0x8a6a3a, 1).fillRoundedRect(8, 10, 56, 42, 4); g.fillStyle(0x4aa0e0, 1).fillRect(8, 29, 56, 5);
  for (let r = 0; r < n + 2; r++) { const y = r < (n + 2) / 2 ? 14 + r * 6 : 38 + (r - (n + 2) / 2) * 6; g.fillStyle(0x79c24a, 1).fillRect(12, y, 48, 3); }
};
const terraces = (g: G, n: number): void => { // stepped curved terraces climbing a slope
  for (let i = 0; i < n + 2; i++) { const y = 46 - i * 10, w = 56 - i * 8; g.fillStyle(0x6d8f3a, 1).fillRoundedRect(cx - w / 2, y, w, 9, 4); g.fillStyle(0x4aa0e0, 0.8).fillRect(cx - w / 2 + 4, y + 5, w - 8, 2); g.lineStyle(2, 0x4a4a3a, 1).lineBetween(cx - w / 2, y + 9, cx + w / 2, y + 9); }
};
const roots = (g: G, n: number): void => { // raised beds with leafy root crops
  for (let i = 0; i < n + 2; i++) { const x = 10 + (i % 3) * 19, y = 38 - Math.floor(i / 3) * 14; g.fillStyle(0x6b4a2a, 1).fillRoundedRect(x, y, 17, 12, 4); g.fillStyle(0x5aa04a, 1).fillTriangle(x + 4, y + 2, x + 8, y - 7, x + 12, y + 2); g.fillStyle(0xd08a3a, 1).fillCircle(x + 8, y + 9, 3); }
};
const lumber = (g: G, n: number): void => { for (let i = 0; i < n + 2; i++) { const x = 14 + (i % 3) * 18, y = 40 - Math.floor(i / 3) * 12; g.fillStyle(0x8a5a2a, 1).fillRoundedRect(x, y, 30, 10, 4); g.fillStyle(0xd8a860, 1).fillCircle(x + 3, y + 5, 4); } g.fillStyle(0x6a6a72, 1).fillRect(46, 12, 14, 4).fillRect(52, 12, 3, 16); };
const mine = (g: G, n: number): void => { g.fillStyle(0x4a4a52, 1).fillTriangle(8, 52, 36, 8, 64, 52); g.fillStyle(0x16121c, 1).fillRoundedRect(26, 32, 20, 20, 5); for (let i = 0; i < n + 1; i++) { g.fillStyle(0xf0d048, 1).fillCircle(16 + i * 10, 48 - (i % 2) * 5, 3); } g.lineStyle(3, 0xb08a4a, 1).lineBetween(26, 52, 26, 34).lineBetween(46, 52, 46, 34); };
const iron = (g: G, n: number): void => { // a pit with a headframe over a rust-red ore bed
  g.fillStyle(0x5a3a2a, 1).fillTriangle(6, 52, 36, 14, 66, 52); g.fillStyle(0x16121c, 1).fillRoundedRect(26, 34, 20, 18, 5); g.lineStyle(3, 0x8a8a92, 1).lineBetween(20, 34, 36, 12).lineBetween(52, 34, 36, 12);
  for (let i = 0; i < n + 1; i++) { g.fillStyle(0xc0603a, 1).fillRect(14 + i * 14, 50 - i, 9, 5); }
};
const PAINT: Record<string, (g: G, n: number) => void> = {
  'improvement:rice_paddies': (g, n) => paddies(g, n, { soil: 0x7a5a32, crop: 0x6ec04a, water: 0x58a8e0 }), 'improvement:island_gardens': gardens, 'improvement:irrigated_fields': fields,
  'improvement:rice_terraces': terraces, 'improvement:root_gardens': roots, 'improvement:lumber_yard': lumber, 'improvement:gold_mine': mine, 'improvement:iron_diggings': iron,
};

/** The baked texture key for an improvement picture. `level` 0 = first construction (scaffold look), `building` = an upgrade is in progress (pale overlay), `inactive` = Corrupted/Blighted. */
export function improvementTexture(scene: Phaser.Scene, asset: string, level: number, state: { building: boolean; inactive: boolean }): string {
  const lv = Math.max(0, Math.min(3, level)), key = `impr:${asset}:${lv}:${state.building ? 1 : 0}:${state.inactive ? 1 : 0}`;
  return bake(scene, key, ART_W, ART_H, (g) => {
    const paint = PAINT[asset];
    if (paint) paint(g, Math.max(0, lv - 1)); else { g.fillStyle(0xc0c0c0, 1).fillCircle(cx, cy, 10); }
    if (state.building) { g.fillStyle(0xf4ecd0, lv === 0 ? 0.7 : 0.3).fillRoundedRect(4, 6, ART_W - 8, ART_H - 12, 6); g.lineStyle(2, 0x8a6a3a, 1); for (let x = 10; x < ART_W - 6; x += 12) g.lineBetween(x, 52, x + 6, 10); }
    if (state.inactive) { g.fillStyle(0x2a2430, 0.62).fillRoundedRect(4, 6, ART_W - 8, ART_H - 12, 6); g.lineStyle(4, 0xb070e0, 0.95).lineBetween(cx - 14, cy - 12, cx + 14, cy + 12).lineBetween(cx + 14, cy - 12, cx - 14, cy + 12); }
    g.lineStyle(2, 0x140f1c, 0.7).strokeRoundedRect(4, 6, ART_W - 8, ART_H - 12, 6);
  });
}
