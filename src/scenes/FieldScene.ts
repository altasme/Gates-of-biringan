import Phaser from 'phaser';
import { balance } from '../data/types';
import { haptic } from '../platform/Haptics';
import { sfx } from '../platform/Sfx';
import { makeProjection, type Projection } from '../render/projection';
import { SoldierRig } from '../render/SoldierRig';
import { FIELD_TEST, getRegimentDef } from '../sim/field/defs';
import { playerAI } from '../sim/field/FieldAI';
import { applyFieldCommand, canDeploy, createField, DEPLOY_REASON, deployRegiment, FIELD_STEP, frontline, isOver, onFieldSoldiers, remaining, stepField } from '../sim/field/FieldSim';
import type { BattleOrder, FieldEvent, FieldState } from '../sim/field/types';
import { BattleHUD } from '../ui/battle/BattleHUD';
import { DebugPanel } from '../ui/battle/DebugPanel';
import { DeploymentPanel, type DeployButtonState } from '../ui/battle/DeploymentPanel';
import { battleLayout, type BattleLayout } from '../ui/battle/layout';
import { TacticalCommandPanel } from '../ui/battle/TacticalCommandPanel';

const F = balance.field;
const SOLDIER_SCALE = 1.0;
const BANNER: Record<string, string> = { victory: 'VICTORY', defeat: 'DEFEAT', retreating: 'RETREATING' };

/**
 * Battle prototype (Build Spec v3.5 on Battle System v3.4): a side-on battlefield, player on the LEFT advancing right,
 * Aswang on the RIGHT advancing left, regiments of individual soldiers, deployment with Command. No combat yet (the
 * rules are not approved): opposing regiments stop where they meet, which forms the frontline. Fixed 20 Hz simulation.
 */
export class FieldScene extends Phaser.Scene {
  state!: FieldState;
  hud!: BattleHUD;
  deploy!: DeploymentPanel;
  tactical!: TacticalCommandPanel;
  debug!: DebugPanel;
  proj!: Projection;
  private ground!: Phaser.GameObjects.Graphics;
  private line!: Phaser.GameObjects.Graphics;
  private rigs = new Map<string, SoldierRig>();
  private banners = new Map<string, Phaser.GameObjects.Text>();
  private acc = 0;
  /** `?seed=N` fixes the battle's randomness; `?speed=N` runs the sim faster and `?auto=1` lets the battle AI play (tests, demos). */
  speed = 1;
  auto = false;
  private pending: FieldEvent[] = [];
  private floaters = 0;

  constructor() { super('Field'); }

  init(): void {
    const q = new URLSearchParams(location.search);
    this.state = createField(FIELD_TEST, q.has('seed') ? Number(q.get('seed')) : Date.now() % 100000, true);
    this.speed = Math.max(1, Math.min(16, Number(q.get('speed') ?? 1) || 1)); this.auto = q.get('auto') === '1';
    this.acc = 0; this.rigs.clear(); this.banners.clear(); this.pending = []; this.floaters = 0; this.endHandled = false;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x0d1218);
    this.ground = this.add.graphics().setDepth(0);
    this.line = this.add.graphics().setDepth(4);
    this.hud = new BattleHUD(this, () => this.scene.start('MainMenu'));
    this.deploy = new DeploymentPanel(this, FIELD_TEST.player.map((p) => p.unit), (id) => deployRegiment(this.state, id));
    this.tactical = new TacticalCommandPanel(this, (order: BattleOrder) => applyFieldCommand(this.state, { type: 'order', order }));
    this.debug = new DebugPanel(this, () => applyFieldCommand(this.state, { type: 'lose', side: 'player', count: 3 }), () => { this.state.phase = 'resetting'; this.scene.restart(); });
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  private layout(): void {
    const { width, height } = this.scale.gameSize;
    this.cameras.main.setSize(width, height);
    const l = battleLayout(width, height);
    // The battlefield band: backdrop above the soldiers' ground band, which sits in the lower part of the free area.
    const free = l.fieldBottom - l.fieldTop;
    const groundTop = l.fieldTop + free * 0.52, groundBottom = l.fieldBottom - 28;
    this.proj = makeProjection({ worldWidth: F.width, worldDepth: F.depth, screenWidth: width, groundTop, groundBottom });
    this.hud.layout(l); this.deploy.layout(l); this.tactical.layout(l); this.debug.layout(l);
    this.drawGround(l);
  }

