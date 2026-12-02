import Phaser from 'phaser';
import type { UnitDef } from '../sim/battle/types';
import type { Soldier } from '../sim/field/types';

/** Soldier size on screen: large enough to read on a phone. */
const UNIT_SCALE = 1.25;
/** Roster-sheet art is stored at 2x of the sheet; 0.55 puts a standard soldier at about 75 px, as in the master art bible. */
const ART_SCALE = 0.55;

/**
 * Stick-War-style soldier seen from the side: part-based (head, body, legs, arms, weapon), animated by code.
 * Player soldiers face right, Aswang face left. Palette and weapon come from the regiment, so factions share one rig.
 */
export class SoldierRig extends Phaser.GameObjects.Container {
  readonly soldierId: string;
  private readonly legA: Phaser.GameObjects.Rectangle;
  private readonly legB: Phaser.GameObjects.Rectangle;
  private readonly torso: Phaser.GameObjects.Rectangle;
  private readonly weapon: Phaser.GameObjects.Rectangle;
  private phase = Math.random() * Math.PI * 2;
  private swing = 0;
  private flashLeft = 0;
  readonly weaponKind: string;
  private readonly hover: number;
  private shadow?: Phaser.GameObjects.Ellipse;
  /** Painted unit art from the director's roster sheet; when present it replaces the placeholder parts. */
  private readonly art?: Phaser.GameObjects.Image;
  private readonly hpBack: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly tinted: { part: Phaser.GameObjects.Shape; color: number }[] = [];

  constructor(scene: Phaser.Scene, soldier: Soldier, unit: UnitDef) {
    super(scene, 0, 0);
    this.soldierId = soldier.id;
    const color = unit.color;
    this.weaponKind = unit.weapon;
    this.hover = unit.hover;
    const dark = Phaser.Display.Color.IntegerToColor(color).darken(35).color;
    this.legA = scene.add.rectangle(-3, -14, 5, 16, dark).setOrigin(0.5, 0);
    this.legB = scene.add.rectangle(3, -14, 5, 16, dark).setOrigin(0.5, 0);
    this.torso = scene.add.rectangle(0, -26, 14, 24, color).setStrokeStyle(2, dark);
    const head = scene.add.circle(1, -45, 8, 0xe0b890).setStrokeStyle(2, dark);
    const eye = scene.add.circle(5, -46, 1.6, 0x222222);
    const parts: Phaser.GameObjects.GameObject[] = [this.legA, this.legB, this.torso, head, eye];
    switch (unit.weapon) {
      case 'spear': this.weapon = scene.add.rectangle(6, -30, 46, 3, 0xd9d9d9).setOrigin(0, 0.5); break;
      case 'bow': this.weapon = scene.add.rectangle(10, -30, 4, 30, 0x8a6a3a); break;
      case 'staff': this.weapon = scene.add.rectangle(10, -34, 3, 50, 0xb9814a); break;
      case 'club': this.weapon = scene.add.rectangle(8, -30, 30, 8, 0x5a3a24).setOrigin(0, 0.5); break;
      case 'trunk': this.weapon = scene.add.rectangle(8, -34, 52, 10, 0x3a2a1a).setOrigin(0, 0.5); parts.push(scene.add.circle(14, -46, 2.5, 0xffa040)); break; // ironwood trunk; the glowing cigar
      case 'tongue': this.weapon = scene.add.rectangle(8, -34, 6, 3, 0xd05080).setOrigin(0, 0.5); break; // thread-like tongue, drawn when it strikes
      case 'claws': this.weapon = scene.add.rectangle(9, -24, 10, 3, 0xe0d0e8).setOrigin(0, 0.5); break;
      default: this.weapon = scene.add.rectangle(7, -30, 22, 3, 0xd9d9d9).setOrigin(0, 0.5); // sword, shield-bearer's blade
    }
    parts.push(this.weapon);
    if (unit.weapon === 'shield') parts.push(scene.add.rectangle(8, -26, 8, 22, 0x8fa0b8).setStrokeStyle(2, dark));
    this.hpBack = scene.add.rectangle(0, -66, 30, 5, 0x000000, 0.65).setVisible(false);
    this.hpFill = scene.add.rectangle(-15, -66, 30, 5, soldier.side === 'player' ? 0x5fd06a : 0xd05f5f).setOrigin(0, 0.5).setVisible(false);
    parts.push(this.hpBack, this.hpFill);
    if (unit.tags.includes('aerial')) {
      parts.unshift(scene.add.triangle(-4, -34, 0, 0, -30, -26, -8, 14, 0x5a1f4a).setStrokeStyle(1, 0x20101c), scene.add.triangle(4, -34, 0, 0, 30, -26, 8, 14, 0x5a1f4a).setStrokeStyle(1, 0x20101c));
      this.shadow = scene.add.ellipse(0, unit.hover / (UNIT_SCALE * unit.scale), 26, 7, 0x000000, 0.35);
      parts.unshift(this.shadow);
    }
    this.add(parts);
    if (scene.textures.exists(`unit-${soldier.defId}`)) {
      for (const p of parts) if (p !== this.hpBack && p !== this.hpFill && p !== this.shadow) (p as Phaser.GameObjects.Shape).setVisible(false);
      this.art = scene.add.image(0, 0, `unit-${soldier.defId}`).setOrigin(0.5, 1).setScale(ART_SCALE);
      this.addAt(this.art, this.shadow ? 1 : 0);
      const top = -this.art.displayHeight - 10;
      this.hpBack.setY(top); this.hpFill.setY(top);
      this.shadow?.setY(unit.hover);
    }
    for (const p of [this.torso, head, this.legA, this.legB]) this.tinted.push({ part: p, color: p.fillColor });
    this.setSize(24, 60);
    scene.add.existing(this);
    this.facingSign = soldier.side === 'player' ? 1 : -1;
    this.bigScale = unit.scale;
  }

