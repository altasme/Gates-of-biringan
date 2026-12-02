/**
 * Original silhouettes for the 25 faction units and the commander (art step 1: SILHOUETTE ONLY, no colour, no detail).
 * Drawn from basic shapes in one hand: facing right, feet on y = 0, a standard soldier about 100 units tall (about 75 px in battle).
 * Priorities (Master Art Direction): 1 silhouette, 2 weapon identity, 3 class, 4 faction. Nothing here is copied from any game.
 */
export const INK = '#101319';
/** Colour pass: `PAL` is null for pure-ink silhouettes (the approved shapes) and a role -> colour map when colour is on. */
let PAL = null;
const col = (r) => (PAL && PAL[r]) || (PAL && r === 'ink' ? PAL.ink : null) || INK;
const pts = (a) => a.map((p) => p.join(',')).join(' ');
const BOLD = (w) => Math.max(4.2, w * 1.18);
const line = (a, w = 5, r = 'ink') => (w < 2 ? '' : `<polyline points="${pts(a)}" fill="none" stroke="${col(r)}" stroke-width="${BOLD(w)}" stroke-linecap="round" stroke-linejoin="round"/>`);
const poly = (a, r = 'ink') => `<polygon points="${pts(a)}" fill="${col(r)}"/>`;
const circ = (x, y, r, role = 'ink') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col(role)}"/>`;
const ring = (x, y, r, w = 3, role = 'ink') => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${col(role)}" stroke-width="${BOLD(w)}"/>`;
const ell = (x, y, rx, ry, rot = 0, role = 'ink') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${x} ${y})" fill="${col(role)}"/>`;
const path = (d, r = 'ink') => `<path d="${d}" fill="${col(r)}"/>`;
const stroke = (d, w = 4, r = 'ink') => `<path d="${d}" fill="none" stroke="${col(r)}" stroke-width="${BOLD(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;

/**
 * Animation rig (art step 4: real frame animation). A pose moves the approved shapes without redrawing them:
 * legs swing from the hip with a knee bend (feet stay planted on the ground line), the front arm and the weapon it holds turn
 * about the front shoulder (`F`), the back arm about the back shoulder (`B`), the upper body leans by shearing about the hip line
 * (the legs get the opposite shear so they stay put), wings flap (`wing`), and the whole figure can bob, lunge and fall.
 * With no pose (`POSE.anim` false) every figure is byte-for-byte the approved silhouette.
 */
export const REST = { anim: false, empty: false, legF: 0, legB: 0, kneeF: 0, kneeB: 0, arm: 0, armB: 0, bob: 0, lunge: 0, tilt: 0, wing: 1, fall: 0, sink: 0 };
let POSE = REST;
let SH = [12, -68], BSH = [-10, -68], HIPY = -42, GROUND = -Infinity;
const FOOTD = { 1: [0, 0], '-1': [0, 0] };
const D2R = Math.PI / 180;
const r2 = (v) => Math.round(v * 100) / 100;
const rot = ([x, y], [cx, cy], a) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
/** Pose a leg given as [hip, knee, (ankle,) foot]; side 1 = front leg, -1 = back leg. Forward swing is positive degrees. */
function legPts(pts, side) {
  if (!POSE.anim) { LEGS[side] = pts; return pts; }
  let src = pts, extra = 0;
  if (POSE.stride) {
    // Walking in profile: close the standing A-stance (both legs swing from one hip and pass each other) by `stride` (0..1).
    const c = POSE.stride, [hx, hy] = pts[0], [kx, ky] = pts[1];
    extra = Math.atan2(kx - hx, ky - hy) * c;
    src = pts.map(([x, y]) => [x - hx * c, y]);
  }
  const swing = -(side > 0 ? POSE.legF : POSE.legB) * D2R + extra, bend = (side > 0 ? POSE.kneeF : POSE.kneeB) * D2R;
  let out = src.map((p, i) => (i === 0 ? p : rot(p, src[0], swing)));
  out = out.map((p, i) => (i >= 2 ? rot(p, out[1], bend) : p));
  const k = Math.tan(POSE.tilt * D2R);
  out = out.map(([x, y]) => [r2(x + k * (y - HIPY)), r2(y)]);
  const end = out[out.length - 1], was = pts[pts.length - 1];
  GROUND = Math.max(GROUND, end[1] - was[1]);
  FOOTD[side] = [end[0] - was[0] + (POSE.stride ? 2 : 0), end[1] - was[1]];
  LEGS[side] = out;
  return out;
}
/** The last posed leg polylines (for tattoos that follow the limbs) and the rig's hip line (for the walk's stride length). */
const LEGS = { 1: null, '-1': null };
export const rigInfo = () => ({ hipY: HIPY });
/** A foot or hoof shape that follows its leg. */
const foot = (side, s) => (POSE.anim ? `<g transform="translate(${r2(FOOTD[side][0])} ${r2(FOOTD[side][1])})">${s}</g>` : s);
const F = (s) => (POSE.anim && POSE.arm ? `<g transform="rotate(${r2(POSE.arm)} ${SH[0]} ${SH[1]})">${s}</g>` : s);
const B = (s) => (POSE.anim && POSE.armB ? `<g transform="rotate(${r2(POSE.armB)} ${BSH[0]} ${BSH[1]})">${s}</g>` : s);
const wing = (s, y = -74) => (POSE.anim && POSE.wing !== 1 ? `<g transform="translate(0 ${y}) scale(1 ${r2(POSE.wing)}) translate(0 ${-y})">${s}</g>` : s);
/** Rig points for figures drawn without `body()`: front shoulder, back shoulder, hip line. */
const rig = (sh, bsh, hipY) => { SH = sh; BSH = bsh; HIPY = hipY; return ''; };

/*
 * Detail layer (colour only; the ink silhouettes never change). Faction identity is carried by clothing and weapon detail:
 * thin highlight edges on blades, coloured grips and guards, wooden shafts, painted shields, hem bands and woven stripes.
 * Every detail sits inside the approved shape and is drawn with the faction palette (plus ink for shading).
 */
const dl = (a, w = 1.6, r = 'trim', op = 1) => (PAL ? `<polyline points="${pts(a.map(([x, y]) => [r2(x), r2(y)]))}" fill="none" stroke="${col(r)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op < 1 ? ` stroke-opacity="${op}"` : ''}/>` : '');
const dp = (a, r = 'trim', op = 1) => (PAL ? `<polygon points="${pts(a.map(([x, y]) => [r2(x), r2(y)]))}" fill="${col(r)}"${op < 1 ? ` fill-opacity="${op}"` : ''}/>` : '');
const dc = (x, y, rr, r = 'trim', op = 1) => (PAL ? `<circle cx="${r2(x)}" cy="${r2(y)}" r="${rr}" fill="${col(r)}"${op < 1 ? ` fill-opacity="${op}"` : ''}/>` : '');
const ds = (d, w = 1.6, r = 'trim', op = 1) => (PAL ? `<path d="${d}" fill="none" stroke="${col(r)}" stroke-width="${w}" stroke-linecap="round"${op < 1 ? ` stroke-opacity="${op}"` : ''}/>` : '');
const style = () => PAL?.style;
const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
/** Horizontal woven bands across a band of the body (Cordillera textiles: bone, ink and indigo stripes on rust). */
const weave = (x0, x1, ys) => ys.map((y, i) => dl([[x0, y], [x1, y]], 1.7, ['trim', 'ink', 'shield'][i % 3], i % 3 === 1 ? 0.7 : 1)).join('');

/**
 * Pintado tattoos (batok), director request: bold geometric bands and chevrons along each limb and curved shoulder-to-shoulder bands
 * with a centre line on the chest, drawn in the Pintado accent on the dark skin. Limb patterns follow the posed limbs.
 */
function tattooLimb(points, w) {
  if (!PAL || style() !== 'pintado' || !points) return '';
  let out = '';
  for (const [i, [p, q]] of points.slice(0, -1).map((pp, j) => [pp, points[j + 1]]).entries()) {
    if (i > 1) break;
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy);
    if (L < 6) continue;
    const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, h = w * 0.42, P = (t) => [p[0] + dx * t, p[1] + dy * t];
    const bar = (t) => { const [x, y] = P(t); return dl([[x - nx * h, y - ny * h], [x + nx * h, y + ny * h]], 1.3, 'tattoo', 0.9); };
    const chev = (t) => { const [x, y] = P(t), [bx, by] = P(t - 0.09); return dl([[bx - nx * h, by - ny * h], [x, y], [bx + nx * h, by + ny * h]], 1.1, 'tattoo', 0.9); };
    out += i === 0 ? bar(0.28) + chev(0.5) + bar(0.62) + bar(0.7) : bar(0.25) + chev(0.45) + chev(0.6) + bar(0.78);
  }
  return out;
}
/** Torso clothing by faction. Tagalog: gold baldric and belt. Pintado: tattooed bare chest, red waist cloth.
 *  Moro: wide gold-edged waist sash over the robe. Cordillera: bead belt in bone over the bare torso. */
