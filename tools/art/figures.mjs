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
export const REST = { anim: false, legF: 0, legB: 0, kneeF: 0, kneeB: 0, arm: 0, armB: 0, bob: 0, lunge: 0, tilt: 0, wing: 1, fall: 0, sink: 0 };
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
const leg = (pts, w, side) => line(legPts(pts, side), w);
/** A foot or hoof shape that follows its leg. */
const foot = (side, s) => (POSE.anim ? `<g transform="translate(${r2(FOOTD[side][0])} ${r2(FOOTD[side][1])})">${s}</g>` : s);
const F = (s) => (POSE.anim && POSE.arm ? `<g transform="rotate(${r2(POSE.arm)} ${SH[0]} ${SH[1]})">${s}</g>` : s);
const B = (s) => (POSE.anim && POSE.armB ? `<g transform="rotate(${r2(POSE.armB)} ${BSH[0]} ${BSH[1]})">${s}</g>` : s);
const wing = (s, y = -74) => (POSE.anim && POSE.wing !== 1 ? `<g transform="translate(0 ${y}) scale(1 ${r2(POSE.wing)}) translate(0 ${-y})">${s}</g>` : s);
/** Rig points for figures drawn without `body()`: front shoulder, back shoulder, hip line. */
const rig = (sh, bsh, hipY) => { SH = sh; BSH = bsh; HIPY = hipY; return ''; };

/** A humanoid: standard (sw 9), elite (sw 13) or hulking. Options place the arms; weapons and gear are added by each unit. */
function body({ sw = 9, hip = 6, head = 8.5, hy = -84, lean = 0, crouch = 0, front = [[16, -60], [26, -64]], back = [[-14, -56], [-10, -44]], skirt = null, legW = 7, bareLegs = true } = {}) {
  const g = [];
  const hipY = -42 + crouch, shY = -70 + crouch * 0.7;
  SH = [sw * 0.8, shY + 2]; BSH = [-sw * 0.8, shY + 2]; HIPY = hipY;
  g.push(poly([[-sw, shY], [sw, shY], [hip, hipY], [-hip, hipY]]));
  if (skirt) {
    // Robed figures have no visible legs: when they stride, the hem swings with the hidden legs (shear about the top of the robe).
    const sway = POSE.anim ? r2((POSE.legF - POSE.legB) * 0.22 + POSE.tilt) : 0, top = skirt[0][1];
    const robe = poly(skirt, 'cloth') + robeDeco(skirt);
    g.push(sway ? `<g transform="translate(0 ${top}) skewX(${sway}) translate(0 ${-top})">${robe}</g>` : robe);
  }
  if (bareLegs) {
    g.push(leg([[-3, hipY], [-8 - crouch * 0.4, -20 + crouch * 0.5], [-13, 0]], legW, -1) + tattooLimb(LEGS[-1], BOLD(legW)), leg([[3, hipY], [8 + crouch * 0.4, -20 + crouch * 0.5], [12, 0]], legW, 1) + tattooLimb(LEGS[1], BOLD(legW)));
    g.push(foot(-1, ell(-12, -1, 6, 2.6)), foot(1, ell(13, -1, 6, 2.6)));
  }
  g.push(F(line([[sw * 0.8, shY + 2], ...front], 5.5) + tattooLimb([[sw * 0.8, shY + 2], ...front], BOLD(5.5))), B(line([[-sw * 0.8, shY + 2], ...back], 5.5) + tattooLimb([[-sw * 0.8, shY + 2], ...back], BOLD(5.5))));
  g.push(circ(0 + lean * 0.4, hy + crouch * 0.6, head), line([[0, shY], [lean * 0.3, hy + crouch * 0.6 + head - 2]], 5));
  // Colour pass: faction clothing on the torso (see `garment`) and the eye.
  if (PAL && PAL.style) g.push(garment({ sw, hip, shY, hipY, skirt }), circ(lean * 0.4 + head * 0.4, hy + crouch * 0.6 - 1, 1.5, 'eye'));
  return g.join('');
}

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
/** Shrink a polygon towards its centre (for painted inner borders). */
const inset = (a, k) => { const cx = a.reduce((s, p) => s + p[0], 0) / a.length, cy = a.reduce((s, p) => s + p[1], 0) / a.length; return a.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]); };
const ring2 = (a, w, r, op = 1) => (PAL ? `<polygon points="${pts(a.map(([x, y]) => [r2(x), r2(y)]))}" fill="none" stroke="${col(r)}" stroke-width="${w}" stroke-linejoin="round"${op < 1 ? ` stroke-opacity="${op}"` : ''}/>` : '');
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
const chestTattoo = (sw, shY, hipY) => ds(`M${-sw * 0.78},${shY + 3} Q0,${shY + 14} ${sw * 0.78},${shY + 3}`, 1.3, 'tattoo', 0.9) + ds(`M${-sw * 0.6},${shY + 7} Q0,${shY + 17} ${sw * 0.6},${shY + 7}`, 1.1, 'tattoo', 0.85)
  + dl([[0, shY + 12], [0, hipY - 6]], 1.1, 'tattoo', 0.85) + dp([[0, shY + 15], [2, shY + 18], [0, shY + 21], [-2, shY + 18]], 'tattoo', 0.9) + dp([[0, hipY - 13], [2, hipY - 10], [0, hipY - 7], [-2, hipY - 10]], 'tattoo', 0.9);

