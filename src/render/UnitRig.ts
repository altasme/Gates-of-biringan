import Phaser from 'phaser';
import { getDef, hasTag } from '../sim/battle/defs';
import type { Unit } from '../sim/battle/types';

/**
 * Part-based soldier rig (SPEC §6.6): head, torso, legs, weapon and health bar, animated by code.
 * Faction variants come from palette + weapon swaps, not from drawn frames.
 */
export class UnitRig extends Phaser.GameObjects.Container {
  readonly unitId: string;
  private readonly torso: Phaser.GameObjects.Rectangle;
  private readonly head: Phaser.GameObjects.Arc;
  private readonly legA: Phaser.GameObjects.Rectangle;
  private readonly legB: Phaser.GameObjects.Rectangle;
  private readonly weapon: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly hpBack: Phaser.GameObjects.Rectangle;
  private readonly ranged: boolean;
  private phase = 0;
  private swing = 0;
  dying = false;

  constructor(scene: Phaser.Scene, unit: Unit, groundY: number) {
    super(scene, unit.x, groundY);
    this.unitId = unit.id;
    const def = getDef(unit.defId);
    const color = def.color;
    const dark = Phaser.Display.Color.IntegerToColor(color).darken(35).color;
    this.ranged = hasTag(def, 'ranged');
    const spear = hasTag(def, 'antiLarge');
    this.legA = scene.add.rectangle(-4, -14, 5, 28, dark).setOrigin(0.5, 0);
    this.legB = scene.add.rectangle(4, -14, 5, 28, dark).setOrigin(0.5, 0);
    this.torso = scene.add.rectangle(0, -38, 16, 28, color).setStrokeStyle(2, dark);
    this.head = scene.add.circle(0, -62, 9, 0xe0b890).setStrokeStyle(2, dark);
    const w = this.ranged ? 3 : spear ? 44 : 22;
    this.weapon = scene.add.rectangle(10, -40, w, 4, 0xd9d9d9).setOrigin(0, 0.5);
    if (this.ranged) this.weapon.setSize(4, 34).setOrigin(0.5).setPosition(14, -40).setFillStyle(0x8a6a3a);
    this.hpBack = scene.add.rectangle(0, -84, 40, 6, 0x000000, 0.6);
    this.hpFill = scene.add.rectangle(-20, -84, 40, 6, def.side === 'player' ? 0x5fd06a : 0xd05f5f).setOrigin(0, 0.5);
    this.add([this.legA, this.legB, this.weapon, this.torso, this.head, this.hpBack, this.hpFill]);
    this.setScale(def.scale);
    // Players face right, Aswang face left.
    this.setScale(def.scale * (unit.side === 'player' ? 1 : -1), def.scale);
    // Keep health bars un-mirrored in size by flipping their fill origin for enemy.
    if (unit.side === 'enemy') this.hpFill.setOrigin(1, 0.5).setX(20);
    scene.add.existing(this);
    this.phase = Math.random() * Math.PI * 2;
  }

  /** Position from the sim, interpolated between fixed steps. */
  sync(unit: Unit, alpha: number, dtMs: number): void {
    const x = unit.prevX + (unit.x - unit.prevX) * alpha;
    const moving = Math.abs(unit.x - unit.prevX) > 0.01;
    this.x = x;
    if (moving) this.phase += dtMs * 0.014;
    const s = moving ? Math.sin(this.phase) : 0;
    this.legA.setRotation(s * 0.6);
    this.legB.setRotation(-s * 0.6);
    this.torso.y = -38 + (moving ? Math.abs(s) * -2 : 0);
    if (this.swing > 0) {
      this.swing = Math.max(0, this.swing - dtMs);
      const k = this.swing / 180;
      this.weapon.setRotation(this.ranged ? 0 : -1.4 * Math.sin(k * Math.PI));
      this.torso.x = this.ranged ? -2 * k : 3 * Math.sin(k * Math.PI);
    } else { this.weapon.setRotation(0); this.torso.x = 0; }
    const f = Math.max(0, unit.hp / unit.maxHp);
    this.hpFill.setScale(f, 1);
    this.hpBack.setVisible(f < 1); this.hpFill.setVisible(f < 1);
  }

  attack(): void { this.swing = 180; }

  die(): void {
    this.dying = true;
    this.hpBack.setVisible(false); this.hpFill.setVisible(false);
    this.scene.tweens.add({ targets: this, alpha: 0, angle: this.scaleX < 0 ? -80 : 80, y: this.y + 8, duration: 450, onComplete: () => this.destroy() });
  }
}
