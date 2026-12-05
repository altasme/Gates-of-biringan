import Phaser from 'phaser';
import { effectiveQuality } from '../../platform/settings';
import { assetEntry, isDelivered, textureKey } from './assetRegistry';
import { animKey, artPx, textureKey as unitTextureKey, UNIT_ART } from '../unitArt';

/**
 * Director (BV-102): the world-map army is drawn as its unit's battle silhouette, the same figure and animations as in battle.
 * Army art id -> battle figure (the faction's basic warrior; the Aswang armies are their creature).
 */
export const ARMY_BATTLER: Record<string, string> = {
  lusong: 'tagalog_warrior', pintado: 'pintado_warrior', sultanates: 'moro_infantry', highland: 'bontoc_warrior',
  kapre: 'kapre', corrupted_soul: 'corrupted_soul', manananggal: 'manananggal', tikbalang: 'tikbalang', mangkukulam: 'mangkukulam',
};
export const battlerFor = (artId: string): string | undefined => ARMY_BATTLER[artId.replace(/^army_/, '').replace(/_(base|piece|walk|walk_up|walk_down)$/, '')];
/** Height of a battler on the map in world px (head top to feet; all the same, like the pieces were, BV-99). */
const BATTLER_H = 40;
/** Art units from head top to feet of the drawn human figures. */
const FIGURE_UNITS = 92;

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

  /** Face right (1) or left (-1). The art faces right; facing left mirrors the figure. The turn is a quick flip (scale through zero), not a snap. */
  private flip = 1;
  face(dir: 1 | -1): void { if (dir === this.facing) return; this.facing = dir; this.scene.tweens.addCounter({ from: this.flip, to: dir, duration: 160, ease: 'Sine.easeInOut', onUpdate: (tw) => { this.flip = tw.getValue() ?? dir; } }); }
  get facingDir(): number { return this.facing; }

  /**
   * Advance the animation by `dtMs`. Call every frame.
   * The figure is painted three-quarters toward the viewer, so a side-on stride (legs swinging like a pendulum) reads as a crab walk. Instead it
   * MARCHES while it glides along the route: feet lift and land in turn, the body dips as each foot lands and leans slightly into the direction of
   * travel, the shield arm and the banner pole sway with the steps, the banner cloth flies back. Standing: breathing and a stirring banner.
   */
  tick(dtMs: number): void {
    if (!this.ok || !this.torsoC) return;
    this.setScale(this.base * this.flip, this.base);
    const target = this.gait === 'walk' ? 1 : 0;
    this.stride += (target - this.stride) * Math.min(1, dtMs / 160);
    this.phase += (dtMs / 1000) * (this.gait === 'walk' ? 7.5 : 2.2);
    const s = Math.sin(this.phase), k = this.stride, t = this.scene.time.now / 1000;
    const liftF = Math.max(0, s) ** 0.8, liftB = Math.max(0, -s) ** 0.8;
    // Feet: lifted straight up (the lifted leg also tips slightly forward), never swung sideways.
    this.p.legFront!.setY(45 - 46 * liftF * k).setRotation(-0.1 * liftF * k);
    this.p.legBack!.setY(45 - 46 * liftB * k).setRotation(-0.1 * liftB * k);
    // Body: dips when a foot lands (twice per cycle), rises between steps; leans into the march; breathes when standing.
    const step = Math.abs(s);
    this.torsoC.setY(-12 * step * k + Math.sin(t * 2.2) * 3 * (1 - k)).setRotation(0.035 * k);
    this.p.head!.setRotation(Math.sin(t * 1.3) * 0.03 * (1 - k) - 0.02 * k);
    // Arms: small sway with the steps (the shield stays in front of the body); the banner pole rocks a little with each step.
    this.armBC!.setRotation(0.05 * s * k);
    this.armFC!.setRotation(-0.03 * s * k + Math.sin(t * 1.1) * 0.02 * (1 - k));
    this.poleC!.setRotation(-0.04 * k + 0.025 * s * k);
    // Banner cloth: flies back when marching, stirs when standing.
    const flutter = Math.sin(t * (k > 0.5 ? 8 : 2.4));
    this.p.cloth!.setRotation(-0.16 * k + flutter * (0.04 + 0.04 * k)).setScale(this.p.cloth!.scaleY * (1 - 0.06 * flutter * (0.4 + k)), this.p.cloth!.scaleY);
  }
}

