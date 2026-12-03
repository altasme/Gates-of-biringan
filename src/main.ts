import Phaser from 'phaser';
import { balance } from './data/types';
import { Lifecycle } from './platform/Lifecycle';
import { initNative } from './platform/native';
import { computeLogicalSize, LOGICAL_HEIGHT, MIN_LOGICAL_WIDTH } from './platform/screen';
import { FieldScene } from './scenes/FieldScene';
import { BootScene } from './scenes/BootScene';
import { CampaignScene } from './scenes/CampaignScene';
import { DeviceTestScene } from './scenes/DeviceTestScene';
import { MainMenuScene } from './scenes/MainMenuScene';
import { SettingsScene } from './scenes/SettingsScene';
import { BattleSelectScene } from './scenes/BattleSelectScene';
import { ConquerSetupScene } from './scenes/ConquerSetupScene';
import { WorldScene } from './scenes/WorldScene';
import { SilhouetteScene } from './scenes/SilhouetteScene';

const parent = document.getElementById('game') as HTMLElement;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  backgroundColor: '#0b0f14',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: MIN_LOGICAL_WIDTH, height: LOGICAL_HEIGHT },
  // Render cap: 60 fps even on 120 Hz screens (SPEC §6.7, C10).
  fps: { target: balance.render.fpsCap, limit: balance.render.fpsCap },
  input: { activePointers: 3 },
  scene: [BootScene, MainMenuScene, FieldScene, SilhouetteScene, SettingsScene, DeviceTestScene, CampaignScene, WorldScene, ConquerSetupScene, BattleSelectScene],
});

// Height stays 720; width flexes 1280-1640 with the screen aspect ratio (SPEC §6.8).
const fit = (): void => {
  const { width, height } = computeLogicalSize(parent.clientWidth, parent.clientHeight);
  if (game.scale.gameSize.width !== width || game.scale.gameSize.height !== height) game.scale.setGameSize(width, height);
};
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', fit);
// Viewports can settle after the first sizing pass on cold start; re-fit once more shortly after (phaser4-gamedev device notes).
game.events.once('ready', () => { fit(); setTimeout(fit, 300); });

// Pause/resume: stop the loop while the app is hidden, resume without a time jump.
const lifecycle = new Lifecycle();
lifecycle.on('pause', () => game.loop.sleep());
lifecycle.on('resume', () => game.loop.wake());
initNative(lifecycle, game);

declare global { interface Window { __game?: Phaser.Game } }
window.__game = game; // handy for browser tests and debugging