  /** Scenery is decoration only: its gameplay effects are not defined yet (v3.4 §8). */
  private drawGround(l: BattleLayout): void {
    const g = this.ground; g.clear();
    const { width } = l, top = l.fieldTop, horizon = this.proj.groundTop - 8;
    g.fillStyle(0x0d1218).fillRect(0, 0, width, l.height);
    g.fillStyle(0x0f1a2a).fillRect(0, top, width, horizon - top);
    g.fillStyle(0x1b2c3d).fillRect(0, horizon - 70, width, 70);
    g.fillStyle(0x243a4a).fillTriangle(0, horizon, 220, horizon - 100, 480, horizon).fillTriangle(380, horizon, 640, horizon - 120, 900, horizon).fillTriangle(780, horizon, 1040, horizon - 90, 1320, horizon).fillTriangle(1100, horizon, 1360, horizon - 110, 1700, horizon);
    g.fillStyle(0x1f2f22).fillRect(0, horizon, width, l.fieldBottom - horizon);
    g.fillStyle(0x2a4130).fillRect(0, horizon, width, 8);
    g.fillStyle(0x2a4a6b, 0.3).fillRect(0, horizon, this.proj.sx(F.playerSpawnX + 40), l.fieldBottom - horizon);
    g.fillStyle(0x5a2a2a, 0.3).fillRect(this.proj.sx(F.enemySpawnX - 40), horizon, width - this.proj.sx(F.enemySpawnX - 40), l.fieldBottom - horizon);
    for (const tx of [260, 520, 760, 980]) { const s = this.proj.sx(tx); g.fillStyle(0x3d2b1c).fillRect(s - 4, horizon - 36, 8, 36).fillStyle(0x2f5a36).fillCircle(s, horizon - 50, 22); } // decorative trees
  }

  override update(_t: number, delta: number): void {
    this.acc += (Math.min(delta, 250) / 1000) * this.speed;
    let steps = 0;
    while (this.acc >= FIELD_STEP && steps++ < 400) {
      if (this.auto) playerAI(this.state);
      stepField(this.state); this.acc -= FIELD_STEP;
      this.pending.push(...this.state.events); this.state.events = [];
    }
    this.syncRigs(this.acc / FIELD_STEP, delta);
    this.playEvents();
    this.drawFrontline();
    this.updateUi();
  }

