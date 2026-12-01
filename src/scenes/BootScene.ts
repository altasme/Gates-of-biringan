import Phaser from 'phaser';
import { SCENARIOS } from '../sim/battle/defs';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create(): void {
    // Phase 2 still has no assets to load. `?scenario=<id>` jumps straight into a battle (used by smoke tests).
    const id = new URLSearchParams(location.search).get('scenario');
    if (id && SCENARIOS[id]) this.scene.start('Battle', { scenarioId: id });
    else this.scene.start('MainMenu');
  }
}