/** Torso clothing by faction. Tagalog: gold baldric and belt. Pintado: tattooed bare chest, red waist cloth.
 *  Moro: wide gold-edged waist sash over the robe. Cordillera: bead belt in bone over the bare torso. */
function garment({ sw, hip, shY, hipY, skirt }) {
  const st = style();
  if (st === 'tagalog') return dl([[-sw * 0.75, shY + 2], [hip * 0.8, hipY - 3]], 3.4, 'trim') + dp([[-hip - 1, hipY - 5], [hip + 1, hipY - 5], [hip + 1, hipY - 1], [-hip - 1, hipY - 1]], 'trim') + dc(1, hipY - 3, 1.6, 'cloth');
  if (st === 'pintado') return chestTattoo(sw, shY, hipY) + dp([[-hip - 1, hipY - 5], [hip + 1, hipY - 5], [hip + 2, hipY - 1], [-hip - 1, hipY - 1]], 'head') + dp([[hip - 2, hipY - 3], [hip + 5, hipY + 6], [hip + 1, hipY + 7]], 'head');
  if (st === 'moro') { const y = skirt ? skirt[0][1] : hipY; const w = skirt ? Math.abs(skirt[0][0]) + 1 : hip + 1; return dp([[-w, y - 3], [w, y - 3], [w + 0.5, y + 4], [-w - 0.5, y + 4]], 'cape') + dl([[-w, y - 3], [w, y - 3]], 1.3, 'trim') + dl([[-w - 0.5, y + 4], [w + 0.5, y + 4]], 1.3, 'trim') + dl([[w - 1, y + 3], [w + 3, y + 10]], 2, 'cape'); }
  if (st === 'cordillera') return [-0.8, -0.4, 0, 0.4, 0.8].map((t, i) => dc(t * (hip + 1), hipY - 3, 1.5, i % 2 ? 'cloth' : 'trim')).join('');
  return '';
}
/** Robes and skirts: Moro long robe with a gold front opening, hem band and back shading; others a hem band; Cordillera woven. */
function robeDeco(sk) {
  if (!PAL) return '';
  const st = style(), n = sk.length, top = sk[0][1], bl = sk[n - 1], br = sk[n - 2] ?? sk[2];
  if (n > 4) return ''; // the Pintado shaman's grass skirt stays plain
  const hem = (h) => dp([bl, br, lerp(br, sk[1], h), lerp(bl, sk[0], h)], 'trim');
  if (st === 'moro') return dp([sk[0], [0, top], [bl[0] * 0.25, bl[1]], bl], 'ink', 0.22) + hem(0.07) + dl([[2, top + 2], [3.5, bl[1] - 3]], 1.5, 'trim') + dl([lerp(bl, sk[0], 0.2), lerp(br, sk[1], 0.2)], 1.2, 'trim', 0.8);
  if (st === 'cordillera') { const y0 = top, y1 = bl[1]; return weave(bl[0] * 0.8, br[0] * 0.8, [y0 + (y1 - y0) * 0.5, y0 + (y1 - y0) * 0.6, y0 + (y1 - y0) * 0.7, y0 + (y1 - y0) * 0.85]); }
  if (st === 'aswang') return '';
  return hem(0.08) + dp([sk[0], [0, top], [bl[0] * 0.3, bl[1]], bl], 'ink', 0.2);
}

const turban = (y = -91) => ell(0, y, 11, 8, 0, 'head') + poly([[-9, y], [-20, y + 8], [-10, y + 10]], 'head') + ds(`M-10,${y - 2} Q0,${y + 4} 10,${y - 5}`, 1.4, 'ink', 0.35) + ds(`M-10,${y + 3} Q0,${y + 8} 10,${y}`, 1.4, 'ink', 0.35) + dc(8, y - 2, 2.2, 'cloth') + dc(8, y - 2, 1, 'eye', 0.8);
// Kampilan: steel blade with a bright edge, gold guard and pommel, and the red tassel at the hilt.
const kampilan = (x, y) => poly([[x - 2, y + 3], [x + 3, y - 2], [x + 31, y - 30], [x + 42, y - 36], [x + 36, y - 26], [x + 8, y + 5]], 'metal') + line([[x - 4, y - 3], [x + 5, y + 5]], 3)
  + dl([[x + 6, y], [x + 32, y - 27], [x + 40, y - 34]], 1.3, 'bone', 0.85) + dl([[x - 4, y - 3], [x + 5, y + 5]], 1.8, 'trim') + dp([[x - 4, y + 3], [x - 12, y + 13], [x - 6, y + 13]], 'cape') + dc(x - 3, y + 2, 2.2, 'trim');
