import Phaser from 'phaser';
import { MIN_TOUCH } from '../platform/screen';

export interface ButtonOptions { width?: number; height?: number; fontSize?: number }

/** Touch button: never smaller than MIN_TOUCH (48 dp equivalent). */
export class Button extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, onPress: () => void, opts: ButtonOptions = {}) {
    super(scene, x, y);
    const w = Math.max(opts.width ?? 320, MIN_TOUCH);
    const h = Math.max(opts.height ?? MIN_TOUCH, MIN_TOUCH);
    this.bg = scene.add.rectangle(0, 0, w, h, 0x24313f).setStrokeStyle(3, 0xc9a24b);
    const text = scene.add.text(0, 0, label, { fontFamily: 'sans-serif', fontSize: `${opts.fontSize ?? 34}px`, color: '#f2e9d0' }).setOrigin(0.5);
    this.add([this.bg, text]);
    this.setSize(w, h);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => this.bg.setFillStyle(0x3a4d63));
    this.on('pointerout', () => this.bg.setFillStyle(0x24313f));
    this.on('pointerup', () => { this.bg.setFillStyle(0x24313f); onPress(); });
    scene.add.existing(this);
  }

  /** Fires `onHold` every frame while pressed (used for camera pan buttons). */
  static hold(btn: Button, onHold: (dtMs: number) => void): void {
    let down = false;
    btn.on('pointerdown', () => (down = true));
    btn.on('pointerup', () => (down = false));
    btn.on('pointerout', () => (down = false));
    btn.scene.events.on('update', (_t: number, dt: number) => { if (down) onHold(dt); });
  }
}
