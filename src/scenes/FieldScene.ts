import Phaser from 'phaser';
import { balance } from '../data/types';
import { haptic } from '../platform/Haptics';
import { sfx } from '../platform/Sfx';
import { SoldierRig } from '../render/SoldierRig';
import { getDef } from '../sim/battle/defs';
import { FIELD_TEST } from '../sim/field/defs';
import { initialQuantities, playerAI } from '../sim/field/FieldAI';
import { applyFieldCommand, canDeploy, createField, DEPLOY_REASON, deployRegiment, FIELD_STEP, frontline, isOver, moraleOf, onFieldSoldiers, remaining, resultOf, stepField } from '../sim/field/FieldSim';
import type { BattleOrder, FieldEvent, FieldState } from '../sim/field/types';
import { BattleHUD } from '../ui/battle/BattleHUD';
import { DebugPanel } from '../ui/battle/DebugPanel';
import { DeploymentPanel, type DeployButtonState } from '../ui/battle/DeploymentPanel';
import { battleLayout, type BattleLayout } from '../ui/battle/layout';
import { TacticalCommandPanel } from '../ui/battle/TacticalCommandPanel';
import { Button } from '../ui/Button';

const F = balance.field;
const PAN_SPEED = 900; // world units per second while a pan button is held
const GROUND_THICKNESS = 30; // screen pixels the ground band gives a crowd, so overlapping soldiers stay readable
const BANNER: Record<string, string> = { victory: 'VICTORY', defeat: 'DEFEAT', withdrawn: 'WITHDRAWN' };
const MORALE_COLOR = { steady: 0x4f86c6, shaken: 0xd9a33c, broken: 0xc94c4c } as const;

/**
 * The battle, restored to the original Stick War-style view (master spec §4.2): one horizontal lane, 2400 units wide (about
 * three screens), seen from the side. Soldiers stand on a single ground line at full size, player base on the LEFT, Aswang
 * base on the RIGHT; the camera follows the front line, with pan buttons, drag and a minimap strip. Rendering only: every
 * number comes from the 20 Hz simulation in src/sim/field.
 */
export class FieldScene extends Phaser.Scene {
  state!: FieldState;
  hud!: BattleHUD;
  deploy!: DeploymentPanel;
  tactical!: TacticalCommandPanel;
  debug!: DebugPanel;
  groundY = 0;
  private world!: Phaser.GameObjects.Graphics;
  private far!: Phaser.GameObjects.Graphics;
  private mid!: Phaser.GameObjects.Graphics;
  private line!: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.Text[] = [];
  private rigs = new Map<string, SoldierRig>();
  private acc = 0;
  /** `?seed=N` fixes the battle's randomness; `?speed=N` runs the sim faster and `?auto=1` lets the battle AI play (tests, demos). */
  speed = 1;
  auto = false;
  private pending: FieldEvent[] = [];
  private floaters = 0;
  private endHandled = false;
  private lastPan = -Infinity;
  private initial: Record<string, number> = {};

  constructor() { super('Field'); }

  init(): void {
    const q = new URLSearchParams(location.search);
    this.state = createField(FIELD_TEST, q.has('seed') ? Number(q.get('seed')) : Date.now() % 100000, true);
    this.speed = Math.max(1, Math.min(16, Number(q.get('speed') ?? 1) || 1)); this.auto = q.get('auto') === '1';
    this.initial = initialQuantities(this.state);
    this.acc = 0; this.rigs.clear(); this.pending = []; this.floaters = 0; this.endHandled = false; this.lastPan = -Infinity; this.labels = [];
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x0d1218);
    this.far = this.add.graphics().setScrollFactor(0.15).setDepth(0);
    this.mid = this.add.graphics().setScrollFactor(0.4).setDepth(1);
    this.world = this.add.graphics().setDepth(2);
    this.line = this.add.graphics().setDepth(4);
    this.hud = new BattleHUD(this, () => this.scene.start('MainMenu'));
    this.deploy = new DeploymentPanel(this, FIELD_TEST.player.map((p) => p.unit), (id) => deployRegiment(this.state, id));
    this.tactical = new TacticalCommandPanel(this, (order: BattleOrder) => applyFieldCommand(this.state, { type: 'order', order }), () => { if (applyFieldCommand(this.state, { type: 'rally' })) sfx.play('ui'); });
    this.debug = new DebugPanel(this, () => { this.state.phase = 'resetting'; this.scene.restart(); });
    // The interface stays fixed on screen while the camera moves along the lane.
    for (const o of this.children.list as (Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth)[]) if (o.depth >= 2000) o.setScrollFactor(0);

