import Phaser from 'phaser';
import { Button } from '../Button';
import type { BattleLayout } from './layout';
import { MARGIN } from './layout';

/** DEBUG controls (v3.5 §11): LOSE 3 and RESET. Development only; never part of the production battle UI. */
export class DebugPanel {
  readonly lose: Button;
  readonly reset: Button;
  private readonly tag: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, onLose: () => void, onReset: () => void) {
    this.lose = new Button(scene, 0, 0, 'LOSE 3', onLose, { width: 140, fontSize: 24 });
    this.reset = new Button(scene, 0, 0, 'RESET', onReset, { width: 140, fontSize: 24 });
    this.tag = scene.add.text(0, 0, 'DEBUG', { fontSize: '13px', fontStyle: 'bold', color: '#d9a33c', stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0, 1);
    for (const o of [this.lose, this.reset, this.tag]) o.setDepth(2000);
  }

  layout(l: BattleLayout): void {
    this.lose.setPosition(MARGIN + 70, l.controlsY);
    this.reset.setPosition(MARGIN + 70 + 148, l.controlsY);
    this.tag.setPosition(MARGIN + 4, l.controlsY - 48);
  }

  setEnabled(on: boolean): void { this.lose.setEnabled(on); }
}