const spear = (x0, y0, x1, y1, w = 3) => {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const P = (t, o) => [r2(x1 + ux * t + nx * o), r2(y1 + uy * t + ny * o)];
  // Shaft, then a leaf-shaped steel head in line with it: bound socket, widest a third of the way up, a long sharp point, a bright midrib.
  return line([[x0, y0], [x1, y1]], w) + dl([lerp([x0, y0], [x1, y1], 0.02), lerp([x0, y0], [x1, y1], 0.99)], Math.max(1.6, BOLD(w) - 2.4), 'wood')
    + poly([P(-6, -2.6), P(1, -2.8), P(1, 2.8), P(-6, 2.6)], 'metal') + poly([P(0, -2.4), P(5, -5), P(11, -4.2), P(22, 0), P(11, 4.2), P(5, 5), P(0, 2.4)], 'metal')
    + dl([P(1, 0), P(19, 0)], 1.1, 'bone', 0.85) + dl([P(-6, 0), P(-1.5, 0)], BOLD(w) + 1.6, 'trim') + dl([P(5, -4.6), P(11, -3.9), P(20, -0.6)], 0.8, 'eye', 0.45);
};
/** A planted staff or pole: wood inside the ink outline, with two bound bands. */
const staff = (x, y0, y1, w = 3.5) => line([[x, y0], [x, y1]], w) + dl([[x, y0 - 1], [x, y1 + 1]], Math.max(1.4, BOLD(w) - 2.4), 'wood') + dl([[x, y1 + 30], [x, y1 + 34]], BOLD(w) + 0.4, 'trim') + dl([[x, y1 + 8], [x, y1 + 11]], BOLD(w) + 0.4, 'trim');
const caps = { standard: 1, elite: 1, signature: 1 };


const lean = (deg, s) => (deg ? `<g transform="skewX(${-deg})">${s}</g>` : s);
// Kalasag (Tagalog): painted inner border, central rib and a gold boss.
const sword = (x, y, deg, len, w = 5, curve = 0) => { const a = (deg * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx; const P = (t, o) => [x + dx * t + nx * o + nx * curve * (t / len) ** 2, y + dy * t + ny * o + ny * curve * (t / len) ** 2]; return poly([P(6, -w / 2), P(len * 0.85, -w / 2 * 0.9), P(len, 0), P(len * 0.85, w / 2 * 0.6), P(6, w / 2)], 'metal') + line([P(6, -7), P(6, 7)], 3.5) + line([P(-8, 0), P(6, 0)], 4.5)
  + dl([9, len * 0.3, len * 0.55, len * 0.82].map((t) => P(t, -w * 0.26)), 1.2, 'bone', 0.85) + dl([P(-6, 0), P(4, 0)], 2.4, 'wood') + dl([P(6, -6.5), P(6, 6.5)], 1.8, 'trim') + dc(...P(-9, 0), 2.3, 'trim'); };
// Kris: wavy blade with a bright spine, gold hilt and guard.
/*
 * ---------- Organic drawing tools for the Aswang (Session 23 redesign) ----------
 * The human factions are built from clean geometric parts; the Aswang are drawn as creatures: sinewy limbs that taper,
 * curved strands, swept fur and spines, hooked claws, fangs and tattered edges. All of it stays on the animation rig.
 */
/** Points along a quadratic (3 points) or cubic (4 points) Bezier curve. */
const bez = (p0, p1, p2, p3 = null, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return p3 ? [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]] : [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]; });
/** A shape that tapers along a polyline, `w0` wide at the start and `w1` at the end (sinew, horns, claws, hair, entrails). */
function taper(a, w0, w1, r = 'ink') {
  const n = a.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const p = a[i], q = a[Math.min(n - 1, i + 1)], o = a[Math.max(0, i - 1)];
    let dx = q[0] - o[0], dy = q[1] - o[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = (w0 + ((w1 - w0) * i) / (n - 1)) / 2;
    L.push([r2(p[0] - dy * w), r2(p[1] + dx * w)]); R.push([r2(p[0] + dy * w), r2(p[1] - dx * w)]);
  }
  return `<polygon points="${pts([...L, ...R.reverse()])}" fill="${col(r)}"/>`;
}
/** A hooked claw or talon: a tapering curve from its base point. */
const claw = (p0, p1, p2, w = 4, r = 'bone') => taper(bez(p0, p1, p2, null, 6), w, 0.8, r);
/** Spines or shaggy fur swept along a polyline; `s` picks the side (1 or -1), `len` the spike length. Deterministic jitter. */
function fur(a, len, s = 1, r = 'ink', sweep = 0.45) {
  let out = '';
  for (let i = 0; i < a.length - 1; i++) {
    const p = a[i], q = a[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1;
    const nx = (dy / d) * s, ny = (-dx / d) * s, j = 0.7 + 0.6 * Math.abs(Math.sin(i * 2.7 + a.length)), l = len * j;
    const m = [(p[0] + q[0]) / 2 + nx * l + (dx / d) * l * sweep, (p[1] + q[1]) / 2 + ny * l + (dy / d) * l * sweep];
    out += `<polygon points="${pts([[r2(p[0]), r2(p[1])], [r2(m[0]), r2(m[1])], [r2(q[0]), r2(q[1])]])}" fill="${col(r)}"/>`;
  }
  return out;
}
/** A ragged hem: points from (x0, y) to (x1, y) with tatters hanging down to `depth` (deterministic). */
const tatters = (x0, x1, y, depth, n) => Array.from({ length: n * 2 + 1 }, (_, i) => { const t = i / (n * 2), x = x0 + (x1 - x0) * t; return [r2(x), r2(i % 2 ? y + depth * (0.6 + 0.4 * Math.abs(Math.sin(i * 1.9))) : y + depth * 0.15)]; });
/** A posed leg drawn as tapering sinew (thigh thick, shin thin). */
const legT = (a, w0, w1, side) => taper(legPts(a, side), w0, w1);
/** Sinew (colour layer only): light muscle lines. */
const sinew = (d, op = 0.35, w = 1.2) => ds(d, w, 'rimlight', op);

/** id -> shapes. Faction language: Tagalog upright + flared tunic + geometric kalasag; Pintado leaning, bare, spiky, one shoulder plate; Moro slender long robes, turbans, curved blades, round shields; Cordillera stocky and wide with hourglass shields and head-axes; Aswang distorted. */
/** id -> shapes. The figures are defined below: HUMANS (hero figures) and ASWANG (monsters). */
export const FIGURES = {};

/*
 * ASWANG, drawn to the director's Aswang roster reference (docs/art/aswang-reference.webp, BV-37): solid black predators with
 * glowing magenta eyes; purple only where it matters (bat wings, the witch's flame, the tongue); the Tikbalang's horse head in gold.
 * Side view only (the battle is a side view). Director's answers: the Tikbalang keeps its spear, the Aswang Lord's wings replace
 * the war standard, the Kapre keeps the knotted club, no attack effects yet.
 */
/** A bat wing: membrane from the shoulder root over the wrist to finger tips, scalloped between the fingers, with finger bones and a thumb hook. */
function batWing(root, wrist, tips, inner) {
  const ends = [...tips, inner];
  let d = `M${root} L${wrist} L${tips[0]}`;
  for (let i = 1; i < ends.length; i++) { const p = ends[i - 1], q = ends[i], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], c = [r2(m[0] + (root[0] - m[0]) * 0.28), r2(m[1] + (root[1] - m[1]) * 0.28)]; d += ` Q${c} ${q}`; }
  const dirx = wrist[0] - root[0], diry = wrist[1] - root[1], L = Math.hypot(dirx, diry);
  const hook = [[wrist[0], wrist[1]], [r2(wrist[0] + (dirx / L) * 6 - 3), r2(wrist[1] + (diry / L) * 6 - 8)], [r2(wrist[0] + (dirx / L) * 4 + 3), r2(wrist[1] + (diry / L) * 2 - 1)]];
  return path(`${d} Z`, 'wing') + line([root, wrist], 3) + tips.map((t) => line([wrist, t], 2.2)).join('') + poly(hook)
    + tips.slice(0, 3).map((t) => ds(`M${wrist} Q${r2((wrist[0] + t[0]) / 2)},${r2((wrist[1] + t[1]) / 2 + 6)} ${t}`, 0.9, 'rimlight', 0.35)).join('');
}
/** Glowing magenta eyes with a soft halo (the Aswang's signature in the reference). */
const eyes = (a, b, r = 1.8) => dc(a[0], a[1], r + 2.6, 'glow', 0.22) + dc(b[0], b[1], r + 2, 'glow', 0.18) + dc(a[0], a[1], r, 'glow') + dc(b[0], b[1], r * 0.8, 'glow') + dc(a[0] - 0.4, a[1] - 0.4, r * 0.35, 'eye', 0.9);

