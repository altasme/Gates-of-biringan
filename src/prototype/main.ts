import Phaser from 'phaser';
import { computeLogicalSize, LOGICAL_HEIGHT, MIN_LOGICAL_WIDTH } from '../platform/screen';
import { VisualPrototypeScene } from './VisualPrototypeScene';

/** Visual overhaul prototype app (BV-93): its own Phaser game, so nothing in the game's scenes changes. Fonts are bundled (public/fonts) and loaded first. */
const parent = document.getElementById('game') as HTMLElement;
await Promise.all(['600 20px Cinzel', '700 20px Cinzel', '400 16px Inter', '600 16px Inter', '700 16px Inter'].map((f) => document.fonts.load(f)));
const game = new Phaser.Game({
  type: Phaser.AUTO, parent, backgroundColor: '#0b0f14',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: MIN_LOGICAL_WIDTH, height: LOGICAL_HEIGHT },
  input: { activePointers: 3 }, scene: [VisualPrototypeScene],
});
const fit = (): void => { const { width, height } = computeLogicalSize(parent.clientWidth, parent.clientHeight); if (game.scale.gameSize.width !== width || game.scale.gameSize.height !== height) game.scale.setGameSize(width, height); };
window.addEventListener('resize', fit); game.events.once('ready', () => { fit(); setTimeout(fit, 300); });
declare global { interface Window { __proto?: Phaser.Game } }
window.__proto = game;
