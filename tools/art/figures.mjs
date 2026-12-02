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
/** Glowing eyes for the Aswang. */
const glowEye = (x, y, r = 1.8) => dc(x, y, r + 1.2, 'glow', 0.35) + dc(x, y, r, 'glow');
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
/** A row of fangs along a jaw line (colour layer; `dir` 1 points them down, -1 up). */
const fangs = (p, q, n, len, dir = 1) => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, w = Math.abs(q[0] - p[0]) / n / 2; return dp([[x - w, y], [x + w, y], [x, y + len * dir * (i % 2 ? 0.7 : 1)]], 'bone'); }).join('');
/** A ragged hem: points from (x0, y) to (x1, y) with tatters hanging down to `depth` (deterministic). */
const tatters = (x0, x1, y, depth, n) => Array.from({ length: n * 2 + 1 }, (_, i) => { const t = i / (n * 2), x = x0 + (x1 - x0) * t; return [r2(x), r2(i % 2 ? y + depth * (0.6 + 0.4 * Math.abs(Math.sin(i * 1.9))) : y + depth * 0.15)]; });
/** A posed leg drawn as tapering sinew (thigh thick, shin thin). */
const legT = (a, w0, w1, side) => taper(legPts(a, side), w0, w1);
/** Shading and sinew (colour layer only): soft ink shade, light muscle lines. */
const shade = (a, op = 0.3) => dp(a, 'ink', op);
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
 * ASWANG (Session 23, director: "scarier, detailed, expertly designed; they are monsters and should look ruthless").
 * Silhouette language: hunched predators, sinew and bone, hooked claws, fangs, spines, tattered edges, glowing eyes.
 * Each keeps its folklore read: Corrupted Soul a starved ghoul; Manananggal a severed winged torso trailing entrails with a
 * proboscis tongue; Tikbalang a gaunt horse-headed giant on hooves; Kapre a shaggy tree giant with a cigar and a war club;
 * Mangkukulam a floating skull-faced witch with four arms, a pinned doll and orbiting skulls; the Aswang Commander an antlered
 * skull lord in a tattered cloak with bone pauldrons.
 */
