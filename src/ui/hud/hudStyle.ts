import Phaser from 'phaser';
import { bake } from '../bake';
import { assetEntry, isDelivered, textureKey } from '../../render/campaign/assetRegistry';
import { TITLE_FONT, UI, UI_FONT } from '../theme';

/**
 * Campaign HUD design system (BV-106, docs/visual-overhaul/HUD.md): one set of tokens for every HUD surface, text style, icon and timing,
 * so the top bar, navigation, notifications, context panel and controls read as one product.
 */
export const HUD = {
  space: 8,
  pad: 14,
  touch: 96,
  topBarH: 56,
  railX: 8,
  drawerW: 452,
  ms: 160,
  surface: 0x0e1120,
  surfaceAlpha: 1,
  rim: UI.gold,
  rimBright: UI.goldBright,
  parchment: '#efe2c4',
  text: UI.text,
  dim: UI.textDim,
  gold: UI.goldText,
  depth: { bar: 10, panel: 11, control: 12, drawer: 14, toast: 30 },
  priority: { critical: 0xd0544a, threat: 0xe08a3c, event: 0xe9cf8a, info: 0x9aa0b0 },
} as const;

export type TextKind = 'title' | 'body' | 'caption' | 'number' | 'heading';
export function hudText(scene: Phaser.Scene, x: number, y: number, text: string, kind: TextKind = 'body', wrap = 0, color?: string): Phaser.GameObjects.Text {
  const s: Record<TextKind, Phaser.Types.GameObjects.Text.TextStyle> = {
    title: { fontFamily: TITLE_FONT, fontSize: '22px', fontStyle: 'bold', color: HUD.parchment },
    heading: { fontFamily: TITLE_FONT, fontSize: '26px', fontStyle: 'bold', color: HUD.gold },
    body: { fontFamily: UI_FONT, fontSize: '18px', color: HUD.text, lineSpacing: 4 },
    caption: { fontFamily: UI_FONT, fontSize: '14px', fontStyle: 'bold', color: HUD.dim },
    number: { fontFamily: UI_FONT, fontSize: '20px', fontStyle: 'bold', color: HUD.text },
  };
  return scene.add.text(x, y, text, { ...s[kind], ...(color ? { color } : {}), stroke: '#0a0910', strokeThickness: 3, wordWrap: wrap ? { width: wrap } : undefined });
}


/** Fit a text object into a box: shrink its font step by step down to `minSize`, then cut whole lines (and finally words) and end with an ellipsis. */
export function fitText(t: Phaser.GameObjects.Text, maxW: number, maxH: number, minSize = 12): Phaser.GameObjects.Text {
  const full = t.text; let size = parseInt(String(t.style.fontSize), 10) || 18;
  const wrapped = !!t.style.wordWrapWidth; if (wrapped) t.setWordWrapWidth(maxW);
  const fits = (): boolean => t.width <= maxW + 0.5 && t.height <= maxH + 0.5;
  while (!fits() && size > minSize) { size -= 1; t.setFontSize(size); }
  if (fits()) return t;
  let words = full.split(' ');
  while (words.length > 1 && !fits()) { words = words.slice(0, -1); t.setText(words.join(' ').replace(/[\s,;:.-]+$/, '') + '…'); }
  return t;
}

/* ---------- Painted HUD kit (BV-108, briefs/batch-10-hud-kit.md). Each piece falls back to the drawn version until its art is loaded. ---------- */

