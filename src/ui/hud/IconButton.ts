import Phaser from 'phaser';
import { HUD, hudText, iconKey, tileKey, type IconId } from './hudStyle';

/**
 * Secondary HUD control (BV-106): a 96 px lacquer tile with a gold line icon and a caption, an optional count badge. Same press, enable and
 * highlight behaviour as Button (activates on pointerup), so panels and tests treat both alike.
 */
export class IconButton extends Phaser.GameObjects.Container {
  private readonly tile: Phaser.GameObjects.Image;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly caption: Phaser.GameObjects.Text;
  private badge?: Phaser.GameObjects.Container;
  private enabled = true; private highlighted = false; private pressed = false; private badgeN = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, iconId: IconId, label: string, onPress: () => void, private readonly boxW: number = HUD.touch, private readonly boxH: number = HUD.touch) {
    super(scene, x, y);
    this.tile = scene.add.image(0, 0, tileKey(scene, boxW, boxH, 'n'));
    this.icon = scene.add.image(0, label ? -11 : 0, iconKey(scene, iconId)); if (label) this.icon.setScale(0.9);
    this.caption = hudText(scene, 0, boxH / 2 - 33, label, 'caption', 0, HUD.parchment).setOrigin(0.5, 0);
    // The caption stays inside the tile's gold rim (about 13 px each side).
    if (this.caption.width > boxW - 26) this.caption.setScale((boxW - 26) / this.caption.width);
    this.add([this.tile, this.icon, this.caption]);
    this.setSize(boxW, boxH).setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => { if (this.enabled) { this.pressed = true; this.paint(); } });
    this.on('pointerout', () => { this.pressed = false; this.paint(); });
    // Hover: the control lifts slightly toward the player (desktop; on touch it shows while the finger is down). Only its own tween is stopped.
    let base = 1, lifted = false, hov: Phaser.Tweens.Tween | undefined;
    const lift = (on: boolean): void => { if (on === lifted) return; if (on) base = this.scaleX; lifted = on; hov?.stop(); hov = this.scene.tweens.add({ targets: this, scale: on ? base * 1.06 : base, duration: on ? 110 : 140, ease: 'Quad.easeOut' }); };
    this.on('pointerover', () => { if (this.enabled) lift(true); });
    this.on('pointerout', () => lift(false));
    this.on('pointerup', () => { this.pressed = false; this.paint(); if (this.enabled) onPress(); });
    this.paint();
    scene.add.existing(this);
  }

  private paint(): void {
    this.tile.setTexture(tileKey(this.scene, this.boxW, this.boxH, this.pressed ? 'p' : this.highlighted ? 's' : 'n'));
    const dy = this.pressed ? 2 : 0; this.icon.setY((this.caption.text ? -11 : 0) + dy); this.caption.setY(this.boxH / 2 - 33 + dy); // the caption sits above the tile's bottom rim
    this.setAlpha(this.enabled ? 1 : 0.45);
  }
  get labelText(): string { return this.caption.text; }
  setEnabled(on: boolean): this { this.enabled = on; this.paint(); return this; }
  setHighlighted(on: boolean): this { this.highlighted = on; this.paint(); return this; }
  /** A count in a coloured disc at the top-right corner (0 hides it). */
  setBadge(n: number, color: number = HUD.priority.event): this {
    this.badge?.destroy(); this.badge = undefined; if (n <= 0) { this.badgeN = 0; return this; }
    const c = this.scene.add.container(this.boxW / 2 - 12, -this.boxH / 2 + 12), r = 14;
    c.add(this.scene.add.circle(0, 2, r + 1, 0x000000, 0.45)); c.add(this.scene.add.circle(0, 0, r, color, 1).setStrokeStyle(2.5, HUD.rimBright, 1));
    c.add(this.scene.add.text(0, 0, n > 9 ? '9+' : String(n), { fontFamily: 'Trebuchet MS, sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#140f1c' }).setOrigin(0.5));
    this.add(c); this.badge = c;
    if (n > this.badgeN) { c.setScale(1.7); this.scene.tweens.add({ targets: c, scale: 1, duration: 320, ease: 'Back.easeOut' }); } // a new count pops in
    this.badgeN = n; return this;
  }
}
