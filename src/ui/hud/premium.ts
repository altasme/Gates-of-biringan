import Phaser from 'phaser';
import { assetEntry } from '../../render/campaign/assetRegistry';
import { TITLE_FONT, UI_FONT } from '../theme';
import { art, canvasKey, type Img } from './hudStyle';

/*
 * Premium HUD pieces (BV-117, briefs/batch-26-premium-hud.md): the faction medallion, resource sockets, title ribbon, minimap frame, turn
 * medallion, rail spine and screen vignette. Every piece is drawn here in the antique-gold-on-lacquer style of the painted kit and takes its
 * painted art once delivered. Images that only a painter can make (ruler and general portraits, settlement and terrain cards) show a
 * labelled placeholder with the asset id and its aspect ratio until they arrive.
 */

const GOLD = ['#5a3d14', '#a8782c', '#f3d98e', '#c99a3e', '#6b4716']; // dark -> light -> dark: a turned-metal gradient
const metal = (c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): CanvasGradient => {
  const g = c.createLinearGradient(x0, y0, x1, y1); GOLD.forEach((s, i) => g.addColorStop(i / (GOLD.length - 1), s)); return g;
};
const rr = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
  c.beginPath(); if (typeof c.roundRect === 'function') c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** The aspect ratio of an asset's target size, e.g. "4:5". */
export function ratioOf(id: string): string {
  const s = assetEntry(id).size; if (!s?.w || !s.h) return '';
  const k = gcd(Math.round(s.w), Math.round(s.h)); return `${Math.round(s.w) / k}:${Math.round(s.h) / k}`;
}

/** Cover-fit an image into a box (the box is filled, the overflow cropped at the centre). */
function cover(c: CanvasRenderingContext2D, img: Img, x: number, y: number, w: number, h: number): void {
  const f = Math.max(w / img.width, h / img.height), sw = w / f, sh = h / f;
  c.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

/**
 * An image slot: the delivered painting cover-fitted into w x h (rounded or round), or a placeholder that says which image goes there:
 * hatched dark lacquer, a dashed gold outline, "IMAGE NEEDED", the asset id and its aspect ratio. Baked once per size.
 */
export function slotKey(scene: Phaser.Scene, id: string, w: number, h: number, round = false): string {
  w = Math.round(w); h = Math.round(h);
  const img = art(scene, id), shape = (c: CanvasRenderingContext2D): void => { if (round) { c.beginPath(); c.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2); } else rr(c, 0, 0, w, h, 6); };
  if (img) return canvasKey(scene, `slot:${id}:${w}x${h}:${round ? 1 : 0}`, w, h, (c) => { c.save(); shape(c); c.clip(); cover(c, img, 0, 0, w, h); c.restore(); });
  return canvasKey(scene, `slot:ph:${id}:${w}x${h}:${round ? 1 : 0}`, w, h, (c) => {
    c.save(); shape(c); c.clip();
    const bg = c.createRadialGradient(w / 2, h * 0.4, 4, w / 2, h / 2, Math.max(w, h) * 0.75); bg.addColorStop(0, '#2a2438'); bg.addColorStop(1, '#0d0b14');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(233,207,138,0.09)'; c.lineWidth = 2;
    for (let k = -h; k < w; k += 11) { c.beginPath(); c.moveTo(k, h); c.lineTo(k + h, 0); c.stroke(); }
    c.restore();
    c.save(); c.setLineDash([6, 5]); c.strokeStyle = 'rgba(233,207,138,0.75)'; c.lineWidth = 1.5;
    if (round) { c.beginPath(); c.arc(w / 2, h / 2, Math.min(w, h) / 2 - 3, 0, Math.PI * 2); } else rr(c, 3, 3, w - 6, h - 6, 4);
    c.stroke(); c.restore();
    // The label: what goes here, the asset id (broken at underscores to fit), the aspect ratio.
    const s = Math.max(9, Math.min(15, w / 9)), lines = ['IMAGE NEEDED', ...wrapId(c, id, w - 16, s), ratioOf(id)].filter(Boolean);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const lh = s * 1.25; let y = h / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((t, i) => {
      c.font = `${i === 0 || i === lines.length - 1 ? 'bold ' : ''}${i === lines.length - 1 ? Math.round(s * 1.25) : s}px ${UI_FONT}`;
      c.fillStyle = i === 0 ? 'rgba(233,207,138,0.6)' : i === lines.length - 1 ? '#f3d98e' : 'rgba(239,226,196,0.85)';
      c.fillText(t, w / 2, y); y += lh;
    });
  });
}
function wrapId(c: CanvasRenderingContext2D, id: string, maxW: number, size: number): string[] {
  c.font = `${size}px ${UI_FONT}`; const out: string[] = []; let cur = '';
  for (const p of id.split('_')) { const next = cur ? `${cur}_${p}` : p; if (cur && c.measureText(next).width > maxW) { out.push(`${cur}_`); cur = p; } else cur = next; }
  if (cur) out.push(cur); return out;
}

