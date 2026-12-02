import Phaser from 'phaser';
import { bake } from './bake';
import { UI, UI_FONT } from './theme';

/** Labelled horizontal bar (Command, Morale, Frenzy): a rounded dark well with a gold rim, a glossy fill and a centred label. Both pictures are baked textures (see bake.ts); the fill is cropped to the value. */
export class Bar extends Phaser.GameObjects.Container {
  private readonly back: Phaser.GameObjects.Image;
  private readonly fill: Phaser.GameObjects.Image;
  private readonly label: Phaser.GameObjects.Text;
  private fraction = 0;
  private color: number;

  constructor(scene: Phaser.Scene, private readonly barW: number, private readonly barH: number, color: number) {
    super(scene, 0, 0);
    this.color = color;
    const r = barH / 2, pad = 6;
    const backKey = bake(scene, `bar-back:${barW}x${barH}`, barW + pad * 2, barH + pad * 2, (g) => {
      g.fillStyle(0x000000, 0.4).fillRoundedRect(pad + 1, pad + 3, barW, barH, r);
      g.fillStyle(0x0c0a12, 0.85).fillRoundedRect(pad, pad, barW, barH, r).lineStyle(2, UI.gold, 1).strokeRoundedRect(pad, pad, barW, barH, r);
    });
    this.back = scene.add.image(0, 0, backKey);
    this.fill = scene.add.image(-barW / 2 + 3, 0, '__DEFAULT').setOrigin(0, 0.5);
    this.label = scene.add.text(0, 0, '', { fontFamily: UI_FONT, fontStyle: 'bold', fontSize: `${Math.round(barH * 0.56)}px`, color: UI.text, stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0.5);
    this.add([this.back, this.fill, this.label]);
    scene.add.existing(this);
  }

  private paint(): void {
    const full = this.barW - 6, h = this.barH - 6, r = h / 2, color = this.color;
    const key = bake(this.scene, `bar-fill:${this.barW}x${this.barH}:${color}`, full, h, (g) => {
      g.fillStyle(color, 1).fillRoundedRect(0, 0, full, h, r);
      g.fillStyle(0xffffff, 0.22).fillRoundedRect(2, 2, full - 4, h * 0.38, Math.min(r, h * 0.19));
    });
    const w = Math.max(0, Math.min(1, this.fraction)) * full;
    this.fill.setTexture(key).setVisible(w >= 1);
    if (w >= 1) this.fill.setCrop(0, 0, w, h);
  }

  set(fraction: number, label: string, color?: number): void {
    if (fraction !== this.fraction || (color !== undefined && color !== this.color)) { this.fraction = fraction; if (color !== undefined) this.color = color; this.paint(); }
    if (this.label.text !== label) this.label.setText(label);
  }
}