export type Img = CanvasImageSource & { width: number; height: number };
/** The loaded image of a delivered HUD asset, or undefined (the drawn fallback is used). */
export function art(scene: Phaser.Scene, id: string): Img | undefined {
  if (!isDelivered(assetEntry(id)) || !scene.textures.exists(textureKey(id))) return undefined;
  return scene.textures.get(textureKey(id)).getSourceImage() as unknown as Img;
}
/** Bake a canvas drawing into a texture once (like bake(), for painted pieces drawn with the 2D canvas). */
export function canvasKey(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): string {
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  if (!t) return key;
  t.context.imageSmoothingQuality = 'high'; draw(t.context); t.refresh();
  return key;
}
/** Nine-slice: corners of `c` source px drawn at `dc` px, edges and centre stretched. */
function nine(ctx: CanvasRenderingContext2D, img: Img, c: number, x: number, y: number, w: number, h: number, dc: number): void {
  const W = img.width, H = img.height, sx = [0, c, W - c, W], dx = [x, x + dc, x + w - dc, x + w], sy = [0, c, H - c, H], dy = [y, y + dc, y + h - dc, y + h];
  const at = (a: number[], i: number): number => a[i] ?? 0;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ctx.drawImage(img, at(sx, i), at(sy, j), at(sx, i + 1) - at(sx, i), at(sy, j + 1) - at(sy, j), at(dx, i), at(dy, j), at(dx, i + 1) - at(dx, i), at(dy, j + 1) - at(dy, j));
}
/** Three-slice across: the end caps (`l` and `r` source px) keep their shape at the target height; the middle stretches. */
function three(ctx: CanvasRenderingContext2D, img: Img, l: number, r: number, x: number, y: number, w: number, h: number): void {
  const W = img.width, H = img.height, z = h / H, dl = Math.min(l * z, w / 2), dr = Math.min(r * z, w / 2);
  ctx.drawImage(img, 0, 0, l, H, x, y, dl, h);
  ctx.drawImage(img, l, 0, W - l - r, H, x + dl, y, w - dl - dr, h);
  ctx.drawImage(img, W - r, 0, r, H, x + w - dr, y, dr, h);
}
/** A painted sheet frame fitted (aspect kept) into a w x h box. */
function frameInto(ctx: CanvasRenderingContext2D, scene: Phaser.Scene, sheet: string, name: string, x: number, y: number, w: number, h: number): boolean {
  const files = assetEntry(sheet).files, r = files?.parts?.[name], img = art(scene, sheet);
  if (!files || !r || !img) return false;
  // Part rectangles are in source-image px; the loaded texture is the sheet at sheetScale (LOW: half of HIGH).
  const [rx, ry, rw, rh] = r, k = (files.sheetScale ?? 0.3) * (img.width / files.w), sx = rx * k, sy = ry * k, sw = rw * k, sh = rh * k, f = Math.min(w / sw, h / sh);
  ctx.drawImage(img, sx, sy, sw, sh, x + (w - sw * f) / 2, y + (h - sh * f) / 2, sw * f, sh * f);
  return true;
}
/** A soft rounded drop shadow under a painted piece. */
function roundShadow(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, a: number): void {
  c.save(); c.fillStyle = `rgba(0,0,0,${a})`; c.beginPath();
  if (typeof c.roundRect === 'function') c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
  c.fill(); c.restore();
}
/** Whether the painted tile is loaded (buttons too square for a plaque use it). */
export const hasPaintedTile = (scene: Phaser.Scene): boolean => !!art(scene, 'hud_tile');
const hasFrame = (scene: Phaser.Scene, sheet: string, name: string): boolean => !!art(scene, sheet) && !!assetEntry(sheet).files?.parts?.[name];

/** The HUD surface: navy-charcoal body, antique-gold rim, faint inner highlight. Baked once per size. */
export function surfaceKey(scene: Phaser.Scene, w: number, h: number, r = 10): string {
  w = Math.round(w); h = Math.round(h);
  const p = art(scene, 'hud_panel');
  if (p) return canvasKey(scene, `hud:psurface:${w}x${h}`, w + 8, h + 10, (c) => {
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(6, 9, w - 4, h - 4);
    nine(c, p, Math.round(p.width * 0.075), 4, 4, w, h, Math.min(30, w / 3, h / 3));
  });
  return bake(scene, `hud:surface:${w}x${h}:${r}`, w + 8, h + 10, (g) => {
    g.fillStyle(0x000000, 0.35).fillRoundedRect(4, 7, w, h, r);
    g.fillStyle(HUD.surface, HUD.surfaceAlpha).fillRoundedRect(4, 4, w, h, r);
    g.fillStyle(0x1b2036, 0.55).fillRoundedRect(6, 6, w - 4, Math.min(28, h / 3), { tl: r - 2, tr: r - 2, bl: 0, br: 0 });
    g.lineStyle(1.5, HUD.rim, 0.9).strokeRoundedRect(4, 4, w, h, r);
    g.lineStyle(1, 0xffffff, 0.07).strokeRoundedRect(7.5, 7.5, w - 7, h - 7, Math.max(2, r - 3));
  });
}
export function surface(scene: Phaser.Scene, x: number, y: number, w: number, h: number, r = 10): Phaser.GameObjects.Image {
  return scene.add.image(x - 4, y - 4, surfaceKey(scene, w, h, r)).setOrigin(0, 0);
}

