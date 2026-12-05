import Phaser from 'phaser';
import { balance } from '../data/types';
import { haptic } from '../platform/Haptics';
import { sfx } from '../platform/Sfx';
import { UnitSprite } from '../render/UnitSprite';
import { artIdFor, createUnitAnims, preloadUnitArt, textureKey, UNIT_ART } from '../render/unitArt';
import { layer, preloadBattlefield } from '../render/battlefield';
import { getDef } from '../sim/battle/defs';
import { FIELD_TEST } from '../sim/field/defs';
import type { FieldSetup } from '../sim/field/types';
import { initialQuantities, playerAI } from '../sim/field/FieldAI';
import { applyFieldCommand, canDeploy, createField, DEPLOY_REASON, deployRegiment, FIELD_STEP, frontline, isOver, moraleOf, remaining, resultOf, stepField } from '../sim/field/FieldSim';
import type { BattleOrder, FieldEvent, FieldState } from '../sim/field/types';
import { objectiveLines } from '../sim/field/siege';
import { OBJECTIVE_ID } from '../sim/field/FieldSim';
import { BattleHUD } from '../ui/battle/BattleHUD';
import { DebugPanel } from '../ui/battle/DebugPanel';
import { DeploymentPanel, type DeployButtonState } from '../ui/battle/DeploymentPanel';
import { battleLayout, type BattleLayout } from '../ui/battle/layout';
import { TacticalCommandPanel } from '../ui/battle/TacticalCommandPanel';
import { bake } from '../ui/bake';
import type { BattleRequest } from '../sim/campaign/types';
import { Button } from '../ui/Button';
import { UI_FONT } from '../ui/theme';

