import Phaser from 'phaser';
import { t } from '../data/types';
import { layer, preloadBattlefield } from '../render/battlefield';
import { animKey, artPx, createUnitAnims, preloadUnitArt, textureKey, UNIT_ART } from '../render/unitArt';
import { bake } from '../ui/bake';
import { Button } from '../ui/Button';
import { TITLE_FONT, UI, UI_FONT } from '../ui/theme';

/** The title scene: the four human commanders face the Aswang across the dusk battlefield. */
const HEROES = ['commander_tagalog', 'commander_pintado', 'commander_moro', 'commander_cordillera'];
const FOES = ['kapre', 'tikbalang', 'manananggal', 'corrupted_soul'];
const SCALE: Record<string, number> = { kapre: 2.2, tikbalang: 1.6 };
const HOVER: Record<string, number> = { manananggal: 150 };

/** Main menu: the single battle prototype entry (Battle System v4.0). */
export class MainMenuScene extends Phaser.Scene {
  private title!: Phaser.GameObjects.Text;
  private stamp!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  private scenery: Phaser.GameObjects.GameObject[] = [];
  battleBtn!: Button;
  battleTypesBtn!: Button;
  silhouetteBtn!: Button;
  settingsBtn!: Button;
  campaignBtn!: Button;
  conquerBtn!: Button;

  constructor() { super('MainMenu'); }

  preload(): void {
    preloadBattlefield(this);
    preloadUnitArt(this, [...HEROES, ...FOES]);
  }