/** Square lacquer tile behind icon buttons (normal, selected, pressed). */
export function tileKey(scene: Phaser.Scene, w: number, h: number, state: 'n' | 's' | 'p'): string {
  const p = art(scene, 'hud_tile');
  if (p) return canvasKey(scene, `hud:ptile:${w}x${h}:${state}`, w + 8, h + 10, (c) => {
    const y = 4 + (state === 'p' ? 2 : 0);
    roundShadow(c, 5, 8, w - 2, h - 2, Math.min(18, w / 4), 0.45); // rounded like the tile, so no square corners show
    nine(c, p, Math.round(p.width * 0.15), 4, y, w, h, Math.min(22, w / 3, h / 3));
    // Selected glows gold; pressed sinks and darkens. Only the tile's own pixels are tinted.
    if (state !== 'n') { c.globalCompositeOperation = 'source-atop'; c.fillStyle = state === 's' ? 'rgba(255,205,110,0.26)' : 'rgba(0,0,0,0.28)'; c.fillRect(0, 0, w + 8, h + 10); c.globalCompositeOperation = 'source-over'; }
  });
  return bake(scene, `hud:tile:${w}x${h}:${state}`, w + 8, h + 10, (g) => {
    const r = 12, y = 4 + (state === 'p' ? 2 : 0);
    g.fillStyle(0x000000, 0.4).fillRoundedRect(4, 8, w, h, r);
    g.fillStyle(state === 's' ? UI.activeLow : state === 'p' ? UI.pressed : 0x141729, 0.96).fillRoundedRect(4, y, w, h, r);
    g.fillStyle(state === 's' ? UI.activeHigh : 0x22273f, 0.6).fillRoundedRect(7, y + 3, w - 6, h * 0.42, { tl: r - 2, tr: r - 2, bl: 6, br: 6 });
    g.lineStyle(2, state === 's' ? UI.goldBright : UI.gold, 1).strokeRoundedRect(4, y, w, h, r);
    g.lineStyle(1, 0xffffff, state === 's' ? 0.2 : 0.08).strokeRoundedRect(7.5, y + 3.5, w - 7, h - 7, r - 3);
  });
}