/**
 * Campaign army miniature. Director (BV-102): every army is drawn as its unit's battle silhouette (`battlerFor`), playing the battle's idle
 * clip when standing and its walk clip while moving; the painted paths below (chess piece, standing figure, walk strips) are kept unused.
 * Earlier: from painted art only, so its anatomy is always as painted (the cut-out puppet above came out wrong and is unused).
 * Standing: the approved standing figure with a slow breath. Turn: a quick flip.
 * Moving (director, BV-98): like a chess piece. The standing figure itself is lifted a little, glides to the next hex with a slight forward lean,
 * and is set down; the caller drives the step's progress (`stepT`, 0 to 1 per hex). No walk cycle, so every faction moves the same way.
 * The painted walk strips (`<id>_walk`, `_up`, `_down`) are still supported with `motion = 'walk'`, but nothing uses them now.
 */
export type WalkDir = 'side' | 'up' | 'down';
interface Strip { key: string; count: number; anchor: [number, number]; scale: number }

export class ArmyMiniature extends Phaser.GameObjects.Container {
  ok: boolean;
  /** True when the chess-piece art (`<army>_piece`, BV-99) is drawn instead of the standing figure. */
  isPiece = false;
  /** The battle figure drawn on the map (BV-102), when its atlas is loaded. */
  battler?: string;
  private battleSprite?: Phaser.GameObjects.Sprite;
  /** True when the standing art is not delivered and a walk pose stands in for it (shown as such by review views). */
  standIn = false;
  private readonly img?: Phaser.GameObjects.Image;
  /** The next walk pose, faded in over the current one, so the cycle flows instead of snapping between poses. */
  private readonly blend?: Phaser.GameObjects.Image;
  private baseKey: string;
  private standFrame?: string;
  private readonly strips: Partial<Record<WalkDir, Strip>> = {};
  private anchorStand: [number, number];
  private scaleStand: number;
  private phase = 0;
  private stride = 0;
  private flip = 1;
  private facing = 1;
  private dir: WalkDir = 'side';
  gait: PuppetState = 'idle';
  /** 'piece' (default, BV-98): the standing figure glides hex to hex. 'walk': the painted walk strips (kept for reference, unused). */
  motion: 'piece' | 'walk' = 'piece';
  /** Progress of the current hex step while moving, 0 to 1; set by the caller. Drives the lift arc. */
  stepT = 0;
  /** Current lift, 0 (on the ground) to 1 (top of the arc); the caller's shadow can shrink with it. */
  lift = 0;
  /** Height of the lift at the top of the arc, in world px. */
  static readonly LIFT_PX = 3.5;