  create(): void {
    createUnitAnims(this, [...HEROES, ...FOES]);
    this.cameras.main.setBackgroundColor(0x0b0f14);
    this.title = this.add.text(0, 0, t('game.title').toUpperCase(), { fontFamily: TITLE_FONT, fontStyle: 'bold', fontSize: '84px', color: UI.goldText, stroke: '#140f1c', strokeThickness: 10 }).setOrigin(0.5).setDepth(10);
    this.title.setShadow(0, 6, '#000000', 18, true, true);
    this.stamp = this.add.text(0, 0, '', { fontFamily: UI_FONT, fontSize: '13px', color: UI.textDim, stroke: '#0c0a12', strokeThickness: 2 }).setOrigin(0, 1).setDepth(10).setAlpha(0.75);
    this.note = this.add.text(0, 0, t('game.disclaimer'), { fontFamily: UI_FONT, fontSize: '18px', color: UI.textDim, stroke: '#0c0a12', strokeThickness: 3 }).setOrigin(0.5).setDepth(10);
    this.battleBtn = new Button(this, 0, 0, 'BATTLE', () => this.scene.start('Field'), { width: 340, height: 96, fontSize: 34 });
    this.battleTypesBtn = new Button(this, 0, 0, 'BATTLE TYPES', () => this.scene.start('BattleSelect'), { width: 340, height: 96, fontSize: 28 });
    this.silhouetteBtn = new Button(this, 0, 0, 'UNIT ART VIEWER', () => this.scene.start('Silhouettes'), { width: 360, fontSize: 24 });
    this.campaignBtn = new Button(this, 0, 0, 'CAMPAIGN', () => { this.registry.set('gameMode', 'campaign'); this.scene.start('World'); }, { width: 340, height: 96, fontSize: 32 });
    this.conquerBtn = new Button(this, 0, 0, 'CONQUEST', () => this.scene.start('ConquerSetup'), { width: 340, height: 96, fontSize: 32 });
    this.settingsBtn = new Button(this, 0, 0, 'SETTINGS', () => this.scene.start('Settings'), { width: 360, fontSize: 24 });
    for (const b of [this.battleBtn, this.battleTypesBtn, this.campaignBtn, this.conquerBtn, this.silhouetteBtn, this.settingsBtn]) b.setDepth(10);
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  private figure(id: string, x: number, ground: number, facing: 1 | -1): Phaser.GameObjects.GameObject[] {
    const art = UNIT_ART[id];
    if (!art) return [];
    const s = SCALE[id] ?? 1.2, k = (0.75 * 1.35 * s) / artPx(id), hover = (HOVER[id] ?? 0) * 0.8;
    const shadow = this.add.ellipse(x, ground, 34 * s, 9 * s, 0x000000, hover ? 0.2 : 0.38).setDepth(2);
    const spr = this.add.sprite(x, ground - hover, textureKey(id), 'idle_0').setOrigin(art.origin[0], art.origin[1]).setScale(facing * k, k).setDepth(3 + ground / 1000);
    spr.play({ key: animKey(id, hover ? 'walk' : 'idle'), startFrame: Math.floor(Math.random() * 4) });
    return [shadow, spr];
  }

  private layout(): void {
    const { width, height } = this.scale.gameSize;
    this.cameras.main.setSize(width, height);
    for (const o of this.scenery) o.destroy();
    const horizon = height - 164, ground = horizon + 21;
    const sky = layer(this, 'bf-sky', 0, horizon + 25, 0, 1);
    sky.setDisplaySize(Math.max(width, sky.displayWidth), Math.max(horizon + 25, sky.displayHeight));
    const shade = this.add.image(0, 0, bake(this, `menu-shade:${width}x${height}`, width, height, (g) => {
      g.fillGradientStyle(0x0b0816, 0x0b0816, 0x0b0816, 0x0b0816, 0.55, 0.55, 0, 0).fillRect(0, 0, width, height * 0.45);
      g.fillGradientStyle(0x0b0816, 0x0b0816, 0x0b0816, 0x0b0816, 0, 0, 0.75, 0.75).fillRect(0, height - 120, width, 120);
    })).setOrigin(0, 0).setDepth(5);
    this.scenery = [
      sky, layer(this, 'bf-far', -240, horizon, 0, 1), layer(this, 'bf-mid', -300, horizon + 14, 0, 1), layer(this, 'bf-ground', 0, horizon - 30, 0, 0), shade,
      ...HEROES.flatMap((id, i) => this.figure(id, 90 + i * 92, ground + (i % 2) * 8, 1)),
      ...FOES.flatMap((id, i) => this.figure(id, width - 120 - i * 115, ground + (i % 2) * 8, -1)),
    ];
    for (const o of this.scenery.slice(0, 4) as Phaser.GameObjects.Image[]) o.setDepth(-10 + this.scenery.indexOf(o));
    this.title.setPosition(width / 2, height * 0.2);
    this.battleBtn.setPosition(width / 2 - 175, height * 0.36);
    this.battleTypesBtn.setPosition(width / 2 + 175, this.battleBtn.y);
    this.campaignBtn.setPosition(width / 2 - 175, this.battleBtn.y + this.battleBtn.height / 2 + this.campaignBtn.height / 2 + 12);
    this.conquerBtn.setPosition(width / 2 + 175, this.campaignBtn.y);
    this.silhouetteBtn.setPosition(width / 2, this.campaignBtn.y + this.campaignBtn.height / 2 + this.silhouetteBtn.height / 2 + 12);
    this.settingsBtn.setPosition(width / 2, this.silhouetteBtn.y + this.silhouetteBtn.height / 2 + this.settingsBtn.height / 2 + 10);
    this.note.setPosition(width / 2, height - 40);
    // Build and screen readout (for telling builds apart and diagnosing fit problems on a device): commit, window size and ratio, and the insets the game area keeps clear.
    const g = document.getElementById('game')?.getBoundingClientRect();
    this.stamp.setText(`build ${__BUILD__} | ${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio.toFixed(1)} | insets T${Math.round(g?.top ?? 0)} R${Math.round(window.innerWidth - (g?.right ?? window.innerWidth))} B${Math.round(window.innerHeight - (g?.bottom ?? window.innerHeight))} L${Math.round(g?.left ?? 0)} | logical ${width}x${height}`).setPosition(10, height - 8);
  }
}
