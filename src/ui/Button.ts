import Phaser from 'phaser';
import { MIN_TOUCH } from '../platform/screen';
import { bake } from './bake';
import { assetEntry, isDelivered, textureKey } from '../render/campaign/assetRegistry';
import { UI_FONT, UI } from './theme';
import { hasPaintedTile, tileKey } from './hud/hudStyle';

export interface ButtonOptions { width?: number; height?: number; fontSize?: number; /** the lacquer body only, no painted plaque (dense HUD rows) */ plain?: boolean; /** a different painted plaque (asset id) and its end-cap width as a fraction of the image width, e.g. the END TURN plaque */ art?: string; artEnd?: number }

/**
 * Touch button: never smaller than MIN_TOUCH (48 dp equivalent). Drawn as a carved panel: dark lacquer body with a lighter
 * upper half, a gold rim with a thin inner highlight, and a soft shadow; pressed buttons sink, the active order glows green-gold.
 * Optionally shows a portrait (a unit's idle frame) on its left, as on the deploy cards.
 */
export class Button extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Image;
  /** The painted plaque (ui_button art), when loaded; stretched by three-slice so the sun ornaments at the ends keep their shape. */
  private art?: Phaser.GameObjects.NineSlice;
  private readonly text: Phaser.GameObjects.Text;
  private icon?: Phaser.GameObjects.Image;
  private highlighted = false;
  private enabled = true;
  private pressed = false;
  private boxW: number;
  private boxH: number;
  private readonly artId: string;
  private readonly plainBody: boolean;
  private readonly artEnd: number;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, onPress: () => void, opts: ButtonOptions = {}) {
    super(scene, x, y);
    this.boxW = Math.max(opts.width ?? 320, MIN_TOUCH);
    this.boxH = Math.max(opts.height ?? MIN_TOUCH, MIN_TOUCH);
    this.bg = scene.add.image(0, 0, '__DEFAULT');
    this.text = scene.add.text(0, 0, label, { fontFamily: UI_FONT, fontSize: `${opts.fontSize ?? 34}px`, fontStyle: 'bold', color: UI.text, align: 'center', stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0.5);
    this.text.setShadow(0, 2, '#000000', 3, false, true);
    this.add([this.bg, this.text]);
    const wanted = opts.art && isDelivered(assetEntry(opts.art)) && scene.textures.exists(textureKey(opts.art)) ? opts.art : 'ui_button';
    this.plainBody = !!opts.plain; this.artId = wanted; this.artEnd = wanted === opts.art ? (opts.artEnd ?? 0.16) : 0.16;
    if (!opts.plain && isDelivered(assetEntry(wanted)) && scene.textures.exists(textureKey(wanted))) { this.art = scene.add.nineslice(0, 0, textureKey(wanted), undefined, 10, 10, 1, 1, 0, 0); this.addAt(this.art, 1); }
    this.setSize(this.boxW, this.boxH);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => { if (this.enabled) { this.pressed = true; this.paint(); } });
    this.on('pointerout', () => { this.pressed = false; this.paint(); });
    // Hover: the control lifts slightly toward the player (desktop; on touch it shows while the finger is down). Only its own tween is stopped.
    let base = 1, lifted = false, hov: Phaser.Tweens.Tween | undefined;
    const lift = (on: boolean): void => { if (on === lifted) return; if (on) base = this.scaleX; lifted = on; hov?.stop(); hov = this.scene.tweens.add({ targets: this, scale: on ? base * 1.03 : base, duration: on ? 110 : 140, ease: 'Quad.easeOut' }); };
    this.on('pointerover', () => { if (this.enabled) lift(true); });
    this.on('pointerout', () => lift(false));
    this.on('pointerup', () => { this.pressed = false; this.paint(); if (this.enabled) onPress(); });
    this.paint();
    scene.add.existing(this);
  }

  private paint(): void {
    const w = this.boxW, h = this.boxH, hi = this.highlighted, pressed = this.pressed, pad = 8;
    // The lacquer panel is baked once per size and state (see bake.ts); painting only swaps the texture.
    const key = bake(this.scene, `btn:${w}x${h}:${hi ? 1 : 0}${pressed ? 1 : 0}`, w + pad * 2, h + pad * 2, (g) => {
      const r = Math.min(12, h / 4), x = pad, y = pad + (pressed ? 2 : 0);
      g.fillStyle(0x000000, 0.45).fillRoundedRect(x + 1, pad + 4, w, h, r); // drop shadow
      g.fillStyle(hi ? UI.activeLow : pressed ? UI.pressed : UI.panelLow, 1).fillRoundedRect(x, y, w, h, r);
      // Soft sheen on the upper half: three stacked bands fading out, so it reads as a curved lacquer surface rather than a stripe.
      for (let i = 0; i < 3; i++) g.fillStyle(hi ? UI.activeHigh : UI.panelHigh, 0.55 - i * 0.15).fillRoundedRect(x + 3, y + 3, w - 6, h * (0.5 - i * 0.12), { tl: r - 2, tr: r - 2, bl: 6, br: 6 });
      g.lineStyle(1.5, hi ? UI.goldBright : UI.gold, 0.35).lineBetween(x + r, y + h - 4, x + w - r, y + h - 4);
      g.lineStyle(2.5, hi ? UI.goldBright : UI.gold, 1).strokeRoundedRect(x, y, w, h, r);
      g.lineStyle(1, 0xffffff, hi ? 0.22 : 0.1).strokeRoundedRect(x + 3.5, y + 3.5, w - 7, h - 7, Math.max(2, r - 3));
    });
    this.bg.setTexture(key);
    // Painted plaque over the lacquer body, drawn at the button's height. Its sun ends may be squeezed a little to leave room for the label;
    // a button too square for that (the ends would meet) keeps the lacquer body. Labels shrink to fit between the suns.
    const src = this.art ? this.scene.textures.get(textureKey(this.artId)).getSourceImage() : undefined;
    const th = src?.height ?? 1, z = h / th, end = src ? Math.round(src.width * this.artEnd) : 0, sx = Math.max(z * 0.75, Math.min(z, (w * 0.3) / Math.max(1, end)));
    const plaque = !!this.art && 2 * end * sx <= w * 0.66;
    if (this.art) {
      this.art.setVisible(plaque);
      if (plaque) this.art.setSize(w / sx, th).setSlices(w / sx, th, end, end, 0, 0).setScale(sx, z).setY(pressed ? 2 : 0).setTint(hi ? 0xc8f0a8 : pressed ? 0xb0a890 : 0xffffff);
    }
    // A button too square for the plaque uses the painted HUD tile (same look as the icon buttons) when it is loaded.
    if (!plaque && !this.plainBody && hasPaintedTile(this.scene)) this.bg.setTexture(tileKey(this.scene, w, h, pressed ? 'p' : hi ? 's' : 'n'));
    this.bg.setVisible(!plaque);
    if (!this.icon) { this.text.setScale(1); const room = plaque ? w - 2 * end * sx * 0.7 - 6 : w - 16, fit = Math.min(room / this.text.width, (h - 10) / this.text.height); if (fit < 1) this.text.setScale(fit); }
    this.text.setY(pressed ? 2 : 0);
    if (this.icon) this.icon.setY(h / 2 - 6 + (pressed ? 2 : 0));
    this.setAlpha(this.enabled ? 1 : 0.5);
  }

  /** The label's text (tests read it). */
  get labelText(): string { return this.text.text; }

  /** Resize the button box (used by panels that stretch buttons to the screen width). */
  setBoxWidth(w: number): this { this.boxW = w; this.setSize(w, this.boxH); this.placeIcon(); this.paint(); return this; }
  setBoxHeight(h: number): this { this.boxH = h; this.setSize(this.boxW, h); this.placeIcon(); this.paint(); return this; }

  /** A portrait on the left of the button (texture frame scaled to fit), with the label moved to the right of it. */
  setIcon(texture: string, frame: string, origin: [number, number] = [0.5, 1]): this {
    this.icon?.destroy();
    this.icon = this.scene.add.image(0, 0, texture, frame).setOrigin(origin[0], origin[1]);
    this.addAt(this.icon, 1);
    this.placeIcon(); this.paint();
    return this;
  }

  private placeIcon(): void {
    if (!this.icon) return;
    const frame = this.icon.frame, maxH = this.boxH - 14, maxW = Math.min(70, this.boxW * 0.3);
    const k = Math.min(maxH / frame.height, maxW / frame.width);
    this.icon.setScale(k).setX(-this.boxW / 2 + 10 + maxW * 0.4);
    this.text.setX(maxW / 2 + 4);
  }

  setLabel(label: string): this { if (this.text.text !== label) this.text.setText(label); return this; }
  setHighlighted(on: boolean): this { if (this.highlighted !== on) { this.highlighted = on; this.paint(); } return this; }
  setEnabled(on: boolean): this { if (this.enabled !== on) { this.enabled = on; this.paint(); } return this; }

  /** Fires `onHold` every frame while pressed (used for camera pan buttons). */
  static hold(btn: Button, onHold: (dtMs: number) => void): void {
    let down = false;
    btn.on('pointerdown', () => (down = true));
    btn.on('pointerup', () => (down = false));
    btn.on('pointerout', () => (down = false));
    btn.scene.events.on('update', (_t: number, dt: number) => { if (down) onHold(dt); });
  }
}
