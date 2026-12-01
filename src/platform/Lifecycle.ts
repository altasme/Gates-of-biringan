import { EventBus } from '../sim/core/eventBus';

export interface LifecycleEvents {
  pause: undefined;
  resume: undefined;
}

/**
 * App pause/resume (SPEC §6.9). Web implementation uses `visibilitychange` and `pagehide`; the Capacitor `App` state
 * listener in native.ts drives the same pause/resume inside the Android app.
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

  pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.emit('pause', undefined);
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.emit('resume', undefined);
  }
}
