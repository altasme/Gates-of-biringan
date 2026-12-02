import Phaser from 'phaser';
import { loadSettings } from '../platform/settings';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create(): void {
    // Saved settings (picture quality) decide which art the next scenes load, so read them first.
    void loadSettings().finally(() => this.scene.start('MainMenu'));
  }
}