const bow = (x, top = -92, bottom = -38, bend = 14) => { const m = (top + bottom) / 2; return stroke(`M${x},${top} Q${x + bend},${m} ${x},${bottom}`, 3.5, 'wood') + line([[x, top], [x, bottom]], 1.4) + dl([[x, top], [x, bottom]], 0.9, 'bone', 0.75) + dl([[x + bend / 2, m - 4], [x + bend / 2, m + 4]], 3.4, 'trim') + dc(x + 0.6, top + 1, 1.6, 'trim') + dc(x + 0.6, bottom - 1, 1.6, 'trim'); };
const quiver = () => poly([[-9, -74], [-14, -74], [-19, -46], [-13, -44]], 'cloth') + poly([[-14, -74], [-12, -82], [-10, -74]]) + poly([[-11, -74], [-9, -83], [-7, -74]]) + dp([[-13.6, -75], [-12, -81], [-10.4, -75]], 'feather') + dp([[-10.6, -75], [-9, -82], [-7.4, -75]], 'feather') + dl([[-9.6, -70], [-14.6, -69]], 2, 'trim') + dl([[-12.4, -52], [-18, -51]], 2, 'trim');
// Spear: wooden shaft inside the ink outline, a bound socket and a bright midrib on the blade.
const spear = (x0, y0, x1, y1, w = 3) => line([[x0, y0], [x1, y1]], w) + poly([[x1 - 2, y1 + 6], [x1 + 6, y1 - 12], [x1 + 8, y1 + 4]], 'metal') + dl([lerp([x0, y0], [x1, y1], 0.02), lerp([x0, y0], [x1, y1], 0.97)], Math.max(1.6, BOLD(w) - 2.4), 'wood') + dl([lerp([x0, y0], [x1, y1], 0.9), lerp([x0, y0], [x1, y1], 0.96)], BOLD(w) + 0.4, 'trim') + dl([[x1 + 2, y1 + 2], [x1 + 5.5, y1 - 9]], 1.1, 'bone', 0.85);
const feathers = (n, y, spread, h) => Array.from({ length: n }, (_, i) => { const a = (-spread / 2 + (spread * i) / (n - 1)) * Math.PI / 180; const bx = Math.sin(a) * h, by = y - Math.cos(a) * h; const L = [-2 + bx * 0.1, y], R = [3 + bx * 0.1, y]; return poly([L, [bx, by], R], 'feather') + dp([lerp(L, [bx, by], 0.72), [bx, by], lerp(R, [bx, by], 0.72)], 'ink', 0.85); }).join('');
/** A planted staff or pole: wood inside the ink outline, with two bound bands. */
const staff = (x, y0, y1, w = 3.5) => line([[x, y0], [x, y1]], w) + dl([[x, y0 - 1], [x, y1 + 1]], Math.max(1.4, BOLD(w) - 2.4), 'wood') + dl([[x, y1 + 30], [x, y1 + 34]], BOLD(w) + 0.4, 'trim') + dl([[x, y1 + 8], [x, y1 + 11]], BOLD(w) + 0.4, 'trim');
const caps = { standard: 1, elite: 1, signature: 1 };


const lean = (deg, s) => (deg ? `<g transform="skewX(${-deg})">${s}</g>` : s);
// Kalasag (Tagalog): painted inner border, central rib and a gold boss.
const hex = (x, y, w, h) => { const P = [[x, y - h], [x + w, y - h * 0.55], [x + w, y + h * 0.55], [x, y + h], [x - w, y + h * 0.55], [x - w, y - h * 0.55]]; return poly(P, 'shield') + ring2(inset(P, 0.72), 1.6, 'trim') + dl([[x, y - h * 0.62], [x, y + h * 0.62]], 1.8, 'trim') + dc(x, y, Math.max(2.2, w * 0.28), 'trim') + dp([P[0], P[1], P[2], [x, y + h * 0.2]], 'eye', 0.08); };
// Cordillera shield: carved hourglass in indigo with a bone inner border and rust bands.
const hourglass = (x, y, h, w = 10) => { const P = [[x - w, y - h / 2], [x + w, y - h / 2], [x + w, y - h / 2 + 9], [x + 4, y - 4], [x + 4, y + 4], [x + w, y + h / 2 - 9], [x + w, y + h / 2], [x - w, y + h / 2], [x - w, y + h / 2 - 9], [x - 4, y + 4], [x - 4, y - 4], [x - w, y - h / 2 + 9]]; return poly(P, 'shield') + ring2(P.map(([px, py]) => [x + (px - x) * 0.78, y + (py - y) * 0.88]), 1.4, 'trim') + dl([[x - w * 0.7, y - h / 2 + 4], [x + w * 0.7, y - h / 2 + 4]], 2, 'cloth') + dl([[x - w * 0.7, y + h / 2 - 4], [x + w * 0.7, y + h / 2 - 4]], 2, 'cloth') + dl([[x, y - 3], [x, y + 3]], 1.6, 'trim'); };
// Head-axe: wooden haft with bound bands, a bright cutting edge.
const headAxe = (x, y, tx, ty, big = 1) => line([[x, y], [tx, ty]], 4.5) + poly([[tx - 2, ty + 2], [tx + 14 * big, ty - 6 * big], [tx + 16 * big, ty + 10 * big], [tx + 2, ty + 8]], 'metal') + poly([[tx - 2, ty - 1], [tx - 11 * big, ty - 3 * big], [tx - 2, ty + 5]], 'metal')
  + dl([[x, y], [tx, ty]], 2.6, 'wood') + dl([lerp([x, y], [tx, ty], 0.12), lerp([x, y], [tx, ty], 0.18)], 5.6, 'trim') + dl([lerp([x, y], [tx, ty], 0.86), lerp([x, y], [tx, ty], 0.92)], 5.6, 'trim') + dl([[tx + 13.5 * big, ty - 4.5 * big], [tx + 14.8 * big, ty + 8.5 * big]], 1.4, 'bone', 0.9);
