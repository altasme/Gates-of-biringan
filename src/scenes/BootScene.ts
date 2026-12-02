import Phaser from 'phaser';
import { UNIT_DEFS } from '../sim/battle/defs';

/** Loads the unit art (cut from the director's Unit Roster Reference sheet, see tools/art/extract-roster.py) before the menu. */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload(): void {
    for (const id of Object.keys(UNIT_DEFS)) this.load.image(`unit-${id}`, `art/units/${id}.png`);
  }
  create(): void {
    this.scene.start('MainMenu');
  }
}
