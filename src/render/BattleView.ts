import Phaser from 'phaser';
import { balance } from '../data/types';
import type { BattleEvent, BattleState } from '../sim/battle/types';
import { UnitRig } from './UnitRig';

export const GROUND_Y = 540;

/** Draws a BattleState. Reads sim state only; never changes it. */
export class BattleView {
  private rigs = new Map<string, UnitRig>();

  constructor(private readonly scene: Phaser.Scene) {}

  /** Apply events, then place every rig. `alpha` is the interpolation fraction since the last step. */
  update(state: BattleState, events: BattleEvent[], alpha: number, dtMs: number): void {
    for (const e of events) {
      if (e.t === 'attack') {
        const from = this.rigs.get(e.from), to = this.rigs.get(e.to);
        from?.attack();
        if (e.ranged && from && to) this.arrow(from.x, to.x);
      } else if (e.t === 'death') {
        this.rigs.get(e.id)?.die();
        this.rigs.delete(e.id);
      }
    }
    for (const u of state.units) {
      let rig = this.rigs.get(u.id);
      if (!rig) { rig = new UnitRig(this.scene, u, GROUND_Y); this.rigs.set(u.id, rig); }
      rig.setDepth(10 + (u.side === 'player' ? 0 : 1));
      rig.sync(u, alpha, dtMs);
    }
  }

  /** Short-lived projectile; purely cosmetic (damage already applied by the sim). */
  private arrow(x1: number, x2: number): void {
    const a = this.scene.add.rectangle(x1, GROUND_Y - 44, 18, 3, 0xf2e9d0).setDepth(50);
    a.setScale(x2 > x1 ? 1 : -1, 1);
    this.scene.tweens.add({ targets: a, x: x2, duration: Math.min(350, 60 + Math.abs(x2 - x1) * 0.8), onComplete: () => a.destroy() });
  }

  destroy(): void {
    for (const r of this.rigs.values()) r.destroy();
    this.rigs.clear();
  }
}

export { balance };