/** The Manananggal's tongue, from the mouth: coiled at rest, whipping out in a curl during the lash (POSE.tongue 0..1). */
function mTongue() {
  const e = POSE.anim ? POSE.tongue ?? 0 : 0, L = 5 + e * 46, w = (POSE.ph ?? 0) * Math.PI * 2, m = [11, -83];
  const p1 = [m[0] + L * 0.35, m[1] - 3 - Math.sin(w) * 3 * e], p2 = [m[0] + L * 0.7, m[1] + L * 0.12 + Math.sin(w + 1.5) * 4 * e], p3 = [m[0] + L, m[1] + L * 0.42];
  const ang = Math.atan2(p3[1] - p2[1], p3[0] - p2[0]), tip = [p3[0] + Math.cos(ang) * 4, p3[1] + Math.sin(ang) * 4];
  return taper(bez(m, p1, p2, p3, 10), 3.8, 2.2, 'trim') + (e > 0.3 ? poly([[r2(p3[0] - Math.sin(ang) * 2.6), r2(p3[1] + Math.cos(ang) * 2.6)], [r2(tip[0]), r2(tip[1])], [r2(p3[0] + Math.sin(ang) * 2.6), r2(p3[1] - Math.cos(ang) * 2.6)]], 'trim') : '')
    + dl(bez(m, p1, p2, p3, 10).slice(0, 9), 0.8, 'eye', 0.4);
}
const ASWANG = {
  // Corrupted Soul: a lean ghoul loping on its knuckles, round head thrust forward, long clawed arms.
  corrupted_soul: () => rig([10, -56], [2, -58], -38)
    + B(taper([[2, -58], [7, -38], [14, -10]], 6.5, 4.2) + claw([14, -10], [18, -6], [22, -3], 3.2, 'ink') + claw([13, -9], [14, -4], [16, -1], 3, 'ink'))
    + legT([[-8, -38], [-2, -22], [-14, -10], [-9, -1]], 8.5, 5, -1) + foot(-1, poly([[-14, 0], [-3, 0], [-5, -4], [-12, -4]]))
    + path('M-13,-35 C-22,-50 -12,-67 6,-67 C17,-67 21,-59 19,-50 C17,-44 11,-39 6,-35 Z')
    + legT([[4, -38], [14, -22], [4, -10], [12, -1]], 8.5, 5, 1) + foot(1, poly([[8, 0], [19, 0], [17, -4], [10, -4]]))
    + taper([[13, -61], [19, -60], [23, -59]], 8, 6.5) + circ(27, -58, 8.6) + eyes([31.5, -60], [27.8, -61], 1.7)
    + sinew('M-10,-52 C-6,-62 4,-66 14,-64', 0.3, 1.4)
    + F(taper([[10, -56], [24, -44], [31, -22]], 7, 4.2) + claw([31, -22], [37, -18], [40, -12], 3.4, 'ink') + claw([30, -21], [33, -15], [34, -9], 3.2, 'ink') + claw([29, -21], [29, -15], [28, -10], 3, 'ink')),

  // Manananggal: a severed torso on great purple bat wings, long streaming hair, ragged trailing remains, a long tongue.
  manananggal: () => rig([6, -76], [-6, -76], -58)
    + wing(batWing([-4, -77], [-40, -106], [[-92, -98], [-82, -80], [-66, -70], [-48, -62]], [-10, -64]))
    + [[[-2, -95], [-20, -102], [-40, -92], [-58, -76], 6.5], [[-2, -93], [-18, -96], [-34, -84], [-48, -64], 6], [[-3, -90], [-14, -90], [-26, -78], [-36, -58], 5.5], [[-3, -88], [-10, -84], [-18, -72], [-22, -56], 5]]
      .map(([a, b, c, d, w]) => taper(bez(a, b, c, d, 10), w, 1.2, 'hair')).join('') + path('M-4,-97 C-10,-99 -14,-95 -14,-88 L-4,-84 Z', 'hair')
    + taper(bez([-3, -57], [-8, -46], [0, -38], [-4, -26]), 4.2, 2.8) + taper(bez([1, -56], [6, -45], [-1, -37], [4, -30]), 3.8, 2.8) + taper(bez([4, -57], [10, -50], [8, -44], [12, -40]), 3.4, 2.6)
    + dl(bez([-3, -57], [-8, -46], [0, -38], [-4, -27]), 1, 'trim', 0.5)
    + path('M-7,-80 C-9,-71 -7,-65 -5,-59 L-3,-55 L-1,-59 L1,-54 L3,-59 L5,-55 L6,-61 C8,-67 9,-73 7,-80 Z')
    + B(taper([[-6, -77], [-15, -67], [-10, -58]], 5, 3.6) + claw([-10, -58], [-8, -52], [-4, -50], 3, 'ink') + claw([-11, -58], [-12, -52], [-9, -48], 3, 'ink'))
    + circ(2, -88, 7.5) + poly([[3, -85], [12, -84], [10, -80], [4, -80]]) + eyes([7, -90], [3.6, -90.6], 1.7)
    + wing(batWing([6, -77], [42, -108], [[94, -100], [84, -82], [68, -72], [50, -64]], [10, -66]))
    + F(taper([[6, -77], [17, -69], [25, -77]], 5, 3.6) + claw([25, -77], [29, -84], [34, -86], 3.2, 'ink') + claw([25, -76], [31, -80], [35, -78], 3.2, 'ink'))
    + mTongue(),

  // Tikbalang: a black, wiry runner with a gold horse head and a wild spiked mane streaming back; keeps its spear (director).
  tikbalang: () => lean(10, rig([10, -70], [-8, -72], -46)
    + legT([[-4, -46], [3, -30], [-10, -14], [-6, -2]], 9.5, 5.5, -1) + foot(-1, poly([[-12, 0], [-1, 0], [-2, -6], [-10, -6]]))
    + B(taper([[-8, -72], [-17, -56], [-11, -43]], 7, 4.6) + claw([-11, -43], [-8, -37], [-4, -35], 3.2, 'ink'))
    + path('M-11,-75 C-15,-62 -10,-52 -6,-46 L8,-46 C12,-54 17,-64 15,-75 C9,-80 -5,-80 -11,-75 Z')
    + legT([[5, -46], [15, -30], [4, -14], [9, -2]], 9.5, 5.5, 1) + foot(1, poly([[3, 0], [14, 0], [13, -6], [4, -6]]))
    + taper(bez([1, -75], [5, -88], [12, -98]), 10, 8)
    + path('M-14,-70 C-16,-88 -6,-106 8,-110 L6,-100 C0,-92 -4,-84 -4,-72 Z') + fur(bez([8, -111], [-8, -106], [-18, -90], [-20, -66], 8), 13, 1, 'ink', 0.85)
    + path('M6,-104 C10,-111 21,-109 29,-101 L41,-93 C45,-90 44,-84 39,-83 L31,-84 L35,-79 L28,-77 L20,-84 C14,-86 8,-92 6,-98 Z', 'horse')
    + poly([[8, -104], [4, -119], [13, -107]], 'horse') + poly([[13, -107], [15, -120], [19, -105]], 'horse')
    + ds('M6,-104 C10,-111 21,-109 29,-101 L41,-93 C45,-90 44,-84 39,-83 L31,-84 L35,-79 L28,-77 L20,-84 C14,-86 8,-92 6,-98 Z', 1.4, 'ink', 0.9)
    + ds('M10,-101 Q20,-99 30,-93', 1.4, 'ink', 0.45) + ds('M14,-94 Q22,-90 26,-84', 1.2, 'ink', 0.4) + dl([[20, -84], [30, -84]], 1.4, 'ink', 0.7) + dp([[9, -103], [6, -114], [11, -106]], 'ink', 0.45) + dc(40, -89, 1.3, 'ink', 0.9) + eyes([22, -99], [22, -99], 1.9)
    + F(taper([[10, -70], [22, -60], [30, -65]], 7.5, 5) + claw([30, -65], [34, -70], [33, -74], 3.2, 'ink')
      + line([[14, -2], [30, -66], [62, -142]], 6) + dl([[15, -5], [30, -66], [60, -138]], 3, 'wood')
      + poly([[55, -134], [61, -163], [70, -134], [66, -130], [63, -137], [59, -130]], 'metal') + dl([[61, -158], [63, -137]], 1.1, 'bone', 0.85) + dl([[56, -128], [60, -126]], 6, 'cape'))),

  // Kapre: a black gorilla-like brute, back humped, head low and forward with burning eyes, the knotted war club (director).
  kapre: () => rig([24, -70], [-20, -72], -42)
    + B(taper([[-20, -72], [-32, -50], [-28, -16]], 16, 12) + ell(-27, -10, 8.5, 7))
    + legT([[-9, -42], [-13, -22], [-12, -2]], 18, 15, -1) + foot(-1, ell(-12, -1, 11, 4))
    + path('M-26,-68 C-34,-58 -28,-46 -16,-40 L16,-40 C26,-48 30,-58 27,-70 C22,-78 12,-78 6,-82 C-4,-98 -22,-94 -26,-68 Z')
    + fur(bez([6, -82], [-4, -98], [-22, -94], [-26, -68], 7), 5, -1, 'ink', 0.5)
    + legT([[9, -42], [13, -22], [14, -2]], 18, 15, 1) + foot(1, ell(15, -1, 11, 4))
    + circ(16, -80, 9) + poly([[8, -86], [24, -87], [26, -82], [12, -81]]) + eyes([21, -82], [16.5, -82.6], 1.8)
    + line([[23, -77], [33, -78]], 2.6) + `<circle cx="35" cy="-78.4" r="2.8" fill="#ff9a3c"/>` + ds('M36,-82 q4,-6 0,-11 q-4,-5 1,-11', 1.5, 'eye', 0.25)
    + sinew('M-20,-80 C-8,-92 6,-88 12,-82', 0.3, 1.6)
    + F(taper([[24, -70], [35, -58], [37, -44]], 16, 13) + circ(37, -42, 8) + `<g transform="rotate(8 37 -42)">`
      + poly([[29, -32], [39, -40], [52, -76], [64, -98], [76, -112], [78, -128], [70, -140], [57, -140], [49, -128], [46, -106], [40, -78]], 'wood') + ds('M40,-52 Q50,-84 60,-104 M46,-54 Q58,-90 70,-114 M56,-122 Q64,-128 72,-124', 1.3, 'ink', 0.45)
      + poly([[74, -118], [88, -122], [77, -108]]) + poly([[61, -138], [62, -152], [70, -139]]) + poly([[48, -108], [37, -112], [46, -98]]) + poly([[56, -82], [66, -86], [60, -74]])
      + dl([[33, -40], [39, -45]], 5.5, 'cape') + '</g>'),

  // Mangkukulam: a hooded caster in a long tattered cloak, one pair of arms, a staff crowned with a magenta flame.
  mangkukulam: () => rig([8, -74], [-6, -74], -40)
    + poly([[-10, -72], [-36, -40], [-42, -10], [-30, -26], [-28, -12], [-20, -32]])
    + B(taper(bez([-6, -74], [-14, -62], [-10, -50]), 6, 4.4))
    + path(`M-8,-84 C-14,-64 -22,-32 -28,-4 ${tatters(-28, 14, -4, 6, 4).map(([x, y]) => `L${x},${y}`).join(' ')} L14,-4 C10,-30 10,-60 8,-82 Z`)
    + ds('M-6,-72 Q-12,-40 -18,-8 M2,-70 Q2,-40 4,-8', 1.3, 'rimlight', 0.3)
    + path('M-10,-82 C-15,-96 -12,-112 -24,-124 C-4,-120 10,-106 12,-93 C14,-86 12,-82 8,-79 Z') + eyes([9, -92], [5.4, -92.4], 1.5)
    + F(taper(bez([8, -74], [18, -66], [24, -70]), 6, 4.4) + claw([24, -70], [27, -74], [28, -78], 2.6, 'ink')
      + staff(27, -2, -106, 3.4) + path('M27,-106 C20,-110 22,-118 25,-124 C25,-118 28,-120 27,-128 C33,-122 35,-114 31,-108 C30,-106 28,-105 27,-106 Z', 'glow')
      + dp([[27, -108], [24, -113], [27, -119], [30, -113]], 'eye', 0.8) + dc(27, -114, 11, 'glow', 0.16)),

  // Aswang Lord (the Aswang commander): a winged, horned demon; its great purple wings are its commander mark (director).
  commander_aswang: () => rig([10, -88], [-6, -88], -52)
    + batWing([-4, -92], [-30, -132], [[-74, -128], [-66, -108], [-52, -96], [-36, -88]], [-8, -80])
    + batWing([4, -92], [26, -136], [[62, -146], [64, -124], [54, -108], [40, -98]], [8, -82])
    + B(taper([[-6, -88], [-15, -70], [-9, -56]], 6.5, 4.4) + claw([-9, -56], [-6, -50], [-2, -48], 3, 'ink') + claw([-10, -55], [-10, -49], [-7, -45], 3, 'ink'))
    + legT([[-4, -52], [1, -33], [-10, -15], [-4, -1]], 9, 5.2, -1) + foot(-1, poly([[-10, 0], [1, 0], [-1, -4], [-8, -4]]))
    + path('M-10,-96 C-14,-82 -11,-63 -6,-52 L8,-52 C12,-64 16,-82 12,-96 C6,-100 -4,-100 -10,-96 Z')
    + legT([[6, -52], [17, -33], [6, -15], [15, -1]], 9, 5.2, 1) + foot(1, poly([[10, 0], [21, 0], [19, -4], [12, -4]]))
    + taper([[1, -97], [3, -102]], 7, 6) + circ(5, -107, 7.8) + poly([[6, -103], [15, -102], [13, -98], [7, -99]])
    + taper(bez([0, -112], [-4, -122], [-12, -128]), 4.6, 1.6) + taper(bez([6, -113], [6, -124], [0, -132]), 4.6, 1.6)
    + eyes([10, -108], [6.4, -108.6], 1.9) + sinew('M-8,-90 Q2,-84 10,-90', 0.3, 1.4)
    + F(taper([[10, -88], [26, -76], [40, -82]], 6.5, 4.4) + claw([40, -82], [50, -86], [56, -78], 3.6, 'ink') + claw([40, -81], [49, -79], [53, -71], 3.6, 'ink') + claw([39, -80], [44, -74], [45, -66], 3.4, 'ink')),
};
Object.assign(FIGURES, ASWANG);
/*
 * HUMAN FACTIONS, drawn to the director's roster references (docs/art/reference-<faction>.webp, BV-38): black figures in a deep
 * forward lunge, a headband (or turban) whose tails stream behind, an ornate vest with gold embroidery, a belt and an apron,
 * the weapon thrust forward. Faction reads from headgear and dress: Tagalog red headband, maroon vest, gold-and-red baldric;
 * Pintado wild hair, red vest with crossed gold straps, gold apron, patterned capes; Moro turbans and long green or gold tunics;
 * Cordillera orange and red headbands, woven red garments. Pintado limbs keep their tattoos (BV-31).
 */
