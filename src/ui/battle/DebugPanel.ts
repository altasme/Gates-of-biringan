import Phaser from 'phaser';
import { Button } from '../Button';
import type { BattleLayout } from './layout';
import { MARGIN } from './layout';

/** DEBUG control: RESET only (LOSE 3 was dropped by the director). Development only; never part of the production battle UI. */
export class DebugPanel {
  readonly reset: Button;
  private readonly tag: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, onReset: () => void) {
    this.reset = new Button(scene, 0, 0, 'RESET', onReset, { width: 140, fontSize: 24 });
    this.tag = scene.add.text(0, 0, 'DEBUG', { fontSize: '13px', fontStyle: 'bold', color: '#d9a33c', stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0, 1);
    for (const o of [this.reset, this.tag]) o.setDepth(2000);
  }

  layout(l: BattleLayout): void {
    this.reset.setPosition(MARGIN + 70, l.controlsY);
    this.tag.setPosition(MARGIN + 4, l.controlsY - 48);
  }
}