const ASWANG = {
  corrupted_soul: () => lean(6, rig([8, -62], [-2, -64], -40)
    // far limbs first
    + B(taper([[-2, -64], [-10, -48], [-2, -34]], 7, 4) + claw([-2, -34], [4, -30], [8, -23], 3.6, 'ink') + claw([-3, -33], [0, -27], [1, -20], 3.4, 'ink'))
    + legT([[-6, -40], [-3, -24], [-13, -11], [-7, -1]], 9, 5, -1) + foot(-1, poly([[-12, 0], [-1, 0], [-3, -4], [-10, -4]]) + claw([-2, -1], [2, -2], [4, 0], 2.6, 'ink'))
    // hunched starved torso with a spine ridge
    + path('M-10,-38 C-20,-50 -17,-68 -4,-76 C8,-82 20,-74 19,-62 C17,-53 12,-45 8,-38 Z')
    + fur(bez([-15, -44], [-22, -62], [-8, -82], [10, -80], 7), 6, 1, 'ink', 0.2)
    + poly([[-11, -45], [9, -44], [10, -37], [7, -33], [4, -38], [1, -30], [-3, -37], [-6, -31], [-9, -38]], 'cloth')
    + shade([[-10, -38], [-18, -52], [-14, -66], [-6, -62], [-4, -44]], 0.35)
    + [-66, -60, -54].map((y, i) => dl([[-6 + i, y], [4 + i * 2, y - 2], [12 - i, y + 2]], 1.3, 'bone', 0.55)).join('') + dl([[-12, -48], [-10, -60], [-4, -72]], 1.4, 'bone', 0.4)
    // near leg
    + legT([[6, -40], [15, -24], [6, -11], [14, -1]], 9, 5, 1) + foot(1, poly([[9, 0], [20, 0], [18, -4], [11, -4]]) + claw([19, -1], [23, -2], [25, 0], 2.6, 'ink'))
    // head: jutting skull, open jaw, lank hair, glowing eyes
    + taper([[12, -68], [18, -68], [22, -67]], 9, 7)
    + path('M18,-76 C10,-78 0,-72 -4,-58 L1,-62 L-1,-50 L5,-58 L5,-46 L9,-57 L13,-50 L14,-63 C16,-68 20,-71 23,-73 Z', 'hair')
    + ell(27, -70, 9, 6.5, 12) + poly([[20, -65], [36, -62], [34, -55], [22, -57]])
    + fangs([21, -64.5], [34, -62], 5, 3.4, 1) + fangs([23, -57.5], [33, -56], 4, 2.6, -1) + dl([[30, -56], [31, -51]], 1.5, 'wing', 0.9)
    + glowEye(31, -72, 1.7) + dl([[24, -76], [33, -74]], 1.6, 'ink', 0.6)
    // reaching arm with long hooked claws
    + F(taper([[8, -62], [22, -53], [39, -50]], 7.5, 4.2) + sinew('M12,-60 Q20,-56 26,-54') + claw([39, -50], [48, -53], [55, -46], 4, 'ink') + claw([39, -49], [48, -46], [52, -39], 4, 'ink') + claw([38, -48], [43, -42], [45, -34], 3.6, 'ink')
      + claw([47, -51.5], [51, -50], [55, -46], 2, 'bone') + claw([47, -46], [50, -43], [52, -39], 2, 'bone')),
  ),

  manananggal: () => rig([6, -76], [-6, -76], -58)
    // far wing: scalloped membrane on finger bones, a thumb hook at the wrist
    + wing(path('M-5,-77 C-14,-90 -26,-101 -40,-105 C-56,-109 -74,-105 -90,-97 Q-81,-91 -80,-80 Q-71,-85 -65,-70 Q-55,-77 -47,-62 Q-36,-71 -27,-60 Q-17,-68 -7,-64 Z', 'wing')
      + line([[-5, -77], [-40, -105]], 3) + ['-90,-97', '-80,-80', '-65,-70', '-47,-62'].map((q) => line([[-40, -105], q.split(',').map(Number)], 2.2)).join('') + poly([[-40, -106], [-45, -117], [-35, -108]])
      + ['M-40,-105 Q-60,-96 -82,-86', 'M-40,-105 Q-52,-88 -66,-74'].map((d) => ds(d, 1, 'trim', 0.35)).join(''))
    // streaming hair behind the head
    + path('M-1,-96 C-16,-100 -34,-92 -48,-75 L-41,-77 L-48,-64 L-35,-72 L-37,-59 L-27,-69 L-25,-59 L-19,-71 C-11,-78 -6,-84 -4,-88 Z', 'hair')
    // what hangs below the severed waist: entrails and a spine
    + taper(bez([-3, -57], [-9, -44], [2, -36], [-3, -22]), 4.6, 3, 'wing') + taper(bez([1, -56], [7, -44], [-1, -36], [5, -27]), 4.2, 3, 'wing') + taper(bez([4, -57], [11, -50], [8, -44], [13, -39]), 3.8, 3, 'wing') + taper([[0, -58], [0.5, -50], [1.5, -45]], 3.4, 3, 'bone')
    + ds('M-4,-50 Q-6,-42 -1,-36', 1, 'trim', 0.6) + ds('M3,-48 Q5,-40 1,-34', 1, 'trim', 0.6)
    // emaciated torso with a ragged severed edge
    + path('M-7,-80 C-9,-71 -7,-65 -5,-59 L-3,-55 L-1,-59 L1,-54 L3,-59 L5,-55 L6,-61 C8,-67 9,-73 7,-80 Z') + [-74, -70, -66].map((y) => dl([[-5, y], [0, y + 1.5], [5, y]], 1.1, 'bone', 0.5)).join('') + dl([[-5, -59], [-1, -57], [5, -59]], 1.6, 'wing', 0.9)
    + B(taper([[-6, -77], [-15, -67], [-10, -58]], 5, 3.6) + claw([-10, -58], [-8, -52], [-4, -50], 3) + claw([-11, -58], [-12, -52], [-9, -48], 3))
    // head: gaunt face, long jaw, glowing eyes
    + circ(2, -88, 7.5) + poly([[3, -85], [13, -84], [11, -79], [4, -80]]) + fangs([5, -84.5], [12, -84], 3, 2.6) + glowEye(6, -90, 1.7) + dl([[0, -94], [7, -93]], 1.4, 'ink', 0.5)
    // near wing
    + wing(path('M6,-77 C15,-91 28,-103 42,-107 C58,-111 76,-107 92,-99 Q83,-93 82,-82 Q73,-87 67,-72 Q57,-79 49,-64 Q38,-73 29,-62 Q19,-70 9,-66 Z', 'wing')
      + line([[6, -77], [42, -107]], 3) + ['92,-99', '82,-82', '67,-72', '49,-64'].map((q) => line([[42, -107], q.split(',').map(Number)], 2.2)).join('') + poly([[42, -108], [47, -119], [37, -110]])
      + ['M42,-107 Q62,-98 84,-88', 'M42,-107 Q54,-90 68,-76'].map((d) => ds(d, 1, 'trim', 0.35)).join(''))
    // clawed arm raised to strike, and the proboscis tongue that lashes the target
    + F(taper([[6, -77], [17, -69], [25, -77]], 5, 3.6) + claw([25, -77], [29, -84], [34, -86], 3.2) + claw([25, -76], [31, -80], [35, -78], 3.2) + claw([24, -75], [29, -74], [32, -70], 3)
      + taper(bez([11, -83], [30, -78], [46, -64], [72, -40]), 4.2, 3, 'wing') + dl(bez([12, -83], [30, -78], [46, -64], [70, -42]), 1, 'trim', 0.7)),

  tikbalang: () => rig([10, -70], [-8, -72], -46)
    // wild tail and the far limbs
    + path('M-8,-50 C-20,-54 -31,-46 -36,-30 L-29,-35 L-32,-20 L-23,-31 L-22,-20 L-17,-35 C-13,-42 -9,-45 -6,-47 Z', 'hair')
    + legT([[-4, -46], [3, -30], [-10, -14], [-6, -2]], 10, 6, -1) + foot(-1, poly([[-12, 0], [-1, 0], [-2, -6], [-10, -6]]) + dl([[-11, -3], [-2, -3]], 1.2, 'bone', 0.5))
    + B(taper([[-8, -72], [-17, -56], [-11, -43]], 7.5, 5) + claw([-11, -43], [-8, -37], [-4, -35], 3.4, 'ink') + claw([-12, -42], [-12, -36], [-9, -32], 3.4, 'ink'))
    // gaunt muscular torso with ribs
    + path('M-11,-75 C-15,-62 -10,-52 -6,-46 L8,-46 C12,-54 17,-64 15,-75 C9,-80 -5,-80 -11,-75 Z')
    + [-68, -63, -58].map((y) => dl([[-6, y], [3, y - 1], [11, y + 1]], 1.2, 'bone', 0.4)).join('') + sinew('M-6,-74 Q2,-70 12,-74') + shade([[-11, -75], [-15, -62], [-6, -46], [-2, -60]], 0.3)
    + legT([[5, -46], [15, -30], [4, -14], [9, -2]], 10, 6, 1) + foot(1, poly([[3, 0], [14, 0], [13, -6], [4, -6]]) + dl([[4, -3], [13, -3]], 1.2, 'bone', 0.5))
    // long neck, mane of spines, horse skull with an open mouth and pinned ears
    + taper(bez([1, -75], [5, -88], [12, -98]), 11, 8)
    + path('M-12,-74 C-12,-88 -4,-104 8,-110 L6,-100 C0,-92 -4,-84 -4,-74 Z', 'hair') + fur(bez([8, -110], [-4, -102], [-10, -88], [-12, -72], 7), 9, 1, 'hair', 0.5)
    + path('M6,-104 C10,-111 21,-109 29,-101 L41,-93 C45,-90 44,-84 39,-83 L31,-84 L35,-79 L28,-77 L20,-84 C14,-86 8,-92 6,-98 Z')
    + poly([[8, -104], [4, -119], [13, -107]]) + poly([[13, -107], [15, -120], [19, -105]])
    + fangs([24, -84.5], [38, -83.5], 5, 2.6) + dc(40, -89, 1.3, 'ink', 0.8) + glowEye(22, -99, 1.9) + dl([[14, -104], [27, -100]], 1.3, 'ink', 0.5) + sinew('M12,-96 Q22,-94 34,-90', 0.3)
    // the arm that carries a crude barbed spear with a skull fetish
    + F(taper([[10, -70], [22, -60], [30, -65]], 8, 5.5) + claw([30, -65], [34, -70], [33, -74], 3.4, 'ink')
      + line([[14, -2], [30, -66], [62, -142]], 6.5) + dl([[15, -5], [30, -66], [60, -138]], 3.2, 'wood')
      + poly([[55, -134], [61, -163], [70, -134], [66, -130], [63, -137], [59, -130]], 'metal') + poly([[57, -138], [50, -132], [56, -134]], 'metal') + poly([[68, -139], [75, -134], [69, -134]], 'metal') + dl([[61, -158], [63, -137]], 1.1, 'bone', 0.85)
      + dl([[55, -127], [60, -125]], 6, 'cape') + ds('M56,-124 Q50,-118 51,-110', 1.3, 'trim', 0.8) + circ(51, -106, 4.2, 'bone') + dc(49.6, -106.5, 1, 'ink') + dc(52.4, -106.5, 1, 'ink')),

  // Kapre: a shaggy tree giant, cigar glowing, the knotted war club (BV-24).
  kapre: () => rig([24, -74], [-22, -74], -44)
    + B(taper([[-22, -74], [-33, -57], [-27, -40]], 16, 12) + circ(-27, -38, 7.5) + fur(bez([-24, -78], [-36, -66], [-34, -50]), 5, 1, 'ink', 0.4) + ds('M-31,-62 l-3,6 M-29,-52 l-3,5', 1.4, 'wood', 0.55))
    + legT([[-9, -44], [-12, -22], [-12, -2]], 19, 15, -1) + foot(-1, ell(-12, -1, 11, 4) + fur([[-20, -8], [-12, -11], [-4, -8]], 4, -1, 'ink', 0.2))
    // massive hunched torso: a shaggy hump of fur over the shoulders and back
    + path('M-28,-72 C-36,-62 -30,-50 -18,-42 L17,-42 C27,-50 30,-62 26,-74 C20,-80 8,-80 2,-86 C-6,-97 -22,-93 -28,-72 Z')
    + fur(bez([2, -86], [-6, -97], [-22, -93], [-28, -72], 8), 8, -1, 'ink', 0.5) + fur(bez([-28, -72], [-36, -62], [-30, -50], [-18, -42], 6), 6, -1, 'ink', 0.4)
    + ['M-20,-80 q-4,8 -2,16', 'M-10,-86 q-3,10 0,18', 'M2,-88 q-2,10 1,18', 'M14,-84 q0,10 3,16', 'M-24,-64 q2,8 6,12', 'M20,-66 q-2,8 -6,12'].map((d) => ds(d, 1.6, 'wood', 0.55)).join('')
    + ds('M-14,-58 q8,4 14,0 q6,-4 12,2', 1.6, 'moss', 0.8) + ds('M-20,-50 q6,6 12,4', 1.4, 'moss', 0.7) + shade([[-28, -72], [-32, -58], [-18, -42], [-12, -60]], 0.3)
    + legT([[9, -44], [13, -22], [14, -2]], 19, 15, 1) + foot(1, ell(15, -1, 11, 4) + fur([[7, -8], [15, -11], [23, -8]], 4, -1, 'ink', 0.2))
    // small head sunk between the shoulders: brow ridge, shaggy beard, tusks, burning eyes, the cigar and its smoke
    + circ(13, -89, 8.5) + poly([[5, -93], [21, -95], [23, -90], [9, -89]]) + path('M7,-85 L22,-85 L24,-73 L20,-77 L18,-68 L14,-76 L10,-69 L8,-78 Z')
    + dp([[17, -84], [19, -84], [18, -79]], 'bone') + dp([[11, -84], [13, -84], [12, -80]], 'bone') + glowEye(17, -90, 1.7) + glowEye(11, -90, 1.4)
    + line([[20, -87], [31, -89]], 2.6) + `<circle cx="33" cy="-89.4" r="2.8" fill="#ff9a3c"/>` + ds('M34,-93 q4,-6 0,-11 q-4,-5 1,-11 q5,-5 2,-10', 1.6, 'eye', 0.28) + dc(33, -89.4, 5, 'glow', 0.15)
    // the club arm
    + F(taper([[24, -74], [35, -62], [37, -50]], 16, 12) + circ(37, -48, 7.5) + fur(bez([20, -82], [34, -78], [40, -64]), 5, 1, 'ink', 0.4)
      + poly([[29, -38], [39, -46], [52, -82], [64, -104], [76, -118], [78, -134], [70, -146], [57, -146], [49, -134], [46, -112], [40, -84]], 'wood') + ds('M40,-58 Q50,-90 60,-110 M46,-60 Q58,-96 70,-120 M56,-128 Q64,-134 72,-130', 1.3, 'ink', 0.45)
      + poly([[74, -124], [88, -128], [77, -114]]) + poly([[61, -144], [62, -158], [70, -145]]) + poly([[48, -114], [37, -118], [46, -104]]) + poly([[56, -88], [66, -92], [60, -80]])
      + dp([[74, -124], [88, -128], [77, -114]], 'bone', 0.5) + dp([[61, -144], [62, -158], [70, -145]], 'bone', 0.5) + dl([[33, -46], [39, -51]], 5.5, 'cape') + dl([[35, -42], [41, -47]], 1.4, 'trim')),

  mangkukulam: () => rig([10, -76], [-10, -76], -40)
    // far arms: a hex orb raised high, a claw reaching low
    + B(taper(bez([-10, -76], [-26, -84], [-34, -100]), 5, 3.4) + claw([-34, -100], [-38, -106], [-36, -112], 2.6, 'ink') + claw([-34, -100], [-32, -107], [-28, -111], 2.6, 'ink') + circ(-36, -116, 6.5, 'glow') + dc(-36, -116, 10, 'glow', 0.2) + dc(-37, -118, 2.2, 'eye', 0.7)
      + taper(bez([-8, -62], [-20, -56], [-26, -44]), 4.6, 3.2) + claw([-26, -44], [-30, -38], [-28, -33], 2.6, 'ink') + claw([-26, -44], [-24, -38], [-20, -36], 2.6, 'ink'))
    // the robe: floating, no legs, tattered tendrils trailing
    + path(`M-12,-82 C-16,-66 -20,-46 -21,-30 ${tatters(-21, 20, -30, 26, 5).map(([x, y]) => `L${x},${y}`).join(' ')} L20,-38 C18,-54 14,-70 12,-82 Z`)
    + ds('M-14,-60 Q-12,-40 -16,-26 M2,-70 Q4,-48 0,-28 M12,-62 Q14,-46 14,-32', 1.4, 'trim', 0.35) + dl([[-17, -40], [19, -40]], 1.6, 'trim', 0.7) + [-12, -4, 4, 12].map((x) => dc(x, -40, 1.3, 'glow', 0.8)).join('')
    + shade([[-12, -82], [-20, -40], [-8, -30], [-4, -70]], 0.3)
    // tall hood with a horned crest; a skull face in its shadow
    + path('M-12,-82 C-17,-102 -8,-124 9,-134 C6,-121 14,-108 16,-97 C18,-89 16,-85 12,-80 Z') + poly([[-10, -108], [-23, -131], [-4, -117]]) + poly([[8, -114], [21, -136], [14, -109]])
    + (PAL ? ell(9, -99, 6.2, 7, 0, 'bone') + ell(9, -91, 4.4, 2.8, 0, 'bone') : '') + dp([[5, -96], [13, -96], [12, -93], [6, -93]], 'ink', 0.5) + fangs([5.5, -93], [12.5, -93], 4, 2) + dc(6.4, -100, 2.1, 'ink') + dc(11.6, -100, 2.1, 'ink') + dp([[8.4, -97], [9.6, -97], [9, -95]], 'ink') + glowEye(6.4, -100, 1.2) + glowEye(11.6, -100, 1.2)
    + [-0.8, -0.4, 0, 0.4, 0.8].map((t, i) => dc(t * 9 + 1, -78 + Math.abs(t) * -3, i % 2 ? 1.4 : 1.8, 'bone', 0.9)).join('')
    // orbiting skulls
    + circ(-30, -128, 4.6, 'bone') + poly([[-33, -125], [-27, -125], [-28, -121], [-32, -121]], 'bone') + dc(-31.6, -128.5, 1.1, 'ink') + dc(-28.4, -128.5, 1.1, 'ink')
    + circ(36, -134, 4.2, 'bone') + poly([[33, -131], [39, -131], [38, -127], [34, -127]], 'bone') + dc(34.5, -134.5, 1, 'ink') + dc(37.5, -134.5, 1, 'ink')
    // near arms: a hex orb raised, and the pinned doll on its thread
    + F(taper(bez([10, -76], [28, -86], [37, -103]), 5, 3.4) + claw([37, -103], [40, -110], [38, -116], 2.6, 'ink') + claw([37, -103], [34, -110], [30, -113], 2.6, 'ink') + circ(38, -119, 6.5, 'glow') + dc(38, -119, 10, 'glow', 0.2) + dc(37, -121, 2.2, 'eye', 0.7)
      + taper(bez([8, -62], [22, -60], [30, -54]), 4.6, 3.2) + claw([30, -54], [35, -55], [37, -52], 2.4, 'ink') + dl([[34, -53], [36, -40]], 0.9, 'bone', 0.8)
      + poly([[32, -42], [40, -42], [41, -33], [39, -26], [33, -26], [31, -33]], 'cloth') + circ(36, -46, 4, 'cloth') + dl([[33, -38], [40, -30]], 0.9, 'bone') + dl([[39, -39], [33, -30]], 0.9, 'bone') + dc(35, -46.5, 0.8, 'ink') + dc(37.4, -46.5, 0.8, 'ink')),

  commander_aswang: () => rig([10, -88], [-6, -86], -52)
    // tattered cloak behind
    + path(`M-6,-92 C-20,-82 -34,-52 -42,-14 ${tatters(-42, -4, -14, 14, 4).map(([x, y]) => `L${x},${y}`).join(' ')} C-6,-52 -4,-72 0,-90 Z`, 'cape') + ds('M-10,-84 Q-24,-56 -32,-18 M-4,-80 Q-12,-50 -16,-16', 1.3, 'trim', 0.4)
    + B(taper([[-6, -86], [-15, -68], [-9, -56]], 6, 4.2) + claw([-9, -56], [-6, -50], [-2, -48], 3, 'ink') + claw([-10, -55], [-10, -49], [-7, -45], 3, 'ink'))
    + legT([[-4, -52], [1, -33], [-10, -15], [-4, -1]], 8.5, 5, -1) + foot(-1, poly([[-10, 0], [1, 0], [-1, -4], [-8, -4]]) + claw([0, -1], [4, -2], [6, 0], 2.4, 'ink'))
    // gaunt armoured torso with a skull gorget
    + path('M-9,-94 C-13,-82 -11,-63 -6,-52 L8,-52 C12,-64 15,-82 11,-94 Z') + [-82, -76, -70, -64].map((y) => dl([[-6, y], [2, y - 1], [9, y + 1]], 1.2, 'bone', 0.45)).join('')
    + poly([[-14, -92], [-20, -108], [-7, -98], [-3, -110], [3, -97], [12, -106], [15, -91]], 'bone') + dl([[-12, -92], [13, -92]], 1.4, 'ink', 0.5)
    + circ(1, -84, 3.4, 'bone') + dc(0, -84.5, 0.8, 'ink') + dc(2.2, -84.5, 0.8, 'ink')
    + legT([[6, -52], [17, -33], [6, -15], [15, -1]], 8.5, 5, 1) + foot(1, poly([[10, 0], [21, 0], [19, -4], [12, -4]]) + claw([20, -1], [24, -2], [26, 0], 2.4, 'ink'))
    // skull head with a long jaw and great branching antlers
    + circ(4, -104, 8) + poly([[5, -100], [15, -99], [13, -94], [6, -95]]) + fangs([7, -99.5], [14, -99], 3, 2.4) + glowEye(8, -106, 1.9) + dp([[5, -108], [10, -108], [10, -104], [5, -104]], 'ink', 0.35)
    + taper(bez([-1, -110], [-6, -124], [-14, -140]), 5, 2.6) + taper(bez([-5, -122], [-14, -124], [-22, -130]), 3.6, 2.4) + taper(bez([-10, -132], [-16, -138], [-18, -148]), 3.2, 2.2)
    + taper(bez([8, -111], [14, -126], [22, -142]), 5, 2.6) + taper(bez([12, -122], [22, -124], [30, -128]), 3.6, 2.4) + taper(bez([18, -134], [26, -140], [30, -150]), 3.2, 2.2)
    // long-clawed striking arm
    + F(taper([[10, -88], [26, -76], [40, -82]], 6.5, 4.2) + sinew('M14,-86 Q22,-80 30,-78') + claw([40, -82], [50, -86], [56, -78], 3.6) + claw([40, -81], [49, -79], [53, -71], 3.6) + claw([39, -80], [44, -74], [45, -66], 3.4))
    + flag('aswang'),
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
  aswang: { ...BASE, style: 'aswang', moss: '#526B51', rimlight: '#B070C8', cloth: '#6B3D7A', cape: '#4B2A5A', trim: '#C04FB5', head: '#6B3D7A', shield: '#4B2A5A', banner: '#4B2A5A', feather: '#C5BBA7', glow: '#C04FB5', wing: '#6B2340', rim: '#B070C8' },
};
/** Aswang bodies are themselves coloured (corrupted flesh, hide, bark). */
const AS_INK = { corrupted_soul: '#5B3A72', manananggal: '#2A1630', tikbalang: '#33261C', kapre: '#2A1F17', mangkukulam: '#3C2250', commander_aswang: '#2E1B3A' };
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
