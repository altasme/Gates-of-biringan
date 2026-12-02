import Phaser from 'phaser';
import { t } from '../../data/types';
import type { Soldier } from '../../sim/field/types';
import { Bar } from '../Bar';
import { Button } from '../Button';
import { TITLE_FONT, UI, UI_FONT } from '../theme';
import type { BattleLayout } from './layout';
import { MARGIN, ROW } from './layout';

/** Top HUD: BACK, camera pan buttons, "Soldiers on field N", the minimap strip, COMMAND and MORALE bars, and the battle-state banner. */
export class BattleHUD {
  readonly back: Button;
  readonly panLeft: Button;
  readonly panRight: Button;
  private readonly soldiers: Phaser.GameObjects.Text;
  private readonly command: Bar;
  private readonly morale: Bar;
  private readonly banner: Phaser.GameObjects.Text;
  private readonly mini: Phaser.GameObjects.Graphics;
  private miniRect = { x: 0, y: 0, w: 0, h: 22 };

  constructor(scene: Phaser.Scene, onBack: () => void) {
    this.back = new Button(scene, 0, 0, t('battle.back').toUpperCase(), onBack, { width: 140, fontSize: 28 });
    this.panLeft = new Button(scene, 0, 0, t('battle.panLeft'), () => undefined, { width: ROW });
    this.panRight = new Button(scene, 0, 0, t('battle.panRight'), () => undefined, { width: ROW });
    this.soldiers = scene.add.text(0, 0, '', { fontFamily: UI_FONT, fontStyle: 'bold', fontSize: '21px', color: UI.text, stroke: '#0c0a12', strokeThickness: 4 }).setOrigin(0, 0.5);
    this.command = new Bar(scene, 300, 30, 0xe3c878);
    this.morale = new Bar(scene, 300, 30, 0x4f86c6);
    this.mini = scene.add.graphics();
    this.banner = scene.add.text(0, 0, '', { fontFamily: TITLE_FONT, fontStyle: 'bold', fontSize: '52px', color: UI.goldText, stroke: '#140f1c', strokeThickness: 8, align: 'center' }).setOrigin(0.5);
    this.banner.setShadow(0, 4, '#000000', 10, true, true);
    for (const o of [this.back, this.panLeft, this.panRight, this.soldiers, this.command, this.morale, this.mini, this.banner]) o.setDepth(2000);
  }

  layout(l: BattleLayout): void {
    this.back.setPosition(MARGIN + 70, l.hudY);
    this.panLeft.setPosition(MARGIN + 140 + 8 + ROW / 2, l.hudY);
    this.panRight.setPosition(MARGIN + 140 + 8 + ROW + 8 + ROW / 2, l.hudY);
    const textX = MARGIN + 140 + 8 + ROW * 2 + 8 + 16;
    this.soldiers.setPosition(textX, l.hudY);
    this.command.setPosition(l.width - MARGIN - 150, l.hudY - 17);
    this.morale.setPosition(l.width - MARGIN - 150, l.hudY + 17);
    const mx = textX + 322, mr = l.width - MARGIN - 300 - 16;
    this.miniRect = { x: mx, y: l.hudY - 11, w: Math.max(60, mr - mx), h: 22 };
    this.banner.setPosition(l.width / 2, l.fieldTop + 56);
  }

  update(soldiers: number, command: number, cap: number, morale: number, moraleLabel: string, moraleColor: number, banner: string): void {
    this.soldiers.setText(`Soldiers on field ${soldiers}`);
    this.command.set(command / cap, `COMMAND ${Math.floor(command)}/${cap}`);
    this.morale.set(morale / 100, `MORALE ${Math.round(morale)} · ${moraleLabel}`, moraleColor);
    this.banner.setText(banner);
  }

  /** Minimap strip: the whole lane, every soldier as a tick, and the part the camera shows. */
  drawMinimap(units: Soldier[], scrollX: number, viewWidth: number, worldWidth: number): void {
    const { x, y, w, h } = this.miniRect;
    const g = this.mini; g.clear();
    const mx = (wx: number) => x + (w * wx) / worldWidth;
    g.fillStyle(0x0c0a12, 0.8).fillRoundedRect(x, y, w, h, 6).lineStyle(1.5, UI.gold, 0.8).strokeRoundedRect(x, y, w, h, 6);
    g.fillStyle(0x6aa0d0, 0.5).fillRect(x + 3, y + h / 2 - 1, 6, 2).fillStyle(0xc04fb5, 0.6).fillRect(x + w - 9, y + h / 2 - 1, 6, 2); // the two bases
    for (const u of units) g.fillStyle(u.side === 'player' ? 0x8cc0f0 : 0xe080d8).fillRect(mx(u.x) - 1, y + 5, 2, h - 10);
    g.fillStyle(0xf0d48a, 0.1).fillRoundedRect(mx(scrollX), y - 2, (w * viewWidth) / worldWidth, h + 4, 4).lineStyle(2, UI.goldBright).strokeRoundedRect(mx(scrollX), y - 2, (w * viewWidth) / worldWidth, h + 4, 4);
  }
}
