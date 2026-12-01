import Phaser from 'phaser';
import { t } from '../../data/types';
import { Bar } from '../Bar';
import { Button } from '../Button';
import type { BattleLayout } from './layout';
import { MARGIN } from './layout';

/** Top HUD (v3.5 §4): BACK, "Soldiers on field N/MAX", COMMAND n/max with a bar, and the battle-state banner. */
export class BattleHUD {
  readonly back: Button;
  private readonly soldiers: Phaser.GameObjects.Text;
  private readonly command: Bar;
  private readonly banner: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, onBack: () => void) {
    this.back = new Button(scene, 0, 0, t('battle.back').toUpperCase(), onBack, { width: 140, fontSize: 28 });
    this.soldiers = scene.add.text(0, 0, '', { fontSize: '26px', color: '#f2e9d0' }).setOrigin(0, 0.5);
    this.command = new Bar(scene, 300, 34, 0xe3c878);
    this.banner = scene.add.text(0, 0, '', { fontFamily: 'serif', fontSize: '44px', color: '#e3c878', stroke: '#000000', strokeThickness: 6 }).setOrigin(0.5);
    for (const o of [this.back, this.soldiers, this.command, this.banner]) o.setDepth(2000);
  }

  layout(l: BattleLayout): void {
    this.back.setPosition(MARGIN + 70, l.hudY);
    this.soldiers.setPosition(MARGIN + 140 + 24, l.hudY);
    this.command.setPosition(l.width - MARGIN - 150, l.hudY);
    this.banner.setPosition(l.width / 2, l.fieldTop + 56);
  }

  update(soldiers: number, limit: number, command: number, cap: number, banner: string): void {
    this.soldiers.setText(`Soldiers on field ${soldiers}/${limit}`);
    this.command.set(command / cap, `COMMAND ${Math.floor(command)}/${cap}`);
    this.banner.setText(banner);
  }
}