// Straight and curved swords: steel with a bright edge, gold guard and pommel, wooden grip.
const sword = (x, y, deg, len, w = 5, curve = 0) => { const a = (deg * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx; const P = (t, o) => [x + dx * t + nx * o + nx * curve * (t / len) ** 2, y + dy * t + ny * o + ny * curve * (t / len) ** 2]; return poly([P(6, -w / 2), P(len * 0.85, -w / 2 * 0.9), P(len, 0), P(len * 0.85, w / 2 * 0.6), P(6, w / 2)], 'metal') + line([P(6, -7), P(6, 7)], 3.5) + line([P(-8, 0), P(6, 0)], 4.5)
  + dl([9, len * 0.3, len * 0.55, len * 0.82].map((t) => P(t, -w * 0.26)), 1.2, 'bone', 0.85) + dl([P(-6, 0), P(4, 0)], 2.4, 'wood') + dl([P(6, -6.5), P(6, 6.5)], 1.8, 'trim') + dc(...P(-9, 0), 2.3, 'trim'); };
// Kris: wavy blade with a bright spine, gold hilt and guard.
const kris = (x, y) => { const a = (-62 * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, L = 38, up = [], dn = [], mid = []; for (let i = 0; i <= 9; i++) { const t = 6 + (L * i) / 9, wv = Math.sin(i * 1.1) * 2.4, wd = 3.4 * (1 - i / 10); up.push([x + dx * t + nx * (wv + wd), y + dy * t + ny * (wv + wd)]); dn.unshift([x + dx * t + nx * (wv - wd), y + dy * t + ny * (wv - wd)]); if (i < 9) mid.push([x + dx * t + nx * wv, y + dy * t + ny * wv]); } return poly([...up, ...dn], 'metal') + line([[x + nx * -6, y + ny * -6 + 6 * dy], [x + nx * 6, y + ny * 6 + 6 * dy]], 3.5) + line([[x - dx * 8, y - dy * 8], [x + dx * 6, y + dy * 6]], 4.5)
  + dl(mid, 1.1, 'bone', 0.8) + dl([[x + nx * -5, y + ny * -5 + 6 * dy], [x + nx * 5, y + ny * 5 + 6 * dy]], 1.8, 'trim') + dl([[x - dx * 7, y - dy * 7], [x + dx * 5, y + dy * 5]], 2.6, 'trim') + dc(x - dx * 9 - 1.5, y - dy * 9, 2.4, 'trim'); };
const longHair = (y = -88) => poly([[-5, y - 9], [-12, y - 7], [-26, y + 6], [-34, y + 26], [-22, y + 18], [-14, y + 22], [-12, y + 8], [-4, y + 2]], 'hair');
const topknot = (y = -92) => circ(-1, y - 9, 5.5) + line([[-6, y - 3], [4, y - 3]], 2.4) + dl([[-5, y - 3], [3, y - 3]], 1.6, 'head');
const headband = (y = -88) => line([[-9, y - 3], [9, y - 3]], 3, 'head') + poly([[-8, y - 3], [-18, y + 4], [-13, y + 8]], 'head') + poly([[-8, y - 3], [-20, y - 2], [-17, y + 3]], 'head') + dl([[-8, y - 3], [8, y - 3]], 1, 'trim', 0.9);
// Gold armband with a dark groove, worn by Pintado warriors.
const armband = (x, y) => ell(x, y, 4, 6, 0, 'trim') + dl([[x - 3.6, y], [x + 3.6, y]], 1, 'ink', 0.5);
const beadCollar = (y = -70, w = 14) => poly([[-w, y], [w, y], [w - 3, y + 8], [0, y + 14], [-w + 3, y + 8]], 'trim') + [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((t, i) => dc(t * (w - 3), y + 7 + (1 - Math.abs(t)) * 4, 1.5, i % 2 ? 'cloth' : 'ink')).join('');
// Barong: broad leaf blade with a bright edge and a gold-wrapped hilt.
const barong = (x, y, k = 1) => poly([[x - 2, y + 3], [x + 4, y - 2], [x + 20 * k, y - 8 * k], [x + 36 * k, y - 34 * k], [x + 30 * k, y - 38 * k], [x + 12 * k, y - 26 * k], [x + 2, y + 6]], 'metal') + line([[x - 4, y], [x + 4, y + 7]], 3)
  + dl([[x + 6, y - 2], [x + 20 * k, y - 10 * k], [x + 33 * k, y - 33 * k]], 1.3, 'bone', 0.85) + dl([[x - 4, y], [x + 4, y + 7]], 1.8, 'trim') + dc(x - 5, y + 5, 2.2, 'trim');
// Pintado shoulder plate: a lacquered plate with a gold edge and two rivets.
const plate = (sw) => poly([[-sw - 8, -72], [-1, -78], [4, -64], [-sw - 2, -58]], 'cloth') + dl([[-sw - 2, -58], [4, -64]], 1.6, 'trim') + dl([[-sw - 8, -72], [-1, -78]], 1.2, 'eye', 0.35) + dc(-sw * 0.5 - 3, -70, 1.4, 'trim') + dc(-sw * 0.5 + 1, -66, 1.4, 'trim');
// Tagalog tunic: gold hem band, gold placket, folds shaded.
const tunic = (w = 15, y = -26) => poly([[-9, -52], [9, -52], [w, y], [-w, y]], 'cloth') + dp([[2, -52], [9, -52], [w, y], [w * 0.3, y]], 'ink', 0.2) + dp([[-w, y], [w, y], [w - 0.8, y - 3.6], [-w + 0.8, y - 3.6]], 'trim') + dl([[0, -51], [0, y - 3.6]], 1.5, 'trim', 0.9) + [-0.6, 0, 0.6].map((t) => dc(t * (w - 3), y - 1.8, 0.9, 'cloth')).join('');
// Putong (Tagalog headcloth): gold band and a shaded fold.
const putong = (y = -90) => ell(0, y, 9.5, 6.5, 0, 'head') + poly([[-8, y - 1], [-20, y + 5], [-16, y + 11], [-6, y + 4]], 'head') + dl([[-9, y + 2], [9, y + 1]], 1.8, 'trim') + ds(`M-7,${y - 3} Q0,${y - 7} 7,${y - 3}`, 1.2, 'ink', 0.3);
// Bahag (loincloth): Pintado red with a gold border; Cordillera woven stripes.
const loin = (y = -36) => poly([[-8, -46], [9, -46], [8, y], [0, y + 6], [-8, y]], 'cloth')
  + (style() === 'cordillera' ? weave(-7, 8, [-42, -39.5, -37, y + 1]) : dl([[-8, y], [0, y + 6], [8, y]], 1.6, 'trim') + dl([[0, -46], [0, y + 5]], 1.2, 'head', 0.9));
/** Moro round shield: gold ring, boss and a crescent. */
const roundShield = (x, y, r) => ell(x, y, r, r, 0, 'shield') + (PAL ? `<circle cx="${x}" cy="${y}" r="${r2(r * 0.74)}" fill="none" stroke="${col('trim')}" stroke-width="1.5"/>` : '') + dc(x, y, Math.max(2.2, r * 0.18), 'trim') + ds(`M${x - r * 0.42},${y - r * 0.38} a${r * 0.36},${r * 0.36} 0 1,0 ${r * 0.24},${r * 0.5} a${r * 0.28},${r * 0.28} 0 1,1 ${-r * 0.24},${-r * 0.5}`, 1.2, 'trim');
const flag = (kind, y0 = -150) => {
  const pole = line([[-28, -4], [-28, y0]], 3.5) + dl([[-28, -5], [-28, y0 + 1]], 1.8, 'wood') + dc(-28, y0 - 2, 2.6, 'trim');
  const f = { tagalog: poly([[-28, y0], [-6, y0 + 2], [-12, y0 + 11], [-6, y0 + 22], [-28, y0 + 22]], 'banner'), pintado: poly([[-28, y0], [-14, y0 - 6], [-18, y0 + 8], [-10, y0 + 16], [-20, y0 + 18], [-14, y0 + 30], [-28, y0 + 22]], 'banner'), moro: poly([[-28, y0], [-8, y0 + 6], [-28, y0 + 24]], 'banner') + path(`M-34,${y0 - 6} a9,9 0 1,0 9,9 a7,7 0 1,1 -9,-9`, 'trim'), cordillera: poly([[-28, y0], [-8, y0], [-14, y0 + 8], [-8, y0 + 16], [-14, y0 + 24], [-8, y0 + 32], [-28, y0 + 32]], 'banner'), aswang: poly([[-28, y0], [-10, y0 + 4], [-14, y0 + 14], [-6, y0 + 24], [-18, y0 + 24], [-14, y0 + 36], [-24, y0 + 28], [-28, y0 + 34]], 'banner') }[kind];
  return pole + f + (PAL ? f.replace(/fill="[^"]+"/g, `fill="none" stroke="${col('trim')}" stroke-width="1.3" stroke-opacity="0.85"`) : '');
};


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
export const FIGURES = {
  // ---------- TAGALOG: upright, balanced, symmetric, geometric
  tagalog_warrior: () => body({ front: [[14, -60], [22, -58]], back: [[-10, -58], [-4, -54]] }) + tunic() + putong() + hex(-17, -52, 9, 24) + F(kampilan(22, -58)),
  tagalog_bowman: () => body({ front: [[18, -78], [26, -68]], back: [[-12, -66], [-8, -52]] }) + tunic(13, -30) + poly([[-17, -90], [0, -108], [17, -90]], 'head') + ell(0, -90, 18, 3, 0, 'head') + F(bow(27)) + quiver(),
  tagalog_spearman: () => body({ front: [[14, -56], [24, -62]], back: [[-10, -60], [-4, -52]] }) + tunic() + F(spear(8, -36, 54, -112)) + hex(-18, -58, 9, 26) + putong(),
  tagalog_champion: () => body({ sw: 14, hip: 9, head: 9, front: [[18, -60], [28, -62]], back: [[-18, -56], [-12, -46]] }) + tunic(20, -22) + poly([[-11, -92], [-16, -112], [-5, -106], [0, -120], [6, -106], [16, -112], [11, -92]], 'trim') + poly([[-16, -76], [-1, -80], [-2, -68], [-18, -66]], 'trim') + poly([[-12, -70], [-42, -26], [-28, -4], [-10, -38]], 'cape') + hex(-22, -52, 12, 30) + F(kampilan(28, -62)),
  tagalog_conjurer: () => body({ front: [[16, -62], [24, -66]], skirt: [[-11, -56], [11, -56], [17, -4], [-17, -4]], bareLegs: false }) + poly([[-11, -86], [0, -106], [11, -86], [0, -76]], 'trim') + F(staff(24, -4, -100) + ring(24, -108, 8, 3, 'trim') + poly([[24, -118], [27, -124], [21, -124]], 'trim') + poly([[6, -70], [26, -50], [14, -50]], 'cloth')),
  // ---------- PINTADO: forward lean, bare limbs, spiky hair, asymmetric plate (human, no tails)
  pintado_warrior: () => lean(10, body({ crouch: 4, front: [[18, -62], [34, -58]], back: [[-12, -78], [-8, -92]] }) + loin() + longHair() + headband() + plate(9) + armband(19, -62) + F(sword(32, -58, -38, 44, 8, 8))),
  pintado_marksman: () => lean(12, body({ crouch: 10, front: [[18, -72], [28, -78]], back: [[-12, -60], [-6, -52]] }) + loin(-34) + topknot() + poly([[2, -92], [14, -110], [8, -92]], 'feather') + F(bow(30, -100, -44, 18)) + armband(20, -74) + poly([[-8, -52], [-14, -52], [-17, -34], [-11, -32]])),
  // Readability fix (director, item 2): thicker spear shaft and a broader leaf blade, the ponytail and headcloth knots as solid shapes.
  pintado_spearman: () => lean(8, body({ crouch: 6, front: [[16, -54], [26, -60]], back: [[-8, -66], [6, -64]] }) + loin() + poly([[-8, -90], [-17, -80], [-8, -74]], 'head') + ell(0, -91, 10, 5.5, 0, 'head') + poly([[7, -93], [20, -102], [17, -86]], 'head') + poly([[-7, -90], [-21, -64], [-13, -61], [-2, -84]], 'hair') + F(line([[2, -20], [54, -84]], 4.6) + dl([[3, -21], [53, -83]], 3, 'wood') + dl([[48, -76], [52, -81]], 6.2, 'trim') + poly([[49, -80], [56, -102], [64, -82], [57, -76]], 'metal') + dl([[56, -80], [57, -97]], 1.2, 'bone', 0.85) + dp([[46, -72], [40, -62], [45, -74]], 'head')) + ell(8, -46, 8, 8) + armband(18, -56)),
  pintado_berserker: () => lean(12, body({ sw: 15, hip: 10, head: 9, crouch: 8, front: [[18, -64], [24, -80]], back: [[-6, -66], [10, -82]] }) + poly([[-12, -90], [-18, -104], [-10, -98], [-12, -114], [-4, -102], [2, -116], [6, -102], [14, -112], [12, -90]]) + plate(15) + loin(-30) + F(headAxe(4, -62, 34, -114, 1.5)) + line([[-26, -50], [-30, -118]], 3) + circ(-30, -120, 6, 'bone') + circ(-30, -106, 4.5, 'bone') + circ(-26, -92, 4, 'bone')),
  pintado_shaman: () => lean(6, body({ front: [[16, -64], [26, -72]], skirt: [[-9, -50], [9, -50], [14, -20], [8, -26], [4, -16], [-2, -26], [-8, -14], [-14, -22]] }) + feathers(8, -92, 150, 26) + F(staff(26, -4, -104) + poly([[24, -104], [26, -120], [28, -104]]) + poly([[24, -92], [21, -72], [26, -76]], 'feather') + circ(26, -66, 3.5, 'trim') + circ(22, -56, 3, 'trim')) + plate(9)),
  // ---------- MORO: slender, layered long robes, turbans, curved blades, round bossed shields
  moro_infantry: () => body({ sw: 8, front: [[16, -60], [24, -62]], bareLegs: false, skirt: [[-8, -56], [8, -56], [14, -6], [-14, -6]] }) + poly([[-10, -72], [10, -72], [20, -60], [-4, -52]], 'cape') + turban() + F(kris(24, -62)) + roundShield(8, -52, 12) + poly([[17, -52], [26, -52], [17, -48]]),
  moro_ranger: () => body({ sw: 8, front: [[18, -78], [26, -68]], back: [[-12, -66], [-8, -52]], bareLegs: false, skirt: [[-8, -56], [8, -56], [13, -4], [-13, -4]] }) + poly([[-8, -76], [-24, -50], [-14, -30], [-6, -56]], 'cape') + turban() + F(stroke('M27,-98 Q38,-84 29,-72 Q38,-58 27,-42', 3.5, 'wood') + line([[27, -98], [27, -42]], 1.4) + dl([[27, -98], [27, -42]], 0.9, 'bone', 0.75) + dl([[30, -76], [30, -68]], 3.4, 'trim') + dc(27.6, -97, 1.6, 'trim') + dc(27.6, -43, 1.6, 'trim')) + quiver(),
  moro_spearguard: () => body({ sw: 8, front: [[14, -56], [22, -60]], bareLegs: false, skirt: [[-8, -56], [8, -56], [14, -4], [-14, -4]] }) + turban() + F(spear(6, -30, 42, -126) + poly([[34, -120], [52, -126], [44, -112]], 'banner')) + roundShield(14, -54, 20) + circ(14, -54, 4, 'trim'),
  moro_executioner: () => body({ sw: 13, hip: 9, head: 9, front: [[18, -62], [26, -70]], back: [[-12, -62], [14, -66]], bareLegs: false, skirt: [[-11, -56], [11, -56], [18, -4], [-18, -4]] }) + poly([[-10, -90], [0, -120], [10, -90]], 'metal') + poly([[-12, -90], [-18, -74], [-8, -76]], 'cape') + poly([[-12, -74], [4, -78], [14, -66], [-14, -56]], 'trim') + F(sword(24, -68, -58, 66, 15, -10)),
  moro_mystic: () => body({ sw: 8, front: [[16, -62], [24, -66]], skirt: [[-10, -56], [10, -56], [17, -2], [-17, -2]], bareLegs: false }) + poly([[-8, -90], [0, -120], [8, -90]], 'head') + ell(0, -90, 10, 4, 0, 'head') + path('M0,-136 a9,9 0 1,0 9,9 a7,7 0 1,1 -9,-9', 'trim') + F(staff(24, -4, -104) + path('M24,-126 a9,9 0 1,0 9,9 a7,7 0 1,1 -9,-9', 'trim') + poly([[8, -70], [30, -56], [28, -42], [6, -52]], 'trim')) + poly([[-8, -20], [-26, -4], [-14, -4]], 'cape'),
  // ---------- CORDILLERA: stocky, wide, short-legged, hourglass shields, head-axes
  bontoc_warrior: () => body({ sw: 12, hip: 9, head: 8, crouch: 9, legW: 10, front: [[16, -56], [26, -66]], back: [[-12, -54], [-10, -46]] }) + loin(-26) + poly([[-9, -88], [9, -88], [8, -97], [-8, -97]], 'head') + poly([[-1, -97], [1, -108], [4, -97]], 'feather') + F(headAxe(24, -52, 38, -90, 1.05)) + hourglass(-20, -46, 52, 10),
  kalinga_sharpshooter: () => body({ sw: 11, hip: 9, head: 8, crouch: 12, legW: 10, front: [[18, -72], [28, -66]], back: [[-12, -60], [-8, -50]] }) + loin(-24) + feathers(7, -86, 110, 28) + F(bow(30, -92, -34, 16)) + quiver() + hourglass(-24, -56, 40, 8),
  ifugao_pikeman: () => body({ sw: 12, hip: 9, head: 8, crouch: 8, legW: 10, front: [[12, -54], [22, -60]], back: [[-12, -54], [-8, -46]] }) + loin(-26) + poly([[-8, -86], [8, -86], [10, -96], [0, -102], [-10, -96]], 'head') + F(spear(6, -16, 36, -146, 3.5)) + hourglass(-22, -52, 56, 11),
  ifugao_aristocrat: () => body({ sw: 15, hip: 10, head: 9, front: [[18, -62], [26, -72]], back: [[-16, -58], [-10, -48]] }) + poly([[-12, -50], [12, -50], [16, -14], [-16, -14]], 'cloth') + weave(-13, 13, [-44, -40, -36, -26, -22, -18]) + beadCollar(-74, 18) + poly([[2, -98], [12, -108], [34, -106], [42, -96], [30, -98], [16, -94], [4, -92]], 'trim') + feathers(5, -96, 80, 18) + F(staff(26, -6, -112, 4) + path('M26,-112 Q44,-112 40,-92 Q36,-100 26,-98 Z', 'trim')) + ell(-20, -52, 7, 7, 0, 'trim'),
  ibaloi_healer: () => body({ sw: 12, hip: 9, head: 8, crouch: 6, legW: 10, front: [[14, -62], [22, -56]], skirt: [[-11, -54], [11, -54], [14, -16], [-14, -16]] }) + poly([[-18, -86], [0, -100], [18, -86], [8, -84], [-8, -84]], 'head') + poly([[-14, -78], [-30, -76], [-34, -44], [-14, -44]], 'cloth') + weave(-32, -15, [-70, -66, -62, -52, -48]) + F(staff(22, -4, -96) + ell(22, -40, 7, 7, 0, 'wood') + ell(22, -66, 6, 8, 0, 'trim')),
  // ---------- ASWANG: see ASWANG below (redesigned as monsters, Session 23)
  // ---------- COMMANDERS: one per faction, each carries a war standard (the shared commander marker), larger than any standard unit
  commander_tagalog: () => body({ sw: 12, hip: 8, front: [[18, -66], [26, -78]], back: [[-16, -56], [-10, -46]] }) + tunic(18, -22) + poly([[-9, -90], [0, -104], [9, -90]], 'trim') + path('M-3,-98 C-6,-126 14,-130 22,-112 C12,-114 4,-110 4,-98 Z', 'cape') + poly([[-12, -74], [-40, -22], [-26, -4], [-8, -40]], 'cape') + hex(-24, -52, 10, 28) + F(line([[26, -78], [58, -122]], 5) + dl([[27, -79], [57, -120]], 3.4, 'wood') + dl([[54, -116], [57, -120]], 6.4, 'trim') + poly([[54, -116], [72, -138], [64, -112]], 'metal') + dl([[59, -117], [69, -133]], 1.2, 'bone', 0.85) + dp([[52, -112], [44, -104], [50, -118]], 'cape')) + flag('tagalog'),
  commander_pintado: () => lean(8, body({ sw: 14, hip: 10, crouch: 4, front: [[18, -66], [30, -84]], back: [[-12, -70], [-4, -90]] }) + loin(-30) + longHair(-90) + headband(-90) + plate(14) + beadCollar(-72, 16) + armband(20, -70) + armband(-14, -76) + F(sword(30, -84, -52, 52, 9, 8))) + flag('pintado'),
  commander_moro: () => body({ sw: 10, hip: 7, front: [[18, -66], [26, -78]], back: [[-14, -58], [-8, -48]], bareLegs: false, skirt: [[-9, -56], [9, -56], [18, -4], [-18, -4]] }) + poly([[-12, -76], [-34, -40], [-30, -16], [-10, -50]], 'cape') + ell(0, -93, 12, 9, 0, 'head') + poly([[-6, -100], [0, -118], [6, -100]], 'trim') + poly([[-9, -94], [-20, -84], [-12, -86]], 'head') + F(barong(26, -78, 1.3)) + flag('moro'),
  commander_cordillera: () => body({ sw: 13, hip: 9, head: 9, front: [[18, -64], [28, -74]], back: [[-14, -56], [-10, -46]] }) + poly([[-10, -76], [14, -78], [18, -28], [-20, -24]], 'cape') + weave(-16, 15, [-58, -54, -50, -38, -34, -30]) + beadCollar(-76, 15) + poly([[-8, -92], [8, -92], [10, -100], [-10, -100]], 'head') + feathers(5, -100, 70, 30) + F(staff(30, -4, -126, 4) + circ(30, -130, 6) + circ(30, -112, 5) + circ(30, -96, 5)) + flag('cordillera'),
};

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
    + F(taper([[6, -77], [17, -69], [25, -77]], 5, 3.6) + claw([25, -77], [29, -84], [34, -86], 3.2, 'ink') + claw([25, -76], [31, -80], [35, -78], 3.2, 'ink')
      + taper(bez([11, -83], [30, -78], [46, -64], [72, -40]), 4.2, 3, 'trim')),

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
FIGURES.commander = FIGURES.commander_tagalog;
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
  tagalog: { ...BASE, style: 'tagalog', cloth: '#773E3B', cape: '#8F3B36', trim: '#B79A5B', head: '#773E3B', shield: '#773E3B', banner: '#773E3B', feather: '#B79A5B', rim: '#B79A5B' },
  pintado: { ...BASE, style: 'pintado', tattoo: '#D9803F', cloth: '#B8602E', cape: '#773E3B', trim: '#B79A5B', head: '#A83A32', shield: '#7A3B2A', banner: '#B8602E', feather: '#B79A5B', rim: '#D9803F' },
  moro: { ...BASE, style: 'moro', cloth: '#526B51', cape: '#3F5A47', trim: '#B79A5B', head: '#B79A5B', shield: '#526B51', banner: '#526B51', feather: '#B79A5B', rim: '#8FB596' },
  cordillera: { ...BASE, style: 'cordillera', cloth: '#9A5A34', cape: '#9A5A34', trim: '#C5BBA7', head: '#6B4A2E', shield: '#3F5F86', banner: '#9A5A34', feather: '#C5BBA7', rim: '#6F95BF' },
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
