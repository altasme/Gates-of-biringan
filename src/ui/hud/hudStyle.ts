import Phaser from 'phaser';
import { bake } from '../bake';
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

/** The HUD surface: navy-charcoal body, antique-gold rim, faint inner highlight. Baked once per size. */
export function surfaceKey(scene: Phaser.Scene, w: number, h: number, r = 10): string {
  w = Math.round(w); h = Math.round(h);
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
export type IconId = 'settlements' | 'armies' | 'recruit' | 'territory' | 'reports' | 'bell' | 'save' | 'menu' | 'zoomIn' | 'zoomOut' | 'merge' | 'transfer' | 'next' | 'close' | 'details' | 'manage' | 'sun' | 'moon' | 'center' | 'page';
const S = 40;
const ICONS: Record<IconId, (g: Phaser.GameObjects.Graphics) => void> = {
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
};
export function iconKey(scene: Phaser.Scene, id: IconId, color: number = UI.goldBright): string {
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
