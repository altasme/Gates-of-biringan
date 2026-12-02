import Phaser from 'phaser';
import type { UnitDef } from '../sim/battle/types';
import type { Soldier } from '../sim/field/types';
import { animKey, artIdFor, type Clip, textureKey, UNIT_ART, artPx } from './unitArt';

/** Battle scale (master art bible): 0.75 screen px per art unit, so a standard soldier is about 75 px tall. */
const PX_PER_UNIT = 0.75;
/** Height of a standard figure in art units, for placing the health bar above the head. */
const FIGURE_H = 112;
const FLASH_MS = 80;
const CORPSE_MS = 900;

/**
 * A soldier drawn with real frame animation (art step 4): idle, walk, attack, hit and death clips from the unit's atlas.
 * Player soldiers face right, Aswang face left (mirrored). Rendering only: position and state come from the simulation.
 */
export class UnitSprite extends Phaser.GameObjects.Container {
  readonly soldierId: string;
  readonly weaponKind: string;
  /** What this soldier's ranged attack launches: from the art (a javelin for the Kalinga Sharpshooter) or the data weapon. */
  readonly projectile: string;
  /** Where a ranged attack leaves this soldier, relative to its position (screen px, already mirrored for the Aswang). */
  readonly muzzle: { x: number; y: number };
  readonly artId: string;
  /** Milliseconds from the start of the attack clip to the frame where the blow lands (projectiles leave then). */
  readonly impactMs: number;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly hpBack: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly hover: number;
  private busy: 'attack' | 'hit' | null = null;
  private dead = false;
  private flashTimer?: Phaser.Time.TimerEvent;
  /** Walk-cycle timing: ground covered per cycle (screen px) and the clip's natural cycles per second; speed is measured. */
  private readonly cyclePx: number;
  private readonly clipCyclesPerSec: number;
  private lastX: number | undefined;
  /** Which way the figure faces: its side's way when standing or fighting, and the way it is walking when it moves (so a retreating army turns around and runs back). */
  private readonly homeFacing: number;
  private facing: number;
  private readonly scaleK: number;
  private speed: number;