/** Gold line icons (40 px box), drawn once. Every HUD icon comes from here so the set stays consistent. */
export type IconId = 'diplomacy' | 'settlements' | 'armies' | 'recruit' | 'territory' | 'reports' | 'bell' | 'save' | 'menu' | 'zoomIn' | 'zoomOut' | 'merge' | 'transfer' | 'next' | 'close' | 'details' | 'manage' | 'sun' | 'moon' | 'center' | 'page' | 'deselect' | 'build' | 'hourglass' | 'victory' | 'defeat';
const S = 40;
const ICONS: Record<IconId, (g: Phaser.GameObjects.Graphics) => void> = {
  // diplomacy: a sealed letter (drawn until a painted version is delivered)
  diplomacy: (g) => { g.strokeRect(6, 10, 28, 22); g.beginPath(); g.moveTo(6, 10); g.lineTo(20, 22); g.lineTo(34, 10); g.strokePath(); g.strokeCircle(20, 30, 4); },
  settlements: (g) => { g.strokeTriangle(6, 20, 20, 6, 34, 20); g.strokeRect(10, 20, 20, 14); g.strokeRect(17, 26, 6, 8); g.lineBetween(4, 36, 36, 36); },
  armies: (g) => { g.lineBetween(8, 34, 30, 6); g.lineBetween(32, 34, 10, 6); g.strokeTriangle(30, 6, 26, 7, 29, 10); g.strokeTriangle(10, 6, 14, 7, 11, 10); g.strokeCircle(20, 26, 7); },
  recruit: (g) => { g.strokeCircle(16, 12, 6); g.beginPath(); g.arc(16, 34, 12, Math.PI, 0); g.strokePath(); g.lineBetween(31, 10, 31, 22); g.lineBetween(25, 16, 37, 16); },
  territory: (g) => { const p = (cx: number, cy: number, r: number): Phaser.Math.Vector2[] => Array.from({ length: 6 }, (_, i) => new Phaser.Math.Vector2(cx + r * Math.cos((Math.PI / 3) * i - Math.PI / 6), cy + r * Math.sin((Math.PI / 3) * i - Math.PI / 6))); g.strokePoints(p(20, 20, 15), true); g.strokePoints(p(20, 20, 6), true); },
  reports: (g) => { g.strokeRect(9, 6, 22, 28); g.lineBetween(13, 13, 27, 13); g.lineBetween(13, 19, 27, 19); g.lineBetween(13, 25, 23, 25); g.strokeCircle(9, 6, 3); g.strokeCircle(31, 34, 3); },
  bell: (g) => { g.beginPath(); g.moveTo(8, 30); g.lineTo(11, 26); g.lineTo(11, 17); g.arc(20, 17, 9, Math.PI, 0); g.lineTo(29, 26); g.lineTo(32, 30); g.closePath(); g.strokePath(); g.strokeCircle(20, 34, 3); g.lineBetween(20, 5, 20, 8); },
  save: (g) => { g.strokeRect(7, 7, 26, 26); g.strokeRect(12, 7, 14, 9); g.strokeRect(12, 22, 16, 11); },
  menu: (g) => { g.lineBetween(8, 11, 32, 11); g.lineBetween(8, 20, 32, 20); g.lineBetween(8, 29, 32, 29); },
  zoomIn: (g) => { g.strokeCircle(17, 17, 11); g.lineBetween(25, 25, 34, 34); g.lineBetween(12, 17, 22, 17); g.lineBetween(17, 12, 17, 22); },
  zoomOut: (g) => { g.strokeCircle(17, 17, 11); g.lineBetween(25, 25, 34, 34); g.lineBetween(12, 17, 22, 17); },
  merge: (g) => { g.lineBetween(6, 8, 18, 20); g.lineBetween(6, 32, 18, 20); g.lineBetween(18, 20, 34, 20); g.strokeTriangle(34, 20, 28, 16, 28, 24); },
  transfer: (g) => { g.lineBetween(6, 14, 32, 14); g.strokeTriangle(34, 14, 28, 10, 28, 18); g.lineBetween(34, 27, 8, 27); g.strokeTriangle(6, 27, 12, 23, 12, 31); },
  next: (g) => { g.strokeTriangle(8, 8, 8, 32, 24, 20); g.lineBetween(30, 8, 30, 32); },
  close: (g) => { g.lineBetween(10, 10, 30, 30); g.lineBetween(30, 10, 10, 30); },
  details: (g) => { g.strokeCircle(20, 20, 14); g.lineBetween(20, 18, 20, 29); g.strokeCircle(20, 12, 1.5); },
  manage: (g) => { g.lineBetween(10, 34, 24, 18); g.beginPath(); g.moveTo(18, 12); g.lineTo(26, 4); g.lineTo(36, 14); g.lineTo(28, 22); g.closePath(); g.strokePath(); g.lineBetween(22, 8, 32, 18); },
  sun: (g) => { g.strokeCircle(20, 20, 7); for (let i = 0; i < 8; i++) { const a = (Math.PI / 4) * i; g.lineBetween(20 + 11 * Math.cos(a), 20 + 11 * Math.sin(a), 20 + 16 * Math.cos(a), 20 + 16 * Math.sin(a)); } },
  moon: (g) => { g.beginPath(); g.arc(20, 20, 13, Math.PI * 0.35, Math.PI * 1.65); g.arc(27, 20, 10, Math.PI * 1.45, Math.PI * 0.55, true); g.closePath(); g.strokePath(); },
  center: (g) => { g.strokeCircle(20, 20, 10); g.lineBetween(20, 4, 20, 12); g.lineBetween(20, 28, 20, 36); g.lineBetween(4, 20, 12, 20); g.lineBetween(28, 20, 36, 20); },
  page: (g) => { g.strokeTriangle(12, 8, 12, 32, 30, 20); },
  deselect: (g) => { g.beginPath(); g.arc(20, 20, 13, 0.3, 1.3); g.strokePath(); g.beginPath(); g.arc(20, 20, 13, 1.87, 2.87); g.strokePath(); g.beginPath(); g.arc(20, 20, 13, 3.44, 4.44); g.strokePath(); g.beginPath(); g.arc(20, 20, 13, 5.01, 6.01); g.strokePath(); },
  build: (g) => { g.strokeRect(10, 6, 6, 28); g.strokeRect(17, 6, 6, 28); g.strokeRect(24, 6, 6, 28); g.lineBetween(8, 20, 32, 20); },
  hourglass: (g) => { g.lineBetween(10, 6, 30, 6); g.lineBetween(10, 34, 30, 34); g.lineBetween(12, 6, 28, 34); g.lineBetween(28, 6, 12, 34); },
  victory: (g) => { g.beginPath(); g.arc(20, 18, 13, 0.6, Math.PI - 0.6); g.strokePath(); g.lineBetween(14, 30, 26, 34); g.lineBetween(26, 30, 14, 34); },
  defeat: (g) => { g.lineBetween(8, 34, 18, 22); g.lineBetween(22, 18, 30, 8); g.strokeTriangle(30, 8, 26, 10, 29, 13); },
};
/** Which painted sheet and frame shows each icon. `center` has no painted version and stays drawn. */
const PAINTED: Partial<Record<IconId, [string, string]>> = {
  settlements: ['hud_icons_nav', 'towns'], armies: ['hud_icons_nav', 'armies'], recruit: ['hud_icons_nav', 'recruit'], territory: ['hud_icons_nav', 'lands'], reports: ['hud_icons_nav', 'reports'], bell: ['hud_icons_nav', 'alerts'],
  zoomIn: ['hud_icons_controls', 'zoomIn'], zoomOut: ['hud_icons_controls', 'zoomOut'], save: ['hud_icons_controls', 'save'], menu: ['hud_icons_controls', 'menu'], close: ['hud_icons_controls', 'close'], details: ['hud_icons_controls', 'details'], page: ['hud_icons_controls', 'page'],
  manage: ['hud_icons_actions', 'manage'], merge: ['hud_icons_actions', 'merge'], transfer: ['hud_icons_actions', 'transfer'], next: ['hud_icons_actions', 'next'], deselect: ['hud_icons_actions', 'deselect'], build: ['hud_icons_actions', 'build'],
  sun: ['hud_icons_status', 'sun'], moon: ['hud_icons_status', 'moon'], hourglass: ['hud_icons_status', 'hourglass'], victory: ['hud_icons_status', 'victory'], defeat: ['hud_icons_status', 'defeat'],
};
export function iconKey(scene: Phaser.Scene, id: IconId, color: number = UI.goldBright): string {
  const pf = PAINTED[id];
  if (pf && hasFrame(scene, pf[0], pf[1])) return canvasKey(scene, `hud:picon:${id}`, S + 6, S + 6, (c) => { frameInto(c, scene, pf[0], pf[1], 0, 0, S + 6, S + 6); }); // painted icons keep their own colours
  return bake(scene, `hud:icon:${id}:${color.toString(16)}`, S + 6, S + 6, (g) => {
    g.translateCanvas(3, 3);
    g.lineStyle(6, 0x0a0910, 0.85); ICONS[id](g);
    g.lineStyle(2.6, color, 1); ICONS[id](g);
  });
}

