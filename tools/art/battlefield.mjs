/**
 * `npm run art:battlefield`: the battle backdrop (art step 5), drawn as layered SVG in the master art bible's dusk palette:
 * sky with the moon over Biringan, a volcano ridge, palm-lined hills, the lane's earth path and the two bases
 * (the player's palisade kuta in the army's faction colours; the Gates of Biringan for the Aswang).
 * Restrained by design (master: "subdued enough to preserve unit visibility"): the band behind the soldiers is mid-toned
 * and the path under their feet lighter than they are, so dark figures read at a glance.
 * Writes public/art/battlefield/*.svg and a preview sheet docs/art/battlefield.png.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { PALETTES } from './figures.mjs';

const OUT = 'public/art/battlefield';
mkdirSync(OUT, { recursive: true });
let seed = 20261202; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const r = (v) => Math.round(v * 10) / 10;
const svg = (w, h, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>\n`;
const lg = (id, stops, vertical = true) => `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const rg = (id, stops) => `<radialGradient id="${id}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
/** A ridge line: random walk between y bounds, closed down to the bottom edge. */
const ridge = (w, h, yMin, yMax, step, fill, rough = 0.5) => { let y = (yMin + yMax) / 2, d = `M0,${h} L0,${r(y)}`; for (let x = 0; x <= w + step; x += step) { y = Math.max(yMin, Math.min(yMax, y + (rnd() - 0.5) * (yMax - yMin) * rough)); d += ` Q${r(x - step / 2)},${r(y + (rnd() - 0.5) * 10)} ${r(x)},${r(y)}`; } return `<path d="${d} L${w},${h} Z" fill="${fill}"/>`; };
/** A coconut palm silhouette: curved tapering trunk and drooping fronds. */
const palm = (x, base, h, lean, fill) => {
  const tx = x + lean, ty = base - h;
  let s = `<path d="M${x - 4},${base} Q${x + lean * 0.2 - 3},${base - h * 0.5} ${tx - 1.5},${ty} L${tx + 1.5},${ty} Q${x + lean * 0.2 + 3},${base - h * 0.5} ${x + 4},${base} Z" fill="${fill}"/>`;
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI + (i / 7) * Math.PI + (rnd() - 0.5) * 0.3, L = h * (0.32 + rnd() * 0.12), ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.45 + L * 0.35;
    const mx = tx + Math.cos(a) * L * 0.5, my = ty + Math.sin(a) * L * 0.55 - L * 0.1;
    s += `<path d="M${r(tx)},${r(ty)} Q${r(mx)},${r(my - 6)} ${r(ex)},${r(ey)} Q${r(mx)},${r(my + 2)} ${r(tx)},${r(ty + 3)} Z" fill="${fill}"/>`;
  }
  return s + `<circle cx="${tx}" cy="${ty + 3}" r="4" fill="${fill}"/>`;
};
const banana = (x, base, h, fill) => Array.from({ length: 5 }, (_, i) => { const a = -Math.PI / 2 + (i - 2) * 0.5, ex = x + Math.cos(a) * h, ey = base + Math.sin(a) * h; return `<path d="M${x},${base} Q${r((x + ex) / 2 - 6)},${r((base + ey) / 2)} ${r(ex)},${r(ey)} Q${r((x + ex) / 2 + 6)},${r((base + ey) / 2 + 4)} ${x},${base} Z" fill="${fill}"/>`; }).join('');
/** A nipa hut on stilts. */
const hut = (x, base, fill) => `<path d="M${x - 26},${base - 30} L${x},${base - 58} L${x + 26},${base - 30} Z M${x - 20},${base - 30} h40 v18 h-40 Z M${x - 17},${base - 12} v12 h3 v-12 Z M${x + 14},${base - 12} v12 h3 v-12 Z" fill="${fill}"/>`;

