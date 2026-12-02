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
  // ---------- ASWANG: distorted, hunched, asymmetric, non-human
  corrupted_soul: () => lean(14, rig([8, -68], [-12, -64], -42) + poly([[-14, -68], [8, -74], [14, -44], [-8, -38]]) + leg([[-4, -42], [-14, -24], [-6, -2]], 8, -1) + leg([[6, -42], [18, -20], [8, -12], [26, -2]], 7, 1) + foot(-1, poly([[-14, -2], [-4, -2], [-8, -6]])) + circ(18, -78, 9) + poly([[14, -74], [26, -70], [22, -62], [12, -66]]) + glowEye(22, -80) + dl([[-8, -62], [6, -66]], 1.3, 'bone', 0.5) + dl([[-7, -56], [8, -60]], 1.3, 'bone', 0.5) + dl([[-6, -50], [9, -53]], 1.3, 'bone', 0.5) + F(line([[8, -68], [30, -62], [50, -50]], 5.5) + line([[50, -50], [56, -42]], 2.2) + line([[50, -50], [57, -52]], 2.2) + dl([[50, -50], [56, -42]], 1.4, 'bone') + dl([[50, -50], [57, -52]], 1.4, 'bone')) + B(line([[-12, -64], [-20, -36], [-16, -10]], 7)) + poly([[-14, -72], [-24, -84], [-18, -66]]) + poly([[-8, -74], [-12, -92], [-3, -76]]) + poly([[-10, -52], [-30, -36], [-18, -34], [-10, -42]])),
  manananggal: () => rig([6, -76], [-6, -76], -56) + poly([[-7, -78], [7, -78], [5, -56], [-5, -56]]) + circ(2, -88, 8) + glowEye(6, -89) + wing(path('M-4,-74 C-34,-96 -62,-116 -78,-94 C-66,-96 -62,-86 -56,-92 C-52,-80 -44,-82 -38,-78 C-34,-66 -22,-66 -10,-60 Z', 'wing') + ds('M-6,-72 L-56,-92 M-8,-68 L-40,-78 M-8,-64 L-24,-66', 1.2, 'ink', 0.45)) + wing(path('M5,-74 C30,-98 58,-122 78,-100 C66,-100 62,-90 56,-96 C52,-84 44,-86 38,-80 C34,-68 22,-68 10,-62 Z', 'wing') + ds('M7,-72 L56,-96 M9,-68 L40,-80 M10,-64 L24,-68', 1.2, 'ink', 0.45)) + stroke('M-2,-56 q-4,12 2,22 q8,10 -2,22 q-6,10 2,18', 3) + ds('M-2,-56 q-4,12 2,22 q8,10 -2,22 q-6,10 2,18', 1.4, 'trim', 0.85) + stroke('M-6,-92 Q-30,-90 -44,-70', 3) + F(stroke('M10,-84 Q32,-72 50,-56 T82,-30', 3)),
  tikbalang: () => rig([10, -68], [-10, -68], -44) + poly([[-13, -72], [13, -72], [8, -44], [-8, -44]]) + leg([[-5, -44], [-14, -26], [-6, -12], [-8, -2]], 9, -1) + leg([[5, -44], [14, -26], [6, -12], [8, -2]], 9, 1) + foot(-1, poly([[-13, 0], [-5, 0], [-9, -4]])) + foot(1, poly([[5, 0], [13, 0], [9, -4]])) + B(line([[-10, -68], [-20, -56], [-14, -44]], 8)) + poly([[-4, -70], [6, -70], [12, -92], [2, -94]]) + poly([[6, -102], [14, -106], [36, -88], [36, -81], [26, -78], [10, -86]]) + glowEye(22, -96) + dl([[30, -84], [35, -84]], 1.2, 'bone', 0.6) + poly([[8, -104], [10, -118], [15, -105]]) + poly([[14, -105], [19, -117], [21, -102]]) + poly([[3, -102], [-5, -110], [-3, -98], [-12, -100], [-6, -88], [-14, -84], [-4, -74], [2, -80]]) + F(line([[10, -68], [22, -62], [30, -64]], 8) + line([[14, -2], [30, -66], [62, -142]], 7) + dl([[15, -5], [30, -66], [60, -138]], 3.4, 'wood') + dl([[56, -132], [60, -128]], 6, 'trim') + poly([[54, -140], [66, -160], [70, -132]], 'metal') + dl([[61, -141], [66, -155]], 1.2, 'bone', 0.85)),
  // Kapre: a huge knotted war club (director, item 3: the master image's club), the glowing cigar kept.
  kapre: () => rig([22, -72], [-22, -72], -44) + poly([[-24, -76], [24, -76], [14, -44], [-14, -44]]) + leg([[-8, -44], [-12, -20], [-12, -2]], 17, -1) + leg([[8, -44], [12, -20], [14, -2]], 17, 1) + foot(-1, ell(-12, -1, 10, 3.5)) + foot(1, ell(15, -1, 10, 3.5)) + B(line([[-22, -72], [-30, -56], [-24, -44]], 13)) + poly([[-3, -84], [7, -84], [7, -76], [-3, -76]]) + circ(3, -92, 8) + poly([[6, -88], [18, -84], [17, -70], [10, -62], [5, -72]]) + glowEye(8, -94, 1.6) + ds('M-18,-70 l4,10 M-10,-72 l3,12 M10,-72 l-2,10 M18,-70 l-4,9 M-6,-60 l2,10 M6,-60 l-1,10', 1.6, 'cape', 0.7) + line([[10, -92], [22, -94]], 2.6) + `<circle cx="24" cy="-94" r="2.6" fill="#ff9a3c"/>` + F(line([[22, -72], [34, -62], [36, -52]], 13) + poly([[29, -38], [39, -46], [52, -82], [64, -104], [76, -118], [78, -134], [70, -146], [57, -146], [49, -134], [46, -112], [40, -84]], 'wood') + ds('M40,-58 Q50,-90 60,-110 M46,-60 Q58,-96 70,-120 M56,-128 Q64,-134 72,-130', 1.3, 'ink', 0.45) + dl([[33, -46], [39, -51]], 5.5, 'cape') + dl([[35, -42], [41, -47]], 1.4, 'trim') + poly([[74, -124], [88, -128], [77, -114]]) + poly([[61, -144], [62, -158], [70, -145]]) + poly([[48, -114], [37, -118], [46, -104]]) + poly([[56, -88], [66, -92], [60, -80]]) + poly([[40, -52], [46, -60], [47, -48]])),
  mangkukulam: () => rig([10, -72], [-10, -72], -40) + poly([[-11, -80], [11, -80], [19, -40], [11, -16], [4, -30], [-2, -12], [-8, -28], [-17, -14], [-19, -44]]) + path('M-10,-84 C-13,-114 7,-132 15,-112 C19,-100 19,-90 11,-80 Z') + glowEye(10, -100, 1.5) + glowEye(4, -99, 1.3) + dl([[-15, -40], [17, -40]], 1.8, 'trim', 0.8) + dc(0, -60, 2.4, 'glow', 0.7) + dc(-6, -52, 1.6, 'glow', 0.6) + dc(6, -50, 1.6, 'glow', 0.6) + poly([[-10, -108], [-22, -130], [-4, -116]]) + poly([[8, -112], [20, -134], [14, -108]]) + F(line([[10, -72], [32, -84], [40, -100]], 6) + circ(42, -108, 6, 'glow') + poly([[36, -102], [48, -102], [46, -84], [38, -84]], 'cloth') + line([[10, -58], [30, -54]], 6)) + B(line([[-10, -72], [-30, -80], [-36, -98]], 6) + circ(-38, -102, 6, 'glow')),
  // ---------- COMMANDERS: one per faction, each carries a war standard (the shared commander marker), larger than any standard unit
  commander_tagalog: () => body({ sw: 12, hip: 8, front: [[18, -66], [26, -78]], back: [[-16, -56], [-10, -46]] }) + tunic(18, -22) + poly([[-9, -90], [0, -104], [9, -90]], 'trim') + path('M-3,-98 C-6,-126 14,-130 22,-112 C12,-114 4,-110 4,-98 Z', 'cape') + poly([[-12, -74], [-40, -22], [-26, -4], [-8, -40]], 'cape') + hex(-24, -52, 10, 28) + F(line([[26, -78], [58, -122]], 5) + dl([[27, -79], [57, -120]], 3.4, 'wood') + dl([[54, -116], [57, -120]], 6.4, 'trim') + poly([[54, -116], [72, -138], [64, -112]], 'metal') + dl([[59, -117], [69, -133]], 1.2, 'bone', 0.85) + dp([[52, -112], [44, -104], [50, -118]], 'cape')) + flag('tagalog'),
  commander_pintado: () => lean(8, body({ sw: 14, hip: 10, crouch: 4, front: [[18, -66], [30, -84]], back: [[-12, -70], [-4, -90]] }) + loin(-30) + longHair(-90) + headband(-90) + plate(14) + beadCollar(-72, 16) + armband(20, -70) + armband(-14, -76) + F(sword(30, -84, -52, 52, 9, 8))) + flag('pintado'),
  commander_moro: () => body({ sw: 10, hip: 7, front: [[18, -66], [26, -78]], back: [[-14, -58], [-8, -48]], bareLegs: false, skirt: [[-9, -56], [9, -56], [18, -4], [-18, -4]] }) + poly([[-12, -76], [-34, -40], [-30, -16], [-10, -50]], 'cape') + ell(0, -93, 12, 9, 0, 'head') + poly([[-6, -100], [0, -118], [6, -100]], 'trim') + poly([[-9, -94], [-20, -84], [-12, -86]], 'head') + F(barong(26, -78, 1.3)) + flag('moro'),
  commander_cordillera: () => body({ sw: 13, hip: 9, head: 9, front: [[18, -64], [28, -74]], back: [[-14, -56], [-10, -46]] }) + poly([[-10, -76], [14, -78], [18, -28], [-20, -24]], 'cape') + weave(-16, 15, [-58, -54, -50, -38, -34, -30]) + beadCollar(-76, 15) + poly([[-8, -92], [8, -92], [10, -100], [-10, -100]], 'head') + feathers(5, -100, 70, 30) + F(staff(30, -4, -126, 4) + circ(30, -130, 6) + circ(30, -112, 5) + circ(30, -96, 5)) + flag('cordillera'),
  commander_aswang: () => lean(6, rig([8, -84], [-6, -80], -52) + poly([[-8, -88], [8, -90], [10, -54], [-6, -50]]) + leg([[-2, -52], [-10, -30], [-4, -2]], 7, -1) + leg([[6, -52], [18, -30], [10, -14], [26, -2]], 6, 1) + foot(-1, poly([[-14, -2], [-2, -2], [-8, -6]])) + circ(4, -98, 8) + glowEye(8, -99) + poly([[-6, -104], [-18, -128], [-10, -112], [-24, -134], [-8, -104]]) + poly([[8, -104], [20, -128], [14, -112], [30, -136], [14, -100]]) + poly([[-6, -88], [-34, -60], [-44, -14], [-26, -34], [-20, -8], [-8, -40]]) + dl([[-6, -86], [-32, -60], [-42, -18]], 1.4, 'trim', 0.6) + F(line([[8, -84], [30, -70], [50, -74]], 5) + line([[50, -74], [58, -66]], 2.2) + line([[50, -74], [60, -78]], 2.2)) + B(line([[-6, -80], [-18, -62], [-16, -40]], 5)) + staff(36, -4, -128) + circ(36, -134, 6, 'bone') + circ(28, -118, 5, 'bone') + circ(44, -118, 5, 'bone') + dc(34, -135, 1.3, 'ink') + dc(38, -135, 1.3, 'ink') + dc(26.5, -119, 1, 'ink') + dc(29.5, -119, 1, 'ink') + dc(42.5, -119, 1, 'ink') + dc(45.5, -119, 1, 'ink')) + flag('aswang'),
};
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
  aswang: { ...BASE, style: 'aswang', cloth: '#6B3D7A', cape: '#4B2A5A', trim: '#C04FB5', head: '#6B3D7A', shield: '#4B2A5A', banner: '#4B2A5A', feather: '#C5BBA7', glow: '#C04FB5', wing: '#6B2340', rim: '#B070C8' },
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