/** Faction colour chip (top bar and lists). */
export function chipKey(scene: Phaser.Scene, color: number): string {
  return bake(scene, `hud:chip:${color.toString(16)}`, 26, 26, (g) => { g.fillStyle(color, 1).fillCircle(13, 13, 10); g.lineStyle(2, UI.goldBright, 1).strokeCircle(13, 13, 10); });
}

/** Faction crest (painted medallion), or undefined until the crest sheet is loaded. `size` is the on-screen diameter. */
export function crestKey(scene: Phaser.Scene, faction: string, size: number): string | undefined {
  if (!hasFrame(scene, 'hud_crests', faction)) return undefined;
  return canvasKey(scene, `hud:crest:${faction}:${size}`, size, size, (c) => { frameInto(c, scene, 'hud_crests', faction, 0, 0, size, size); });
}

/** Notification priority medallion (painted), or undefined until loaded. */
export function alertMarkKey(scene: Phaser.Scene, priority: keyof typeof HUD.priority, size: number): string | undefined {
  if (!hasFrame(scene, 'hud_alert_marks', priority)) return undefined;
  return canvasKey(scene, `hud:mark:${priority}:${size}`, size, size, (c) => { frameInto(c, scene, 'hud_alert_marks', priority, 0, 0, size, size); });
}

