import Phaser from 'phaser';
import { MIN_TOUCH } from '../platform/screen';

export interface ButtonOptions { width?: number; height?: number; fontSize?: number }

/** Touch button: never smaller than MIN_TOUCH (48 dp equivalent). */
export class Button extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly text: Phaser.GameObjects.Text;
  private highlighted = false;
  private enabled = true;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, onPress: () => void, opts: ButtonOptions = {}) {
    super(scene, x, y);
    const w = Math.max(opts.width ?? 320, MIN_TOUCH);
    const h = Math.max(opts.height ?? MIN_TOUCH, MIN_TOUCH);
    this.bg = scene.add.rectangle(0, 0, w, h, 0x24313f).setStrokeStyle(3, 0xc9a24b);
    this.text = scene.add.text(0, 0, label, { fontFamily: 'sans-serif', fontSize: `${opts.fontSize ?? 34}px`, color: '#f2e9d0', align: 'center' }).setOrigin(0.5);
    this.add([this.bg, this.text]);
    this.setSize(w, h);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => this.enabled && this.bg.setFillStyle(0x3a4d63));
    this.on('pointerout', () => this.paint());
    this.on('pointerup', () => { this.paint(); if (this.enabled) onPress(); });
    scene.add.existing(this);
  }

  private paint(): void {
    this.bg.setFillStyle(this.highlighted ? 0x4a5f3a : 0x24313f).setStrokeStyle(3, this.highlighted ? 0xe3c878 : 0xc9a24b);
    this.setAlpha(this.enabled ? 1 : 0.45);
  }

  /** Resize the button box (used by panels that stretch buttons to the screen width). */
  setBoxWidth(w: number): this { this.bg.setSize(w, this.bg.height); this.setSize(w, this.bg.height); return this; }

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