  constructor(scene: Phaser.Scene, x: number, y: number, artId: string) {
    super(scene, x, y);
    // BV-102: the battle silhouette, when its atlas is loaded (the caller preloads it with preloadUnitArt and createUnitAnims).
    const bid = battlerFor(artId);
    if (bid && UNIT_ART[bid] && scene.textures.exists(unitTextureKey(bid))) {
      this.battler = bid; this.ok = true; this.baseKey = unitTextureKey(bid); this.anchorStand = UNIT_ART[bid]!.origin; this.scaleStand = BATTLER_H / (FIGURE_UNITS * artPx(bid));
      this.battleSprite = scene.add.sprite(0, 0, this.baseKey, 'idle_0').setOrigin(...this.anchorStand);
      this.battleSprite.play({ key: animKey(bid, 'idle'), startFrame: Math.floor(Math.random() * UNIT_ART[bid]!.clips.idle!.frames) });
      this.add(this.battleSprite); this.setScale(this.scaleStand);
      scene.add.existing(this);
      return;
    }
    const low = effectiveQuality() === 'low', dens = (a: { files?: { density?: number }; density?: number }): number => (a.files?.density ?? a.density ?? 2) / (low ? 2 : 1);
    // Director (BV-99): the army is a chess piece, a painted figurine on a carved base (`<army>_piece`). Until it is delivered, the standing figure is used.
    const pieceId = artId.replace(/_base$/, '_piece'), piece = pieceId !== artId ? (() => { try { return assetEntry(pieceId); } catch { return undefined; } })() : undefined;
    this.isPiece = !!piece && isDelivered(piece) && scene.textures.exists(textureKey(pieceId));
    if (this.isPiece) artId = pieceId;
    const e = assetEntry(artId);
    this.baseKey = textureKey(artId);
    this.ok = isDelivered(e) && scene.textures.exists(this.baseKey);
    this.scaleStand = this.ok ? 1 / dens(e) : 1;
    this.anchorStand = [e.anchor?.[0] ?? 0.5, e.anchor?.[1] ?? 1];
    // Walk strips: <id>_walk (side), <id>_walk_up (away, toward the upper right), <id>_walk_down (toward the viewer, lower right).
    const ids: Record<WalkDir, string> = { side: artId.replace(/_(base|piece)$/, '_walk'), up: artId.replace(/_(base|piece)$/, '_walk_up'), down: artId.replace(/_(base|piece)$/, '_walk_down') };
    for (const d of ['side', 'up', 'down'] as WalkDir[]) {
      const w = (() => { try { return assetEntry(ids[d]); } catch { return undefined; } })();
      if (!w || !isDelivered(w) || !w.files?.frames || !scene.textures.exists(textureKey(w.id))) continue;
      const f = w.files.frames, tex = scene.textures.get(textureKey(w.id)), k = low ? 0.5 : 1;
      for (let i = 0; i < f.count; i++) if (!tex.has(`w${i}`)) tex.add(`w${i}`, 0, Math.round(i * f.cellW * k), 0, Math.round(f.cellW * k), Math.round(f.cellH * k));
      this.strips[d] = { key: textureKey(w.id), count: f.count, anchor: f.anchor, scale: 1 / dens(w) };
    }
    // No standing art yet but a walk strip exists: a walk pose (toward the viewer if available) stands in for it, flagged as a stand-in.
    const fallback = !this.ok ? this.strips.down ?? this.strips.side : undefined;
    if (fallback) { this.standIn = true; this.standFrame = 'w1'; this.baseKey = fallback.key; this.anchorStand = fallback.anchor; this.scaleStand = fallback.scale; this.ok = true; }
    if (!this.ok) this.add(scene.add.rectangle(0, -20, 18, 40, 0x7a5a8a, 0.85).setStrokeStyle(1, 0xf4ecd8));
    else {
      this.img = scene.add.image(0, 0, this.baseKey, this.standFrame).setOrigin(...this.anchorStand);
      this.blend = scene.add.image(0, 0, this.baseKey).setOrigin(...this.anchorStand).setVisible(false);
      this.add([this.img, this.blend]);
    }
    scene.add.existing(this);
  }