const fl = (amp = 1, off = 0) => (POSE.anim ? r2(Math.sin(((POSE.ph ?? 0) + off) * Math.PI * 2) * amp) : 0);
const add = (a, b) => [r2(a[0] + b[0]), r2(a[1] + b[1])];
/** A flap (apron, robe panel) that swings with a leg: rotated about the hip by part of the leg's swing. */
const swingWith = (side, s, k = 0.55) => { const a = POSE.anim ? -(side > 0 ? POSE.legF : POSE.legB) * k : 0; return a ? `<g transform="rotate(${r2(a)} 0 -40)">${s}</g>` : s; };
/** Diamond chain, the embroidery motif shared by the references (colour layer). */
const diamonds = (p, q, n, w, r = 'trim') => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; return dp([[x, y - w], [x + w * 0.8, y], [x, y + w], [x - w * 0.8, y]], r); }).join('');
const zigzag = (p, q, n, a, r = 'trim', w = 1.2) => { const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L; return dl(Array.from({ length: n * 2 + 1 }, (_, i) => { const t = i / (n * 2), s = i % 2 ? a : -a; return [p[0] + dx * t + nx * s, p[1] + dy * t + ny * s]; }), w, r); };

/** Weapons and gear for the hero figures. */
const curvedBlade = (h, deg, len, w, curve) => sword(h[0], h[1], deg, len, w, curve);
function drawnBow(h, d, size = 32) {
  const top = [h[0] + 1, h[1] - size], bot = [h[0] + 1, h[1] + size];
  return stroke(`M${top} Q${h[0] + 15},${h[1]} ${bot}`, 3.6, 'wood') + dl([top, d, bot], 0.9, 'bone', 0.85)
    + dl([d, [h[0] + 15, h[1] - 0.6]], 1.6, 'wood') + dp([[h[0] + 14, h[1] - 3], [h[0] + 21, h[1] - 0.6], [h[0] + 14, h[1] + 1.8]], 'metal') + dp([[d[0] - 1, d[1] - 2.6], [d[0] + 4, d[1] - 0.3], [d[0] - 1, d[1] + 2]], 'feather')
    + dl([[h[0] + 6.6, h[1] - 3], [h[0] + 6.6, h[1] + 3]], 3.6, 'trim');
}
const quiverBack = () => poly([[-7, -64], [-2, -66], [-11, -42], [-16, -44]], 'wood') + poly([[-6, -64], [-6, -72], [-3, -65]], 'feather') + poly([[-3, -65], [-1, -73], [0, -66]], 'feather') + dl([[-5.5, -57], [-11.5, -55]], 1.5, 'trim');
const buckler = (c, r) => circ(c[0], c[1], r, 'shield') + (PAL ? `<circle cx="${c[0]}" cy="${c[1]}" r="${r - 1.4}" fill="none" stroke="${col('trim')}" stroke-width="2.6"/><circle cx="${c[0]}" cy="${c[1]}" r="${r2(r * 0.62)}" fill="none" stroke="${col('trim')}" stroke-width="0.9" stroke-opacity="0.6"/>` : '') + dc(c[0], c[1], 2.8, 'trim') + dp([[c[0] - r * 0.5, c[1] - r * 0.7], [c[0] + r * 0.2, c[1] - r * 0.85], [c[0] - r * 0.1, c[1] - r * 0.4]], 'eye', 0.12);
const heater = (c, w, h) => { const d = `M${c[0] - w},${c[1] - h * 0.55} L${c[0] + w},${c[1] - h * 0.55} C${c[0] + w},${c[1] + h * 0.1} ${c[0] + w * 0.6},${c[1] + h * 0.5} ${c[0]},${c[1] + h * 0.75} C${c[0] - w * 0.6},${c[1] + h * 0.5} ${c[0] - w},${c[1] + h * 0.1} ${c[0] - w},${c[1] - h * 0.55} Z`; return path(d, 'shield') + (PAL ? `<path d="${d}" fill="none" stroke="${col('trim')}" stroke-width="2.6"/>` : '') + dc(c[0], c[1] - h * 0.05, 2.8, 'trim'); };
/** Field colour and emblem of each faction's flag (also flown on the base towers by battlefield.mjs). */
export const FLAG = { tagalog: { field: '#A83A32', gold: '#D9A848' }, pintado: { field: '#B8602E', gold: '#D9A848' }, moro: { field: '#3F5A47', gold: '#D9A848' }, cordillera: { field: '#8F3B36', gold: '#D9A848' } };
/**
 * A proper flag: a rectangle fixed along the pole from `top` down `h`, flying `w` towards `dir` (-1 = left), its top and bottom edges
 * waving more towards the fly end (`wave` is the phase). Gold border inset, emblem centred: Tagalog gold sun, Moro gold crescent
 * and star, Pintado gold zigzag (tattoo) bands, Cordillera woven stripes. Returns literal colours (usable outside figures).
 */