  private readonly facingSign: number;
  private readonly bigScale: number;

  /** Place at a world x on the ground line (screen y). `moving` drives the walk cycle; the health bar shows once hurt. */
  place(x: number, y: number, moving: boolean, dtMs: number, hpFraction: number): void {
    this.setPosition(x, y - this.hover);
    if (this.art) this.setScale(this.facingSign, 1); else this.setScale(this.facingSign * this.bigScale * UNIT_SCALE, this.bigScale * UNIT_SCALE);
    this.setDepth(y);
    if (this.hover > 0) this.y -= Math.sin(this.scene.time.now / 220 + this.phase) * 3; // hovering bob
    if (moving) this.phase += dtMs * 0.014;
    const s = moving ? Math.sin(this.phase) : 0;
    this.legA.setRotation(s * 0.6);
    this.legB.setRotation(-s * 0.6);
    this.torso.y = -26 + (moving ? Math.abs(s) * -1.5 : 0);
    if (this.flashLeft > 0) { this.flashLeft = Math.max(0, this.flashLeft - dtMs); for (const t of this.tinted) t.part.setFillStyle(this.flashLeft > 0 ? 0xffffff : t.color); }
    if (this.swing > 0) { this.swing = Math.max(0, this.swing - dtMs); this.weapon.setRotation(-1.2 * Math.sin((this.swing / 180) * Math.PI)); } else this.weapon.setRotation(0);
    if (this.art) {
      const lunge = this.swing > 0 ? Math.sin((this.swing / 180) * Math.PI) : 0;
      this.art.setPosition(lunge * 10, moving ? -Math.abs(s) * 3 : 0).setRotation(s * 0.05 + lunge * 0.14);
      if (this.flashLeft > 0) this.art.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL); else this.art.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }
    const hurt = hpFraction < 1;
    this.hpBack.setVisible(hurt); this.hpFill.setVisible(hurt).setScale(Math.max(0, hpFraction), 1);
  }

  /** Hit feedback: flash white briefly. */
  flash(): void { this.flashLeft = 90; for (const t of this.tinted) t.part.setFillStyle(0xffffff); }

  /** Death handling: tip over and fade, then remove. */
  die(): void {
    this.hpBack.setVisible(false); this.hpFill.setVisible(false);
    this.scene.tweens.add({ targets: this, alpha: 0, angle: this.facingSign * 80, y: this.y + 6, duration: 450, onComplete: () => this.destroy() });
  }

  /** Hook for the combat phase (B4): swing the weapon once. */
  attack(): void { this.swing = 180; }
}
