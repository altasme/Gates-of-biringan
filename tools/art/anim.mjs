/**
 * Art step 4: frame animation clips (master art bible §6: idle, walk, attack, hit, death). Each clip is a list of key poses for the
 * rig in figures.mjs; every pose is drawn as a real frame (not a code tween), so silhouettes stay crisp and readable at battle scale.
 * Attack style follows the weapon each unit holds; the frame where the blow lands is `impact`.
 */
const P = (o) => ({ anim: true, ph: 0, ...o });
const TAU = Math.PI * 2;

/** Which attack each art figure performs. */
export const STYLE = {
  tagalog_warrior: 'slash', tagalog_bowman: 'shoot', tagalog_spearman: 'thrust', tagalog_champion: 'shieldslash', tagalog_conjurer: 'cast',
  pintado_warrior: 'slash', pintado_marksman: 'shoot', pintado_spearman: 'thrust', pintado_berserker: 'shieldslash', pintado_shaman: 'cast',
  moro_infantry: 'slash', moro_ranger: 'shoot', moro_spearguard: 'thrust', moro_executioner: 'smash', moro_mystic: 'cast',
  bontoc_warrior: 'slash', kalinga_sharpshooter: 'throw', ifugao_pikeman: 'thrust', ifugao_aristocrat: 'smash', ibaloi_healer: 'cast',
  corrupted_soul: 'claw', manananggal: 'lash', tikbalang: 'thrust', kapre: 'smash', mangkukulam: 'cast',
  commander_tagalog: 'thrust', commander_pintado: 'slash', commander_moro: 'slash', commander_cordillera: 'smash', commander_aswang: 'claw',
};
/** Figures with no legs on the ground: they bob and flap instead of walking. */
/** What a ranged attacker launches (the battle draws it); units not listed fall back to their data weapon. */
export const PROJECTILE = { tagalog_bowman: 'arrow', pintado_marksman: 'arrow', moro_ranger: 'arrow', kalinga_sharpshooter: 'javelin', manananggal: 'tongue' };
/** Where a ranged attack leaves the figure (art units, facing right): the Manananggal's mouth. */
export const MUZZLE = { manananggal: [12, -84] };
export const FLYERS = new Set(['manananggal', 'mangkukulam']);