  private syncRigs(alpha: number, dt: number): void {
    const live = new Set<string>();
    for (const r of this.state.regiments) {
      const def = getRegimentDef(r.defId);
      for (const s of r.soldiers) {
        live.add(s.id);
        let rig = this.rigs.get(s.id);
        if (!rig) { rig = new SoldierRig(this, s, def); this.rigs.set(s.id, rig); }
        const p = this.proj.project(s.px + (s.x - s.px) * alpha, s.py + (s.y - s.py) * alpha);
        rig.place(p.sx, p.sy, p.scale, s.moving, dt, SOLDIER_SCALE);
      }
      let b = this.banners.get(r.id);
      if (!b) { b = this.add.text(0, 0, '', { fontSize: '18px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5).setDepth(1500); this.banners.set(r.id, b); }
      const retreating = r.side === 'player' && this.state.order === 'retreat' && !isOver(this.state);
      const top = this.proj.project(r.px + (r.x - r.px) * alpha, 0);
      b.setPosition(top.sx, 0).setText(`${retreating ? '« ' : ''}${def.name} ${r.soldiers.length}`).setColor(r.side === 'player' ? (retreating ? '#ffd27f' : '#cfe6ff') : '#ffb3b3').setVisible(r.soldiers.length > 0);
    }
    this.stackBanners();
    for (const [id, rig] of this.rigs) if (!live.has(id)) { rig.die(); this.rigs.delete(id); }
  }

  /** Turn sim events into feedback: swings, arrows, hit flashes, damage numbers, sounds. */
  private playEvents(): void {
    for (const e of this.pending) {
      if (e.t === 'attack') {
        const from = this.rigs.get(e.from), to = this.rigs.get(e.to);
        from?.attack(); sfx.play(e.ranged ? 'arrow' : 'attack');
        if (e.ranged && from && to) this.arrow(from.x, from.y, to.x);
      } else if (e.t === 'hit') {
        const t = this.rigs.get(e.to); t?.flash(); sfx.play('hit');
        if (t && this.floaters < 20) {
          this.floaters++;
          const n = this.add.text(t.x, t.y - 60, String(Math.round(e.dmg)), { fontSize: '18px', color: '#ffffff', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(1800);
          this.tweens.add({ targets: n, y: n.y - 30, alpha: 0, duration: 500, onComplete: () => { n.destroy(); this.floaters--; } });
        }
      } else if (e.t === 'death') { sfx.play('death'); }
    }
    this.pending = [];
    if (this.state.phase === 'victory') { if (!this.endHandled) { this.endHandled = true; sfx.play('victory'); haptic('light'); } }
    else if (this.state.phase === 'defeat') { if (!this.endHandled) { this.endHandled = true; sfx.play('defeat'); haptic('heavy'); } }
  }

  private endHandled = false;

  private arrow(x1: number, y1: number, x2: number): void {
    const a = this.add.rectangle(x1, y1 - 34, 16, 3, 0xf2e9d0).setDepth(1700);
    a.setScale(x2 > x1 ? 1 : -1, 1);
    this.tweens.add({ targets: a, x: x2, duration: Math.min(400, 60 + Math.abs(x2 - x1) * 0.8), onComplete: () => a.destroy() });
  }

  /** Stack labels that would overlap so every regiment stays readable. */
  private stackBanners(): void {
    const placed: { x: number; y: number; w: number }[] = [];
    const base = this.proj.groundTop - 74;
    for (const b of [...this.banners.values()].filter((t) => t.visible).sort((a, c) => a.x - c.x)) {
      let y = base;
      for (let guard = 0; guard < 8; guard++) {
        const hit = placed.find((p) => Math.abs(p.x - b.x) < (p.w + b.width) / 2 + 4 && Math.abs(p.y - y) < 22);
        if (!hit) break;
        y -= 22;
      }
      b.setY(y); placed.push({ x: b.x, y, w: b.width });
    }
  }

  /** The frontline is shown where the two armies meet (v3.4 §3), updated every frame. */
  private drawFrontline(): void {
    const g = this.line; g.clear();
    const fl = frontline(this.state);
    if (!fl) return;
    const x = this.proj.sx(fl.x);
    g.lineStyle(fl.contact ? 4 : 2, fl.contact ? 0xffd27f : 0xe3c878, fl.contact ? 0.95 : 0.55);
    for (let y = this.proj.groundTop - 30; y < this.proj.groundBottom + 30; y += 16) g.lineBetween(x, y, x, y + 9);
  }

  private updateUi(): void {
    const s = this.state;
    this.hud.update(onFieldSoldiers(s), s.fieldLimit, s.command, s.commandCap, BANNER[s.phase] ?? '');
    const states: Record<string, DeployButtonState> = {};
    for (const p of FIELD_TEST.player) {
      const def = getRegimentDef(p.unit), r = canDeploy(s, p.unit);
      states[p.unit] = { name: def.name, quantity: remaining(s, p.unit), cost: def.commandCost, reason: r === 'ok' ? undefined : DEPLOY_REASON[r] };
    }
    this.deploy.update(states);
    this.tactical.update(s.order, !isOver(s));
    this.debug.setEnabled(!isOver(s));
  }
}
