/**
 * Original silhouettes for the 25 faction units and the commander (art step 1: SILHOUETTE ONLY, no colour, no detail).
 * Drawn from basic shapes in one hand: facing right, feet on y = 0, a standard soldier about 100 units tall (about 75 px in battle).
 * Priorities (Master Art Direction): 1 silhouette, 2 weapon identity, 3 class, 4 faction. Nothing here is copied from any game.
 */
export const INK = '#101319';
const pts = (a) => a.map((p) => p.join(',')).join(' ');
const line = (a, w = 5) => `<polyline points="${pts(a)}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const poly = (a) => `<polygon points="${pts(a)}" fill="${INK}"/>`;
const circ = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const ring = (x, y, r, w = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${INK}" stroke-width="${w}"/>`;
const ell = (x, y, rx, ry, rot = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${x} ${y})" fill="${INK}"/>`;
const path = (d) => `<path d="${d}" fill="${INK}"/>`;
const stroke = (d, w = 4) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const wave = (x0, y0, x1, y1, n = 4, amp = 3) => { const o = []; for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2); o.push([x0 + (x1 - x0) * t + (i % 2 ? amp : -amp) * (y1 - y0) / 30, y0 + (y1 - y0) * t + (i % 2 ? -amp : amp) * (x1 - x0) / 30]); } return o; };

/** A humanoid: standard (sw 9), elite (sw 13) or hulking. Options place the arms; weapons and gear are added by each unit. */
function body({ sw = 9, hip = 6, head = 8.5, hy = -84, lean = 0, crouch = 0, front = [[16, -60], [26, -64]], back = [[-14, -56], [-10, -44]], skirt = null, legW = 7, bareLegs = true } = {}) {
  const g = [];
  const hipY = -42 + crouch, shY = -70 + crouch * 0.7;
  g.push(poly([[-sw, shY], [sw, shY], [hip, hipY], [-hip, hipY]]));
  if (skirt) g.push(poly(skirt));
  if (bareLegs) {
    g.push(line([[-3, hipY], [-8 - crouch * 0.4, -20 + crouch * 0.5], [-13, 0]], legW), line([[3, hipY], [8 + crouch * 0.4, -20 + crouch * 0.5], [12, 0]], legW));
    g.push(ell(-12, -1, 6, 2.6), ell(13, -1, 6, 2.6));
  }
  g.push(line([[sw * 0.8, shY + 2], ...front], 5.5), line([[-sw * 0.8, shY + 2], ...back], 5.5));
  g.push(circ(0 + lean * 0.4, hy + crouch * 0.6, head), line([[0, shY], [lean * 0.3, hy + crouch * 0.6 + head - 2]], 5));
  return g.join('');
}
const hairSpikes = (y = -90, h = 14) => poly([[-7, y], [-9, y - h], [-3, y - h * 0.55], [0, y - h - 2], [3, y - h * 0.55], [9, y - h], [7, y]]);
const turban = (y = -91) => ell(0, y, 11, 8) + poly([[-9, y], [-20, y + 8], [-10, y + 10]]);
const kampilan = (x, y) => poly([[x - 2, y + 3], [x + 3, y - 2], [x + 31, y - 30], [x + 42, y - 36], [x + 36, y - 26], [x + 8, y + 5]]) + line([[x - 4, y - 3], [x + 5, y + 5]], 3);
const bow = (x, top = -92, bottom = -38, bend = 14) => stroke(`M${x},${top} Q${x + bend},${(top + bottom) / 2} ${x},${bottom}`, 3.5) + line([[x, top], [x, bottom]], 1.4);
const quiver = () => poly([[-9, -74], [-14, -74], [-19, -46], [-13, -44]]) + poly([[-14, -74], [-12, -82], [-10, -74]]) + poly([[-11, -74], [-9, -83], [-7, -74]]);
const spear = (x0, y0, x1, y1, w = 3) => line([[x0, y0], [x1, y1]], w) + poly([[x1 - 2, y1 + 6], [x1 + 6, y1 - 12], [x1 + 8, y1 + 4]]);
const roundShield = (x, y, r) => ell(x, y, r, r);
const feathers = (n, y, spread, h) => Array.from({ length: n }, (_, i) => { const a = (-spread / 2 + (spread * i) / (n - 1)) * Math.PI / 180; const bx = Math.sin(a) * h, by = y - Math.cos(a) * h; return poly([[-2 + bx * 0.1, y], [bx, by], [3 + bx * 0.1, y]]); }).join('');
const caps = { standard: 1, elite: 1, signature: 1 };