export function flagArt(kind, x, top, w, h, dir = -1, wave = 0) {
  const c = FLAG[kind], n = 10, amp = h * 0.09;
  const off = (t) => Math.sin(t * Math.PI * 1.5 + wave) * amp * t;
  const X = (t) => r2(x + dir * w * t), T = (t) => r2(top + off(t)), Bm = (t) => r2(top + h + off(t));
  const ts = Array.from({ length: n + 1 }, (_, i) => i / n);
  const outline = [...ts.map((t) => [X(t), T(t)]), ...ts.slice().reverse().map((t) => [X(t), Bm(t)])];
  const inner = [...ts.map((t) => [X(0.04 + t * 0.92), r2(T(0.04 + t * 0.92) + h * 0.1)]), ...ts.slice().reverse().map((t) => [X(0.04 + t * 0.92), r2(Bm(0.04 + t * 0.92) - h * 0.1)])];
  const cx = X(0.5), cy = r2(top + h / 2 + off(0.5)), r = h * 0.2;
  let em = '';
  if (kind === 'tagalog') em = `<circle cx="${cx}" cy="${cy}" r="${r2(r)}" fill="${c.gold}"/>` + Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2, s1 = Math.sin(a), c1 = Math.cos(a), sp = 0.32; return `<polygon points="${pts([[r2(cx + Math.cos(a - sp) * r * 1.25), r2(cy + Math.sin(a - sp) * r * 1.25)], [r2(cx + c1 * r * 2), r2(cy + s1 * r * 2)], [r2(cx + Math.cos(a + sp) * r * 1.25), r2(cy + Math.sin(a + sp) * r * 1.25)]])}" fill="${c.gold}"/>`; }).join('');
  if (kind === 'moro') { const R = h * 0.27, sx = cx + dir * -R * 0.15; em = `<circle cx="${r2(sx)}" cy="${cy}" r="${r2(R)}" fill="${c.gold}"/><circle cx="${r2(sx - dir * R * 0.38)}" cy="${r2(cy - R * 0.12)}" r="${r2(R * 0.86)}" fill="${c.field}"/>` + `<polygon points="${pts(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.2 : R * 0.48; return [r2(sx - dir * R * 0.62 + Math.cos(a) * rr), r2(cy + Math.sin(a) * rr)]; }))}" fill="${c.gold}"/>`; }
  if (kind === 'pintado') em = [0.36, 0.64].map((v) => `<polyline points="${pts(Array.from({ length: 9 }, (_, i) => { const t = 0.12 + (i / 8) * 0.76; return [X(t), r2(top + h * v + off(t) + (i % 2 ? -h * 0.08 : h * 0.08))]; }))}" fill="none" stroke="${c.gold}" stroke-width="${r2(h * 0.07)}" stroke-linejoin="miter"/>`).join('') + `<polygon points="${pts([[cx, r2(cy - h * 0.1)], [r2(cx + h * 0.08), cy], [cx, r2(cy + h * 0.1)], [r2(cx - h * 0.08), cy]])}" fill="${c.gold}"/>`;
  if (kind === 'cordillera') em = [[0.3, c.gold], [0.42, '#101319'], [0.58, '#101319'], [0.7, c.gold]].map(([v, col2]) => `<polyline points="${pts(ts.map((t) => [X(0.06 + t * 0.88), r2(top + h * v + off(0.06 + t * 0.88))]))}" fill="none" stroke="${col2}" stroke-width="${r2(h * 0.06)}"/>`).join('') + Array.from({ length: 4 }, (_, i) => { const t = 0.2 + i * 0.2, x0 = X(t), y0 = r2(top + h / 2 + off(t)), d = h * 0.07; return `<polygon points="${pts([[x0, r2(y0 - d)], [r2(x0 + d), y0], [x0, r2(y0 + d)], [r2(x0 - d), y0]])}" fill="${c.gold}"/>`; }).join('');
  return `<polygon points="${pts(outline)}" fill="${c.field}"/><polygon points="${pts(inner)}" fill="none" stroke="${c.gold}" stroke-width="${r2(Math.max(1, h * 0.045))}"/>${em}`;
}
/** A war banner on a pole held in the back hand; the flag flies behind (the bearer charges to the right). */
function banner(x, top, kind) {
  const w = 30, h = 21, wave = POSE.anim ? (POSE.ph ?? 0) * Math.PI * 2 : 0.6;
  const n = 10, off = (t) => Math.sin(t * Math.PI * 1.5 + wave) * h * 0.09 * t, ts = Array.from({ length: n + 1 }, (_, i) => i / n);
  const cloth = [...ts.map((t) => [r2(x - w * t), r2(top + off(t))]), ...ts.slice().reverse().map((t) => [r2(x - w * t), r2(top + h + off(t))])];
  return line([[x, 2], [x, top - 4]], 3.6) + dl([[x, 1], [x, top - 3]], 1.8, 'wood') + dc(x, top - 6, 2.8, 'trim') + dp([[x - 2, top - 4], [x, top - 11], [x + 2, top - 4]], 'metal')
    + (PAL ? flagArt(kind, x, top, w, h, -1, wave) : poly(cloth, 'banner'));
}
function staffTop(x, y, kind) {
  if (kind === 'ring') return ring(x, y - 7, 6.5, 3.2, 'trim') + dc(x, y - 7, 2.2, 'cape') + [0, 60, 120, 180, 240, 300].map((a) => { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180); return poly([[x + c * 8.6, y - 7 + s * 8.6], [x + c * 11.5 - s * 1.4, y - 7 + s * 11.5 + c * 1.4], [x + c * 11.5 + s * 1.4, y - 7 + s * 11.5 - c * 1.4]], 'trim'); }).join('');
  if (kind === 'sun') return ring(x, y - 8, 6, 3, 'trim') + Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return ell(r2(x + c * 10), r2(y - 8 + s * 10), 3.2, 2.2, r2((a * 180) / Math.PI), 'feather'); }).join('') + dc(x, y - 8, 2.4, 'cape') + taper(bez([x - 2, y - 1], [x - 8, y + 6], [x - 6, y + 14]), 2.6, 1.4, 'cape') + taper(bez([x + 2, y - 1], [x + 6, y + 8], [x + 3, y + 16]), 2.6, 1.4, 'cape');
  if (kind === 'crescent') return path(`M${x - 8},${y - 16} a10,10 0 1,0 16,0 a8,8 0 1,1 -16,0`, 'trim') + dc(x, y - 4, 2.2, 'trim');
  if (kind === 'spiral') return stroke(`M${x},${y} C${x},${y - 12} ${x + 12},${y - 14} ${x + 11},${y - 5} C${x + 10},${y + 1} ${x + 4},${y} ${x + 5},${y - 5}`, 3, 'trim');
  return '';
}
const polearmAxe = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = uy, ny = -ux; const at = (t, o) => [r2(a[0] + ux * t + nx * o), r2(a[1] + uy * t + ny * o)];
  return line([a, b], 4.2) + dl([a, at(L - 2, 0)], 2.4, 'wood') + poly([at(L - 26, 1.5), at(L - 34, -19), at(L - 16, -26), at(L - 2, -16), at(L - 7, 1.5)], 'metal') + poly([at(L - 24, -1.5), at(L - 20, 9), at(L - 12, 8), at(L - 9, -1.5)], 'metal') + poly([at(L - 2, -2.4), at(L + 12, 0), at(L - 2, 2.8)], 'metal') + dl([at(L - 32, -18), at(L - 16, -24.5), at(L - 4, -16)], 1.4, 'bone', 0.85) + dl([at(L - 30, 0), at(L - 26, 0)], 6.2, 'trim'); };