// ---------- Sky (fixed to the screen): dusk gradient, moon with halo, thin cloud bands, a few stars and bats.
const SW = 1640, SH = 560;
let stars = ''; for (let i = 0; i < 70; i++) stars += `<circle cx="${r(rnd() * SW)}" cy="${r(rnd() * SH * 0.42)}" r="${r(0.6 + rnd() * 1.1)}" fill="#f4ecd8" fill-opacity="${r(0.25 + rnd() * 0.55)}"/>`;
const bat = (x, y, k) => `<path d="M${x},${y} q${-6 * k},${-5 * k} ${-12 * k},${-2 * k} q${3 * k},${1 * k} ${4 * k},${4 * k} q${3 * k},${-2 * k} ${8 * k},${-2 * k} q${5 * k},0 ${8 * k},${2 * k} q${1 * k},${-3 * k} ${4 * k},${-4 * k} q${-6 * k},${-3 * k} ${-12 * k},${2 * k} Z" fill="#1a1426"/>`;
writeFileSync(`${OUT}/sky.svg`, svg(SW, SH,
  `<rect width="${SW}" height="${SH}" fill="url(#sky)"/>${stars}<circle cx="1180" cy="250" r="230" fill="url(#halo)"/><circle cx="1180" cy="250" r="64" fill="#f6e7c4"/><circle cx="1160" cy="236" r="12" fill="#e6d2a8" fill-opacity="0.6"/><circle cx="1198" cy="268" r="8" fill="#e6d2a8" fill-opacity="0.5"/>`
  + `<path d="M860,262 Q1030,244 1210,258 T1560,252 Q1420,270 1200,272 T880,270 Z" fill="#3a2747" fill-opacity="0.75"/><path d="M1000,300 Q1140,288 1300,298 T1620,290 Q1450,310 1290,309 T1010,308 Z" fill="#4a2f52" fill-opacity="0.6"/><path d="M120,180 Q300,166 520,176 T880,172 Q700,190 500,190 T140,188 Z" fill="#2a2246" fill-opacity="0.55"/>`
  + bat(1060, 170, 1.1) + bat(1290, 140, 0.8) + bat(1340, 205, 0.9),
  lg('sky', [[0, '#0e1330'], [0.34, '#262250'], [0.58, '#4f2f5e'], [0.78, '#94485f'], [0.9, '#d47e58'], [1, '#f0b673']]) + rg('halo', [[0, '#f6e7c4', 0.45], [0.35, '#f0c890', 0.16], [1, '#f0c890', 0]])));

// ---------- Far: hazy mountain range and the volcano (parallax 0.15).
const FW = 2000, FH = 300;
const cone = (cx, w, h) => `<path d="M${cx - w},${FH} Q${cx - w * 0.35},${FH - h * 0.2} ${cx - 16},${FH - h} L${cx + 16},${FH - h} Q${cx + w * 0.35},${FH - h * 0.2} ${cx + w},${FH} Z" fill="url(#far2)"/>`;
writeFileSync(`${OUT}/far.svg`, svg(FW, FH,
  ridge(FW, FH, 110, 200, 90, 'url(#far1)', 0.6) + cone(1320, 430, 268) + `<ellipse cx="1340" cy="14" rx="46" ry="14" fill="#a88aa8" fill-opacity="0.32"/><ellipse cx="1390" cy="2" rx="60" ry="12" fill="#a88aa8" fill-opacity="0.2"/>` + ridge(FW, FH, 200, 250, 70, 'url(#far3)', 0.5),
  lg('far1', [[0, '#5a4672'], [1, '#93627a']]) + lg('far2', [[0, '#4a3b66'], [1, '#86587a']]) + lg('far3', [[0, '#4e3c62'], [1, '#7a5272']])));

// ---------- Mid: palm-lined hills, huts and banana plants (parallax 0.4).
const MW = 2200, MH = 220;
let trees = '';
for (let x = 30; x < MW; x += 90 + rnd() * 140) trees += palm(x, MH - 50 + rnd() * 20, 100 + rnd() * 80, (rnd() - 0.5) * 50, '#33263f');
for (let x = 80; x < MW; x += 260 + rnd() * 300) trees += banana(x, MH - 36, 30 + rnd() * 16, '#36293f');
trees += hut(420, MH - 44, '#33263f') + hut(1460, MH - 40, '#33263f');
writeFileSync(`${OUT}/mid.svg`, svg(MW, MH, ridge(MW, MH, 120, 170, 120, 'url(#mid1)', 0.45) + trees + ridge(MW, MH, 172, 196, 60, '#3a2c46', 0.6), lg('mid1', [[0, '#55405e'], [1, '#6e4c66']])));