const ATTACKS = {
  slash: { fps: 14, impact: 2, poses: [
    { arm: -30, tilt: -3, lunge: -1 }, { arm: -68, tilt: -7, lunge: -3, armB: 10, legB: -6 }, { arm: 36, tilt: 12, lunge: 7, legF: 14, legB: -10 },
    { arm: 60, tilt: 14, lunge: 8, legF: 16, legB: -12 }, { arm: 44, tilt: 9, lunge: 5, legF: 10, legB: -8 }, { arm: 10, tilt: 3, lunge: 1 }] },
  claw: { fps: 15, impact: 2, poses: [
    { arm: -25, tilt: -4, lunge: -2, armB: 15 }, { arm: -45, tilt: -8, lunge: -4, armB: 25, legB: -8 }, { arm: 30, tilt: 16, lunge: 10, legF: 18, legB: -12, armB: -10 },
    { arm: 45, tilt: 18, lunge: 11, legF: 18, legB: -14, armB: -20 }, { arm: 25, tilt: 10, lunge: 6, legF: 10, legB: -8 }, { arm: 5, tilt: 3, lunge: 1 }] },
  thrust: { fps: 14, impact: 2, poses: [
    { arm: -8, tilt: -4, lunge: -4, legB: -8 }, { arm: -12, tilt: -7, lunge: -7, legF: 6, legB: -12 }, { arm: 12, tilt: 10, lunge: 12, legF: 20, legB: -14 },
    { arm: 15, tilt: 12, lunge: 15, legF: 22, legB: -16 }, { arm: 6, tilt: 6, lunge: 7, legF: 10, legB: -8 }, { arm: 0, tilt: 2, lunge: 2 }] },
  // Shield and weapon (Tagalog Champion, Pintado Berserker; director): shield held forward, the weapon raised behind comes down over it.
  shieldslash: { fps: 13, impact: 3, poses: [
    { armB: -15, arm: -5, tilt: -3, lunge: -1 }, { armB: -35, arm: -8, tilt: -7, lunge: -3, legB: -6 }, { armB: -45, arm: -10, tilt: -9, lunge: -4, legB: -8 },
    { armB: 95, arm: 10, tilt: 12, lunge: 8, legF: 14, legB: -10 }, { armB: 110, arm: 8, tilt: 14, lunge: 9, legF: 16, legB: -12 }, { armB: 40, arm: 2, tilt: 4, lunge: 2 }] },
  // Javelin throw (Kalinga Sharpshooter, director): wind back, hurl on the release frame, hand empty until it draws the next javelin.
  throw: { fps: 12, impact: 3, poses: [
    { arm: -20, tilt: -4, lunge: -2, legB: -6 }, { arm: -45, tilt: -9, lunge: -4, armB: 16, legB: -10 }, { arm: -58, tilt: -11, lunge: -5, armB: 22, legB: -12 },
    { arm: 32, tilt: 13, lunge: 8, legF: 16, legB: -10, armB: -12, empty: true }, { arm: 40, tilt: 10, lunge: 6, legF: 12, legB: -8, empty: true }, { arm: 6, tilt: 2, lunge: 1 }] },
  shoot: { fps: 12, impact: 3, poses: [
    { tilt: -2, arm: -3, armB: 10 }, { tilt: -4, arm: -5, armB: 20, legB: -4 }, { tilt: -5, arm: -6, armB: 24, legB: -5 },
    { tilt: 3, arm: 5, armB: -10, lunge: -3 }, { tilt: 1, arm: 2, armB: -4, lunge: -1 }, { tilt: 0, arm: 0 }] },
  cast: { fps: 12, impact: 3, poses: [
    { arm: -15, armB: 10, tilt: -2, bob: -1 }, { arm: -34, armB: 22, tilt: -5, bob: -2 }, { arm: -42, armB: 28, tilt: -6, bob: -3 },
    { arm: 10, armB: -6, tilt: 8, lunge: 4 }, { arm: 14, armB: -6, tilt: 8, lunge: 4 }, { arm: 4, tilt: 2 }] },
  smash: { fps: 10, impact: 3, poses: [
    { arm: -30, tilt: -5, lunge: -2, bob: 1 }, { arm: -70, tilt: -10, lunge: -4, bob: 2, armB: 10, legB: -6 }, { arm: -82, tilt: -12, lunge: -5, bob: 2, armB: 12, legB: -8 },
    { arm: 42, tilt: 14, lunge: 8, legF: 14, legB: -8, bob: 3 }, { arm: 52, tilt: 14, lunge: 8, legF: 14, legB: -8, bob: 4 }, { arm: 15, tilt: 4, lunge: 2 }] },
  lash: { fps: 14, impact: 2, poses: [
    { arm: -20, tilt: -6, wing: 1.1, bob: -3, tongue: 0.1, ph: 0 }, { arm: -35, tilt: -10, wing: 1.15, bob: -5, tongue: 0.05, ph: 0.15 }, { arm: 30, tilt: 16, lunge: 8, wing: 0.45, bob: 2, tongue: 1, ph: 0.3 },
    { arm: 40, tilt: 18, lunge: 10, wing: 0.4, bob: 3, tongue: 0.85, ph: 0.5 }, { arm: 20, tilt: 8, lunge: 5, wing: 0.7, tongue: 0.4, ph: 0.7 }, { arm: 0, tilt: 2, wing: 0.95, tongue: 0.1, ph: 0.9 }] },
};

