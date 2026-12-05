import Phaser from 'phaser';
import { loadSettings } from '../platform/settings';
import { preloadArt } from '../render/campaign/assetRegistry';
import { GAME_ART } from '../render/gameArt';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create(): void {
    // Saved settings (picture quality) decide which art the next scenes load, so read them first.
    // Then the painted interface art (buttons, frames, icons, portraits, buildings, Portal) at that quality, before the first screen.
    void loadSettings().finally(() => {
      preloadArt(this, GAME_ART);
      this.load.once('complete', () => this.scene.start('MainMenu'));
      this.load.start();
    });
  }
}
