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

/** A humanoid: standard (sw 9), elite (sw 13) or hulking. Options place the arms; weapons and gear are added by each unit. */
function body({ sw = 9, hip = 6, head = 8.5, hy = -84, lean = 0, crouch = 0, front = [[16, -60], [26, -64]], back = [[-14, -56], [-10, -44]], skirt = null, legW = 7, bareLegs = true } = {}) {
  const g = [];
  const hipY = -42 + crouch, shY = -70 + crouch * 0.7;
  g.push(poly([[-sw, shY], [sw, shY], [hip, hipY], [-hip, hipY]]));
  if (skirt) g.push(poly(skirt, 'cloth'));
  if (bareLegs) {
    g.push(line([[-3, hipY], [-8 - crouch * 0.4, -20 + crouch * 0.5], [-13, 0]], legW), line([[3, hipY], [8 + crouch * 0.4, -20 + crouch * 0.5], [12, 0]], legW));
    g.push(ell(-12, -1, 6, 2.6), ell(13, -1, 6, 2.6));
  }
  g.push(line([[sw * 0.8, shY + 2], ...front], 5.5), line([[-sw * 0.8, shY + 2], ...back], 5.5));
  g.push(circ(0 + lean * 0.4, hy + crouch * 0.6, head), line([[0, shY], [lean * 0.3, hy + crouch * 0.6 + head - 2]], 5));
  if (PAL && PAL.straps) g.push(line([[-sw * 0.7, shY + 3], [hip * 0.7, hipY - 2]], 3, 'trim'), line([[sw * 0.7, shY + 3], [-hip * 0.7, hipY - 2]], 3, 'trim'), circ(lean * 0.4 + head * 0.4, hy + crouch * 0.6 - 1, 1.5, 'eye'));
  return g.join('');
}
const turban = (y = -91) => ell(0, y, 11, 8, 0, 'head') + poly([[-9, y], [-20, y + 8], [-10, y + 10]], 'head');
const kampilan = (x, y) => poly([[x - 2, y + 3], [x + 3, y - 2], [x + 31, y - 30], [x + 42, y - 36], [x + 36, y - 26], [x + 8, y + 5]], 'metal') + line([[x - 4, y - 3], [x + 5, y + 5]], 3);
const bow = (x, top = -92, bottom = -38, bend = 14) => stroke(`M${x},${top} Q${x + bend},${(top + bottom) / 2} ${x},${bottom}`, 3.5, 'wood') + line([[x, top], [x, bottom]], 1.4);
const quiver = () => poly([[-9, -74], [-14, -74], [-19, -46], [-13, -44]], 'cloth') + poly([[-14, -74], [-12, -82], [-10, -74]]) + poly([[-11, -74], [-9, -83], [-7, -74]]);
const spear = (x0, y0, x1, y1, w = 3) => line([[x0, y0], [x1, y1]], w) + poly([[x1 - 2, y1 + 6], [x1 + 6, y1 - 12], [x1 + 8, y1 + 4]], 'metal');
const feathers = (n, y, spread, h) => Array.from({ length: n }, (_, i) => { const a = (-spread / 2 + (spread * i) / (n - 1)) * Math.PI / 180; const bx = Math.sin(a) * h, by = y - Math.cos(a) * h; return poly([[-2 + bx * 0.1, y], [bx, by], [3 + bx * 0.1, y]], 'feather'); }).join('');
const caps = { standard: 1, elite: 1, signature: 1 };


