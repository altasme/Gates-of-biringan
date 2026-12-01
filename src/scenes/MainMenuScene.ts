import Phaser from 'phaser';
import { t } from '../data/types';
import { Button } from '../ui/Button';

export class MainMenuScene extends Phaser.Scene {
  private title!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  private start!: Button;

  constructor() { super('MainMenu'); }

  create(): void {
    this.cameras.main.setBackgroundColor(0x0b0f14);
    this.title = this.add.text(0, 0, t('game.title'), { fontFamily: 'serif', fontSize: '84px', color: '#e3c878' }).setOrigin(0.5);
    this.note = this.add.text(0, 0, t('game.disclaimer'), { fontFamily: 'sans-serif', fontSize: '26px', color: '#8a97a6' }).setOrigin(0.5);
    this.start = new Button(this, 0, 0, t('menu.startTestBattle'), () => this.scene.start('Battle', { scenarioId: 'test-1' }), { width: 480 });
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  private layout(): void {
    const { width, height } = this.scale.gameSize;
    this.cameras.main.setSize(width, height);
    this.title.setPosition(width / 2, height * 0.28);
    this.start.setPosition(width / 2, height * 0.55);
    this.note.setPosition(width / 2, height - 60);
  }
}