/** A round gold medallion ring (outer bevel, beaded inner rim, four notches), transparent inside; the painted ring once delivered. */
export function medallionKey(scene: Phaser.Scene, d: number, artId = 'hud_medallion_ring', shadow = true): string {
  d = Math.round(d); const img = art(scene, artId);
  return canvasKey(scene, `prem:medal:${artId}:${d}:${img ? 1 : 0}:${shadow ? 1 : 0}`, d + 12, d + 14, (c) => {
    const cx = d / 2 + 6, cy = d / 2 + 6, R = d / 2;
    if (shadow) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(cx, cy + 4, R + 2, 0, Math.PI * 2); c.fill(); }
    if (img) { c.drawImage(img, 6, 6, d, d); return; }
    const ring = (r0: number, r1: number, fill: CanvasGradient | string): void => { c.beginPath(); c.arc(cx, cy, r0, 0, Math.PI * 2); c.arc(cx, cy, r1, 0, Math.PI * 2, true); c.fillStyle = fill; c.fill(); };
    ring(R, R * 0.8, metal(c, cx - R, cy - R, cx + R, cy + R));
    ring(R * 0.97, R * 0.93, 'rgba(255,240,200,0.35)');
    ring(R * 0.83, R * 0.8, '#2a1b08');
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; c.beginPath(); c.arc(cx + Math.cos(a) * R * 0.885, cy + Math.sin(a) * R * 0.885, R * 0.028, 0, Math.PI * 2); c.fillStyle = '#fbe7a8'; c.fill(); }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 - Math.PI / 2; c.save(); c.translate(cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9); c.rotate(a + Math.PI / 4);
      c.fillStyle = metal(c, -R * 0.1, -R * 0.1, R * 0.1, R * 0.1); c.fillRect(-R * 0.085, -R * 0.085, R * 0.17, R * 0.17); c.strokeStyle = '#3a2508'; c.lineWidth = 1.2; c.strokeRect(-R * 0.085, -R * 0.085, R * 0.17, R * 0.17); c.restore();
    }
    c.lineWidth = 1.5; c.strokeStyle = '#2a1b08'; c.beginPath(); c.arc(cx, cy, R - 0.75, 0, Math.PI * 2); c.stroke();
  });
}

/** A recessed resource socket: dark lacquer well with an inner shadow and a gold hairline. */
export function socketKey(scene: Phaser.Scene, w: number, h: number): string {
  w = Math.round(w); h = Math.round(h);
  return canvasKey(scene, `prem:socket:${w}x${h}`, w, h, (c) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#05040a'); g.addColorStop(0.5, '#120f1c'); g.addColorStop(1, '#1c1726');
    rr(c, 0.5, 0.5, w - 1, h - 1, h / 2); c.fillStyle = g; c.fill();
    c.save(); rr(c, 0.5, 0.5, w - 1, h - 1, h / 2); c.clip(); c.shadowColor = 'rgba(0,0,0,0.9)'; c.shadowBlur = 6; c.shadowOffsetY = 2; c.lineWidth = 4; c.strokeStyle = '#000'; rr(c, -1.5, -1.5, w + 3, h + 3, h / 2); c.stroke(); c.restore();
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(201,154,62,0.85)'; rr(c, 0.75, 0.75, w - 1.5, h - 1.5, h / 2); c.stroke();
    c.lineWidth = 1; c.strokeStyle = 'rgba(255,236,190,0.12)'; c.beginPath(); c.moveTo(h / 2, h - 1.5); c.lineTo(w - h / 2, h - 1.5); c.stroke();
  });
}

