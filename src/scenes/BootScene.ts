import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create(): void {
    // Phase 0 has no assets to load; later phases preload here.
    this.scene.start('MainMenu');
  }
}
