import Phaser from 'phaser';
import { effectiveQuality } from '../../platform/settings';
import { assetEntry, isDelivered, textureKey } from './assetRegistry';

/**
 * Campaign army miniature as a cut-out puppet (visual overhaul, prototypes 3 and 7). The art is one part sheet (head, torso, arms, legs, shield,
 * pole, banner cloth) from the director's image generation; the rig below says where each piece pivots and how pieces hang together, and the engine
 * poses them every frame: idle (breathing, banner stirring), walk (legs and arms swing, body bobs, banner flies), turn (mirror to face the other way)
 * and stop (eases back to idle). Presentation only: where the army is and where it goes come from the caller (later the campaign's movement events).
 * Rig coordinates are SOURCE pixels of the part sheet; the root sits at the hip.
 */
interface Piece { pivot: [number, number]; at: [number, number] }
interface Rig { sheet: string; figureHeight: number; worldHeight: number; pieces: Record<string, Piece> }

export const RIGS: Record<string, Rig> = {
  // The Kingdom of Lusong standard-bearer (army_lusong_parts). Head top to sole is about 970 sheet px; shown 44 world px tall (plus the banner).
  tagalog: {
    sheet: 'army_lusong_parts', figureHeight: 970, worldHeight: 48,
    pieces: {
      legBack: { pivot: [110, 35], at: [-40, 45] }, legFront: { pivot: [80, 35], at: [44, 45] },
      torso: { pivot: [175, 300], at: [0, 0] }, head: { pivot: [150, 238], at: [-10, -278] },
      armB: { pivot: [58, 38], at: [93, -222] }, shield: { pivot: [157, 171], at: [62, 196] },
      armF: { pivot: [185, 38], at: [-100, -222] }, pole: { pivot: [113, 700], at: [-160, 124] }, cloth: { pivot: [136, 8], at: [0, -452] },
    },
  },
};

export type PuppetState = 'idle' | 'walk';

export class ArmyPuppet extends Phaser.GameObjects.Container {
  readonly ok: boolean;
  private readonly p: Record<string, Phaser.GameObjects.Image> = {};
  private readonly torsoC?: Phaser.GameObjects.Container;
  private readonly armFC?: Phaser.GameObjects.Container;
  private readonly armBC?: Phaser.GameObjects.Container;
  private readonly poleC?: Phaser.GameObjects.Container;
  private phase = 0;
  /** 0 = standing, 1 = full stride; eased so starting and stopping are not abrupt. */
  private stride = 0;
  gait: PuppetState = 'idle';
  private facing = 1;
  private readonly base: number;

  constructor(scene: Phaser.Scene, x: number, y: number, faction: string) {
    super(scene, x, y);
    const rig = RIGS[faction], e = rig ? assetEntry(rig.sheet) : undefined;
    this.ok = !!(rig && e && isDelivered(e) && e.files?.parts && scene.textures.exists(textureKey(e.id)));
    this.base = rig ? rig.worldHeight / rig.figureHeight : 1;
    if (!this.ok || !rig || !e?.files?.parts) { this.add(scene.add.rectangle(0, -20, 18, 40, 0x7a5a8a, 0.85).setStrokeStyle(1, 0xf4ecd8)); scene.add.existing(this); return; }
    // Frames cut from the one sheet texture (the LOW sheet is half the HIGH one).
    const tex = scene.textures.get(textureKey(e.id)), s = (e.files.sheetScale ?? 0.3) * (effectiveQuality() === 'low' ? 0.5 : 1);
    for (const [name, [x0, y0, w, h]] of Object.entries(e.files.parts)) if (!tex.has(name)) tex.add(name, 0, Math.round(x0 * s), Math.round(y0 * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
    const img = (name: string): Phaser.GameObjects.Image => {
      const pc = rig.pieces[name]!, r = e.files!.parts![name]!, im = scene.add.image(pc.at[0], pc.at[1], textureKey(e.id), name).setOrigin(pc.pivot[0] / r[2], pc.pivot[1] / r[3]).setScale(1 / s);
      this.p[name] = im; return im;
    };
    const at = (name: string): [number, number] => rig.pieces[name]!.at;
    // Hierarchy: hip -> legs, torso; torso -> head, arms; front arm -> pole -> banner cloth; back arm -> shield. Children listed back to front.
    this.poleC = scene.add.container(...at('pole'), [img('pole').setPosition(0, 0), img('cloth')]);
    this.armFC = scene.add.container(...at('armF'), [this.poleC, img('armF').setPosition(0, 0)]);
    this.armBC = scene.add.container(...at('armB'), [img('armB').setPosition(0, 0), img('shield')]);
    this.torsoC = scene.add.container(0, 0, [img('torso').setPosition(0, 0), this.armBC, this.armFC, img('head')]);
    this.add([img('legBack'), img('legFront'), this.torsoC]);
    this.setScale(this.base);
    scene.add.existing(this);
  }

  /** Face right (1) or left (-1). The art faces right; facing left mirrors the whole figure (the one allowed mirror: a moving character). */
  face(dir: 1 | -1): void { this.facing = dir; this.setScale(this.base * dir, this.base); }
  get facingDir(): number { return this.facing; }

  /** Advance the animation by `dtMs`. Call every frame. */
  tick(dtMs: number): void {
    if (!this.ok || !this.torsoC) return;
    const target = this.gait === 'walk' ? 1 : 0;
    this.stride += (target - this.stride) * Math.min(1, dtMs / 140);
    this.phase += (dtMs / 1000) * (this.gait === 'walk' ? 9.5 : 2.2);
    const s = Math.sin(this.phase), c = Math.cos(this.phase), k = this.stride, t = this.scene.time.now / 1000;
    // Legs swing from the hip in opposition; the body bobs twice per stride and breathes when standing.
    this.p.legBack!.setRotation(-s * 0.42 * k); this.p.legFront!.setRotation(s * 0.42 * k);
    this.torsoC.setY(-Math.abs(c) * 14 * k + Math.sin(t * 2.2) * 3 * (1 - k)).setRotation(0.05 * k);
    this.p.head!.setRotation(Math.sin(t * 1.3) * 0.03 * (1 - k) - 0.03 * k);
    // Arms: the shield arm swings against the near leg; the banner arm holds the pole steady with a small sway.
    this.armBC!.setRotation(s * 0.22 * k);
    this.armFC!.setRotation(-s * 0.06 * k + Math.sin(t * 1.1) * 0.02);
    this.poleC!.setRotation(-0.05 * k);
    // Banner cloth: flies back when walking, stirs when standing (rotation plus a ripple in its width).
    const flutter = Math.sin(t * (k > 0.5 ? 9 : 2.4));
    this.p.cloth!.setRotation(-0.18 * k + flutter * (0.04 + 0.05 * k)).setScale(this.p.cloth!.scaleY * (1 - 0.06 * flutter * (0.4 + k)), this.p.cloth!.scaleY);
  }
}