/**
 * One hero figure. `f` faction; `bulk` widens heavies; `arm`/`armB` = [elbow, hand] of the front and back arm; `weapon(hand)` and
 * `held(handB)` draw what each hand carries; `dress`: 'vest' (legs visible) or 'robe'; `headgear`: 'band', 'hair', 'turban';
 * `band` colour role of the headband or turban; `cape` adds a flowing cape; `extra` draws behind everything (banner, quiver).
 */
function hero(s) {
  const k = (s.bulk ?? 1) * 1.22, f = s.f, H = [0, -40], u = [0.2747, -0.9615], n = [0.9615, 0.2747];
  const at = (t, o) => [r2(H[0] + u[0] * t + n[0] * o), r2(H[1] + u[1] * t + n[1] * o)];
  const C = at(40.5, 3.6), R = 10.4 * Math.min(1.25, k / 1.22 + 0.1), SHf = at(26, 1), SHb = at(26, -2);
  rig(SHf, SHb, -40);
  const g = [];
  const band = s.band ?? 'head', robe = s.dress === 'robe';
  // Cape: streams back from the shoulders, patterned on the inside edge.
  if (s.cape) {
    const c = [at(28, -5), at(27, 2), [-10, -54], add([-30, -40], [0, fl(2)]), add([-46, -28], [0, fl(3, 0.2)]), add([-36, -27], [0, fl(2, 0.3)]), add([-44, -16], [0, fl(3, 0.4)]), [-24, -30], [-12, -36], at(12, -9)];
    g.push(poly(c, 'cape') + dl([at(26, -6), [-12, -50], add([-32, -36], [0, fl(2)]), add([-42, -22], [0, fl(3, 0.4)])], 1.6, 'trim', 0.9) + (s.capeArt ? diamonds([-8, -48], [-34, -30], 4, 2.4) + zigzag([-12, -40], [-34, -24], 3, 2.2) : ''));
  }
  if (s.extra) g.push(s.extra);
  // Hair behind the head (Pintado): long locks streaming back, a spiky crown.
  if (s.headgear === 'hair') {
    const locks = [[[-1, -8], [-12, -14], [-22, -10], [-30, -16]], [[-2, -5], [-14, -6], [-24, -1], [-32, -4]], [[-3, -2], [-12, 2], [-20, 8], [-27, 8]], [[0, -10], [-6, -18], [-14, -20], [-22, -26]]];
    g.push(locks.map((l, i) => taper(bez(...l.map(([x, y], j) => [C[0] + x, C[1] + y + (j ? fl(1.6, i * 0.2) : 0)])), 5.2, 1.3, 'hair')).join('') + fur(bez([C[0] - 6, C[1] - 6], [C[0] - 2, C[1] - 12], [C[0] + 5, C[1] - 9]), 4, 1, 'hair', 0.8));
    if (s.feathers) g.push([[-4, -10, -18, -26, 'feather'], [-2, -11, -10, -30, 'cape'], [1, -10, -2, -28, 'feather']].map(([x0, y0, x1, y1, r]) => taper(bez([C[0] + x0, C[1] + y0], [C[0] + (x0 + x1) / 2, C[1] + y1 + 6], [C[0] + x1, C[1] + y1]), 3.6, 1.2, r)).join(''));
  }
  // Back arm and whatever it holds (behind the body).
  g.push(B(taper([SHb, ...s.armB], 6.4 * k, 4.8 * k) + circ(s.armB[1][0], s.armB[1][1], 3.2 * k) + (s.held ? s.held(s.armB[1]) : '')));
  // Legs (the lunge) with the back apron flap; robed figures hide their legs.
  if (!robe) {
    g.push(legT([[-1, -40], [-11, -22], [-23, -3]], 9.6 * k, 6.6 * k, -1) + tattooLimb(LEGS[-1], 7.6 * k) + foot(-1, ell(-20.5, -1.6, 7.4, 3.2)));
    if (s.apron !== false) g.push(swingWith(-1, poly([at(-1, -6.5 * k), at(-1, -1), [-5, -26], [-10, -22], [-13, -27]], s.apron ?? 'cloth')));
    g.push(legT([[2, -40], [15, -25], [14, -3]], 9.6 * k, 6.6 * k, 1) + tattooLimb(LEGS[1], 7.6 * k) + foot(1, ell(17, -1.6, 7.4, 3.2)));
  }
  // Torso.
  const torso = [at(-1, -5.6 * k), at(16, -7.6 * k), at(27, -7 * k), at(30, -2.6), at(30, 2.6), at(27, 6.2 * k), at(19, 7.2 * k), at(-1, 5.4 * k)];
  g.push(poly(torso));
  // Dress by faction (colour layer carries the embroidery; the vest and robe also add to the silhouette).
  const vest = [at(-2, -6.8 * k), at(16, -8.8 * k), at(27.5, -8 * k), at(29.6, -3), at(29.6, 3), at(27.5, 7.2 * k), at(19, 8.4 * k), at(-2, 6.6 * k)];
  if (robe) {
    const top = at(26, -7.5 * k), topF = at(26, 6.8 * k), hemB = [-15 * k, -2], hemF = [22 * k, -2], wF = at(6, 9.5 * k), wB = at(6, -10 * k);
    const sway = POSE.anim ? r2((POSE.legF - POSE.legB) * 0.22 + POSE.tilt) : 0;
    const robeShape = poly([top, topF, wF, hemF, hemB, wB], s.robe ?? 'cloth') + dp([hemB, hemF, add(hemF, [-1, -4.5]), add(hemB, [1, -4.5])], 'trim') + dl([at(25, 3.6), [12, -4]], 2.4, 'trim') + zigzag([-11 * k, -12], [18 * k, -12], 6, 1.8, 'trim', 1.1) + diamonds(at(18, 4), [11, -16], 3, 1.8) + dp([wB, at(14, -8 * k), [-6, -30], hemB], 'ink', 0.16);
    g.push(sway ? `<g transform="translate(0 -54) skewX(${sway}) translate(0 54)">${robeShape}</g>` : robeShape);
  } else {
    const long = s.tunic === 'long';
    const vestShape = long ? [...vest.slice(0, 7), at(-2, 7.4 * k), [16, -22], [9, -18], [2, -23], [-6, -20], [-14, -24]] : vest;
    g.push(poly(vestShape, s.vest ?? 'cloth') + dp([at(-2, -6.8 * k), at(16, -8.8 * k), at(26, -7.6 * k), at(14, -2)], 'ink', 0.18));
    if (f === 'tagalog') g.push(taper([at(27, -6.5 * k), at(1, 6 * k)], 6, 5.4, 'cape') + dl([at(27.4, -4.4 * k), at(1.6, 7.8 * k)], 1, 'trim') + dl([at(26.6, -8.6 * k), at(0.6, 4 * k)], 1, 'trim') + diamonds(at(24, -4), at(5, 5), 4, 1.6) + dl([at(27.5, 7 * k), at(1, 6.3 * k)], 1.6, 'trim') + zigzag(at(20, -6.8 * k), at(6, -5.4 * k), 3, 1.4));
    if (f === 'pintado') g.push(taper([at(27, -6 * k), at(1, 5.6 * k)], 3.6, 3.4, 'trim') + taper([at(27, 5.4 * k), at(1, -5.4 * k)], 3.6, 3.4, 'trim') + dc(...at(14, 0), 2.2, 'cape') + dl([at(27.5, 7 * k), at(1, 6.3 * k)], 1.4, 'trim') + diamonds(at(22, -6.6 * k), at(5, -5.6 * k), 3, 1.4));
    if (f === 'moro') g.push(taper([at(27, -6 * k), at(2, 6 * k)], 4.4, 4, s.vest === 'trim' ? 'cloth' : 'trim') + dl([at(28.5, 3), at(-1, 7.6 * k), [15, -23]], 1.6, s.vest === 'trim' ? 'cloth' : 'trim') + diamonds(at(22, 3), at(6, 6), 3, 1.4, s.vest === 'trim' ? 'cloth' : 'trim'));
    if (f === 'cordillera') { const ys = [6, 11, 16, 21]; g.push(ys.map((t, i) => dl([at(t, -6.8 * k), at(t, 7.4 * k)], 1.7, ['trim', 'ink', 'trim', 'ink'][i], i % 2 ? 0.75 : 1)).join('') + diamonds(at(8.5, -5.6 * k), at(8.5, 6.4 * k), 4, 1.3) + diamonds(at(18.5, -6.6 * k), at(18.5, 7.2 * k), 4, 1.3)); }
    // Belt with a hanging knot.
    g.push(poly([at(2, -7.2 * k), at(2, 7 * k), at(-2.6, 7 * k), at(-2.6, -7.2 * k)], s.belt ?? 'head') + dl([at(-0.3, -7 * k), at(-0.3, 6.8 * k)], 1, 'trim') + taper(bez(at(-1, 6.5 * k), [10, -38], [12, -30]), 2.6, 1.4, s.belt ?? 'head'));
    // Front apron flap with embroidery.
    if (s.apron !== false && !long) {
      const ap = [at(-1, 1), at(-1, 6.8 * k), [11, -24], [6, -20], [1, -25]];
      const apArt = f === 'cordillera' ? weave(2, 9, [-35, -32, -29, -26]) : diamonds([5, -36], [6, -25], 3, 1.8, f === 'pintado' ? 'cape' : 'trim') + (PAL ? `<polygon points="${pts(ap)}" fill="none" stroke="${col(f === 'pintado' ? 'cape' : 'trim')}" stroke-width="1.2"/>` : '');
      g.push(swingWith(1, poly(ap, s.apron ?? (f === 'pintado' ? 'trim' : f === 'tagalog' ? 'cape' : 'cloth')) + apArt));
    }
  }
  // Head and headgear.
  g.push(taper([at(29, 0), at(33, 1.5)], 5.8, 5.4) + circ(C[0], C[1], R));
  if (s.headgear === 'turban') {
    const t = `M${C[0] - R - 1.2},${C[1] + 0.5} C${C[0] - R - 1.6},${C[1] - R - 6} ${C[0] + R + 1},${C[1] - R - 6.5} ${C[0] + R + 1.4},${C[1] - 0.5} Z`;
    g.push(path(t, band) + taper(bez([C[0] - R, C[1] - 1], [C[0] - R - 6, C[1] + 4 + fl(1)], [C[0] - R - 9, C[1] + 12 + fl(1.5)]), 5, 3, band) + ds(`M${C[0] - R},${C[1] - 3} Q${C[0]},${C[1] - 1} ${C[0] + R},${C[1] - 4}`, 1.3, 'ink', 0.35) + ds(`M${C[0] - R + 1},${C[1] - 7} Q${C[0]},${C[1] - 5} ${C[0] + R - 1},${C[1] - 8}`, 1.2, 'ink', 0.3) + dc(C[0] + R - 1, C[1] - 4, 1.7, band === 'trim' ? 'cape' : 'trim'));
  } else {
    // Headband across the brow, knotted at the back, two long tails streaming behind.
    const K = [C[0] - R + 0.6, C[1] - 3.2];
    g.push(taper([[C[0] - R - 0.6, C[1] - 4.2], [C[0] + R - 0.8, C[1] - 2.6]], 5.2, 5, band)
      + taper(bez(K, [K[0] - 8, K[1] - 4 + fl(2)], [K[0] - 16, K[1] + 1 - fl(2, 0.25)], [K[0] - 27, K[1] - 1 + fl(3, 0.5)]), 4.4, 1.6, band)
      + taper(bez(K, [K[0] - 7, K[1] + 2], [K[0] - 14, K[1] + 7 + fl(2, 0.3)], [K[0] - 23, K[1] + 9 + fl(3, 0.6)]), 4, 1.5, band) + dc(K[0], K[1], 2.8, band));
    if (s.feathers && s.headgear !== 'hair') g.push([[-3, -18, -16], [0, -10, -22], [3, -2, -24]].map(([x0, x1, y1], i) => taper(bez([C[0] + x0, C[1] - R + 1], [C[0] + (x0 + x1) / 2, C[1] - R + y1 / 2], [C[0] + x1, C[1] - R + y1]), 3.4, 1.2, i % 2 ? 'cape' : 'feather')).join(''));
  }
  g.push(dp([[C[0] + 2.4, C[1] + 1.1], [C[0] + 5.4, C[1] - 0.8], [C[0] + 9, C[1] + 0.3], [C[0] + 5.6, C[1] + 2.2]], f === 'moro' ? 'trim' : 'eye'));
  // Front arm, a shoulder cap of the vest, the weapon.
  g.push(F(taper([SHf, ...s.arm], 6.6 * k, 5 * k) + tattooLimb([SHf, ...s.arm], 6 * k) + (robe || f === 'cordillera' ? '' : poly([add(SHf, [-4, -3]), add(SHf, [4, -3.4]), add(SHf, [5, 4]), add(SHf, [-3, 5])], s.vest ?? 'cloth')) + circ(s.arm[1][0], s.arm[1][1], 3.3 * k) + (s.weapon && !(POSE.anim && POSE.empty) ? s.weapon(s.arm[1]) : '')));
  return g.join('');
}

