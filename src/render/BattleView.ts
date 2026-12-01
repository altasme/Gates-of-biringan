import Phaser from 'phaser';
import { haptic } from '../platform/Haptics';
import { sfx } from '../platform/Sfx';
import { getDef } from '../sim/battle/defs';
import type { BattleEvent, BattleState } from '../sim/battle/types';
import { UnitRig } from './UnitRig';

export const GROUND_Y = 540;
const MAX_FLOATERS = 24;

/** Draws a BattleState and turns sim events into feedback. Reads sim state only; never changes it. */
export class BattleView {
  private rigs = new Map<string, UnitRig>();
  private floaters = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  /** Apply events, then place every rig. `alpha` is the interpolation fraction since the last step. */
  update(state: BattleState, events: BattleEvent[], alpha: number, dtMs: number): void {
    for (const e of events) this.onEvent(state, e);
    for (const u of state.units) {
      let rig = this.rigs.get(u.id);
      if (!rig) { rig = new UnitRig(this.scene, u, GROUND_Y); this.rigs.set(u.id, rig); }
      rig.setDepth(10 + (u.side === 'player' ? 0 : 1));
      rig.sync(u, alpha, dtMs);
    }
  }

  private onEvent(state: BattleState, e: BattleEvent): void {
    switch (e.t) {
      case 'deploy': case 'spawn': if (e.t === 'deploy' && e.id !== 'cmd') sfx.play('deploy'); break;
      case 'attack': {
        const from = this.rigs.get(e.from), to = this.rigs.get(e.to);
        from?.attack();
        sfx.play(e.ranged ? 'arrow' : 'attack');
        if (e.ranged && from && to) this.arrow(from.x, to.x);
        break;
      }
      case 'hit': {
        const target = this.rigs.get(e.to);
        target?.flash();
        const attacker = state.units.find((u) => u.id === e.from);
        const big = attacker ? getDef(attacker.defId).dmg >= 30 : false;
        if (target) this.damageNumber(target.x, e.dmg, big);
        if (big) { this.scene.cameras.main.shake(90, 0.004); sfx.play('kapreHit'); haptic('light'); } else sfx.play('hit');
        break;
      }
      case 'death': {
        const rig = this.rigs.get(e.id);
        if (rig) { this.puff(rig.x, e.side === 'player' ? 0x8fb4d8 : 0x9b6fc0); rig.die(); }
        this.rigs.delete(e.id);
        sfx.play('death');
        if (e.id === 'cmd') haptic('heavy');
        break;
      }
      case 'rally': {
        const cmd = this.rigs.get('cmd');
        if (cmd) this.ring(cmd.x);
        this.scene.cameras.main.flash(180, 227, 200, 120);
        sfx.play('rally'); haptic('heavy');
        break;
      }
    }
  }

  private damageNumber(x: number, dmg: number, big: boolean): void {
    if (this.floaters >= MAX_FLOATERS) return;
    this.floaters++;
    const t = this.scene.add.text(x, GROUND_Y - 100, String(Math.round(dmg)), { fontFamily: 'sans-serif', fontSize: big ? '28px' : '20px', color: big ? '#ffd27f' : '#ffffff', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(60);
    this.scene.tweens.add({ targets: t, y: t.y - 36, alpha: 0, duration: 550, onComplete: () => { t.destroy(); this.floaters--; } });
  }

  private puff(x: number, color: number): void {
    for (let i = 0; i < 5; i++) {
      const c = this.scene.add.circle(x + (Math.random() - 0.5) * 20, GROUND_Y - 30 - Math.random() * 20, 4 + Math.random() * 4, color, 0.8).setDepth(55);
      this.scene.tweens.add({ targets: c, x: c.x + (Math.random() - 0.5) * 50, y: c.y - 20 - Math.random() * 30, alpha: 0, scale: 0.3, duration: 420, onComplete: () => c.destroy() });
    }
  }

  private ring(x: number): void {
    const r = this.scene.add.ellipse(x, GROUND_Y - 4, 40, 14, 0xe3c878, 0.0).setStrokeStyle(4, 0xe3c878).setDepth(55);
    this.scene.tweens.add({ targets: r, scaleX: 12, scaleY: 6, alpha: 0, duration: 650, onComplete: () => r.destroy() });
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
