import Phaser from 'phaser';
import { hexToPixel } from '../../sim/campaign/hex';
import { MAP } from '../../sim/campaign/world';
import { WORLD_H, WORLD_W } from '../WorldRenderer';

/** How far the parchment reaches beyond the land on every side (world px). */
export const BORDER_MARGIN = 560;
/** The parchment is painted at half resolution (it is soft by nature, and seen mostly zoomed out); scaled 2x in the world. */
const K = 0.5;
const INK = '58, 38, 20';

/** A small seeded random (the same world always gets the same sheet). */
function rng(seed: number): () => number { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * The world's outer edge as an old chart (director: "the whole external edge of the overworld map must look like an ancient map"): an aged
 * parchment sheet with a torn, scorched rim, the sea drawn in sepia with engraved contour lines following the coast and inked waves, a
 * graduated double-rule border, a compass rose and a title cartouche. An original design, painted procedurally on one canvas under the
 * terrain. Presentation only.
 */
export function createMapBorder(scene: Phaser.Scene, seed: number, title: string): Phaser.GameObjects.Image {
  const key = `map:border:${seed}`;
  if (!scene.textures.exists(key)) {
    const M = BORDER_MARGIN, W = Math.ceil((WORLD_W + 2 * M) * K), H = Math.ceil((WORLD_H + 2 * M) * K), r = rng(seed * 7919 + 17);
    const tex = scene.textures.createCanvas(key, W, H)!, c = tex.getContext();
    const X = (x: number): number => (x + M) * K, Y = (y: number): number => (y + M) * K;
    // 1. The torn sheet: an irregular outline, everything outside it left transparent (the camera's dark "table" shows there).
    const edge: [number, number][] = [], inset = 18, step = 14;
    const jag = (): number => inset + r() * 16 + (r() < 0.08 ? r() * 22 : 0);
    for (let x = inset; x < W - inset; x += step) edge.push([x, jag()]);
    for (let y = inset; y < H - inset; y += step) edge.push([W - jag(), y]);
    for (let x = W - inset; x > inset; x -= step) edge.push([x, H - jag()]);
    for (let y = H - inset; y > inset; y -= step) edge.push([jag(), y]);
    c.save(); c.beginPath(); edge.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip();
    // 2. Parchment: warm base, mottled stains, faint fibres.
    c.fillStyle = '#d8c294'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) {
      const x = r() * W, y = r() * H, rad = 20 + r() * 140, dark = r() < 0.55, g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, dark ? `rgba(120, 84, 40, ${0.04 + r() * 0.07})` : `rgba(250, 236, 200, ${0.05 + r() * 0.08})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    c.lineWidth = 0.6; for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H, a = r() * Math.PI, l = 3 + r() * 9; c.strokeStyle = `rgba(110, 80, 45, ${0.05 + r() * 0.08})`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    // 3. The sea: a pale sepia-green wash that deepens toward the coast.
    const hexPath = (rad: number): void => { c.beginPath(); for (let row = 0; row < MAP.rows; row++) for (let col = 0; col < MAP.cols; col++) { if (row > 0 && row < MAP.rows - 1 && col > 0 && col < MAP.cols - 1) continue; const p = hexToPixel({ col, row }, MAP.hexSize); for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 6, px = X(p.x + rad * Math.cos(a)), py = Y(p.y + rad * Math.sin(a)); if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); } };
    const landRect = (grow: number, fresh = true): void => { if (fresh) c.beginPath(); c.rect(X(-grow), Y(-grow), (WORLD_W + 2 * grow) * K, (WORLD_H + 2 * grow) * K); };
    for (let g = 140; g > 0; g -= 20) { landRect(g); c.fillStyle = `rgba(118, 128, 96, ${0.035})`; c.fill(); }
    // 4. Engraved coast lines: rings that follow the hex coast outward, each a thin ink line (fill the grown coast, then the sea back inside it).
    const rings = [170, 135, 104, 78];
    rings.forEach((g, i) => { hexPath(MAP.hexSize + g); landRect(g * 0.35, false); c.fillStyle = `rgba(${INK}, ${0.32 - i * 0.04})`; c.fill('nonzero'); hexPath(MAP.hexSize + g - 1.8 / K); landRect(g * 0.35 - 1.8 / K, false); c.fillStyle = i === rings.length - 1 ? 'rgba(196, 184, 140, 1)' : `rgba(206, 190, 146, 1)`; c.fill('nonzero'); });
    // 5. Inked waves scattered over the open sea (kept off the coast lines and the border).
    c.strokeStyle = `rgba(${INK}, 0.38)`; c.lineWidth = 1.1;
    for (let i = 0; i < 520; i++) {
      const x = r() * W, y = r() * H, wx = x / K - M, wy = y / K - M;
      const out = Math.max(-wx, wx - WORLD_W, -wy, wy - WORLD_H); if (out < 210 || out > M - 150) continue;
      const s = 4 + r() * 4; c.beginPath(); c.moveTo(x - s * 2, y); c.quadraticCurveTo(x - s, y - s, x, y); c.quadraticCurveTo(x + s, y - s, x + s * 2, y); c.stroke();
      if (r() < 0.5) { c.beginPath(); c.moveTo(x - s, y + s * 0.9); c.quadraticCurveTo(x, y + s * 0.1, x + s, y + s * 0.9); c.stroke(); }
    }
    // 6. The border: a double rule with a graduated band between (alternate filled degree marks), drawn in from the sheet's edge.
    const b0 = 58, b1 = 74;
    c.strokeStyle = `rgba(${INK}, 0.85)`; c.lineWidth = 2.2; c.strokeRect(b0, b0, W - 2 * b0, H - 2 * b0); c.lineWidth = 1.2; c.strokeRect(b1, b1, W - 2 * b1, H - 2 * b1);
    c.fillStyle = `rgba(${INK}, 0.7)`; const seg = 26;
    for (let x = b0, k = 0; x < W - b0; x += seg, k++) if (k % 2 === 0) { const w = Math.min(seg, W - b0 - x); c.fillRect(x, b0 + 2, w, b1 - b0 - 4); c.fillRect(x, H - b1 + 2, w, b1 - b0 - 4); }
    for (let y = b1, k = 0; y < H - b1; y += seg, k++) if (k % 2 === 0) { const h = Math.min(seg, H - b1 - y); c.fillRect(b0 + 2, y, b1 - b0 - 4, h); c.fillRect(W - b1 + 2, y, b1 - b0 - 4, h); }
    c.lineWidth = 0.8; c.strokeRect(b1 + 6, b1 + 6, W - 2 * b1 - 12, H - 2 * b1 - 12);
    // Corner rosettes.
    for (const [cx, cy] of [[b0 + 8, b0 + 8], [W - b0 - 8, b0 + 8], [b0 + 8, H - b0 - 8], [W - b0 - 8, H - b0 - 8]] as [number, number][]) { c.fillStyle = '#d8c294'; c.beginPath(); c.arc(cx, cy, 15, 0, Math.PI * 2); c.fill(); c.strokeStyle = `rgba(${INK}, 0.85)`; c.lineWidth = 1.6; c.stroke(); star(c, cx, cy, 13, 4, 8); }
    // 7. Compass rose (lower right sea) and the title cartouche (upper left sea).
    compass(c, W - b1 - 120, H - b1 - 120, 92);
    cartouche(c, b1 + 40, b1 + 34, title);
    // 8. Age: scorched, darkened rim and a soft vignette.
    for (const [x0, y0, x1, y1] of [[0, 0, 0, 90], [0, H, 0, H - 90], [0, 0, 90, 0], [W, 0, W - 90, 0]] as [number, number, number, number][]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(70, 40, 14, 0.75)'); g.addColorStop(0.35, 'rgba(110, 70, 30, 0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    c.restore();
    c.strokeStyle = 'rgba(48, 26, 10, 0.9)'; c.lineWidth = 2; c.beginPath(); edge.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.stroke();
    tex.refresh();
  }
  return scene.add.image(-BORDER_MARGIN, -BORDER_MARGIN, key).setOrigin(0, 0).setScale(1 / K).setDepth(-1);
}

function star(c: CanvasRenderingContext2D, x: number, y: number, R: number, r: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2, b = a + Math.PI / n, b2 = a - Math.PI / n;
    c.fillStyle = `rgba(${INK}, 0.9)`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + R * Math.cos(a), y + R * Math.sin(a)); c.lineTo(x + r * Math.cos(b), y + r * Math.sin(b)); c.closePath(); c.fill();
    c.fillStyle = 'rgba(236, 222, 186, 1)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + R * Math.cos(a), y + R * Math.sin(a)); c.lineTo(x + r * Math.cos(b2), y + r * Math.sin(b2)); c.closePath(); c.fill();
    c.strokeStyle = `rgba(${INK}, 0.9)`; c.lineWidth = 0.8; c.stroke();
  }
}

function compass(c: CanvasRenderingContext2D, x: number, y: number, R: number): void {
  c.strokeStyle = `rgba(${INK}, 0.8)`;
  for (const [rad, w] of [[R, 1.6], [R - 6, 0.8], [R * 0.55, 1]] as [number, number][]) { c.lineWidth = w; c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.stroke(); }
  c.lineWidth = 0.6; for (let i = 0; i < 32; i++) { const a = (Math.PI * 2 * i) / 32; c.beginPath(); c.moveTo(x + Math.cos(a) * (R - 6), y + Math.sin(a) * (R - 6)); c.lineTo(x + Math.cos(a) * (R + 60), y + Math.sin(a) * (R + 60)); c.strokeStyle = `rgba(${INK}, ${i % 4 === 0 ? 0.28 : 0.12})`; c.stroke(); }
  c.save(); c.translate(x, y); c.rotate(Math.PI / 8); star(c, 0, 0, R * 0.62, R * 0.12, 8); c.restore();
  star(c, x, y, R * 0.95, R * 0.16, 4);
  c.fillStyle = 'rgba(236, 222, 186, 1)'; c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill(); c.strokeStyle = `rgba(${INK}, 0.9)`; c.stroke();
  c.fillStyle = `rgba(${INK}, 0.95)`; c.font = 'bold 24px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText('N', x, y - R - 6);
}

function cartouche(c: CanvasRenderingContext2D, x: number, y: number, title: string): void {
  c.font = 'italic bold 30px Georgia, serif'; const tw = c.measureText(title).width, w = tw + 90, h = 62;
  // A scroll: the plate with curled ends.
  c.fillStyle = 'rgba(232, 214, 172, 1)'; c.strokeStyle = `rgba(${INK}, 0.9)`; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(x + 18, y); c.lineTo(x + w - 18, y); c.quadraticCurveTo(x + w - 4, y + h / 2, x + w - 18, y + h); c.lineTo(x + 18, y + h); c.quadraticCurveTo(x + 4, y + h / 2, x + 18, y); c.closePath(); c.fill(); c.stroke();
  for (const [cx, dir] of [[x + 14, -1], [x + w - 14, 1]] as [number, number][]) { c.beginPath(); c.ellipse(cx + dir * 6, y + h / 2, 10, h / 2 - 2, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(214, 194, 150, 1)'; c.fill(); c.stroke(); c.beginPath(); c.ellipse(cx + dir * 6, y + h / 2, 4, h / 2 - 12, 0, 0, Math.PI * 2); c.stroke(); }
  c.lineWidth = 0.8; c.strokeRect(x + 28, y + 7, w - 56, h - 14);
  c.fillStyle = `rgba(${INK}, 0.95)`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(title, x + w / 2, y + h / 2 + 1);
}
