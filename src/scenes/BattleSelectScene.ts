import Phaser from 'phaser';
import { Button } from '../ui/Button';
import { TITLE_FONT, UI, UI_FONT } from '../ui/theme';
import { testBattle } from '../sim/field/testBattles';
import type { BattleType, EnemyFactionType } from '../sim/field/types';

/** The six playable test battles: every battle type against the Aswang and against a human faction. Siege numbers are unapproved placeholders. */
export class BattleSelectScene extends Phaser.Scene {
  btns: Button[] = [];
  constructor() { super('BattleSelect'); }

  /** Start one of the test battles (also the test hook). */
  start(type: BattleType, enemy: EnemyFactionType): void { this.scene.start('Field', { setup: testBattle(type, enemy) }); }

  create(): void {
    this.btns = []; this.cameras.main.setBackgroundColor(0x0b0f14);
    const { width, height } = this.scale.gameSize;
    this.add.text(24, 14, 'BATTLE TYPES', { fontFamily: TITLE_FONT, fontSize: '34px', color: UI.goldText, stroke: '#0c0a12', strokeThickness: 4 });
    this.add.text(24, 62, 'Test battles with your Pintado army. The objective is shown at the top of each battle. Siege Portal, Wall and timer numbers are placeholders.', { fontFamily: UI_FONT, fontSize: '18px', color: UI.textDim, stroke: '#0c0a12', strokeThickness: 3 });
    const rows: { label: string; type: BattleType }[] = [{ label: 'FIELD BATTLE', type: 'FIELD_BATTLE' }, { label: 'SIEGE ATTACK', type: 'SIEGE_ATTACK' }, { label: 'SIEGE DEFENSE', type: 'SIEGE_DEFENSE' }];
    const cw = Math.min(520, (width - 72) / 2);
    rows.forEach((r, i) => (['ASWANG', 'HUMAN'] as const).forEach((enemy, j) => {
      const x = 24 + j * (cw + 24), y = 100 + i * 108, b = new Button(this, x + cw / 2, y + 48, `${r.label} vs ${enemy === 'ASWANG' ? 'ASWANG' : 'HUMAN'}`, () => this.start(r.type, enemy), { width: cw, height: 96, fontSize: 24 });
      this.btns.push(b);
    }));
    this.btns.push(new Button(this, 24 + 100, height - 58, 'BACK', () => this.scene.start('MainMenu'), { width: 200, height: 96, fontSize: 26 }));
  }
}
