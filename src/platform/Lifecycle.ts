import { EventBus } from '../sim/core/eventBus';

export interface LifecycleEvents {
  pause: undefined;
  resume: undefined;
}

/**
 * App pause/resume (SPEC §6.9). Web implementation uses `visibilitychange` and `pagehide`; a Capacitor
 * `App` pause/resume implementation joins it in Phase 2 with the APK build.
 */
export class Lifecycle extends EventBus<LifecycleEvents> {
  private paused = false;

  constructor(target: Document = document, win: Window = window) {
    super();
    target.addEventListener('visibilitychange', () => (target.hidden ? this.pause() : this.resume()));
    win.addEventListener('pagehide', () => this.pause());
    win.addEventListener('pageshow', () => this.resume());
  }

  get isPaused(): boolean { return this.paused; }

  private pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.emit('pause', undefined);
  }

  private resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.emit('resume', undefined);
  }
}