  constructor(scene: Phaser.Scene, soldier: Soldier, unit: UnitDef, armyFaction: string) {
    super(scene, 0, 0);
    this.soldierId = soldier.id;
    this.weaponKind = unit.weapon;
    this.hover = unit.hover;
    this.artId = artIdFor(unit.id, armyFaction);
    const art = UNIT_ART[this.artId];
    if (!art) throw new Error(`no unit art for ${this.artId}`);
    this.projectile = art.projectile ?? (unit.weapon === 'bow' ? 'arrow' : unit.weapon === 'tongue' ? 'tongue' : 'bolt');
    const mz = art.muzzle ?? [10, -46 / PX_PER_UNIT];
    this.muzzle = { x: (soldier.side === 'player' ? 1 : -1) * mz[0] * PX_PER_UNIT * unit.scale, y: mz[1] * PX_PER_UNIT * unit.scale };
    const atk = art.clips.attack;
    this.impactMs = atk ? ((atk.impact ?? 0) / atk.fps) * 1000 : 0;
    const walk = art.clips.walk;
    this.cyclePx = (walk?.stride ?? 0) * PX_PER_UNIT * unit.scale;
    this.clipCyclesPerSec = walk ? walk.fps / walk.frames : 1;
    this.speed = unit.move;
    const k = (PX_PER_UNIT * unit.scale) / artPx(this.artId), facing = soldier.side === 'player' ? 1 : -1;
    this.homeFacing = this.facing = facing; this.scaleK = k;
    // Contact shadow on the ground (smaller and fainter under flyers).
    const airborne = this.hover > 0;
    this.shadow = scene.add.ellipse(0, this.hover, (airborne ? 24 : 30) * unit.scale, (airborne ? 6 : 8) * unit.scale, 0x000000, airborne ? 0.22 : 0.38);
    this.sprite = scene.add.sprite(0, 0, textureKey(this.artId), 'idle_0').setOrigin(art.origin[0], art.origin[1]).setScale(facing * k, k);
    this.sprite.play({ key: animKey(this.artId, 'idle'), startFrame: Math.floor(Math.random() * (art.clips.idle?.frames ?? 1)) });
    this.sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, (anim: Phaser.Animations.Animation) => {
      if (anim.key === animKey(this.artId, 'death')) return;
      this.busy = null;
    });
    const top = -FIGURE_H * PX_PER_UNIT * unit.scale - 8;
    this.hpBack = scene.add.rectangle(0, top, 30, 5, 0x000000, 0.65).setVisible(false);
    this.hpFill = scene.add.rectangle(-15, top, 30, 5, soldier.side === 'player' ? 0x5fd06a : 0xd05f5f).setOrigin(0, 0.5).setVisible(false);
    this.add([this.shadow, this.sprite, this.hpBack, this.hpFill]);
    scene.add.existing(this);
  }

  private play(clip: Clip, ignoreIfPlaying = true): void { this.sprite.play(animKey(this.artId, clip), ignoreIfPlaying); }

  /** Place at a world x on the ground line (screen y). Walks while moving, idles otherwise; the health bar shows once hurt. */
  place(x: number, y: number, moving: boolean, dtMs: number, hpFraction: number): void {
    if (this.dead) return;
    // Measure ground speed (smoothed) so the stride matches it: planted feet stay planted, faster soldiers stride faster.
    if (this.lastX !== undefined && dtMs > 0 && moving) this.speed += (Math.abs(x - this.lastX) / (dtMs / 1000) - this.speed) * Math.min(1, dtMs / 250);
    const dx = this.lastX === undefined ? 0 : x - this.lastX;
    this.lastX = x;
    const want = moving ? (Math.abs(dx) > 0.02 ? Math.sign(dx) : this.facing) : this.homeFacing;
    if (want !== this.facing) { this.facing = want; this.sprite.setScale(want * this.scaleK, this.scaleK); }
    this.setPosition(x, y - this.hover);
    this.setDepth(y);
    if (!this.busy) this.play(moving ? 'walk' : 'idle');
    const walking = this.sprite.anims.currentAnim?.key === animKey(this.artId, 'walk');
    this.sprite.anims.timeScale = walking && this.cyclePx > 0 ? Phaser.Math.Clamp(this.speed / this.cyclePx / this.clipCyclesPerSec, 0.35, 2.5) : 1;
    const hurt = hpFraction < 1;
    this.hpBack.setVisible(hurt); this.hpFill.setVisible(hurt).setScale(Math.max(0, hpFraction), 1);
  }

  /** Swing, thrust, shoot or cast once. */
  attack(): void {
    if (this.dead) return;
    this.busy = 'attack';
    this.play('attack', false);
  }

  /** Hit feedback: a brief white flash, and a flinch unless the soldier is mid-attack. */
  flash(): void {
    if (this.dead) return;
    this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.flashTimer?.remove();
    this.flashTimer = this.scene.time.delayedCall(FLASH_MS, () => this.sprite.clearTint());
    if (this.busy !== 'attack') { this.busy = 'hit'; this.play('hit', false); }
  }

  /** Death: play the death clip (flyers drop to the ground), rest a moment, then fade out and remove. */
  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.flashTimer?.remove(); this.sprite.clearTint();
    this.hpBack.setVisible(false); this.hpFill.setVisible(false);
    this.play('death', false);
    if (this.hover > 0) {
      this.scene.tweens.add({ targets: this, y: this.y + this.hover, duration: 520, ease: 'Quad.easeIn' });
      this.scene.tweens.add({ targets: this.shadow, y: 0, duration: 520, ease: 'Quad.easeIn' });
    }
    this.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      this.scene?.tweens.add({ targets: this, alpha: 0, delay: CORPSE_MS, duration: 400, onComplete: () => this.destroy() });
    });
  }
}
