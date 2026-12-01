import Phaser from 'phaser';
import { t } from '../data/types';
import { SCENARIOS } from '../sim/battle/defs';
import { Button } from '../ui/Button';

/** Test battles: three compositions to compare on the Redmi 14C (Gate A), plus skirmish, night and Kapre. */
const MENU = ['comp-balanced', 'comp-shield', 'comp-skirmish', 'test-1', 'test-night', 'test-kapre'];

export class MainMenuScene extends Phaser.Scene {
  private title!: Phaser.GameObjects.Text;
  private heading!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  private buttons: Button[] = [];
  private fieldBtn!: Button;

  constructor() { super('MainMenu'); }

  create(): void {
    this.cameras.main.setBackgroundColor(0x0b0f14);
    this.title = this.add.text(0, 0, t('game.title'), { fontFamily: 'serif', fontSize: '64px', color: '#e3c878' }).setOrigin(0.5);
    this.heading = this.add.text(0, 0, t('menu.chooseBattle'), { fontSize: '28px', color: '#b8c4d2' }).setOrigin(0.5);
    this.note = this.add.text(0, 0, t('game.disclaimer'), { fontFamily: 'sans-serif', fontSize: '22px', color: '#8a97a6' }).setOrigin(0.5);
    this.buttons = MENU.filter((id) => SCENARIOS[id]).map((id) => {
      const sc = SCENARIOS[id];
      const label = sc ? `${sc.name}\n${sc.player.reduce((n, e) => n + e.count, 0)} soldiers` : id;
      return new Button(this, 0, 0, label, () => this.scene.start('Battle', { scenarioId: id }), { width: 440, fontSize: 28 });
    });
    this.fieldBtn = new Button(this, 0, 0, 'Regiments (new, v3.4)\nside-on battlefield foundation', () => this.scene.start('Field'), { width: 440, fontSize: 26 });
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  private layout(): void {
    const { width, height } = this.scale.gameSize;
    this.cameras.main.setSize(width, height);
    this.title.setPosition(width / 2, 70);
    this.heading.setPosition(width / 2, 132);
    this.buttons.forEach((b, i) => b.setPosition(width / 2 + (i % 2 === 0 ? -232 : 232), 230 + Math.floor(i / 2) * 112));
    this.fieldBtn.setPosition(width / 2, 230 + 3 * 112);
    this.note.setPosition(width / 2, height - 28);
  }
}
