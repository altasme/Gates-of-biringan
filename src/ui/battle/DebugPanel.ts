import Phaser from 'phaser';
import { Button } from '../Button';
import type { BattleLayout } from './layout';
import { MARGIN } from './layout';

/** DEBUG control: RESET only (LOSE 3 was dropped by the director). Development only; never part of the production battle UI. */
export class DebugPanel {
  readonly reset: Button;
  private readonly tag: Phaser.GameObjects.Text;
  private readonly fps: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, onReset: () => void) {
    this.reset = new Button(scene, 0, 0, 'RESET', onReset, { width: 140, fontSize: 24 });
    this.tag = scene.add.text(0, 0, 'DEBUG', { fontSize: '13px', fontStyle: 'bold', color: '#d9a33c', stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0, 1);
    this.fps = scene.add.text(0, 0, '', { fontSize: '13px', fontStyle: 'bold', color: '#9cd68c', stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0, 1);
    for (const o of [this.reset, this.tag, this.fps]) o.setDepth(2000);
  }

  layout(l: BattleLayout): void {
    this.reset.setPosition(MARGIN + 70, l.controlsY);
    this.tag.setPosition(MARGIN + 4, l.controlsY - 48);
    this.fps.setPosition(MARGIN + 64, l.controlsY - 48);
  }

  /** Frames per second readout for device testing (Gate A asks for a 30 fps floor). */
  setFps(fps: number, soldiers: number, secs: number): void { this.fps.setText(`${Math.round(fps)} fps | ${soldiers} soldiers | ${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`).setColor(fps >= 50 ? '#9cd68c' : fps >= 30 ? '#e8d27a' : '#f08a7a'); }
}