/** A title ribbon: a crimson-lacquer banner with gold borders and swallow-tail ends (the painted ribbon once delivered, three-sliced). */
export function ribbonKey(scene: Phaser.Scene, w: number, h: number, tone: 'crimson' | 'navy' = 'crimson'): string {
  w = Math.round(w); h = Math.round(h); const img = art(scene, 'hud_ribbon');
  return canvasKey(scene, `prem:ribbon:${w}x${h}:${tone}:${img ? 1 : 0}`, w, h + 4, (c) => {
    if (img) { const z = h / img.height, cap = Math.min(img.height * 1.2, img.width / 3); c.drawImage(img, 0, 0, cap, img.height, 0, 0, cap * z, h); c.drawImage(img, cap, 0, img.width - 2 * cap, img.height, cap * z, 0, w - 2 * cap * z, h); c.drawImage(img, img.width - cap, 0, cap, img.height, w - cap * z, 0, cap * z, h); return; }
    const t = h * 0.5, body = (): void => { c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w - t * 0.7, h / 2); c.lineTo(w, h); c.lineTo(0, h); c.lineTo(t * 0.7, h / 2); c.closePath(); };
    c.save(); c.translate(0, 3); body(); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(); c.restore();
    body(); const g = c.createLinearGradient(0, 0, 0, h);
    if (tone === 'crimson') { g.addColorStop(0, '#8c2a22'); g.addColorStop(0.5, '#5e1712'); g.addColorStop(1, '#3a0d0a'); } else { g.addColorStop(0, '#26304e'); g.addColorStop(0.5, '#161c33'); g.addColorStop(1, '#0c1020'); }
    c.fillStyle = g; c.fill();
    c.lineWidth = 2; c.strokeStyle = metal(c, 0, 0, w, h); body(); c.stroke();
    c.lineWidth = 1; c.strokeStyle = 'rgba(243,217,142,0.55)'; c.beginPath(); c.moveTo(t, 4.5); c.lineTo(w - t, 4.5); c.moveTo(t, h - 4.5); c.lineTo(w - t, h - 4.5); c.stroke();
  });
}

/** An ornate frame around a picture or the minimap: a turned-gold bevel with corner bosses, transparent inside. */
export function ornateFrameKey(scene: Phaser.Scene, w: number, h: number, artId?: string): string {
  w = Math.round(w); h = Math.round(h); const img = artId ? art(scene, artId) : undefined;
  return canvasKey(scene, `prem:frame:${artId ?? '-'}:${w}x${h}:${img ? 1 : 0}`, w + 16, h + 18, (c) => {
    const x = 8, y = 8, b = 7;
    c.fillStyle = 'rgba(0,0,0,0.5)'; rr(c, x - 2, y + 2, w + 4, h + 6, 8); c.fill();
    if (img) { c.drawImage(img, x - 6, y - 6, w + 12, h + 12); return; }
    c.save(); c.beginPath(); c.rect(x - b, y - b, w + 2 * b, h + 2 * b); c.rect(x, y, w, h); c.fillStyle = metal(c, x - b, y - b, x + w + b, y + h + b); c.fill('evenodd'); c.restore();
    c.lineWidth = 1.2; c.strokeStyle = '#2a1b08'; rr(c, x - b + 0.6, y - b + 0.6, w + 2 * b - 1.2, h + 2 * b - 1.2, 8); c.stroke(); rr(c, x - 0.6, y - 0.6, w + 1.2, h + 1.2, 3); c.stroke();
    c.strokeStyle = 'rgba(255,240,200,0.4)'; c.lineWidth = 1; rr(c, x - b + 2.5, y - b + 2.5, w + 2 * b - 5, h + 2 * b - 5, 7); c.stroke();
    for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]] as const) {
      c.save(); c.translate(px, py); c.rotate(Math.PI / 4); c.fillStyle = metal(c, -8, -8, 8, 8); c.fillRect(-7, -7, 14, 14); c.strokeStyle = '#2a1b08'; c.lineWidth = 1.2; c.strokeRect(-7, -7, 14, 14);
      c.fillStyle = '#7a1f18'; c.beginPath(); c.arc(0, 0, 3, 0, Math.PI * 2); c.fill(); c.restore();
    }
  });
}

/** The navigation spine: a tall lacquer column with gold edges and a pointed finial, behind the rail of view buttons. */
export function spineKey(scene: Phaser.Scene, w: number, h: number): string {
  w = Math.round(w); h = Math.round(h);
  return canvasKey(scene, `prem:spine:${w}x${h}`, w, h, (c) => {
    const tip = w * 0.5, body = (): void => { c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h - tip); c.lineTo(w / 2, h); c.lineTo(0, h - tip); c.closePath(); };
    body(); const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#07060c'); g.addColorStop(0.5, '#181428'); g.addColorStop(1, '#07060c'); c.fillStyle = g; c.globalAlpha = 0.92; c.fill(); c.globalAlpha = 1;
    c.lineWidth = 2.5; c.strokeStyle = metal(c, 0, 0, w, h); body(); c.stroke();
    c.lineWidth = 1; c.strokeStyle = 'rgba(243,217,142,0.25)'; c.beginPath(); c.moveTo(5, 0); c.lineTo(5, h - tip - 2); c.moveTo(w - 5, 0); c.lineTo(w - 5, h - tip - 2); c.stroke();
    c.fillStyle = metal(c, w / 2 - 7, h - 20, w / 2 + 7, h - 6); c.beginPath(); c.arc(w / 2, h - tip * 0.55, 6, 0, Math.PI * 2); c.fill();
  });
}