// ---------- Ground (world layer, 2400 wide): grass edge, the earth path the armies walk on, darker foreground.
// y = 0 is 30 px above the horizon; the path's centre line is the soldiers' ground line (horizon + 21).
const GW = 2400, GH = 260, HZ = 30, GL = HZ + 21;
let tufts = '';
for (let x = 0; x < GW; x += 6 + rnd() * 10) { const h = 4 + rnd() * 9; tufts += `<path d="M${r(x)},${HZ + 2} l${r(2 + rnd() * 2)},${r(-h)} l${r(2 + rnd() * 2)},${r(h)} Z" fill="#1d2619"/>`; }
let stones = ''; for (let i = 0; i < 60; i++) { const x = rnd() * GW, y = GL + 24 + rnd() * 150; stones += `<ellipse cx="${r(x)}" cy="${r(y)}" rx="${r(2 + rnd() * 5)}" ry="${r(1.2 + rnd() * 2)}" fill="#141b12" fill-opacity="0.8"/>`; }
let fg = ''; for (let x = 0; x < GW; x += 14 + rnd() * 30) { const y = GL + 40 + rnd() * 10, h = 8 + rnd() * 14; fg += `<path d="M${r(x)},${r(y)} q${r(2)},${r(-h)} ${r(-3 + rnd() * 6)},${r(-h - 4)} q${r(3)},${r(h * 0.6)} ${r(5)},${r(h + 4)} q${r(2)},${r(-h * 0.8)} ${r(6)},${r(-h)} q0,${r(h * 0.7)} ${r(-2)},${r(h)} Z" fill="#141c11"/>`; }
const marker = (x) => `<path d="M${x - 10},${HZ + 14} q-2,-8 4,-14 q-4,-8 4,-14 q6,-6 10,2 q6,6 0,12 q6,6 2,14 Z" fill="#2b2a26"/><path d="M${x - 4},${HZ - 12} q4,-4 8,0" stroke="#4a463c" stroke-width="2" fill="none"/>`;
writeFileSync(`${OUT}/ground.svg`, svg(GW, GH,
  `<rect y="${HZ}" width="${GW}" height="${GH - HZ}" fill="url(#gr)"/><rect y="${HZ + 4}" width="${GW}" height="38" fill="url(#path)"/>`
  + `<rect y="${HZ + 4}" width="${GW}" height="3" fill="#2a3422" fill-opacity="0.8"/><rect y="${HZ + 40}" width="${GW}" height="3" fill="#232c1d"/>` + tufts + marker(GW / 3) + marker((GW * 2) / 3) + stones + fg,
  lg('gr', [[0, '#2c3824'], [0.25, '#222c1c'], [1, '#121810']]) + lg('path', [[0, '#5b4c38'], [0.5, '#685640'], [1, '#4a3d2c']])));

// ---------- Bases. Player: a palisade kuta with a watchtower, nipa roof, torches and the army's banner. Gate on the right.
const kuta = (f) => {
  const P = PALETTES[f], W = 230, H = 270, base = H - 20;
  let logs = ''; for (let x = 6; x < 176; x += 13) { const h = 92 + ((x * 7) % 13); logs += `<path d="M${x},${base} v${-h} l6.5,-12 l6.5,12 v${h} Z" fill="#4e3624"/><path d="M${x + 1.5},${base - h + 4} v${h - 8}" stroke="#2b1d12" stroke-width="1.5"/>`; }
  const tower = `<path d="M30,${base - 110} v-64 h8 v64 Z M84,${base - 110} v-64 h8 v64 Z" fill="#3e2b1c"/><path d="M22,${base - 170} h78 v12 h-78 Z" fill="#4e3624"/><path d="M10,${base - 170} L61,${base - 222} L112,${base - 170} Z" fill="#8a6a3a"/><path d="M10,${base - 170} L61,${base - 222} L112,${base - 170} Z" fill="url(#thatch)"/>`
    + `<path d="M61,${base - 222} v-34" stroke="#2b1d12" stroke-width="3"/><path d="M61,${base - 256} l32,7 l-10,8 l10,8 l-32,4 Z" fill="${P.banner}"/><path d="M61,${base - 256} l32,7 l-10,8 l10,8 l-32,4" fill="none" stroke="${P.trim}" stroke-width="2"/>`;
  const gate = `<path d="M176,${base} v-84 q22,-16 44,0 v84 Z" fill="#3e2b1c"/><path d="M184,${base} v-70 q14,-10 28,0 v70 Z" fill="#120d0a"/><path d="M174,${base - 86} h48 v8 h-48 Z" fill="${P.trim}"/>`;
  const torch = (x, y) => `<circle cx="${x}" cy="${y - 8}" r="20" fill="url(#fire)"/><path d="M${x - 1.5},${y} v18 h3 v-18 Z" fill="#2b1d12"/><path d="M${x},${y - 14} q6,8 0,14 q-6,-6 0,-14 Z" fill="#ffb35a"/><path d="M${x},${y - 8} q3,4 0,8 q-3,-3 0,-8 Z" fill="#fff0c0"/>`;
  return svg(W, H, tower + logs + gate + `<path d="M0,${base} h${W} v20 h${-W} Z" fill="#1d2619"/>` + torch(170, base - 112) + torch(226, base - 112),
    rg('fire', [[0, '#ffb35a', 0.55], [1, '#ffb35a', 0]]) + `<pattern id="thatch" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0,6 L3,0 L6,6" fill="none" stroke="#5e4424" stroke-width="1.2"/></pattern>`);
};
for (const f of ['tagalog', 'pintado', 'moro', 'cordillera']) writeFileSync(`${OUT}/base-${f}.svg`, kuta(f));

