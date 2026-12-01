import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type Phaser from 'phaser';
import type { Lifecycle } from './Lifecycle';

/** Android wrapper wiring (no-op in the browser): app pause/resume and the hardware Back button. */
export function initNative(lifecycle: Lifecycle, game: Phaser.Game): void {
  if (!Capacitor.isNativePlatform()) return;
  void App.addListener('appStateChange', ({ isActive }) => (isActive ? lifecycle.resume() : lifecycle.pause()));
  void App.addListener('backButton', () => {
    const scene = game.scene.getScenes(true)[0];
    if (scene && scene.scene.key !== 'MainMenu') scene.scene.start('MainMenu');
    else void App.exitApp();
  });
}