const idle = (fly) => Array.from({ length: 4 }, (_, i) => { const s = Math.sin((i / 4) * TAU); return fly ? P({ ph: i / 4, bob: -3 * s, wing: 0.85 + 0.2 * s, arm: 2 * s, armB: -2 * s }) : P({ ph: i / 4, bob: 0.5 + 0.5 * s, arm: 1.5 * s, armB: 1.5 * s }); });
/** The advance is a charge (director): a hard forward lean, high knees with a small bounce (both feet leave the ground at full
 *  extension), the far arm pumping against the far leg, and the weapon carried at the ready for its attack style. The legs swing
 *  from one hip and pass each other (profile). The battle times this cycle from the soldier's real ground speed, so feet never slide. */
export const WALK_AMP = 22;
const CARRY = { shieldslash: 0, slash: -22, claw: 12, thrust: 14, throw: -6, shoot: -4, cast: 6, smash: -34, lash: 20 };
const walk = (fly, style) => Array.from({ length: 12 }, (_, i) => {
  const ph = (i / 12) * TAU, s = Math.sin(ph), c = Math.cos(ph), carry = CARRY[style] ?? 0;
  if (fly) return P({ ph: i / 12, bob: -4 * s, wing: 0.72 + 0.4 * c, tilt: 12, lunge: 2, arm: carry * 0.6 + 3 * s, armB: -6 * s });
  const lift = (v) => 8 + 62 * Math.max(0, v) ** 1.25;
  const drive = (v) => 20 * Math.max(0, v) ** 1.5; // the swinging thigh drives forward and up (knee lift), the planted leg stays in its arc
  return P({ ph: i / 12, stride: 0.85, legF: WALK_AMP * s + drive(c), legB: -WALK_AMP * s + drive(-c), kneeF: lift(c), kneeB: lift(-c), tilt: 13 + 1.5 * Math.abs(c), bob: -2.4 * s * s, lunge: 2,
    arm: carry + 3 * Math.abs(s), armB: -1.1 * WALK_AMP * s });
});
const hit = () => [P({ tilt: -10, lunge: -4, arm: -12, armB: 8, bob: 1, legB: -6 }), P({ tilt: -5, lunge: -2, arm: -5, armB: 4 })];
const death = () => [
  P({ tilt: -12, lunge: -3, arm: -25, armB: 12, kneeF: 14, kneeB: 14 }), P({ tilt: -8, arm: -10, kneeF: 40, kneeB: 40, bob: 6 }),
  // The weapon arm swings back as the body falls, so the weapon ends lying along the ground instead of standing up.
  P({ fall: 25, arm: -15, kneeF: 30, kneeB: 30, bob: 4 }), P({ fall: 55, arm: -28, armB: -20, kneeF: 12 }),
  P({ fall: 82, arm: -38, armB: -25, sink: 2 }), P({ fall: 88, arm: -40, armB: -25, sink: 3 }),
];

/** Airborne death: the wings fold and the body tumbles out of the sky (the battle drops it the rest of the way to the ground). */
const airDeath = () => [P({ tilt: -12, wing: 1.15, arm: -20 }), P({ tilt: -16, wing: 0.6, fall: 8, sink: 8 }), P({ wing: 0.35, fall: 18, sink: 18, arm: 25 }),
  P({ wing: 0.3, fall: 28, sink: 28, arm: 35 }), P({ wing: 0.25, fall: 36, sink: 36, arm: 40 }), P({ wing: 0.25, fall: 40, sink: 40, arm: 40 })];

/** All clips for one figure: name -> { fps, loop, frames: pose[], impact? }. */
export function clipsFor(id) {
  const fly = FLYERS.has(id), atk = ATTACKS[STYLE[id]];
  if (!atk) throw new Error(`no attack style for ${id}`);
  return {
    idle: { fps: 6, loop: true, frames: idle(fly) },
    walk: { fps: 12, loop: true, frames: walk(fly, STYLE[id]) },
    attack: { fps: atk.fps, loop: false, impact: atk.impact, frames: atk.poses.map((p) => P({ ...(fly && STYLE[id] !== 'lash' ? { bob: -2 } : {}), ...p })) },
    hit: { fps: 12, loop: false, frames: hit() },
    death: { fps: 10, loop: false, frames: id === 'manananggal' ? airDeath() : death() },
  };
}