// Aswang: the Gates of Biringan, two carved black pillars under a horned lintel, balete roots, a glowing portal. Opening on the left.
{
  const W = 260, H = 320, base = H - 20;
  const skull = (x, y, k = 1) => `<path d="M${x - 6 * k},${y} q0,${-9 * k} ${6 * k},${-9 * k} q${6 * k},0 ${6 * k},${9 * k} v${4 * k} h${-12 * k} Z" fill="#c5bba7"/><circle cx="${x - 2.5 * k}" cy="${y - 1 * k}" r="${1.8 * k}" fill="#1a1222"/><circle cx="${x + 2.5 * k}" cy="${y - 1 * k}" r="${1.8 * k}" fill="#1a1222"/>`;
  const pillar = (x) => `<path d="M${x - 22},${base} q-4,-80 4,-160 q-8,-30 2,-60 h32 q10,30 2,60 q8,80 4,160 Z" fill="#1c1426"/><path d="M${x - 10},${base - 20} q-4,-70 2,-140" stroke="#2e2140" stroke-width="3" fill="none"/>` + skull(x, base - 120) + skull(x, base - 190, 0.8);
  const roots = Array.from({ length: 9 }, (_, i) => { const x = 40 + i * 22 + rnd() * 10; return `<path d="M${r(x)},${base - 250} q${r((rnd() - 0.5) * 30)},${r(60 + rnd() * 40)} ${r((rnd() - 0.5) * 20)},${r(120 + rnd() * 80)}" stroke="#140f1c" stroke-width="${r(2 + rnd() * 3)}" fill="none"/>`; }).join('');
  const lintel = `<path d="M20,${base - 262} q110,-40 220,0 v22 q-110,-30 -220,0 Z" fill="#241a30"/><path d="M14,${base - 262} q-10,-30 -6,-50 q12,24 26,40 Z M246,${base - 262} q10,-30 6,-50 q-12,24 -26,40 Z" fill="#241a30"/>` + skull(130, base - 268, 1.3);
  const wisps = Array.from({ length: 5 }, () => `<circle cx="${r(70 + rnd() * 120)}" cy="${r(base - 60 - rnd() * 160)}" r="${r(2 + rnd() * 2)}" fill="#e7a6f0" fill-opacity="${r(0.5 + rnd() * 0.4)}"/>`).join('');
  writeFileSync(`${OUT}/base-aswang.svg`, svg(W, H,
    `<path d="M50,${base} v-170 q80,-90 160,0 v170 Z" fill="url(#portal)"/><path d="M50,${base} v-170 q80,-90 160,0 v170 Z" fill="none" stroke="#6b3d7a" stroke-width="4"/>` + roots + pillar(46) + pillar(214) + lintel + wisps + `<path d="M0,${base} h${W} v20 h${-W} Z" fill="#1d2619"/>`,
    `<radialGradient id="portal" cx="0.5" cy="0.62" r="0.7"><stop offset="0" stop-color="#f3b8f0"/><stop offset="0.25" stop-color="#c04fb5"/><stop offset="0.7" stop-color="#4b2a5a"/><stop offset="1" stop-color="#1a1222"/></radialGradient>`));
}

// Preview sheet: the layers assembled at the battle's logical size (1640 x 720) with the HUD bands shaded.
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1640, height: 720 } });
const img = (f, x, y) => `<img src="data:image/svg+xml;base64,${readFileSync(`${OUT}/${f}`).toString('base64')}" style="position:absolute;left:${x}px;top:${y}px">`;
await page.setContent(`<body style="margin:0;width:1640px;height:720px;position:relative;overflow:hidden;background:#0d1218">${img('sky.svg', 0, 0)}${img('far.svg', 0, 535 - 300)}${img('mid.svg', 0, 535 - 220 + 14)}${img('ground.svg', 0, 505)}${img('base-pintado.svg', -20, 556 + 20 - 270)}${img('base-aswang.svg', 1400, 556 + 20 - 320)}</body>`);
await page.waitForTimeout(300);
await page.screenshot({ path: 'docs/art/battlefield.png' });
await browser.close();
console.log('wrote battlefield layers and docs/art/battlefield.png');