/** A soft dark vignette over the map's edges, so the HUD sits in a pool of shade and the eye goes to the centre. */
export function vignetteKey(scene: Phaser.Scene, w: number, h: number): string {
  w = Math.round(w); h = Math.round(h);
  return canvasKey(scene, `prem:vignette:${w}x${h}`, w, h, (c) => {
    const g = c.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.38, w / 2, h * 0.52, Math.hypot(w, h) * 0.62);
    g.addColorStop(0, 'rgba(6,5,12,0)'); g.addColorStop(0.6, 'rgba(6,5,12,0.28)'); g.addColorStop(1, 'rgba(6,5,12,0.72)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}

/** The serif display text used on ribbons and medallions. */
export function displayText(scene: Phaser.Scene, x: number, y: number, text: string, size: number, color = '#f6e7bf'): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, { fontFamily: TITLE_FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#140a04', strokeThickness: Math.max(3, size / 6), shadow: { offsetX: 0, offsetY: 2, color: '#000', blur: 4, fill: true } });
}

/** Faction id -> the id part its painted assets use. */
export const ART_FACTION: Record<string, string> = { tagalog: 'lusong', pintado: 'pintado', moro: 'sultanates', cordillera: 'highland', aswang: 'aswang' };
export const artFaction = (f: string): string => ART_FACTION[f] ?? 'lusong';

/** A soft gold glow (an ellipse that fades to nothing) to pulse behind the control the player should press next. */
export function glowKey(scene: Phaser.Scene, w: number, h: number, rgb = '243,206,110'): string {
  w = Math.round(w); h = Math.round(h);
  return canvasKey(scene, `prem:glow:${w}x${h}:${rgb}`, w, h, (c) => {
    c.save(); c.translate(w / 2, h / 2); c.scale(1, h / w); const g = c.createRadialGradient(0, 0, 0, 0, 0, w / 2);
    g.addColorStop(0, `rgba(${rgb},0.55)`); g.addColorStop(0.55, `rgba(${rgb},0.22)`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, w / 2, 0, Math.PI * 2); c.fill(); c.restore();
  });
}

/* ---------- Motion (BV-121): light, looping touches that make the HUD feel alive. Cheap enough for a phone: baked frames, few particles. ---------- */

/**
 * A light gleam that sweeps across a baked gold piece now and then. The band is cut to the piece's own shape (baked frames, drawn additively
 * on top), so it never spills outside the gold. `every` ms between sweeps, the first after `delay` ms.
 */
export function addGleam(scene: Phaser.Scene, keep: <T extends Phaser.GameObjects.GameObject>(o: T) => T, x: number, y: number, baseKey: string, depth: number, every = 7000, delay = 1500): Phaser.GameObjects.Sprite | undefined {
  if (!scene.textures.exists(baseKey)) return undefined;
  const src = scene.textures.get(baseKey).getSourceImage() as unknown as Img, w = src.width, h = src.height, N = 16, key = `gleam:${baseKey}`;
  if (!scene.textures.exists(key)) {
    const t = scene.textures.createCanvas(key, w * N, h); if (!t) return undefined;
    const c = t.context, tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; const tc = tmp.getContext('2d')!;
    for (let i = 0; i < N; i++) {
      const bw = 0.07 * (w + h), cx = -bw + ((w + h + 2 * bw) * i) / (N - 1); // the band's centre, measured as x + y (lines of equal x + y are the diagonals)
      tc.clearRect(0, 0, w, h); tc.globalCompositeOperation = 'source-over'; tc.drawImage(src, 0, 0);
      tc.globalCompositeOperation = 'source-in';
      const g = tc.createLinearGradient((cx - bw) / 2, (cx - bw) / 2, (cx + bw) / 2, (cx + bw) / 2); // a soft band across the diagonal
      g.addColorStop(0, 'rgba(255,246,214,0)'); g.addColorStop(0.5, 'rgba(255,248,224,0.95)'); g.addColorStop(1, 'rgba(255,246,214,0)');
      tc.fillStyle = g; tc.fillRect(0, 0, w, h);
      c.drawImage(tmp, i * w, 0); t.add(i, 0, i * w, 0, w, h);
    }
    t.refresh();
  }
  const anim = `${key}:sweep`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: Array.from({ length: N }, (_, i) => ({ key, frame: i })), frameRate: 26 });
  const s = keep(scene.add.sprite(x, y, key, 0).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
  s.on('animationcomplete', () => s.setVisible(false));
  const ev = scene.time.addEvent({ delay: every, startAt: Math.max(0, every - delay), loop: true, callback: () => { if (!s.active) { ev.remove(); return; } s.setVisible(true).play(anim); } });
  return s;
}

/** A small soft dot for sparks, embers and motes. */
export function sparkKey(scene: Phaser.Scene): string {
  return canvasKey(scene, 'prem:spark', 16, 16, (c) => {
    const g = c.createRadialGradient(8, 8, 0, 8, 8, 8); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 16, 16);
  });
}