    const cam = this.cameras.main;
    Button.hold(this.hud.panLeft, (dt) => { cam.scrollX -= (PAN_SPEED * dt) / 1000; this.lastPan = this.time.now; });
    Button.hold(this.hud.panRight, (dt) => { cam.scrollX += (PAN_SPEED * dt) / 1000; this.lastPan = this.time.now; });
    // Drag-to-pan; every drag also has the buttons as an alternative.
    let dragX: number | undefined;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => { if (over.length === 0) dragX = p.x; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (dragX !== undefined && p.isDown) { cam.scrollX -= p.x - dragX; dragX = p.x; this.lastPan = this.time.now; } });
    this.input.on('pointerup', () => (dragX = undefined));
    this.input.mouse?.disableContextMenu();

    this.layout();
    cam.scrollX = 0;
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  private layout(): void {
    const { width, height } = this.scale.gameSize;
    const cam = this.cameras.main;
    cam.setSize(width, height);
    cam.setBounds(0, 0, F.width, height); // wider screens simply show more of the lane
    const l = battleLayout(width, height);
    this.groundY = l.fieldBottom - 40;
    this.hud.layout(l); this.deploy.layout(l); this.tactical.layout(l); this.debug.layout(l);
    this.drawScenery(l);
  }

  /** Scenery stays simple and subordinate to the soldiers; none of it affects gameplay. */
  private drawScenery(l: BattleLayout): void {
    for (const t of this.labels) t.destroy();
    this.labels = [];
    const horizon = this.groundY - GROUND_THICKNESS / 2 - 6, top = l.fieldTop, W = F.width, g = this.world;
    const far = this.far.clear(), mid = this.mid.clear();
    g.clear();
    // Sky, behind everything and fixed to the screen.
    this.far.fillStyle(0x0d1c2e).fillRect(0, top, l.width + W, horizon - top).fillStyle(0x16304a).fillRect(0, horizon - 90, l.width + W, 90);
    for (let x = -60; x < l.width + W * 0.2; x += 360) far.fillStyle(0x243f58).fillTriangle(x, horizon, x + 190, horizon - 130, x + 380, horizon); // distant mountains
    for (let x = -40; x < l.width + W * 0.45; x += 260) mid.fillStyle(0x1d3a30).fillTriangle(x, horizon, x + 120, horizon - 56, x + 250, horizon); // nearer hills
    // The lane: one ground line the soldiers stand on.
    g.fillStyle(0x24402a).fillRect(0, horizon, W, l.fieldBottom - horizon + 40);
    g.fillStyle(0x30502f).fillRect(0, horizon, W, 8);
    g.fillStyle(0x1b3022).fillRect(0, this.groundY + GROUND_THICKNESS / 2 + 6, W, 4);
    for (let i = 1; i < 3; i++) g.fillStyle(0x30502f, 0.5).fillRect((W / 3) * i - 1, horizon, 2, l.fieldBottom - horizon + 40); // thirds of the lane
    for (let x = 140; x < W - 140; x += 90) g.fillStyle(0x2c4a31).fillRect(x + (x % 7) * 3, this.groundY + 14, 10, 3); // ground flecks
    // Bases at both ends: player LEFT, Aswang RIGHT.
    this.drawBase(g, 0, horizon, 0x2a4a6b, 0x6aa0d0, 1);
    this.drawBase(g, W - 110, horizon, 0x5a2a2a, 0xd07070, -1);
    this.labels.push(
      this.add.text(10, horizon - 150, 'Your base', { fontSize: '22px', color: '#9cc3e8' }).setOrigin(0, 0.5).setDepth(3),
      this.add.text(W - 10, horizon - 150, 'Enemy base', { fontSize: '22px', color: '#e8a0a0' }).setOrigin(1, 0.5).setDepth(3),
    );
  }

  /** A simple fort at one end of the lane; the door is where the soldiers walk out. `x0` is its left edge. */
  private drawBase(g: Phaser.GameObjects.Graphics, x0: number, y: number, body: number, trim: number, doorSide: 1 | -1): void {
    g.fillStyle(body).fillRect(x0, y - 96, 110, 100).lineStyle(3, trim).strokeRect(x0, y - 96, 110, 100);
    g.fillStyle(trim).fillTriangle(x0 - 6, y - 96, x0 + 55, y - 136, x0 + 116, y - 96);
    g.fillStyle(0x0d1218).fillRect(doorSide > 0 ? x0 + 70 : x0 + 10, y - 44, 30, 48);
    g.lineStyle(3, trim).lineBetween(x0 + 55, y - 136, x0 + 55, y - 172);
    g.fillStyle(trim).fillTriangle(x0 + 55, y - 172, x0 + 55 + doorSide * 30, y - 162, x0 + 55, y - 152);
  }

  override update(_t: number, delta: number): void {
    this.acc += (Math.min(delta, 250) / 1000) * this.speed;
    let steps = 0;
    while (this.acc >= FIELD_STEP && steps++ < 400) {
      if (this.auto) playerAI(this.state, this.initial);
      stepField(this.state); this.acc -= FIELD_STEP;
      this.pending.push(...this.state.events); this.state.events = [];
    }
    this.syncRigs(this.acc / FIELD_STEP, delta);
    this.playEvents();
    this.autoFollow(delta);
    this.drawFrontline();
    this.updateUi();
  }

  /** One rig per living soldier standing on the ground line, interpolated between fixed steps. */
  private syncRigs(alpha: number, dt: number): void {
    const live = new Set<string>();
    for (const u of this.state.soldiers) {
      live.add(u.id);
      let rig = this.rigs.get(u.id);
      if (!rig) { rig = new SoldierRig(this, u, getDef(u.defId)); this.rigs.set(u.id, rig); }
      rig.place(u.px + (u.x - u.px) * alpha, this.groundY + (u.y - F.depth / 2) * (GROUND_THICKNESS / F.depth), u.moving, dt, u.hp / u.maxHp);
    }
    for (const [id, rig] of this.rigs) if (!live.has(id)) { rig.die(); this.rigs.delete(id); }
  }

  /** Keep the front line in view unless the player is panning by hand. */
  private autoFollow(dtMs: number): void {
    const cam = this.cameras.main;
    if (this.time.now - this.lastPan >= 3000) {
      const mine = this.state.soldiers.filter((o) => o.side === 'player'), foes = this.state.soldiers.filter((o) => o.side === 'enemy');
      if (mine.length) {
        const front = Math.max(...mine.map((o) => o.x));
        const nearest = foes.length ? foes.reduce((a, b) => (Math.abs(a.x - front) < Math.abs(b.x - front) ? a : b)).x : front;
        const focus = Math.abs(nearest - front) < 700 ? (front + nearest) / 2 : front + 150;
        const target = Phaser.Math.Clamp(focus - cam.width / 2, 0, F.width - cam.width);
        cam.scrollX += (target - cam.scrollX) * Math.min(1, dtMs * 0.004);
      }
    }
  }

  /** Turn sim events into feedback: swings, arrows, hit flashes, damage numbers, sounds. */
  private playEvents(): void {
    for (const e of this.pending) {
      if (e.t === 'attack') {
        const from = this.rigs.get(e.from), to = this.rigs.get(e.to);
        from?.attack(); sfx.play(e.ranged ? 'arrow' : 'attack');
        if (e.ranged && from && to) { if (from.weaponKind === 'tongue') this.tongue(from.x, from.y, to.x, to.y); else this.arrow(from.x, from.y, to.x); }
      } else if (e.t === 'hit') {
        const t = this.rigs.get(e.to); t?.flash(); sfx.play('hit');
        if (t && this.floaters < 14) {
          this.floaters++;
          const n = this.add.text(t.x, t.y - 96, String(Math.round(e.dmg)), { fontSize: '18px', color: '#ffffff', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(1800);
          this.tweens.add({ targets: n, y: n.y - 30, alpha: 0, duration: 500, onComplete: () => { n.destroy(); this.floaters--; } });
        }
      } else if (e.t === 'death') { sfx.play('death'); }
      else if (e.t === 'aoe') { this.aoeRing(e.x, e.radius); }
      else if (e.t === 'rally') { this.rallyRing(); sfx.play('rally'); haptic('heavy'); }
    }
    this.pending = [];
    if ((this.state.phase === 'victory' || this.state.phase === 'defeat') && !this.endHandled) {
      this.endHandled = true; sfx.play(this.state.phase); haptic(this.state.phase === 'victory' ? 'light' : 'heavy');
    }
  }

  /** The Manananggal's thread-like tongue, lashing diagonally down from the air to its target. */
  private tongue(x1: number, y1: number, x2: number, y2: number): void {
    const g = this.add.graphics().setDepth(1700);
    g.lineStyle(3, 0xd05080, 0.95).lineBetween(x1, y1 - 40, x2, y2 - 20);
    this.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }

  /** Rally: a gold ring spreading from the commander, and a brief warm flash. */
  /** Kapre ground slam: an expanding ring at the impact point showing the area of effect. */
  private aoeRing(x: number, radius: number): void {
    const ring = this.add.ellipse(x, this.groundY + 8, radius * 0.4, radius * 0.14).setStrokeStyle(4, 0xffb060, 0.9).setDepth(this.groundY + 400);
    this.tweens.add({ targets: ring, displayWidth: radius * 2, displayHeight: radius * 0.7, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
  }

  private rallyRing(): void {
    const cmd = this.state.soldiers.find((o) => o.side === 'player' && getDef(o.defId).tags.includes('commander'));
    const cam = this.cameras.main;
    cam.flash(160, 227, 200, 120);
    if (!cmd) return;
    const r = this.add.ellipse(cmd.x, this.groundY + 10, 40, 14, 0xe3c878, 0).setStrokeStyle(4, 0xe3c878).setDepth(1700);
    this.tweens.add({ targets: r, scaleX: 12, scaleY: 6, alpha: 0, duration: 650, onComplete: () => r.destroy() });
  }

  private arrow(x1: number, y1: number, x2: number): void {
    const a = this.add.rectangle(x1, y1 - 34, 16, 3, 0xf2e9d0).setDepth(1700);
    a.setScale(x2 > x1 ? 1 : -1, 1);
    this.tweens.add({ targets: a, x: x2, duration: Math.min(400, 60 + Math.abs(x2 - x1) * 0.8), onComplete: () => a.destroy() });
  }

  /** The frontline is shown where the two armies meet (v3.4 §3), updated every frame. */
  private drawFrontline(): void {
    const g = this.line; g.clear();
    const fl = frontline(this.state);
    if (!fl) return;
    g.lineStyle(fl.contact ? 4 : 2, fl.contact ? 0xffd27f : 0xe3c878, fl.contact ? 0.95 : 0.55);
    for (let y = this.groundY - 110; y < this.groundY + 24; y += 16) g.lineBetween(fl.x, y, fl.x, y + 9);
  }

  private updateUi(): void {
    const s = this.state, cam = this.cameras.main;
    const m = moraleOf(s);
    let banner = BANNER[s.phase] ?? '';
    if (s.phase === 'withdrawn') { const r = resultOf(s); banner += `\n${r.withdrawal?.escaped ?? 0} escaped · ${r.withdrawal?.lost ?? 0} lost · cohesion ${r.cohesionDelta}`; }
    this.hud.update(onFieldSoldiers(s), s.command, s.commandCap, s.morale, m.toUpperCase(), MORALE_COLOR[m], banner);
    this.hud.drawMinimap(s.soldiers, cam.scrollX, cam.width, F.width);
    const states: Record<string, DeployButtonState> = {};
    for (const p of FIELD_TEST.player) {
      const def = getDef(p.unit), r = canDeploy(s, p.unit);
      states[p.unit] = { name: def.name, classLabel: def.classLabel, troops: def.troops, quantity: remaining(s, p.unit), cost: def.deployCost, reason: r === 'ok' ? undefined : DEPLOY_REASON[r] };
    }
    this.deploy.update(states);
    const hasCmd = s.soldiers.some((o) => o.side === 'player' && getDef(o.defId).tags.includes('commander'));
    const rallyLabel = hasCmd && s.rallyCooldown > 0 ? `RALLY ${Math.ceil(s.rallyCooldown)}s` : 'RALLY';
    this.tactical.update(s.order, !isOver(s), rallyLabel, hasCmd && s.rallyCooldown <= 0);
  }
}