const HUMANS = {
  // ---------- TAGALOG RAJAHNATE (docs/art/reference-tagalog.webp)
  tagalog_warrior: () => hero({ f: 'tagalog', arm: [[20, -57], [29, -54]], armB: [[-3, -56], [-9, -47]], weapon: (h) => curvedBlade(h, -26, 46, 8.5, -15) }),
  tagalog_bowman: () => hero({ f: 'tagalog', extra: quiverBack(), arm: [[19, -66], [29, -65]], armB: [[-2, -63], [11, -68]], weapon: (h) => drawnBow(h, [11, -68]) }),
  tagalog_spearman: () => hero({ f: 'tagalog', arm: [[19, -55], [28, -52]], armB: [[-2, -54], [8, -46]], weapon: () => spear(-16, -35, 60, -71, 3.4) }),
  tagalog_champion: () => hero({ f: 'tagalog', bulk: 1.18, cape: true, arm: [[19, -59], [25, -56]], armB: [[-6, -74], [-3, -88]], held: (h) => curvedBlade(h, -78, 50, 9, 14), weapon: (h) => buckler([h[0] + 4, h[1] - 1], 18) }),
  tagalog_conjurer: () => hero({ f: 'tagalog', dress: 'robe', robe: 'cape', arm: [[18, -60], [26, -62]], armB: [[-2, -56], [-5, -45]], held: (h) => poly([[h[0] - 3, h[1] + 1], [h[0] + 4, h[1] + 1], [h[0] + 5, h[1] + 9], [h[0] - 4, h[1] + 9]], 'wood'), weapon: () => staff(27, -2, -102, 3.6) + staffTop(27, -102, 'ring') }),
  commander_tagalog: () => hero({ f: 'tagalog', bulk: 1.08, cape: true, capeArt: true, arm: [[20, -62], [28, -66]], armB: [[-4, -60], [-11, -72]], held: () => banner(-12, -152, 'tagalog'), weapon: () => spear(20, -20, 42, -122, 3.6) }),
  // ---------- VISAYAN PINTADOS (docs/art/reference-pintado.webp)
  pintado_warrior: () => hero({ f: 'pintado', headgear: 'hair', arm: [[20, -57], [29, -56]], armB: [[-3, -57], [-9, -48]], weapon: (h) => curvedBlade(h, -18, 52, 8.5, -18) }),
  pintado_marksman: () => hero({ f: 'pintado', headgear: 'hair', extra: quiverBack(), arm: [[19, -66], [29, -65]], armB: [[-2, -63], [11, -68]], weapon: (h) => drawnBow(h, [11, -68], 34) }),
  pintado_spearman: () => hero({ f: 'pintado', headgear: 'hair', arm: [[19, -56], [28, -53]], armB: [[-2, -55], [8, -47]], weapon: () => spear(-18, -32, 64, -70, 3.6) }),
  pintado_berserker: () => hero({ f: 'pintado', headgear: 'hair', bulk: 1.18, cape: true, capeArt: true, arm: [[19, -58], [25, -56]], armB: [[-6, -74], [-3, -88]], held: (h) => polearmAxe([h[0] - 2, h[1] + 12], [h[0] + 6, h[1] - 34]), weapon: (h) => heater([h[0] + 5, h[1] - 2], 15, 33) }),
  pintado_shaman: () => hero({ f: 'pintado', headgear: 'hair', feathers: true, cape: true, arm: [[18, -60], [26, -62]], armB: [[-3, -56], [-9, -47]], weapon: () => staff(27, -2, -100, 3.6) + staffTop(27, -100, 'sun') }),
  commander_pintado: () => hero({ f: 'pintado', headgear: 'hair', feathers: true, bulk: 1.08, cape: true, capeArt: true, arm: [[20, -62], [28, -66]], armB: [[-3, -58], [-9, -48]], weapon: () => spear(22, -18, 40, -124, 3.6) }),
  // ---------- MORO SULTANATE (docs/art/reference-moro.webp)
  moro_infantry: () => hero({ f: 'moro', headgear: 'turban', tunic: 'long', arm: [[20, -57], [29, -55]], armB: [[-3, -56], [-9, -47]], weapon: (h) => curvedBlade(h, -26, 44, 6.8, -3) }),
  moro_ranger: () => hero({ f: 'moro', headgear: 'turban', tunic: 'long', extra: quiverBack(), arm: [[19, -66], [29, -65]], armB: [[-2, -63], [11, -68]], weapon: (h) => drawnBow(h, [11, -68], 34) }),
  moro_spearguard: () => hero({ f: 'moro', headgear: 'turban', band: 'trim', tunic: 'long', vest: 'trim', arm: [[19, -54], [27, -50]], armB: [[-2, -53], [7, -44]], weapon: () => spear(-24, -27, 62, -64, 3.4) }),
  moro_executioner: () => hero({ f: 'moro', headgear: 'turban', band: 'trim', tunic: 'long', vest: 'trim', bulk: 1.18, arm: [[20, -58], [28, -58]], armB: [[-2, -56], [8, -50]], weapon: () => polearmAxe([-14, -36], [50, -76]) }),
  moro_mystic: () => hero({ f: 'moro', headgear: 'turban', band: 'trim', dress: 'robe', arm: [[18, -60], [26, -62]], armB: [[-2, -56], [-5, -45]], weapon: () => staff(27, -2, -100, 3.6) + staffTop(27, -100, 'crescent') }),
  commander_moro: () => hero({ f: 'moro', headgear: 'turban', band: 'trim', tunic: 'long', bulk: 1.08, cape: true, arm: [[20, -58], [29, -58]], armB: [[-4, -60], [-11, -72]], held: () => banner(-12, -152, 'moro'), weapon: (h) => curvedBlade(h, -30, 46, 7, -3) }),
  // ---------- CORDILLERA HIGHLAND ALLIANCE (docs/art/reference-cordillera.webp)
  bontoc_warrior: () => hero({ f: 'cordillera', band: 'cape', arm: [[20, -57], [29, -55]], armB: [[-3, -56], [-9, -47]], weapon: (h) => curvedBlade(h, -22, 38, 11.5, -9) }),
  kalinga_sharpshooter: () => hero({ f: 'cordillera', band: 'head', vest: 'head', arm: [[20, -60], [29, -60]], armB: [[-2, -58], [8, -56]], weapon: () => spear(-20, -48, 66, -68, 3.4) }),
  ifugao_pikeman: () => hero({ f: 'cordillera', band: 'head', vest: 'head', arm: [[18, -58], [24, -62]], armB: [[-2, -56], [8, -50]], weapon: () => spear(-2, -26, 46, -128, 3.6) }),
  ifugao_aristocrat: () => hero({ f: 'cordillera', band: 'cape', bulk: 1.18, arm: [[19, -62], [26, -68]], armB: [[-3, -58], [-9, -48]], weapon: () => polearmAxe([16, -34], [40, -122]) }),
  ibaloi_healer: () => hero({ f: 'cordillera', band: 'trim', dress: 'robe', robe: 'robe', arm: [[18, -60], [26, -62]], armB: [[-2, -56], [-5, -45]], weapon: () => staff(27, -2, -98, 3.6) + staffTop(27, -98, 'spiral') }),
  commander_cordillera: () => hero({ f: 'cordillera', band: 'head', feathers: true, bulk: 1.08, cape: true, arm: [[20, -62], [27, -68]], armB: [[-4, -60], [-11, -72]], held: () => banner(-12, -152, 'cordillera'), weapon: () => polearmAxe([18, -30], [40, -118]) }),
};
Object.assign(FIGURES, HUMANS);

