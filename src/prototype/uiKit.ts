import Phaser from 'phaser';
import { assetEntry, isDelivered, partFrame, texelsOf, textureKey } from '../render/campaign/assetRegistry';

/** Visual overhaul UI kit (prototypes 5 and 6): painted frames, buttons and icons from the director's batch 6 art, with code fallbacks. */
export const H_FONT = 'Cinzel, Georgia, serif', B_FONT = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';
export const COL = { navy: 0x121a2b, charcoal: 0x1e1f26, gold: 0xb79a5b, goldBright: 0xd9a848, cream: '#f4ecd8', parchment: '#e8dcc0', dim: '#a89f8a', green: '#9fd49a', red: '#e0a0a0' };

/** A painted panel (ui_panel_frame, stretched by nine-slice so the carved corners keep their size). */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.GameObject {
  const e = assetEntry('ui_panel_frame');
  if (!isDelivered(e) || !scene.textures.exists(textureKey(e.id))) return scene.add.rectangle(x, y, w, h, COL.charcoal, 0.95).setOrigin(0, 0).setStrokeStyle(2, COL.gold);
  const k = texelsOf(e), corner = Math.round((e.files?.w ?? 390) * 0.16);
  return scene.add.nineslice(x, y, textureKey(e.id), undefined, w * k, h * k, corner, corner, corner, corner).setOrigin(0, 0).setScale(1 / k);
}

/** A painted button (ui_button, three-slice: the sun ornaments at the ends keep their size) with a label; `on` makes it interactive. */
export function button(scene: Phaser.Scene, x: number, y: number, w: number, label: string, on?: () => void, enabled = true): Phaser.GameObjects.Container {
  const e = assetEntry('ui_button'), c = scene.add.container(x, y);
  let bg: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle | Phaser.GameObjects.NineSlice;
  if (isDelivered(e) && scene.textures.exists(textureKey(e.id))) {
    // Drawn 36 px tall (the plaque's ends scale with it), stretched to w; the label sits between the sun ornaments.
    const th = e.files?.h ?? 97, z = 36 / th, end = Math.round((e.files?.w ?? 473) * 0.16);
    bg = scene.add.nineslice(0, 0, textureKey(e.id), undefined, w / z, th, end, end, 0, 0).setScale(z);
    c.setSize(w, 36);
  } else { bg = scene.add.rectangle(0, 0, w, 44, COL.charcoal).setStrokeStyle(2, COL.gold); c.setSize(w, 44); }
  const t = scene.add.text(0, -1, label, { fontFamily: B_FONT, fontStyle: '700', fontSize: '13px', color: enabled ? COL.cream : '#8a8478', letterSpacing: 1 }).setOrigin(0.5);
  c.add([bg, t]); if (!enabled) c.setAlpha(0.7);
  if (on && enabled) { c.setInteractive({ useHandCursor: true }); c.on('pointerup', on); c.on('pointerdown', () => c.setScale(0.97)); c.on('pointerout', () => c.setScale(1)); }
  return c;
}

/** A resource icon from the icon sheet (icon_resources), `size` px tall; falls back to a coloured dot. */
export function resourceIcon(scene: Phaser.Scene, x: number, y: number, res: string, size: number): Phaser.GameObjects.GameObject {
  const f = partFrame(scene, 'icon_resources', res);
  if (!f) return scene.add.circle(x, y, size / 2, { gold: 0xd9a848, food: 0xe8dcc0, lumber: 0x8a5a2a, iron: 0x8a8a92, population: 0xc07a5a }[res] ?? 0x888888);
  const img = scene.add.image(x, y, textureKey('icon_resources'), f);
  return img.setScale(size / img.height);
}

/** Any delivered art asset fitted into a w x h box (bottom-centre anchored for objects, centred otherwise); a labelled placeholder if missing. */
export function artInBox(scene: Phaser.Scene, id: string, x: number, y: number, w: number, h: number, label = ''): Phaser.GameObjects.GameObject {
  let e: ReturnType<typeof assetEntry> | undefined; try { e = assetEntry(id); } catch { e = undefined; }
  if (!e || !isDelivered(e) || !scene.textures.exists(textureKey(id))) {
    const c = scene.add.container(x, y);
    c.add([scene.add.rectangle(0, 0, w * 0.7, h * 0.7, 0x2a2436, 1).setStrokeStyle(1, COL.gold, 0.5), scene.add.text(0, 0, label || 'art pending', { fontFamily: B_FONT, fontSize: '10px', color: COL.dim, align: 'center', wordWrap: { width: w * 0.65 } }).setOrigin(0.5)]);
    return c;
  }
  const img = scene.add.image(x, y, textureKey(id)), k = Math.min(w / img.width, h / img.height);
  return img.setScale(k);
}