const lean = (deg, s) => (deg ? `<g transform="skewX(${-deg})">${s}</g>` : s);
const hex = (x, y, w, h) => poly([[x, y - h], [x + w, y - h * 0.55], [x + w, y + h * 0.55], [x, y + h], [x - w, y + h * 0.55], [x - w, y - h * 0.55]], 'shield');
const hourglass = (x, y, h, w = 10) => poly([[x - w, y - h / 2], [x + w, y - h / 2], [x + w, y - h / 2 + 9], [x + 4, y - 4], [x + 4, y + 4], [x + w, y + h / 2 - 9], [x + w, y + h / 2], [x - w, y + h / 2], [x - w, y + h / 2 - 9], [x - 4, y + 4], [x - 4, y - 4], [x - w, y - h / 2 + 9]], 'shield');
const headAxe = (x, y, tx, ty, big = 1) => line([[x, y], [tx, ty]], 4.5) + poly([[tx - 2, ty + 2], [tx + 14 * big, ty - 6 * big], [tx + 16 * big, ty + 10 * big], [tx + 2, ty + 8]], 'metal') + poly([[tx - 2, ty - 1], [tx - 11 * big, ty - 3 * big], [tx - 2, ty + 5]], 'metal');
const sword = (x, y, deg, len, w = 5, curve = 0) => { const a = (deg * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx; const P = (t, o) => [x + dx * t + nx * o + nx * curve * (t / len) ** 2, y + dy * t + ny * o + ny * curve * (t / len) ** 2]; return poly([P(6, -w / 2), P(len * 0.85, -w / 2 * 0.9), P(len, 0), P(len * 0.85, w / 2 * 0.6), P(6, w / 2)], 'metal') + line([P(6, -7), P(6, 7)], 3.5) + line([P(-8, 0), P(6, 0)], 4.5); };
const kris = (x, y) => { const a = (-62 * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, L = 38, up = [], dn = []; for (let i = 0; i <= 9; i++) { const t = 6 + (L * i) / 9, wv = Math.sin(i * 1.1) * 2.4, wd = 3.4 * (1 - i / 10); up.push([x + dx * t + nx * (wv + wd), y + dy * t + ny * (wv + wd)]); dn.unshift([x + dx * t + nx * (wv - wd), y + dy * t + ny * (wv - wd)]); } return poly([...up, ...dn], 'metal') + line([[x + nx * -6, y + ny * -6 + 6 * dy], [x + nx * 6, y + ny * 6 + 6 * dy]], 3.5) + line([[x - dx * 8, y - dy * 8], [x + dx * 6, y + dy * 6]], 4.5); };
const longHair = (y = -88) => poly([[-5, y - 9], [-12, y - 7], [-26, y + 6], [-34, y + 26], [-22, y + 18], [-14, y + 22], [-12, y + 8], [-4, y + 2]], 'hair');
const topknot = (y = -92) => circ(-1, y - 9, 5.5) + line([[-6, y - 3], [4, y - 3]], 2.4);
const headband = (y = -88) => line([[-9, y - 3], [9, y - 3]], 3, 'head') + poly([[-8, y - 3], [-18, y + 4], [-13, y + 8]], 'head') + poly([[-8, y - 3], [-20, y - 2], [-17, y + 3]], 'head');
const armband = (x, y) => ell(x, y, 4, 6, 0, 'trim');
const beadCollar = (y = -70, w = 14) => poly([[-w, y], [w, y], [w - 3, y + 8], [0, y + 14], [-w + 3, y + 8]], 'trim');
const barong = (x, y, k = 1) => poly([[x - 2, y + 3], [x + 4, y - 2], [x + 20 * k, y - 8 * k], [x + 36 * k, y - 34 * k], [x + 30 * k, y - 38 * k], [x + 12 * k, y - 26 * k], [x + 2, y + 6]], 'metal') + line([[x - 4, y], [x + 4, y + 7]], 3);
const plate = (sw) => poly([[-sw - 8, -72], [-1, -78], [4, -64], [-sw - 2, -58]], 'cloth');
const tunic = (w = 15, y = -26) => poly([[-9, -52], [9, -52], [w, y], [-w, y]], 'cloth');
const putong = (y = -90) => ell(0, y, 9.5, 6.5, 0, 'head') + poly([[-8, y - 1], [-20, y + 5], [-16, y + 11], [-6, y + 4]], 'head');
const loin = (y = -36) => poly([[-8, -46], [9, -46], [8, y], [0, y + 6], [-8, y]], 'cloth');
const flag = (kind, y0 = -150) => {
  const pole = line([[-28, -4], [-28, y0]], 3.5);
  const f = { tagalog: poly([[-28, y0], [-6, y0 + 2], [-12, y0 + 11], [-6, y0 + 22], [-28, y0 + 22]], 'banner'), pintado: poly([[-28, y0], [-14, y0 - 6], [-18, y0 + 8], [-10, y0 + 16], [-20, y0 + 18], [-14, y0 + 30], [-28, y0 + 22]], 'banner'), moro: poly([[-28, y0], [-8, y0 + 6], [-28, y0 + 24]], 'banner') + path(`M-34,${y0 - 6} a9,9 0 1,0 9,9 a7,7 0 1,1 -9,-9`, 'trim'), cordillera: poly([[-28, y0], [-8, y0], [-14, y0 + 8], [-8, y0 + 16], [-14, y0 + 24], [-8, y0 + 32], [-28, y0 + 32]], 'banner'), aswang: poly([[-28, y0], [-10, y0 + 4], [-14, y0 + 14], [-6, y0 + 24], [-18, y0 + 24], [-14, y0 + 36], [-24, y0 + 28], [-28, y0 + 34]], 'banner') }[kind];
  return pole + f;
};

/** id -> shapes. Faction language: Tagalog upright + flared tunic + geometric kalasag; Pintado leaning, bare, spiky, one shoulder plate; Moro slender long robes, turbans, curved blades, round shields; Cordillera stocky and wide with hourglass shields and head-axes; Aswang distorted. */
export const FIGURES = {
  // ---------- TAGALOG: upright, balanced, symmetric, geometric
  tagalog_warrior: () => body({ front: [[14, -60], [22, -58]], back: [[-10, -58], [-4, -54]] }) + tunic() + putong() + hex(-17, -52, 9, 24) + kampilan(22, -58),
  tagalog_bowman: () => body({ front: [[18, -78], [26, -68]], back: [[-12, -66], [-8, -52]] }) + tunic(13, -30) + poly([[-17, -90], [0, -108], [17, -90]], 'head') + ell(0, -90, 18, 3, 0, 'head') + bow(27) + quiver(),
  tagalog_spearman: () => body({ front: [[14, -56], [24, -62]], back: [[-10, -60], [-4, -52]] }) + tunic() + spear(8, -36, 54, -112) + hex(-18, -58, 9, 26) + putong(),
  tagalog_champion: () => body({ sw: 14, hip: 9, head: 9, front: [[18, -60], [28, -62]], back: [[-18, -56], [-12, -46]] }) + tunic(20, -22) + poly([[-11, -92], [-16, -112], [-5, -106], [0, -120], [6, -106], [16, -112], [11, -92]], 'trim') + poly([[-16, -76], [-1, -80], [-2, -68], [-18, -66]], 'trim') + poly([[-12, -70], [-42, -26], [-28, -4], [-10, -38]], 'cape') + hex(-22, -52, 12, 30) + kampilan(28, -62),
  tagalog_conjurer: () => body({ front: [[16, -62], [24, -66]], skirt: [[-11, -56], [11, -56], [17, -4], [-17, -4]], bareLegs: false }) + poly([[-11, -86], [0, -106], [11, -86], [0, -76]], 'trim') + line([[24, -4], [24, -100]], 3.5) + ring(24, -108, 8, 3, 'trim') + poly([[24, -118], [27, -124], [21, -124]], 'trim') + poly([[6, -70], [26, -50], [14, -50]], 'cloth'),
  // ---------- PINTADO: forward lean, bare limbs, spiky hair, asymmetric plate (human, no tails)
  pintado_warrior: () => lean(10, body({ crouch: 4, front: [[18, -62], [34, -58]], back: [[-12, -78], [-8, -92]] }) + loin() + longHair() + headband() + plate(9) + armband(19, -62) + sword(32, -58, -38, 44, 8, 8)),
  pintado_marksman: () => lean(12, body({ crouch: 10, front: [[18, -72], [28, -78]], back: [[-12, -60], [-6, -52]] }) + loin(-34) + topknot() + poly([[2, -92], [14, -110], [8, -92]], 'feather') + bow(30, -100, -44, 18) + armband(20, -74) + poly([[-8, -52], [-14, -52], [-17, -34], [-11, -32]])),
  pintado_spearman: () => lean(8, body({ crouch: 6, front: [[16, -54], [26, -60]], back: [[-8, -66], [6, -64]] }) + loin() + poly([[-9, -88], [-14, -80], [-9, -76]], 'head') + ell(0, -91, 10, 5.5, 0, 'head') + poly([[8, -92], [18, -100], [16, -88]], 'head') + line([[-4, -88], [-18, -62]], 4) + spear(2, -20, 56, -86) + ell(8, -46, 8, 8) + armband(18, -56)),
  pintado_berserker: () => lean(12, body({ sw: 15, hip: 10, head: 9, crouch: 8, front: [[18, -64], [24, -80]], back: [[-6, -66], [10, -82]] }) + poly([[-12, -90], [-18, -104], [-10, -98], [-12, -114], [-4, -102], [2, -116], [6, -102], [14, -112], [12, -90]]) + plate(15) + loin(-30) + headAxe(4, -62, 34, -114, 1.5) + line([[-26, -50], [-30, -118]], 3) + circ(-30, -120, 6, 'bone') + circ(-30, -106, 4.5, 'bone') + circ(-26, -92, 4, 'bone')),
  pintado_shaman: () => lean(6, body({ front: [[16, -64], [26, -72]], skirt: [[-9, -50], [9, -50], [14, -20], [8, -26], [4, -16], [-2, -26], [-8, -14], [-14, -22]] }) + feathers(8, -92, 150, 26) + line([[26, -4], [26, -104]], 3.5) + poly([[24, -104], [26, -120], [28, -104]]) + poly([[24, -92], [21, -72], [26, -76]], 'feather') + circ(26, -66, 3.5, 'trim') + circ(22, -56, 3, 'trim') + plate(9)),
  // ---------- MORO: slender, layered long robes, turbans, curved blades, round bossed shields
  moro_infantry: () => body({ sw: 8, front: [[16, -60], [24, -62]], bareLegs: false, skirt: [[-8, -56], [8, -56], [14, -6], [-14, -6]] }) + poly([[-10, -72], [10, -72], [20, -60], [-4, -52]], 'cape') + turban() + kris(24, -62) + ell(8, -52, 12, 12, 0, 'shield') + poly([[17, -52], [26, -52], [17, -48]]),
  moro_ranger: () => body({ sw: 8, front: [[18, -78], [26, -68]], back: [[-12, -66], [-8, -52]], bareLegs: false, skirt: [[-8, -56], [8, -56], [13, -4], [-13, -4]] }) + poly([[-8, -76], [-24, -50], [-14, -30], [-6, -56]], 'cape') + turban() + stroke('M27,-98 Q38,-84 29,-72 Q38,-58 27,-42', 3.5) + line([[27, -98], [27, -42]], 1.4) + quiver(),
  moro_spearguard: () => body({ sw: 8, front: [[14, -56], [22, -60]], bareLegs: false, skirt: [[-8, -56], [8, -56], [14, -4], [-14, -4]] }) + turban() + spear(6, -30, 42, -126) + poly([[34, -120], [52, -126], [44, -112]], 'banner') + ell(14, -54, 20, 20, 0, 'shield') + circ(14, -54, 4, 'trim'),
  moro_executioner: () => body({ sw: 13, hip: 9, head: 9, front: [[18, -62], [26, -70]], back: [[-12, -62], [14, -66]], bareLegs: false, skirt: [[-11, -56], [11, -56], [18, -4], [-18, -4]] }) + poly([[-10, -90], [0, -120], [10, -90]], 'metal') + poly([[-12, -90], [-18, -74], [-8, -76]], 'cape') + poly([[-12, -74], [4, -78], [14, -66], [-14, -56]], 'trim') + sword(24,-68,-58,66,15,-10),
  moro_mystic: () => body({ sw: 8, front: [[16, -62], [24, -66]], skirt: [[-10, -56], [10, -56], [17, -2], [-17, -2]], bareLegs: false }) + poly([[-8, -90], [0, -120], [8, -90]], 'head') + ell(0, -90, 10, 4, 0, 'head') + path('M0,-136 a9,9 0 1,0 9,9 a7,7 0 1,1 -9,-9', 'trim') + line([[24, -4], [24, -104]], 3.5) + path('M24,-126 a9,9 0 1,0 9,9 a7,7 0 1,1 -9,-9', 'trim') + poly([[8, -70], [30, -56], [28, -42], [6, -52]], 'trim') + poly([[-8, -20], [-26, -4], [-14, -4]], 'cape'),
  // ---------- CORDILLERA: stocky, wide, short-legged, hourglass shields, head-axes
  bontoc_warrior: () => body({ sw: 12, hip: 9, head: 8, crouch: 9, legW: 10, front: [[16, -56], [26, -66]], back: [[-12, -54], [-10, -46]] }) + loin(-26) + poly([[-9, -88], [9, -88], [8, -97], [-8, -97]], 'head') + poly([[-1, -97], [1, -108], [4, -97]], 'feather') + headAxe(24, -52, 38, -90, 1.05) + hourglass(-20, -46, 52, 10),
  kalinga_sharpshooter: () => body({ sw: 11, hip: 9, head: 8, crouch: 12, legW: 10, front: [[18, -72], [28, -66]], back: [[-12, -60], [-8, -50]] }) + loin(-24) + feathers(7, -86, 110, 28) + bow(30, -92, -34, 16) + quiver() + hourglass(-24, -56, 40, 8),
  ifugao_pikeman: () => body({ sw: 12, hip: 9, head: 8, crouch: 8, legW: 10, front: [[12, -54], [22, -60]], back: [[-12, -54], [-8, -46]] }) + loin(-26) + poly([[-8, -86], [8, -86], [10, -96], [0, -102], [-10, -96]], 'head') + spear(6, -16, 36, -146, 3.5) + hourglass(-22, -52, 56, 11),
  ifugao_aristocrat: () => body({ sw: 15, hip: 10, head: 9, front: [[18, -62], [26, -72]], back: [[-16, -58], [-10, -48]] }) + poly([[-12, -50], [12, -50], [16, -14], [-16, -14]], 'cloth') + beadCollar(-74, 18) + poly([[2, -98], [12, -108], [34, -106], [42, -96], [30, -98], [16, -94], [4, -92]], 'trim') + feathers(5, -96, 80, 18) + line([[26, -6], [26, -112]], 4) + path('M26,-112 Q44,-112 40,-92 Q36,-100 26,-98 Z', 'trim') + ell(-20, -52, 7, 7, 0, 'trim'),
  ibaloi_healer: () => body({ sw: 12, hip: 9, head: 8, crouch: 6, legW: 10, front: [[14, -62], [22, -56]], skirt: [[-11, -54], [11, -54], [14, -16], [-14, -16]] }) + poly([[-18, -86], [0, -100], [18, -86], [8, -84], [-8, -84]], 'head') + poly([[-14, -78], [-30, -76], [-34, -44], [-14, -44]], 'cloth') + line([[22, -4], [22, -96]], 3.5) + ell(22, -40, 7, 7, 0, 'wood') + ell(22, -66, 6, 8, 0, 'trim'),
  // ---------- ASWANG: distorted, hunched, asymmetric, non-human
  corrupted_soul: () => lean(14, poly([[-14, -68], [8, -74], [14, -44], [-8, -38]]) + line([[-4, -42], [-14, -24], [-6, -2]], 8) + line([[6, -42], [18, -20], [8, -12], [26, -2]], 7) + poly([[-14, -2], [-4, -2], [-8, -6]]) + circ(18, -78, 9) + poly([[14, -74], [26, -70], [22, -62], [12, -66]]) + line([[8, -68], [30, -62], [50, -50]], 5.5) + line([[50, -50], [56, -42]], 2.2) + line([[50, -50], [57, -52]], 2.2) + line([[-12, -64], [-20, -36], [-16, -10]], 7) + poly([[-14, -72], [-24, -84], [-18, -66]]) + poly([[-8, -74], [-12, -92], [-3, -76]]) + poly([[-10, -52], [-30, -36], [-18, -34], [-10, -42]])),
  manananggal: () => poly([[-7, -78], [7, -78], [5, -56], [-5, -56]]) + circ(2, -88, 8) + path('M-4,-74 C-34,-96 -62,-116 -78,-94 C-66,-96 -62,-86 -56,-92 C-52,-80 -44,-82 -38,-78 C-34,-66 -22,-66 -10,-60 Z', 'wing') + path('M5,-74 C30,-98 58,-122 78,-100 C66,-100 62,-90 56,-96 C52,-84 44,-86 38,-80 C34,-68 22,-68 10,-62 Z', 'wing') + stroke('M-2,-56 q-4,12 2,22 q8,10 -2,22 q-6,10 2,18', 3) + stroke('M-6,-92 Q-30,-90 -44,-70', 3) + stroke('M10,-84 Q32,-72 50,-56 T82,-30', 3),
  tikbalang: () => poly([[-13, -72], [13, -72], [8, -44], [-8, -44]]) + line([[-5, -44], [-14, -26], [-6, -12], [-8, -2]], 9) + line([[5, -44], [14, -26], [6, -12], [8, -2]], 9) + poly([[-13, 0], [-5, 0], [-9, -4]]) + poly([[5, 0], [13, 0], [9, -4]]) + line([[10, -68], [22, -62], [30, -64]], 8) + line([[-10, -68], [-20, -56], [-14, -44]], 8) + poly([[-4, -70], [6, -70], [12, -92], [2, -94]]) + poly([[6, -102], [14, -106], [36, -88], [36, -81], [26, -78], [10, -86]]) + poly([[8, -104], [10, -118], [15, -105]]) + poly([[14, -105], [19, -117], [21, -102]]) + poly([[3, -102], [-5, -110], [-3, -98], [-12, -100], [-6, -88], [-14, -84], [-4, -74], [2, -80]]) + line([[14, -2], [30, -66], [62, -142]], 7) + poly([[54, -140], [66, -160], [70, -132]], 'metal'),
  kapre: () => poly([[-24, -76], [24, -76], [14, -44], [-14, -44]]) + line([[-8, -44], [-12, -20], [-12, -2]], 17) + line([[8, -44], [12, -20], [14, -2]], 17) + ell(-12, -1, 10, 3.5) + ell(15, -1, 10, 3.5) + line([[22, -72], [34, -62], [36, -52]], 13) + line([[-22, -72], [-30, -56], [-24, -44]], 13) + poly([[-3, -84], [7, -84], [7, -76], [-3, -76]]) + circ(3, -92, 8) + poly([[6, -88], [18, -84], [17, -70], [10, -62], [5, -72]]) + line([[10, -92], [22, -94]], 2.6) + `<circle cx="24" cy="-94" r="2.6" fill="#ff9a3c"/>` + poly([[28, -26], [43, -28], [68, -146], [72, -160], [62, -148]], 'wood') + poly([[52, -96], [64, -100], [58, -86]]) + poly([[60, -126], [73, -128], [65, -116]]) + poly([[40, -52], [46, -60], [47, -48]]),
  mangkukulam: () => poly([[-11, -80], [11, -80], [19, -40], [11, -16], [4, -30], [-2, -12], [-8, -28], [-17, -14], [-19, -44]]) + path('M-10,-84 C-13,-114 7,-132 15,-112 C19,-100 19,-90 11,-80 Z') + poly([[-10, -108], [-22, -130], [-4, -116]]) + poly([[8, -112], [20, -134], [14, -108]]) + line([[10, -72], [32, -84], [40, -100]], 6) + line([[-10, -72], [-30, -80], [-36, -98]], 6) + circ(42, -108, 6, 'glow') + poly([[36, -102], [48, -102], [46, -84], [38, -84]], 'cloth') + circ(-38, -102, 6, 'glow') + line([[10, -58], [30, -54]], 6),
  // ---------- COMMANDERS: one per faction, each carries a war standard (the shared commander marker), larger than any standard unit
  commander_tagalog: () => body({ sw: 12, hip: 8, front: [[18, -66], [26, -78]], back: [[-16, -56], [-10, -46]] }) + tunic(18, -22) + poly([[-9, -90], [0, -104], [9, -90]], 'trim') + path('M-3,-98 C-6,-126 14,-130 22,-112 C12,-114 4,-110 4,-98 Z', 'cape') + poly([[-12, -74], [-40, -22], [-26, -4], [-8, -40]], 'cape') + hex(-24, -52, 10, 28) + line([[26, -78], [58, -122]], 5) + poly([[54, -116], [72, -138], [64, -112]]) + flag('tagalog'),
  commander_pintado: () => lean(8, body({ sw: 14, hip: 10, crouch: 4, front: [[18, -66], [30, -84]], back: [[-12, -70], [-4, -90]] }) + loin(-30) + longHair(-90) + headband(-90) + plate(14) + beadCollar(-72, 16) + armband(20, -70) + armband(-14, -76) + sword(30, -84, -52, 52, 9, 8)) + flag('pintado'),
  commander_moro: () => body({ sw: 10, hip: 7, front: [[18, -66], [26, -78]], back: [[-14, -58], [-8, -48]], bareLegs: false, skirt: [[-9, -56], [9, -56], [18, -4], [-18, -4]] }) + poly([[-12, -76], [-34, -40], [-30, -16], [-10, -50]], 'cape') + ell(0, -93, 12, 9, 0, 'head') + poly([[-6, -100], [0, -118], [6, -100]], 'trim') + poly([[-9, -94], [-20, -84], [-12, -86]], 'head') + barong(26, -78, 1.3) + flag('moro'),
  commander_cordillera: () => body({ sw: 13, hip: 9, head: 9, front: [[18, -64], [28, -74]], back: [[-14, -56], [-10, -46]] }) + poly([[-10, -76], [14, -78], [18, -28], [-20, -24]], 'cape') + beadCollar(-76, 15) + poly([[-8, -92], [8, -92], [10, -100], [-10, -100]], 'head') + feathers(5, -100, 70, 30) + line([[30, -4], [30, -126]], 4) + circ(30, -130, 6) + circ(30, -112, 5) + circ(30, -96, 5) + flag('cordillera'),
  commander_aswang: () => lean(6, poly([[-8, -88], [8, -90], [10, -54], [-6, -50]]) + line([[-2, -52], [-10, -30], [-4, -2]], 7) + line([[6, -52], [18, -30], [10, -14], [26, -2]], 6) + poly([[-14, -2], [-2, -2], [-8, -6]]) + circ(4, -98, 8) + poly([[-6, -104], [-18, -128], [-10, -112], [-24, -134], [-8, -104]]) + poly([[8, -104], [20, -128], [14, -112], [30, -136], [14, -100]]) + poly([[-6, -88], [-34, -60], [-44, -14], [-26, -34], [-20, -8], [-8, -40]]) + line([[8, -84], [30, -70], [50, -74]], 5) + line([[50, -74], [58, -66]], 2.2) + line([[50, -74], [60, -78]], 2.2) + line([[-6, -80], [-18, -62], [-16, -40]], 5) + line([[36, -4], [36, -128]], 3.5) + circ(36, -134, 6, 'bone') + circ(28, -118, 5, 'bone') + circ(44, -118, 5, 'bone')) + flag('aswang'),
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
  tagalog: { ...BASE, straps: true, cloth: '#773E3B', cape: '#8F3B36', trim: '#B79A5B', head: '#773E3B', shield: '#773E3B', banner: '#773E3B', feather: '#B79A5B', rim: '#B79A5B' },
  pintado: { ...BASE, straps: true, cloth: '#B8602E', cape: '#773E3B', trim: '#B79A5B', head: '#A83A32', shield: '#7A3B2A', banner: '#B8602E', feather: '#B79A5B', rim: '#D9803F' },
  moro: { ...BASE, straps: true, cloth: '#526B51', cape: '#3F5A47', trim: '#B79A5B', head: '#B79A5B', shield: '#526B51', banner: '#526B51', feather: '#B79A5B', rim: '#8FB596' },
  cordillera: { ...BASE, straps: true, cloth: '#9A5A34', cape: '#9A5A34', trim: '#C5BBA7', head: '#6B4A2E', shield: '#3F5F86', banner: '#9A5A34', feather: '#C5BBA7', rim: '#6F95BF' },
  aswang: { ...BASE, cloth: '#6B3D7A', cape: '#4B2A5A', trim: '#C04FB5', head: '#6B3D7A', shield: '#4B2A5A', banner: '#4B2A5A', feather: '#C5BBA7', glow: '#C04FB5', wing: '#6B2340', rim: '#B070C8' },
};
/** Aswang bodies are themselves coloured (corrupted flesh, hide, bark). */
const AS_INK = { corrupted_soul: '#5B3A72', manananggal: '#2A1630', tikbalang: '#33261C', kapre: '#2A1F17', mangkukulam: '#3C2250', commander_aswang: '#2E1B3A' };
export const factionOf = (id) => (id === 'commander' ? 'tagalog' : id.startsWith('commander_') ? id.slice(10) : /^tagalog/.test(id) ? 'tagalog' : /^pintado/.test(id) ? 'pintado' : /^moro/.test(id) ? 'moro' : /^(bontoc|kalinga|ifugao|ibaloi)/.test(id) ? 'cordillera' : 'aswang');
export const paletteFor = (id) => { const f = factionOf(id); const p = PALETTES[f]; return f === 'aswang' ? { ...p, ink: AS_INK[id] ?? INK, hair: AS_INK[id] ?? INK } : p; };

/** Wrap a figure in an SVG sized for its scale; the ground line is the bottom edge, the figure's centre the middle. `colour` applies the faction palette plus a rim light. */
export function svgFor(id, { scale = 1, colour = false } = {}) {
  const f = FIGURES[id];
  if (!f) throw new Error(`no figure for ${id}`);
  const w = Math.round(200 * scale), h = Math.round(LOCAL_H * scale);
  PAL = colour ? paletteFor(id) : null;
  const shapes = f();
  const rim = PAL?.rim;
  PAL = null;
  const defs = rim ? `<defs><filter id="rim" x="-8%" y="-8%" width="116%" height="116%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.3" result="d"/><feFlood flood-color="${rim}" flood-opacity="0.9"/><feComposite in2="d" operator="in" result="o"/><feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>` : '';
  const inner = rim ? `<g filter="url(#rim)">${shapes}</g>` : shapes;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs}<g transform="translate(${w / 2} ${h - 5}) scale(${scale})">${inner}</g></svg>\n`;
}
export { caps };
