import Phaser from 'phaser';
import { effectiveQuality, type Quality, saveSettings, settings } from '../platform/settings';
import { layer, preloadBattlefield } from '../render/battlefield';
import { Button } from '../ui/Button';
import { UI, UI_FONT } from '../ui/theme';

/** Settings: picture quality (AUTO follows the device test) and the device test itself, which measures this phone and recommends a quality. */
export class SettingsScene extends Phaser.Scene {
  btns: Button[] = [];
  deviceTestBtn!: Button;
  qualityBtns: Record<Quality, Button> = {} as Record<Quality, Button>;

  constructor() { super('Settings'); }

  preload(): void { preloadBattlefield(this); }

  create(): void {
    const { width, height } = this.scale.gameSize;
    this.cameras.main.setBackgroundColor(0x0b0f14);
    layer(this, 'bf-sky', 0, height - 139, 0, 1).setDepth(-10).setDisplaySize(Math.max(width, 1640), height - 139).setAlpha(0.55);
    this.add.rectangle(width / 2, height / 2, width - 120, height - 120, 0x0b0816, 0.82).setStrokeStyle(2, UI.gold).setDepth(1);
    this.add.text(width / 2, 108, 'SETTINGS', { fontFamily: UI_FONT, fontSize: '46px', fontStyle: 'bold', color: UI.goldText, stroke: '#140f1c', strokeThickness: 8 }).setOrigin(0.5).setDepth(5);
    this.add.text(width / 2, 172, 'Picture quality', { fontFamily: UI_FONT, fontSize: '26px', color: UI.text }).setOrigin(0.5).setDepth(5);
    const info = this.add.text(width / 2, 310, '', { fontFamily: 'monospace', fontSize: '18px', color: UI.textDim, align: 'center', lineSpacing: 5, wordWrap: { width: width - 220 } }).setOrigin(0.5, 0).setDepth(5);
    for (const [i, q] of (['auto', 'high', 'low'] as Quality[]).entries()) {
      const b = new Button(this, width / 2 + (i - 1) * 280, 245, q.toUpperCase(), () => { settings.quality = q; void saveSettings().then(() => location.reload()); }, { width: 250, fontSize: 30 });
      b.setDepth(5); this.qualityBtns[q] = b; b.setHighlighted(settings.quality === q);
    }
    const last = settings.lastTest;
    info.setText([
      `In use: ${effectiveQuality().toUpperCase()}${settings.quality === 'auto' ? ' (AUTO: from the last device test, HIGH if none)' : ''}`,
      'HIGH = sharper pictures, more memory. LOW = about a quarter of the texture memory, smoother on weaker phones.',
      last ? `Last device test ${last.at} (build ${last.build}): recommends ${last.recommended.toUpperCase()}\n${last.stages.map((s) => `${s.sprites} soldiers ${s.set.toUpperCase()}: ${s.fps} fps`).join('   |   ')}` : 'No device test yet.',
    ].join('\n\n'));
    this.deviceTestBtn = new Button(this, width / 2, height - 172, 'RUN DEVICE TEST', () => this.scene.start('DeviceTest'), { width: 480, height: 96, fontSize: 36 }).setDepth(5);
    const back = new Button(this, width / 2, height - 66, 'BACK', () => this.scene.start('MainMenu'), { width: 300, fontSize: 28 }).setDepth(5);
    this.btns = [back, this.deviceTestBtn];
  }
}