/** Camera easing limits (world units per second): the army walks at about 45 to 60, so the camera keeps up without lunging. */
const FOCUS_MAX_SPEED = 120, CAMERA_MAX_SPEED = 200;
/** Art widths of the ground and mid-hill layers (tiled by mirroring on longer fields). */
const GROUND_W = 2400, MID_W = 2200;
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
  private line!: Phaser.GameObjects.Image;
  private scenery: Phaser.GameObjects.GameObject[] = [];
  private rigs = new Map<string, UnitSprite>();
  private acc = 0;
  /** `?seed=N` fixes the battle's randomness; `?speed=N` runs the sim faster and `?auto=1` lets the battle AI play (tests, demos). */
  speed = 1;
  auto = false;
  private pending: FieldEvent[] = [];
  private floaters = 0;
  private endHandled = false;
  private lastPan = -Infinity;
  private fpsTick = 0;
  /** Smoothed camera focus (world x): eased and speed-limited so a kill or a new nearest foe never makes the camera lunge. */
  private focusX: number | undefined;
  private initial: Record<string, number> = {};

  constructor() { super('Field'); }

  /** The battle being fought: the test battle from the main menu, or one launched from the campaign map. */
  private setup: FieldSetup & { faction: string } = FIELD_TEST;
  private campaign?: { request: BattleRequest };
  /** A battle started from the overworld: its id, so the finished field goes back to the right pending battle. */
  private overworld?: { id: string; canWithdraw?: boolean };
  private withdrawArmed = 0;
  private continueBtn?: Button;

  init(data?: { setup?: FieldSetup & { faction: string }; request?: BattleRequest; overworld?: { id: string; canWithdraw?: boolean } }): void {
    this.overworld = data?.overworld; this.setup = data?.setup ?? FIELD_TEST; this.campaign = data?.request ? { request: data.request } : undefined; this.continueBtn = undefined; this.withdrawArmed = 0;
    const q = new URLSearchParams(location.search);
    this.state = createField(this.setup, q.has('seed') ? Number(q.get('seed')) : Date.now() % 100000, true);
    this.speed = Math.max(1, Math.min(16, Number(q.get('speed') ?? 1) || 1)); this.auto = q.get('auto') === '1';
    this.initial = initialQuantities(this.state);
    this.acc = 0; this.rigs.clear(); this.pending = []; this.floaters = 0; this.endHandled = false; this.lastPan = -Infinity; this.focusX = undefined; this.scenery = [];
  }

  /** WITHDRAW (the attacker of a committed campaign field battle only): two presses within four seconds, so it is never an accident. The engine's Withdraw rule (SPEC 4.2) decides who gets away. */
  private pressWithdraw(): void {
    if (!this.overworld?.canWithdraw || isOver(this.state)) return;
    if (this.withdrawArmed && Date.now() - this.withdrawArmed < 4000) { this.withdrawArmed = 0; if (applyFieldCommand(this.state, { type: 'withdraw' })) { sfx.play('defeat'); haptic('heavy'); this.hud.back.setEnabled(false); } return; }
    const armed = Date.now(); this.withdrawArmed = armed; this.hud.back.setLabel('SURE?');
    this.time.delayedCall(4000, () => { if (this.withdrawArmed === armed) { this.withdrawArmed = 0; this.hud.back.setLabel('WITHDRAW'); } });
  }

  /** Every figure this battle can show: the player's regiments (the commander in the army's faction) and the Aswang pool. */
  private artIds(): string[] {
    return [...this.setup.player.map((p) => artIdFor(p.unit, this.setup.faction)), ...this.setup.enemy.pool.map((p) => p.unit), ...(this.setup.enemy.leader ? [artIdFor(this.setup.enemy.leader.unit, this.setup.enemyFaction ?? this.setup.faction)] : []), ...(this.setup.placed ?? []).map((e) => e.unit)];
  }

  preload(): void {
    preloadUnitArt(this, this.artIds());
    preloadBattlefield(this);
  }

  create(): void {
    createUnitAnims(this, this.artIds());
    this.cameras.main.setBackgroundColor(0x0d1218);
    this.line = this.add.image(0, 0, bake(this, 'frontline:thin', 6, 134, (g) => this.dashes(g, 2)) ).setOrigin(0.5, 0).setDepth(4).setVisible(false);
    this.hud = new BattleHUD(this, () => { if (this.overworld) { this.pressWithdraw(); return; } if (this.campaign) this.scene.start('Campaign'); else this.scene.start('MainMenu'); }); // a battle from the map cannot be left: it ends with its result
    if (this.overworld && !this.overworld.canWithdraw) this.hud.back.setEnabled(false); // a battle from the map cannot be left, except the attacker of a field battle, who may withdraw
    if (this.overworld?.canWithdraw) this.hud.back.setLabel('WITHDRAW');
    this.deploy = new DeploymentPanel(this, [...new Set(this.setup.player.map((p) => p.unit))], (id) => deployRegiment(this.state, id), (id) => { const a = artIdFor(id, this.setup.faction); return [textureKey(a), 'idle_0', UNIT_ART[a]?.origin ?? [0.5, 1]]; });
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

  /** Scenery stays subordinate to the soldiers (master art bible): a layered dusk backdrop with parallax, the earth path the
   *  armies walk on, the player's kuta on the LEFT and the Gates of Biringan on the RIGHT. None of it affects gameplay. */
  /** The ground and hills are drawn 2400 and 2200 wide; for a longer field a mirrored copy continues them (the mirror makes the seam invisible). */
  private tiles(horizon: number): Phaser.GameObjects.Image[] {
    const out: Phaser.GameObjects.Image[] = [];
    for (let x = GROUND_W; x < F.width; x += GROUND_W) out.push(layer(this, 'bf-ground', x, horizon - 30, 0, 0).setFlipX(true).setDepth(0));
    out.push(layer(this, 'bf-mid', MID_W, horizon + 14, 0, 1).setFlipX(true).setScrollFactor(0.4).setDepth(-8));
    return out;
  }

  private objObjs: Phaser.GameObjects.GameObject[] = [];
  private objBar?: Phaser.GameObjects.Rectangle;
  private objImg?: Phaser.GameObjects.Image;
  private enemyBaseImg?: Phaser.GameObjects.Image;

  /** The siege objective at the enemy base (Portal or Walls) with its health bar; placeholder drawings baked once. Only a Siege Attack has one. */
  private buildObjective(): void {
    for (const o of this.objObjs) o.destroy(); this.objObjs = []; this.objBar = undefined; this.objImg = undefined;
    const o = this.state.baseObjective; if (!o) return;
    const portal = o.kind === 'portal', w = 150, h = 190, top = this.groundY + 20 - (portal ? h : 210) - 18;
    if (portal) {
      const key = bake(this, 'siege:portal', w, h, (g) => { g.fillStyle(0x2a1a3a, 1).fillRoundedRect(8, 30, w - 16, h - 30, 12); g.fillStyle(0x7a2ab0, 0.85).fillEllipse(w / 2, h * 0.58, w - 56, h - 70); g.fillStyle(0xd8a0ff, 0.6).fillEllipse(w / 2, h * 0.58, w - 90, h - 110); g.lineStyle(5, 0xb06ae0, 1).strokeEllipse(w / 2, h * 0.58, w - 56, h - 70); g.fillStyle(0x140f1c, 1).fillTriangle(w / 2 - 14, 34, w / 2 + 14, 34, w / 2, 0); });
      this.objImg = this.add.image(o.x, this.groundY + 20, key).setOrigin(0.5, 1).setDepth(2);
    } // against a human faction the objective is the enemy BASE itself (its picture is the scenery), shown with a health bar: there is no separate wall
    this.objBar = this.add.rectangle(o.x - 60, top, 120, 10, portal ? 0xc060f0 : 0xe0b060, 1).setOrigin(0, 0.5).setDepth(5);
    this.objObjs = [...(this.objImg ? [this.objImg] : []), this.add.rectangle(o.x - 62, top, 124, 14, 0x0c0a12, 0.85).setOrigin(0, 0.5).setDepth(4), this.objBar, this.add.text(o.x, top - 18, portal ? 'PORTAL' : 'BASE', { fontSize: '16px', color: '#f0dca8', fontStyle: 'bold', stroke: '#1a1222', strokeThickness: 4 }).setOrigin(0.5).setDepth(5)];
  }

  /** A strike on the Portal or base: it flashes, and a damage number rises from it. */
  private objectiveHit(dmg: number): void {
    const o = this.state.baseObjective; if (!o) return;
    const target = this.objImg ?? this.enemyBaseImg; target?.setTint(0xff9a9a); this.time.delayedCall(80, () => target?.clearTint());
    if (this.floaters < 14) { this.floaters++; const n = this.add.text(o.x + (Math.random() - 0.5) * 40, this.groundY - 120, String(Math.round(dmg)), { fontFamily: UI_FONT, fontStyle: 'bold', fontSize: '18px', color: '#fff4dc', stroke: '#140f1c', strokeThickness: 4 }).setOrigin(0.5).setDepth(1800); this.tweens.add({ targets: n, y: n.y - 30, alpha: 0, duration: 500, onComplete: () => { n.destroy(); this.floaters--; } }); }
  }

  private syncObjective(): void {
    const o = this.state.baseObjective; if (!o || !this.objBar) return;
    this.objBar.setSize(Math.max(0, 120 * (o.hp / o.maxHp)), 10).setDisplaySize(Math.max(0.01, 120 * (o.hp / o.maxHp)), 10); (this.objImg ?? this.enemyBaseImg)?.setAlpha(o.hp > 0 ? 1 : 0.4);
  }

  private drawScenery(l: BattleLayout): void {
    for (const o of this.scenery) o.destroy();
    this.buildObjective();
    const horizon = this.groundY - GROUND_THICKNESS / 2 - 6, W = F.width;
    const sky = layer(this, 'bf-sky', 0, horizon + 25, 0, 1).setScrollFactor(0).setDepth(-10);
    sky.setDisplaySize(Math.max(l.width, sky.displayWidth), Math.max(horizon + 25, sky.displayHeight));
    const playerBase = `bf-base-${this.setup.faction}`, human = this.state.battle.enemyFactionType === 'HUMAN', enemyKey = `bf-base-${this.setup.enemyFaction ?? 'tagalog'}`; // a human enemy has its own faction's base; the Gates of Biringan belong to the Aswang only
    this.scenery = [
      sky,
      layer(this, 'bf-far', 0, horizon, 0, 1).setScrollFactor(0.15).setDepth(-9),
      layer(this, 'bf-mid', 0, horizon + 14, 0, 1).setScrollFactor(0.4).setDepth(-8),
      layer(this, 'bf-ground', 0, horizon - 30, 0, 0).setDepth(0),
      ...this.tiles(horizon),
      layer(this, this.textures.exists(playerBase) ? playerBase : 'bf-base-tagalog', -20, this.groundY + 20, 0, 1).setDepth(1),
      human ? (this.enemyBaseImg = layer(this, this.textures.exists(enemyKey) ? enemyKey : 'bf-base-tagalog', W + 20, this.groundY + 20, 1, 1).setFlipX(true).setDepth(1)) : layer(this, 'bf-base-aswang', W - 240, this.groundY + 20, 0, 1).setDepth(1),
      this.add.text(110, horizon - 280, 'YOUR BASE', { fontSize: '18px', color: '#f0dca8', fontStyle: 'bold', stroke: '#1a1222', strokeThickness: 4 }).setOrigin(0.5).setDepth(3),
      this.uiShade(l),
      this.add.text(W - 120, horizon - 300, human ? 'ENEMY BASE' : 'GATES OF BIRINGAN', { fontSize: '18px', color: '#f0c0ec', fontStyle: 'bold', stroke: '#1a1222', strokeThickness: 4 }).setOrigin(0.5).setDepth(3),
    ];
  }

  /** Soft dark bands behind the HUD and the control rows so the interface reads over the scenery. */
  private uiShade(l: BattleLayout): Phaser.GameObjects.Image {
    const c = 0x0b0816, w = l.width + 4, h = l.height;
    const key = bake(this, `ui-shade:${w}x${h}:${l.fieldTop}:${l.deployY}`, w, h, (g) => {
      g.fillGradientStyle(c, c, c, c, 0.6, 0.6, 0, 0).fillRect(0, 0, w, l.fieldTop + 30);
      g.fillGradientStyle(c, c, c, c, 0, 0, 0.85, 0.85).fillRect(0, l.deployY - 70, w, h - l.deployY + 70);
    });
    return this.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(0).setDepth(1990);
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
    this.syncObjective();
    this.updateUi();
    if ((this.fpsTick = (this.fpsTick + 1) % 30) === 0) this.debug.setFps(this.game.loop.actualFps, this.state.soldiers.length, this.state.time);
  }

  /** One rig per living soldier standing on the ground line, interpolated between fixed steps. */
  private syncRigs(alpha: number, dt: number): void {
    const live = new Set<string>();
    for (const u of this.state.soldiers) {
      live.add(u.id);
      let rig = this.rigs.get(u.id);
      if (!rig) { rig = new UnitSprite(this, u, getDef(u.defId), u.side === 'enemy' ? (this.setup.enemyFaction ?? this.setup.faction) : this.setup.faction); this.rigs.set(u.id, rig); }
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
        const dt = Math.min(dtMs, 100) / 1000;
        this.focusX ??= cam.scrollX + cam.width / 2;
        this.focusX += Phaser.Math.Clamp((focus - this.focusX) * Math.min(1, dt * 2), -FOCUS_MAX_SPEED * dt, FOCUS_MAX_SPEED * dt); // the focus glides when the nearest foe changes
        const target = Phaser.Math.Clamp(this.focusX - cam.width / 2, 0, F.width - cam.width);
        cam.scrollX += Phaser.Math.Clamp((target - cam.scrollX) * Math.min(1, dt * 3), -CAMERA_MAX_SPEED * dt, CAMERA_MAX_SPEED * dt);
      }
    }
  }

  /** Turn sim events into feedback: swings, arrows, hit flashes, damage numbers, sounds. */
  private playEvents(): void {
    for (const e of this.pending) {
      if (e.t === 'attack') {
        const from = this.rigs.get(e.from), to = this.rigs.get(e.to), obj = e.to === OBJECTIVE_ID ? this.state.baseObjective : undefined;
        from?.attack(); sfx.play(e.ranged ? 'arrow' : 'attack');
        if (obj && e.ranged && from) { const kind = from.projectile; this.time.delayedCall(from.impactMs, () => { if (from.active && kind !== 'tongue') this.arrow(from.x, from.y, obj.x, this.groundY - 40); }); } // a shot at the Portal or base flies there
        // Projectiles leave on the attack clip's release frame, from where the shooter stands then.
        if (e.ranged && from && to) {
          const kind = from.projectile;
          this.time.delayedCall(from.impactMs, () => {
            if (!from.active || !to.active) return;
            if (kind === 'tongue') this.tongue(from.x + from.muzzle.x, from.y + from.muzzle.y, to); else if (kind === 'arrow') this.arrow(from.x, from.y, to.x, to.y); else if (kind === 'javelin') this.arrow(from.x, from.y, to.x, to.y, true); else this.bolt(from.x, from.y, to.x, to.y);
          });
        }
      } else if (e.t === 'hit' && e.to === OBJECTIVE_ID) { this.objectiveHit(e.dmg); sfx.play('hit');
      } else if (e.t === 'hit') {
        const t = this.rigs.get(e.to); t?.flash(); sfx.play('hit');
        if (t && this.floaters < 14) this.spark(t.x + (t.x < (this.rigs.get(e.from)?.x ?? t.x) ? 8 : -8), t.y - 40);
        if (t && this.floaters < 14) {
          this.floaters++;
          const n = this.add.text(t.x, t.y - 96, String(Math.round(e.dmg)), { fontFamily: UI_FONT, fontStyle: 'bold', fontSize: '18px', color: '#fff4dc', stroke: '#140f1c', strokeThickness: 4 }).setOrigin(0.5).setDepth(1800);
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
  /**
   * The Manananggal's tongue: a fleshy, tapering tongue that whips out of its mouth to the target in a wavy curl, strikes with a
   * barbed tip and pulls back (about a third of a second). Follows the target while it moves.
   */
  private tongue(mx: number, my: number, to: UnitSprite): void {
    const g = this.add.graphics().setDepth(1700), dur = 340;
    this.tweens.addCounter({ from: 0, to: 1, duration: dur, onUpdate: (tw) => {
      const t = tw.getValue() ?? 0, ext = t < 0.35 ? t / 0.35 : t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
      const tx = to.active ? to.x : mx, ty = to.active ? to.y - 42 : my;
      const ex = mx + (tx - mx) * ext, ey = my + (ty - my) * ext, dx = ex - mx, dy = ey - my, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const n = 26, wave = (1 - ext * 0.6) * Math.min(9, len * 0.08), mid: Phaser.Math.Vector2[] = [];
      for (let i = 0; i <= n; i++) {
        const s = i / n, sag = Math.sin(s * Math.PI) * len * 0.12, wob = Math.sin(s * Math.PI * 2.5 + t * 14) * wave * s;
        mid.push(new Phaser.Math.Vector2(mx + dx * s + nx * wob, my + dy * s + ny * wob + sag));
      }
      g.clear();
      // Flesh: segments that taper towards the tip; a pale wet highlight along the top; a barbed magenta tip (all line strokes, which the
      // renderer draws reliably for live Graphics).
      for (let i = 0; i < n; i++) g.lineStyle(7.2 - (i / n) * 4, 0x6b2340, 1).lineBetween(mid[i]!.x, mid[i]!.y, mid[i + 1]!.x, mid[i + 1]!.y);
      g.lineStyle(1.3, 0xd86a9a, 0.85);
      for (let i = 0; i < n - 3; i++) g.lineBetween(mid[i]!.x + nx * 1.4, mid[i]!.y + ny * 1.4 - 1, mid[i + 1]!.x + nx * 1.4, mid[i + 1]!.y + ny * 1.4 - 1);
      const a = mid[n - 1]!, b = mid[n]!, ux = b.x - a.x, uy = b.y - a.y, ul = Math.hypot(ux, uy) || 1, fx = ux / ul, fy = uy / ul;
      g.lineStyle(2.6, 0xc04fb5, 1).lineBetween(b.x + fx * 7, b.y + fy * 7, b.x - fy * 4, b.y + fx * 4).lineBetween(b.x + fx * 7, b.y + fy * 7, b.x + fy * 4, b.y - fx * 4).lineBetween(b.x, b.y, b.x + fx * 7, b.y + fy * 7);
    }, onComplete: () => g.destroy() });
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
    const r = this.add.ellipse(cmd.x, this.groundY + 4, 40, 14, 0xe3c878, 0).setStrokeStyle(4, 0xe3c878).setDepth(1700);
    this.tweens.add({ targets: r, scaleX: 12, scaleY: 6, alpha: 0, duration: 650, onComplete: () => r.destroy() });
  }

  /** An arrow (or a javelin: longer, heavier, higher arc) turning to follow its flight: wooden shaft, steel head, pale fletching. */
  private arrow(x1: number, y1: number, x2: number, y2: number, javelin = false): void {
    const a = this.add.container(x1, y1 - 46).setDepth(1700);
    if (javelin) a.add([this.add.rectangle(-16, 0, 36, 3.2, 0x8a6a3a), this.add.triangle(5, 0, 0, -4, 9, 0, 0, 4, 0xd8dde0), this.add.rectangle(-10, 0, 4, 4, 0xd9a848)]);
    else a.add([this.add.rectangle(-9, 0, 20, 2.4, 0x8a6a3a), this.add.triangle(3, 0, 0, -3, 6, 0, 0, 3, 0xd8dde0), this.add.triangle(-19, 0, 0, -3, 5, 0, 0, 3, 0xe9e2cf)]);
    const sx = x1, sy = y1 - 46, ex = x2, ey = y2 - 40, dist = Math.abs(ex - sx), lift = Math.min(javelin ? 95 : 70, (javelin ? 34 : 20) + dist * (javelin ? 0.18 : 0.12));
    const dur = Math.min(520, 120 + dist * 0.7);
    this.tweens.addCounter({ from: 0, to: 1, duration: dur, onUpdate: (tw) => {
      const t = tw.getValue() ?? 0, x = sx + (ex - sx) * t, y = sy + (ey - sy) * t - lift * 4 * t * (1 - t);
      const vx = ex - sx, vy = ey - sy - lift * 4 * (1 - 2 * t);
      a.setPosition(x, y).setRotation(Math.atan2(vy, vx));
    }, onComplete: () => a.destroy() });
  }

  /** A spell bolt for ranged casters: a small glowing orb with a short fading trail. */
  private bolt(x1: number, y1: number, x2: number, y2: number): void {
    const glow = this.add.circle(x1, y1 - 60, 7, 0xc04fb5, 0.35).setDepth(1700), core = this.add.circle(x1, y1 - 60, 3.5, 0xf3d9f0).setDepth(1701);
    this.tweens.add({ targets: [glow, core], x: x2, y: y2 - 44, duration: Math.min(450, 120 + Math.abs(x2 - x1) * 0.6), onComplete: () => { glow.destroy(); core.destroy(); this.spark(x2, y2 - 44, 0xc04fb5); } });
  }

  /** A restrained hit spark: a few short streaks that vanish within a tenth of a second or two. */
  private spark(x: number, y: number, color = 0xfff1c8): void {
    const g = this.add.graphics().setDepth(1750).setPosition(x, y);
    g.lineStyle(2, color, 0.95);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.random() * 0.8; g.lineBetween(Math.cos(a) * 3, Math.sin(a) * 3, Math.cos(a) * 9, Math.sin(a) * 9); }
    this.tweens.add({ targets: g, alpha: 0, scale: 1.6, duration: 160, onComplete: () => g.destroy() });
  }

  /** The frontline is shown where the two armies meet (v3.4 §3), updated every frame. */
  private drawFrontline(): void {
    const fl = frontline(this.state);
    if (!fl) { this.line.setVisible(false); return; }
    const key = bake(this, fl.contact ? 'frontline:thick' : 'frontline:thin', 6, 134, (g) => this.dashes(g, fl.contact ? 4 : 2));
    this.line.setTexture(key).setPosition(fl.x, this.groundY - 110).setAlpha(fl.contact ? 0.95 : 0.55).setTint(fl.contact ? 0xffd27f : 0xe3c878).setVisible(true);
  }

  /** The dashed frontline as a white picture (tinted per state); baked once, see ui/bake.ts. */
  private dashes(g: Phaser.GameObjects.Graphics, width: number): void {
    g.lineStyle(width, 0xffffff, 1);
    for (let y = 0; y < 134; y += 16) g.lineBetween(3, y, 3, y + 9);
  }

  /** The objective HUD (spec section 11): what ends this battle, and the troop counts that matter (text from sim/field/siege.ts). */
  private objectiveText(): string { return objectiveLines(this.state).join('\n'); }

  private updateUi(): void {
    const s = this.state, cam = this.cameras.main;
    const m = moraleOf(s);
    let banner = BANNER[s.phase] ?? '';
    if (s.phase === 'withdrawn') { const r = resultOf(s); banner += `\n${r.withdrawal?.escaped ?? 0} escaped · ${r.withdrawal?.lost ?? 0} lost · cohesion ${r.cohesionDelta}`; }
    this.hud.update(this.objectiveText(), s.command, s.commandCap, s.morale, m.toUpperCase(), MORALE_COLOR[m], banner);
    this.hud.drawMinimap(s.soldiers, cam.scrollX, cam.width, F.width);
    const states: Record<string, DeployButtonState> = {};
    for (const unit of new Set(this.setup.player.map((p) => p.unit))) {
      const def = getDef(unit), r = canDeploy(s, unit);
      states[unit] = { name: def.name, classLabel: def.classLabel, troops: def.troops, quantity: remaining(s, unit), cost: def.deployCost, reason: r === 'ok' ? undefined : DEPLOY_REASON[r] };
    }
    this.deploy.update(states);
    if (this.campaign && !this.continueBtn && (s.phase === 'victory' || s.phase === 'defeat')) {
      // A battle from the campaign map ends with CONTINUE: the result goes back to the map.
      const { width, height } = this.scale.gameSize, request = this.campaign.request;
      this.continueBtn = new Button(this, width / 2, height * 0.5 + 40, 'CONTINUE', () => this.scene.start('Campaign', { result: { request, field: this.state } }), { width: 360, height: 96, fontSize: 38 }).setDepth(2600).setScrollFactor(0);
    }
    if (this.overworld && !this.continueBtn && (s.phase === 'victory' || s.phase === 'defeat' || s.phase === 'withdrawn')) {
      const { width, height } = this.scale.gameSize, id = this.overworld.id;
      this.continueBtn = new Button(this, width / 2, height * 0.5 + 40, 'CONTINUE', () => this.scene.start('World', { overworldResult: { id, field: this.state } }), { width: 360, height: 96, fontSize: 38 }).setDepth(2600).setScrollFactor(0);
    }
    const hasCmd = s.soldiers.some((o) => o.side === 'player' && getDef(o.defId).tags.includes('commander'));
    const rallyLabel = hasCmd && s.rallyCooldown > 0 ? `RALLY ${Math.ceil(s.rallyCooldown)}s` : 'RALLY';
    this.tactical.update(s.order, !isOver(s), rallyLabel, hasCmd && s.rallyCooldown <= 0);
  }
}
