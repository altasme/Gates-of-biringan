import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create(): void {
    // No assets to load yet.
    this.scene.start('MainMenu');
  }
}