FIGURES.commander = FIGURES.commander_tagalog;
FIGURES.aswang_lord = FIGURES.commander_aswang; // the Aswang Lord is drawn with the Aswang Commander until he has his own art
export const COMMANDER_ART = ['commander_tagalog', 'commander_pintado', 'commander_moro', 'commander_cordillera', 'commander_aswang'];
export const ART_FACTION = (id) => (id.startsWith('commander_') ? id.slice(10) : null);

export const LOCAL_H = 172;

/**
 * Colour pass (art step 3). Base palette = master art bible: battlefield #20242C, antique gold #B79A5B, blood red #773E3B,
 * forest green #526B51, weathered steel #7C898C, bone #C5BBA7. Faction accents beyond it are PROPOSALS awaiting director approval.
 * Figures stay dark (the master's silhouette-first look) with colour on cloth, headgear, shields, metal and banners; a thin faction rim light lifts them off the dark ground.
 */
export const BASE = { ink: INK, eye: '#E9E2CF', metal: '#7C898C', bone: '#C5BBA7', wood: '#6B4A2E', hair: INK };
export const PALETTES = {
  tagalog: { ...BASE, style: 'tagalog', cloth: '#773E3B', cape: '#A83A32', trim: '#D9A848', head: '#A83A32', shield: '#20242C', banner: '#A83A32', feather: '#D9A848', rim: '#B79A5B' },
  pintado: { ...BASE, style: 'pintado', tattoo: '#D9803F', cloth: '#A83A32', cape: '#A83A32', trim: '#D9A848', head: '#A83A32', shield: '#20242C', banner: '#B8602E', feather: '#D9803F', rim: '#D9803F' },
  moro: { ...BASE, style: 'moro', cloth: '#526B51', cape: '#3F5A47', trim: '#D9A848', head: '#526B51', shield: '#20242C', banner: '#526B51', feather: '#D9A848', rim: '#8FB596' },
  cordillera: { ...BASE, style: 'cordillera', cloth: '#8F3B36', cape: '#A83A32', trim: '#D9A848', head: '#D9803F', robe: '#526B51', shield: '#20242C', banner: '#8F3B36', feather: '#D9A848', rim: '#6F95BF' },
  aswang: { ...BASE, style: 'aswang', horse: '#B79A5B', rimlight: '#B070C8', cloth: '#6B3D7A', cape: '#4B2A5A', trim: '#C04FB5', head: '#6B3D7A', shield: '#4B2A5A', banner: '#4B2A5A', feather: '#C5BBA7', glow: '#C04FB5', wing: '#6B3D7A', rim: '#B070C8' },
};
/** Aswang bodies are themselves coloured (corrupted flesh, hide, bark). */
/** Aswang bodies are solid black like every figure (the reference); the constant stays for per-unit tints if the director wants them back. */
const AS_INK = {};
export const factionOf = (id) => (id === 'commander' ? 'tagalog' : id.startsWith('commander_') ? id.slice(10) : /^tagalog/.test(id) ? 'tagalog' : /^pintado/.test(id) ? 'pintado' : /^moro/.test(id) ? 'moro' : /^(bontoc|kalinga|ifugao|ibaloi)/.test(id) ? 'cordillera' : 'aswang');
export const paletteFor = (id) => { const f = factionOf(id); const p = PALETTES[f]; return f === 'aswang' ? { ...p, ink: AS_INK[id] ?? INK, hair: AS_INK[id] ?? INK } : p; };

/** Lighting for the colour pass: no outline; a soft neutral light along every upper contour (light from above) gives the forms volume. */
const rimFilter = (id) => `<filter id="${id}" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB"><feOffset in="SourceAlpha" dx="0.6" dy="1.8" result="s"/><feComposite in="SourceAlpha" in2="s" operator="out" result="e"/><feFlood flood-color="#E9E2CF" flood-opacity="0.32"/><feComposite in2="e" operator="in" result="hl"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="hl"/></feMerge></filter>`;

/** Draw figure `id` in a pose and return its shapes plus the root transform that places the posed body (lunge, bob, lean, fall). */
export function posed(id, pose = REST, colour = false) {
  const f = FIGURES[id];
  if (!f) throw new Error(`no figure for ${id}`);
  POSE = pose.anim ? { ...REST, ...pose } : REST;
  GROUND = -Infinity; FOOTD[1] = [0, 0]; FOOTD[-1] = [0, 0];
  PAL = colour ? paletteFor(id) : null;
  const shapes = f();
  const rim = PAL?.rim;
  PAL = null;
  let root = '';
  if (POSE.anim) {
    const plant = GROUND > -Infinity ? -GROUND : 0;
    const t = [];
    if (POSE.fall) t.push(`rotate(${r2(-POSE.fall)} -12 0)`);
    if (POSE.lunge || POSE.bob || plant || POSE.sink) t.push(`translate(${r2(POSE.lunge)} ${r2(POSE.bob + plant + POSE.sink)})`);
    if (POSE.tilt) t.push(`translate(0 ${HIPY}) skewX(${r2(-POSE.tilt)}) translate(0 ${-HIPY})`);
    root = t.join(' ');
  }
  POSE = REST;
  return { shapes, rim, root };
}

/** Wrap a figure in an SVG sized for its scale; the ground line is the bottom edge, the figure's centre the middle. `colour` applies the faction palette plus a rim light. */
export function svgFor(id, { scale = 1, colour = false, pose = REST } = {}) {
  const { shapes, rim, root } = posed(id, pose, colour);
  const w = Math.round(200 * scale), h = Math.round(LOCAL_H * scale);
  const body = root ? `<g transform="${root}">${shapes}</g>` : shapes;
  const defs = rim ? `<defs>${rimFilter('rim')}</defs>` : '';
  const inner = rim ? `<g filter="url(#rim)">${body}</g>` : body;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs}<g transform="translate(${w / 2} ${h - 5}) scale(${scale})">${inner}</g></svg>\n`;
}
/** One animation frame as a standalone SVG: a fixed box (`box` = [left, top, width, height] in figure units), `px` pixels per unit. */
export function frameSvg(id, pose, { px = 1, box = [-150, -230, 300, 250], colour = true } = {}) {
  const { shapes, rim, root } = posed(id, pose, colour);
  const [bx, by, bw, bh] = box;
  const body = root ? `<g transform="${root}">${shapes}</g>` : shapes;
  const defs = rim ? `<defs>${rimFilter('rim')}</defs>` : '';
  const inner = rim ? `<g filter="url(#rim)">${body}</g>` : body;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bx} ${by} ${bw} ${bh}" width="${Math.round(bw * px)}" height="${Math.round(bh * px)}">${defs}${inner}</svg>`;
}
export { caps };
