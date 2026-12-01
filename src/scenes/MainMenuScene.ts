import Phaser from 'phaser';
import { t } from '../data/types';
import { Button } from '../ui/Button';

/** Main menu: the single battle prototype entry (Battle System v4.0). */
export class MainMenuScene extends Phaser.Scene {
  private title!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  battleBtn!: Button;

  constructor() { super('MainMenu'); }

  create(): void {
    this.cameras.main.setBackgroundColor(0x0b0f14);
    this.title = this.add.text(0, 0, t('game.title'), { fontFamily: 'serif', fontSize: '72px', color: '#e3c878' }).setOrigin(0.5);
    this.note = this.add.text(0, 0, t('game.disclaimer'), { fontFamily: 'sans-serif', fontSize: '22px', color: '#8a97a6' }).setOrigin(0.5);
    this.battleBtn = new Button(this, 0, 0, 'BATTLE\nStick War-style test', () => this.scene.start('Field'), { width: 460, fontSize: 30 });
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  private layout(): void {
    const { width, height } = this.scale.gameSize;
    this.cameras.main.setSize(width, height);
    this.title.setPosition(width / 2, height * 0.26);
    this.battleBtn.setPosition(width / 2, height * 0.55);
    this.note.setPosition(width / 2, height - 36);
  }
}