  /** Left or right facing, with a quick flip. The art faces right; left is the mirror. */
  face(dir: 1 | -1): void { if (dir === this.facing) return; this.facing = dir; this.scene.tweens.addCounter({ from: this.flip, to: dir, duration: 160, ease: 'Sine.easeInOut', onUpdate: (tw) => { this.flip = tw.getValue() ?? dir; } }); }
  get facingDir(): number { return this.facing; }
  /** Choose facing and walk strip from the movement vector (screen space): mostly sideways = side, upward = up (away), downward = down (toward). */
  heading(dx: number, dy: number): void {
    if (dx !== 0) this.face(dx > 0 ? 1 : -1);
    const want: WalkDir = Math.abs(dy) < Math.abs(dx) * 0.5 ? 'side' : dy < 0 ? 'up' : 'down';
    this.dir = this.strips[want] ? want : 'side';
  }
  get hasWalkFrames(): boolean { return !!this.strips.side; }
  /** Drawn size in world px (width and height of the standing art or piece), so overlays such as the count plate can sit beside it. */
  get artSize(): { w: number; h: number } { if (this.battleSprite) { const h = Math.max(BATTLER_H, this.scene.textures.getFrame(this.baseKey, 'idle_0').height * this.scaleStand); return { w: h, h }; } /* the idle figure's height (big creatures are taller); as wide as tall so overlays clear the raised weapon */ return this.img ? { w: this.img.width * this.scaleStand, h: this.img.height * this.scaleStand } : { w: 18, h: 40 }; }

  tick(dtMs: number): void {
    if (this.battleSprite && this.battler) {
      // The battle clips: idle when standing, the battle walk while moving from hex to hex.
      const want = animKey(this.battler, this.gait === 'walk' ? 'walk' : 'idle');
      if (this.battleSprite.anims.currentAnim?.key !== want) this.battleSprite.play(want);
      this.setScale(this.scaleStand * this.flip, this.scaleStand);
      return;
    }
    if (!this.img || !this.blend) return;
    const walking = this.gait === 'walk', t = this.scene.time.now / 1000, st = this.motion === 'walk' ? this.strips[this.dir] ?? this.strips.side : undefined;
    if (st) {
      if (walking) {
        // 10 poses a second; the next pose fades in across each pose's time (smoothstep), so the motion reads continuous.
        this.phase += (dtMs / 1000) * 10;
        const i = Math.floor(this.phase) % st.count, j = (i + 1) % st.count, f = this.phase % 1, a = f * f * (3 - 2 * f);
        const bob = -Math.abs(Math.sin((this.phase / st.count) * Math.PI * 2)) * 1.0 / st.scale;
        if (this.img.texture.key !== st.key) { this.img.setTexture(st.key, 'w0').setOrigin(...st.anchor); this.blend.setTexture(st.key, 'w1').setOrigin(...st.anchor); }
        this.img.setFrame(`w${i}`).setY(bob).setAlpha(1);
        this.blend.setFrame(`w${j}`).setY(bob).setAlpha(a * 0.85).setVisible(true);
        this.setScale(st.scale * this.flip, st.scale);
      } else {
        if (this.img.texture.key !== this.baseKey || (this.standFrame && this.img.frame.name !== this.standFrame)) { this.img.setTexture(this.baseKey, this.standFrame).setOrigin(...this.anchorStand).setY(0); this.blend.setVisible(false); this.phase = 0; }
        this.setScale(this.scaleStand * this.flip, this.scaleStand * (1 + Math.sin(t * 2.2) * 0.008));
      }
      return;
    }
    // Chess piece: the standing figure, lifted along an arc over each hex step, leaning slightly forward while in the air.
    if (this.img.texture.key !== this.baseKey || (this.standFrame && this.img.frame.name !== this.standFrame)) { this.img.setTexture(this.baseKey, this.standFrame).setOrigin(...this.anchorStand); this.blend.setVisible(false); }
    const want = walking ? Math.sin(Math.PI * Math.min(1, Math.max(0, this.stepT))) : 0;
    this.lift += (want - this.lift) * Math.min(1, dtMs / 50);
    this.img.setY(-ArmyMiniature.LIFT_PX * this.lift / this.scaleStand).setRotation(0.06 * this.lift);
    this.setScale(this.scaleStand * this.flip, this.scaleStand * (1 + Math.sin(t * 2.2) * 0.008 * (1 - this.lift)));
  }
}
