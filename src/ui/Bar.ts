import Phaser from 'phaser';
import { UI, UI_FONT } from './theme';

/** Labelled horizontal bar (Command, Morale, Frenzy): a rounded dark well with a gold rim, a glossy fill and a centred label. */
export class Bar extends Phaser.GameObjects.Container {
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly fill: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private fraction = 0;
  private color: number;

  constructor(scene: Phaser.Scene, private readonly barW: number, private readonly barH: number, color: number) {
    super(scene, 0, 0);
    this.color = color;
    const r = barH / 2;
    this.back = scene.add.graphics();
    this.back.fillStyle(0x000000, 0.4).fillRoundedRect(-barW / 2 + 1, -barH / 2 + 3, barW, barH, r);
    this.back.fillStyle(0x0c0a12, 0.85).fillRoundedRect(-barW / 2, -barH / 2, barW, barH, r).lineStyle(2, UI.gold, 1).strokeRoundedRect(-barW / 2, -barH / 2, barW, barH, r);
    this.fill = scene.add.graphics();
    this.label = scene.add.text(0, 0, '', { fontFamily: UI_FONT, fontStyle: 'bold', fontSize: `${Math.round(barH * 0.56)}px`, color: UI.text, stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0.5);
    this.add([this.back, this.fill, this.label]);
    scene.add.existing(this);
  }

  private paint(): void {
    const w = Math.max(0, Math.min(1, this.fraction)) * (this.barW - 6), h = this.barH - 6, r = Math.min(h / 2, w / 2);
    const g = this.fill.clear();
    if (w <= 0) return;
    g.fillStyle(this.color, 1).fillRoundedRect(-this.barW / 2 + 3, -h / 2, w, h, r);
    g.fillStyle(0xffffff, 0.22).fillRoundedRect(-this.barW / 2 + 3 + 2, -h / 2 + 2, Math.max(0, w - 4), h * 0.38, Math.min(r, h * 0.19));
  }

  set(fraction: number, label: string, color?: number): void {
    if (fraction !== this.fraction || (color !== undefined && color !== this.color)) { this.fraction = fraction; if (color !== undefined) this.color = color; this.paint(); }
    if (this.label.text !== label) this.label.setText(label);
  }
}
