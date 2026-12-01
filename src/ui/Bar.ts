import Phaser from 'phaser';

/** Labelled horizontal bar (Command, Morale, Frenzy). */
export class Bar extends Phaser.GameObjects.Container {
  private readonly back: Phaser.GameObjects.Rectangle;
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, private readonly barW: number, private readonly barH: number, color: number) {
    super(scene, 0, 0);
    this.back = scene.add.rectangle(0, 0, barW, barH, 0x000000, 0.55).setStrokeStyle(2, 0x3a4a5a);
    this.fill = scene.add.rectangle(-barW / 2, 0, barW, barH - 4, color).setOrigin(0, 0.5);
    this.label = scene.add.text(0, 0, '', { fontFamily: 'sans-serif', fontSize: `${Math.round(barH * 0.68)}px`, color: '#f2e9d0' }).setOrigin(0.5);
    this.add([this.back, this.fill, this.label]);
    scene.add.existing(this);
  }

  set(fraction: number, label: string, color?: number): void {
    this.fill.setSize(Math.max(0, Math.min(1, fraction)) * (this.barW - 4), this.barH - 4).setX(-this.barW / 2 + 2);
    if (color !== undefined) this.fill.setFillStyle(color);
    if (this.label.text !== label) this.label.setText(label);
  }
}