/** The top bar across the screen: painted band with sun ends, or the drawn one. */
export function topBarKey(scene: Phaser.Scene, width: number): string {
  const p = art(scene, 'hud_topbar'), h = HUD.topBarH;
  if (p) return canvasKey(scene, `hud:ptopbar:${width}`, width, h + 8, (c) => { const cap = Math.round(p.height * 0.99); three(c, p, cap, cap, 0, 0, width, h + 6); });
  return bake(scene, `hud:topbar:${width}`, width, h + 6, (g) => {
    g.fillStyle(HUD.surface, 0.95).fillRect(0, 0, width, h); g.fillStyle(0x1b2036, 0.6).fillRect(0, 0, width, h * 0.45);
    g.lineStyle(2, HUD.rim, 1).lineBetween(0, h - 1, width, h - 1); g.lineStyle(4, 0x000000, 0.3).lineBetween(0, h + 2, width, h + 2);
  });
}

/** Where the painted list row's marker slot sits, as fractions of the row height (x, y, w, h). */
export const ROW_SLOT = [0.22, 0.15, 0.26, 0.7] as const;
/** A drawer list row: painted strip with a marker slot at the left, or the drawn one. `painted` tells the caller whether the slot exists. */
export function rowKey(scene: Phaser.Scene, w: number, h: number): { key: string; painted: boolean } {
  const p = art(scene, 'hud_row');
  if (p) return { key: canvasKey(scene, `hud:prow:${w}x${h}`, w, h, (c) => { three(c, p, Math.round(p.height * 0.58), Math.round(p.height * 0.36), 0, 0, w, h); }), painted: true };
  return { key: bake(scene, `hud:row:${w}x${h}`, w, h, (g) => { g.fillStyle(0x181c30, 0.92).fillRoundedRect(0, 0, w, h, 8); g.lineStyle(1, HUD.rim, 0.45).strokeRoundedRect(0.5, 0.5, w - 1, h - 1, 8); }), painted: false };
}

/** The message scroll behind a short notice (toast), or undefined until loaded. Text sits between the rollers. */
export function scrollKey(scene: Phaser.Scene, w: number, h: number): string | undefined {
  const p = art(scene, 'hud_message_scroll');
  if (!p) return undefined;
  return canvasKey(scene, `hud:scroll:${Math.round(w)}x${Math.round(h)}`, w, h, (c) => { const cap = Math.round(p.height * 0.3); three(c, p, cap, cap, 0, 0, w, h); });
}

/** A small lacquered plate with a gold rim (the painted tile, nine-sliced) behind short status text such as YOUR TURN. */
export function plateKey(scene: Phaser.Scene, w: number, h: number): string {
  w = Math.round(w); h = Math.round(h);
  const p = art(scene, 'hud_tile');
  if (p) return canvasKey(scene, `hud:plate:${w}x${h}`, w + 4, h + 6, (c) => { roundShadow(c, 3, 4, w, h, Math.min(10, h / 3), 0.4); nine(c, p, Math.round(p.width * 0.15), 2, 2, w, h, Math.min(12, h / 3)); });
  return bake(scene, `hud:plate:${w}x${h}`, w + 4, h + 6, (g) => { g.fillStyle(0x000000, 0.4).fillRoundedRect(3, 4, w, h, 8); g.fillStyle(0x1a1420, 1).fillRoundedRect(2, 2, w, h, 8); g.lineStyle(2, UI.gold, 1).strokeRoundedRect(2, 2, w, h, 8); });
}
