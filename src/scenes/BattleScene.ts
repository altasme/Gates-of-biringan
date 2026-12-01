import Phaser from 'phaser';
import { balance, t } from '../data/types';
import { Button } from '../ui/Button';

const PAN_SPEED = 900; // world units per second while a pan button is held
const MARGIN = 24;
const MIN_PAN = 140;

/** Phase 0: an empty lane with camera pan and a back button. No units, no rules. */
export class BattleScene extends Phaser.Scene {
  private ui: Button[] = [];
  private panLeft!: Button;
  private panRight!: Button;
  private back!: Button;

  constructor() { super('Battle'); }

  create(): void {
    const { fieldWidth, fieldHeight } = balance.battle;
    const cam = this.cameras.main;
    cam.setBackgroundColor(0x10161d);

    // The lane sits vertically centred on the 720 px logical height.
    const top = (720 - fieldHeight) / 2;
    this.add.rectangle(fieldWidth / 2, top + fieldHeight / 2, fieldWidth, fieldHeight, 0x1c2a1f).setStrokeStyle(4, 0x3c5a43);
    this.add.rectangle(fieldWidth / 2, top + fieldHeight - 90, fieldWidth, 8, 0x3c5a43);
    for (let i = 1; i < 3; i++) this.add.line(0, 0, (fieldWidth / 3) * i, top, (fieldWidth / 3) * i, top + fieldHeight, 0x2c4231).setOrigin(0).setLineWidth(2);
    this.add.rectangle(120, top + fieldHeight - 160, 140, 140, 0x2a4a6b).setStrokeStyle(3, 0x6aa0d0);
    this.add.rectangle(fieldWidth - 120, top + fieldHeight - 160, 140, 140, 0x5a2a2a).setStrokeStyle(3, 0xd07070);
    this.add.text(120, top + fieldHeight - 280, t('battle.baseYou'), { fontSize: '26px', color: '#9cc3e8' }).setOrigin(0.5);
    this.add.text(fieldWidth - 120, top + fieldHeight - 280, t('battle.baseEnemy'), { fontSize: '26px', color: '#e8a0a0' }).setOrigin(0.5);

    this.back = new Button(this, 0, 0, t('battle.back'), () => this.scene.start('MainMenu'), { width: 200 });
    this.panLeft = new Button(this, 0, 0, t('battle.panLeft'), () => undefined, { width: MIN_PAN });
    this.panRight = new Button(this, 0, 0, t('battle.panRight'), () => undefined, { width: MIN_PAN });
    this.ui = [this.back, this.panLeft, this.panRight];
    this.ui.forEach((b) => b.setScrollFactor(0).setDepth(100));
    Button.hold(this.panLeft, (dt) => (cam.scrollX -= (PAN_SPEED * dt) / 1000));
    Button.hold(this.panRight, (dt) => (cam.scrollX += (PAN_SPEED * dt) / 1000));

    // Drag-to-pan; every drag also has the buttons above as an alternative.
    let dragX: number | undefined;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => { if (over.length === 0) dragX = p.x; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (dragX !== undefined && p.isDown) { cam.scrollX -= p.x - dragX; dragX = p.x; }
    });
    this.input.on('pointerup', () => (dragX = undefined));

    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  private layout(): void {
    const { width, height } = this.scale.gameSize;
    const cam = this.cameras.main;
    cam.setSize(width, height);
    cam.setBounds(0, 0, balance.battle.fieldWidth, 720); // camera shows more of the lane on wider screens
    this.back.setPosition(MARGIN + 100, MARGIN + 48);
    this.panLeft.setPosition(MARGIN + MIN_PAN / 2, height - MARGIN - 48);
    this.panRight.setPosition(width - MARGIN - MIN_PAN / 2, height - MARGIN - 48);
  }
}
