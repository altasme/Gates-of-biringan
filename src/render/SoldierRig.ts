import Phaser from 'phaser';
import type { RegimentDef, Soldier } from '../sim/field/types';

/**
 * Stick-War-style soldier for the angled battlefield: part-based (head, body, legs, arms, weapon), animated by code.
 * Player soldiers are seen from behind, Aswang from the front. Palette comes from the regiment, so factions share one rig.
 */
export class SoldierRig extends Phaser.GameObjects.Container {
  readonly soldierId: string;
  private readonly legA: Phaser.GameObjects.Rectangle;
  private readonly legB: Phaser.GameObjects.Rectangle;
  private readonly torso: Phaser.GameObjects.Rectangle;
  private phase = Math.random() * Math.PI * 2;

  constructor(scene: Phaser.Scene, soldier: Soldier, def: RegimentDef) {
    super(scene, 0, 0);
    this.soldierId = soldier.id;
    const color = def.color;
    const dark = Phaser.Display.Color.IntegerToColor(color).darken(35).color;
    const light = Phaser.Display.Color.IntegerToColor(color).lighten(25).color;
    const big = def.maxSoldiers === 1;
    this.legA = scene.add.rectangle(-4, -14, 5, 16, dark).setOrigin(0.5, 0);
    this.legB = scene.add.rectangle(4, -14, 5, 16, dark).setOrigin(0.5, 0);
    this.torso = scene.add.rectangle(0, -26, 15, 24, color).setStrokeStyle(2, dark);
    const head = scene.add.circle(0, -45, 8, 0xe0b890).setStrokeStyle(2, dark);
    const parts: Phaser.GameObjects.GameObject[] = [this.legA, this.legB, this.torso, head];
    parts.push(scene.add.rectangle(-10, -28, 4, 14, dark), scene.add.rectangle(10, -28, 4, 14, dark)); // arms
    if (def.side === 'enemy') parts.push(scene.add.circle(-3, -46, 1.6, 0xffe08a), scene.add.circle(3, -46, 1.6, 0xffe08a)); // eyes: facing us
    else parts.push(scene.add.rectangle(0, -52, 12, 4, light)); // headband seen from behind
    switch (def.weapon) {
      case 'spear': parts.push(scene.add.rectangle(13, -40, 3, 62, 0xd9d9d9)); break;
      case 'bow': parts.push(scene.add.rectangle(13, -30, 3, 30, 0x8a6a3a)); break;
      case 'shield': parts.push(scene.add.rectangle(12, -26, 10, 22, 0x8fa0b8).setStrokeStyle(2, dark), scene.add.rectangle(-13, -34, 3, 26, 0xd9d9d9)); break;
      case 'staff': parts.push(scene.add.rectangle(13, -34, 3, 50, 0xb9814a)); break;
      case 'club': parts.push(scene.add.rectangle(14, -34, 8, 40, 0x5a3a24)); break;
      case 'claws': parts.push(scene.add.rectangle(-13, -22, 3, 8, 0xe0d0e8), scene.add.rectangle(13, -22, 3, 8, 0xe0d0e8)); break;
      default: parts.push(scene.add.rectangle(13, -32, 3, 22, 0xd9d9d9)); // sword
    }
    this.add(parts);
    this.setScale(big ? 2.2 : 1);
    scene.add.existing(this);
  }

  /** Place at a projected screen point, scaled by depth. `moving` drives the walk cycle. */
  place(sx: number, sy: number, scale: number, moving: boolean, dtMs: number, baseScale: number): void {
    this.setPosition(sx, sy);
    this.setScale(baseScale * scale);
    this.setDepth(sy);
    if (moving) this.phase += dtMs * 0.014;
    const s = moving ? Math.sin(this.phase) : 0;
    this.legA.setRotation(s * 0.6);
    this.legB.setRotation(-s * 0.6);
    this.torso.y = -26 + (moving ? Math.abs(s) * -1.5 : 0);
  }
}