/** id -> { svg: shapes, scale: size multiplier, hover: lift in units for flyers } */
export const FIGURES = {
  // ---------- Tagalog: royal, disciplined, balanced (headcloth, kampilan, kalasag, salakot)
  tagalog_warrior: () => body({ front: [[16, -62], [24, -62]] }) + poly([[-8, -90], [-17, -88], [-9, -82]]) + kampilan(24, -62),
  tagalog_bowman: () => body({ front: [[18, -78], [26, -68]], back: [[-12, -66], [-8, -52]] }) + poly([[-15, -90], [0, -106], [15, -90]]) + ell(0, -90, 16, 3) + bow(27) + quiver(),
  tagalog_spearman: () => body({ front: [[14, -56], [24, -62]], back: [[-12, -60], [-6, -52]] }) + spear(8, -36, 56, -98) + poly([[-18, -82], [-3, -82], [0, -44], [-9, -28], [-19, -44]]) + poly([[-8, -90], [-17, -88], [-9, -82]]),
  tagalog_champion: () => body({ sw: 14, hip: 9, head: 9, front: [[18, -60], [28, -62]], back: [[-18, -56], [-12, -46]] }) + poly([[-11, -92], [-16, -112], [-5, -106], [0, -118], [6, -106], [16, -112], [11, -92]]) + poly([[-12, -70], [-40, -26], [-26, -4], [-10, -38]]) + ell(-8, -54, 14, 24) + kampilan(28, -62),
  tagalog_conjurer: () => body({ front: [[16, -62], [24, -66]], skirt: [[-11, -56], [11, -56], [17, -4], [-17, -4]], bareLegs: false }) + poly([[-11, -86], [0, -104], [11, -86], [0, -76]]) + line([[24, -4], [24, -100]], 3.5) + ring(24, -108, 8, 3) + poly([[24, -118], [27, -124], [21, -124]]) + poly([[6, -70], [26, -50], [14, -50]]),
  // ---------- Visayan Pintado: aggressive, tattooed, fierce (spiky hair, bare chest, bolo)
  pintado_warrior: () => body({ lean: 6, front: [[18, -66], [28, -72]], skirt: [[-8, -46], [8, -46], [11, -28], [-11, -28]] }) + hairSpikes() + stroke('M26,-70 Q48,-76 60,-108', 5) + poly([[56, -104], [66, -122], [66, -100]]),
  pintado_marksman: () => body({ crouch: 8, front: [[18, -72], [28, -78]], back: [[-12, -60], [-6, -52]] }) + hairSpikes() + poly([[2, -94], [4, -122], [7, -94]]) + bow(30, -100, -46, 16) + poly([[-8, -52], [-14, -52], [-17, -34], [-11, -32]]),
  pintado_spearman: () => body({ lean: 4, front: [[16, -50], [26, -46]], back: [[-6, -60], [6, -58]] }) + hairSpikes() + spear(10, -22, 52, -78) + roundShield(10, -62, 10),
  pintado_berserker: () => body({ sw: 15, hip: 10, head: 9, lean: 8, crouch: 6, front: [[18, -64], [24, -78]], back: [[-6, -66], [10, -80]] }) + poly([[-12, -90], [-18, -104], [-10, -98], [-12, -114], [-4, -102], [2, -116], [6, -102], [14, -112], [12, -90]]) + line([[4, -62], [34, -112]], 5) + poly([[28, -108], [44, -120], [48, -104], [34, -96]]) + circ(8, -44, 4),
  pintado_shaman: () => body({ front: [[16, -64], [24, -70]], skirt: [[-9, -50], [9, -50], [12, -18], [-12, -18]] }) + feathers(7, -92, 130, 24) + line([[24, -4], [24, -98]], 3.5) + poly([[22, -98], [24, -112], [26, -98]]) + poly([[22, -88], [20, -70], [24, -72]]) + poly([[26, -86], [28, -66], [24, -70]]) + poly([[0, -62], [-26, -52], [-36, -30], [-20, -44], [-6, -46]]),
  // ---------- Moro Sultanate: refined, disciplined (sorban turban, kris and barong, round shields)
  moro_infantry: () => body({ front: [[16, -60], [24, -60]] }) + turban() + line(wave(24, -60, 50, -92, 3, 3), 4.5) + roundShield(12, -56, 11),
  moro_ranger: () => body({ front: [[18, -78], [26, -68]], back: [[-12, -66], [-8, -52]], skirt: [[-8, -52], [8, -52], [12, -16], [-12, -16]] }) + turban() + stroke('M27,-96 Q36,-84 29,-72 Q36,-58 27,-42', 3.5) + line([[27, -96], [27, -42]], 1.4) + quiver(),
  moro_spearguard: () => body({ front: [[14, -56], [22, -60]] }) + turban() + spear(8, -30, 40, -122) + roundShield(14, -54, 19),
  moro_executioner: () => body({ sw: 14, hip: 9, head: 9, front: [[18, -62], [26, -70]], back: [[-12, -62], [14, -66]], skirt: [[-11, -50], [11, -50], [15, -20], [10, -26], [6, -18], [0, -26], [-6, -18], [-10, -26], [-15, -20]] }) + poly([[-10, -90], [0, -118], [10, -90]]) + poly([[-11, -90], [-17, -78], [-9, -80]]) + stroke('M16,-62 Q50,-84 62,-130', 8) + poly([[56, -124], [74, -138], [70, -112]]),
  moro_mystic: () => body({ front: [[16, -62], [24, -66]], skirt: [[-10, -56], [10, -56], [17, -2], [-17, -2]], bareLegs: false }) + poly([[-8, -90], [0, -118], [8, -90]]) + ell(0, -90, 10, 4) + path('M0,-134 a9,9 0 1,0 9,9 a7,7 0 1,1 -9,-9') + line([[24, -4], [24, -104]], 3.5) + path('M24,-124 a9,9 0 1,0 9,9 a7,7 0 1,1 -9,-9') + poly([[8, -70], [30, -56], [28, -42], [6, -52]]),
  // ---------- Cordillera Highland Alliance: rugged, practical (head-axe, feather crown, pike, woven shield)
  bontoc_warrior: () => body({ front: [[16, -60], [24, -64]] }) + poly([[-9, -92], [9, -92], [8, -102], [-8, -102]]) + poly([[-2, -102], [0, -112], [3, -102]]) + line([[22, -50], [36, -86]], 4.5) + poly([[34, -86], [48, -92], [46, -76], [36, -76]]) + ell(-6, -52, 8, 19),
  kalinga_sharpshooter: () => body({ front: [[18, -78], [26, -68]], back: [[-12, -66], [-8, -52]], skirt: [[-8, -46], [8, -46], [10, -32], [-10, -32]] }) + feathers(9, -91, 150, 26) + bow(28, -98, -40, 15) + quiver(),
  ifugao_pikeman: () => body({ front: [[14, -56], [22, -62]], back: [[-12, -60], [-4, -50]] }) + spear(6, -20, 44, -140, 3.5) + poly([[-18, -86], [-4, -86], [-4, -36], [-18, -36]]) + poly([[-9, -90], [-17, -88], [-9, -82]]) + poly([[-2, -92], [0, -104], [3, -92]]),
  ifugao_aristocrat: () => body({ sw: 14, hip: 9, head: 9, front: [[18, -62], [26, -68]], back: [[-18, -56], [-10, -46]] }) + ell(0, -93, 21, 4) + path('M-12,-93 Q0,-122 12,-93 Z') + poly([[-14, -72], [12, -48], [10, -34], [-16, -56]]) + line([[22, -40], [46, -102]], 6) + poly([[42, -104], [64, -112], [60, -88], [46, -92]]) + ell(-10, -52, 13, 24),
  ibaloi_healer: () => body({ front: [[14, -60], [22, -56]], skirt: [[-8, -50], [8, -50], [12, -14], [-12, -14]] }) + poly([[-16, -90], [0, -104], [16, -90]]) + ell(-16, -62, 12, 17) + line([[-8, -76], [6, -66]], 2.5) + line([[22, -4], [22, -92]], 3.5) + ell(22, -62, 6, 8),
  // ---------- Aswang: unnatural, corrupted, monstrous, supernatural
  corrupted_soul: () => body({ lean: 12, crouch: 6, hy: -78, head: 8.5, front: [[20, -64], [38, -64]], back: [[16, -56], [36, -54]], skirt: [[-9, -46], [9, -46], [12, -22], [8, -28], [4, -16], [-2, -26], [-6, -14], [-10, -26], [-12, -18]] }) + poly([[-6, -86], [-12, -80], [-9, -74]]),
  manananggal: () => poly([[-7, -78], [7, -78], [5, -56], [-5, -56]]) + circ(2, -88, 8) + path('M-4,-74 C-34,-96 -62,-116 -78,-94 C-66,-96 -62,-86 -56,-92 C-52,-80 -44,-82 -38,-78 C-34,-66 -22,-66 -10,-60 Z') + path('M5,-74 C30,-98 58,-122 78,-100 C66,-100 62,-90 56,-96 C52,-84 44,-86 38,-80 C34,-68 22,-68 10,-62 Z') + stroke('M-2,-56 q-4,12 2,22 q8,10 -2,22 q-6,10 2,18', 3) + stroke('M-6,-92 Q-30,-90 -44,-70', 3) + stroke('M10,-84 Q32,-72 50,-56 T82,-30', 3),
  tikbalang: () => poly([[-13, -72], [13, -72], [8, -44], [-8, -44]]) + line([[-5, -44], [-14, -26], [-6, -12], [-8, -2]], 9) + line([[5, -44], [14, -26], [6, -12], [8, -2]], 9) + poly([[-13, 0], [-5, 0], [-9, -4]]) + poly([[5, 0], [13, 0], [9, -4]]) + line([[10, -68], [22, -62], [30, -64]], 8) + line([[-10, -68], [-20, -56], [-14, -44]], 8) + poly([[-4, -70], [6, -70], [12, -92], [2, -94]]) + poly([[6, -102], [14, -106], [36, -88], [36, -81], [26, -78], [10, -86]]) + poly([[8, -104], [10, -118], [15, -105]]) + poly([[14, -105], [19, -117], [21, -102]]) + poly([[3, -102], [-5, -110], [-3, -98], [-12, -100], [-6, -88], [-14, -84], [-4, -74], [2, -80]]) + line([[14, -2], [30, -66], [62, -142]], 7) + poly([[54, -140], [66, -160], [70, -132]]),
  kapre: () => poly([[-24, -76], [24, -76], [14, -44], [-14, -44]]) + line([[-8, -44], [-12, -20], [-12, -2]], 17) + line([[8, -44], [12, -20], [14, -2]], 17) + ell(-12, -1, 10, 3.5) + ell(15, -1, 10, 3.5) + line([[22, -72], [34, -62], [36, -52]], 13) + line([[-22, -72], [-30, -56], [-24, -44]], 13) + poly([[-3, -84], [7, -84], [7, -76], [-3, -76]]) + circ(3, -92, 8) + poly([[6, -88], [18, -84], [17, -70], [10, -62], [5, -72]]) + line([[10, -92], [22, -94]], 2.6) + `<circle cx="24" cy="-94" r="2.6" fill="#ff9a3c"/>` + poly([[28, -26], [43, -28], [68, -146], [72, -160], [62, -148]]) + poly([[52, -96], [64, -100], [58, -86]]) + poly([[60, -126], [73, -128], [65, -116]]) + poly([[40, -52], [46, -60], [47, -48]]),
  mangkukulam: () => poly([[-9, -78], [9, -78], [22, -4], [-22, -4]]) + ell(8, -84, 11, 12) + poly([[-4, -92], [8, -102], [20, -88], [12, -78]]) + stroke('M24,-4 L24,-86 q0,-14 14,-12 q8,2 6,10', 3.5) + line([[38, -92], [40, -72]], 1.5) + circ(40, -66, 3.5) + poly([[37, -63], [43, -63], [40, -50]]) + line([[10, -66], [32, -64]], 2.4) + line([[10, -62], [32, -58]], 2.4),
  // ---------- Commander: generic player-side battlefield presence
  commander: () => body({ sw: 12, hip: 8, front: [[18, -66], [26, -78]], back: [[-16, -56], [-10, -46]] }) + poly([[-9, -90], [0, -100], [9, -90]]) + path('M-3,-98 C-6,-122 14,-126 22,-110 C12,-112 4,-108 4,-98 Z') + poly([[-10, -70], [-38, -22], [-24, -4], [-8, -40]]) + line([[26, -78], [58, -122]], 5) + poly([[54, -116], [72, -138], [64, -112]]),
};

export const SIZE = { tikbalang: 1.6, kapre: 2.2 };
/** Wrap a figure in an SVG sized for its scale; the ground line is the bottom edge, the figure's centre the middle. */
export function svgFor(id, { scale = 1, hover = 0 } = {}) {
  const f = FIGURES[id];
  if (!f) throw new Error(`no figure for ${id}`);
  const w = Math.round(200 * scale), h = Math.round(((hover ? 130 : 130) + 6) * scale + hover);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><g transform="translate(${w / 2} ${h - 5}) scale(${scale})">${f()}</g></svg>\n`;
}
export { caps };
