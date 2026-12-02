/**
 * `npm run art:silhouettes`: writes public/art/silhouettes/<unit>.svg and renders the approval sheets to docs/art/.
 * Art step 1 (Master Art Direction): silhouettes only, shown large and then at real battlefield scale.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { FIGURES, svgFor } from './figures.mjs';

const units = JSON.parse(readFileSync('src/data/units.json', 'utf8'));
const OUT = 'public/art/silhouettes';
mkdirSync(OUT, { recursive: true });
mkdirSync('docs/art', { recursive: true });

const ids = Object.keys(units.units);
const meta = {};
for (const id of ids) {
  const u = units.units[id];
  if (!FIGURES[id]) throw new Error(`missing silhouette for ${id}`);
  meta[id] = { name: u.name, faction: u.faction, cls: u.class ? units.classes[u.class].label : 'Commander', scale: u.scale, hover: u.hover ?? 0 };
  writeFileSync(`${OUT}/${id}.svg`, svgFor(id, { scale: u.scale, hover: 0 }));
}
writeFileSync(`${OUT}/index.json`, JSON.stringify(meta, null, 2) + '\n');

const factionOrder = ['tagalog', 'pintado', 'moro', 'cordillera', 'aswang'];
const factionName = (f) => units.factions[f].name;
const svg = (id) => readFileSync(`${OUT}/${id}.svg`, 'utf8');
const inline = (id, k) => { const s = svg(id); const w = Number(/width="(\d+)"/.exec(s)[1]), h = Number(/height="(\d+)"/.exec(s)[1]); return s.replace(/width="\d+" height="\d+"/, `width="${w * k}" height="${h * k}"`); };

/** SHEET 1: every silhouette large, by faction, labelled with unit and class. */
const K1 = 1.25;
const rows = factionOrder.map((f) => {
  const list = ids.filter((id) => units.units[id].faction === f);
  if (f === 'tagalog') list.push('commander');
  const cells = list.map((id) => {
    const m = meta[id]; const lift = m.hover / 0.75 * K1;
    return `<div class="cell"><div class="fig" style="padding-bottom:${lift}px">${inline(id, K1)}</div><div class="lab"><b>${m.name}</b><span>${m.cls}</span></div></div>`;
  }).join('');
  return `<section><h2>${f === 'aswang' ? 'Aswang' : factionName(f)}</h2><div class="row">${cells}</div></section>`;
}).join('');
const sheet1 = `<!doctype html><meta charset=utf-8><style>
body{margin:0;background:#d9d1bf;font-family:system-ui,sans-serif;color:#1c1a16;width:1900px}
h1{margin:0;padding:20px 28px 6px;font-size:30px}p.s{margin:0 28px 10px;font-size:15px;color:#4a4436}
section{padding:6px 28px 14px;border-top:2px solid #b7ad94}h2{margin:6px 0 0;font-size:19px;letter-spacing:.04em;color:#5a2f2f}
.row{display:flex;gap:26px;align-items:flex-end;justify-content:flex-start}.cell{text-align:center}
.fig{display:flex;align-items:flex-end;justify-content:center;border-bottom:3px solid #8f8670}.lab{display:flex;flex-direction:column;margin-top:5px;font-size:15px}.lab span{font-size:12px;color:#5a5340;text-transform:uppercase;letter-spacing:.06em}
</style><h1>Gates of Biringan: silhouette approval sheet (art step 1)</h1><p class=s>Original designs, silhouette only. No colour, no detail. Judge shape, weapon, class and faction at a glance. Sizes follow the game: Heavy larger, Tikbalang and Kapre towering, Manananggal in the upper lane.</p>${rows}`;

/** SHEET 2: the same silhouettes at REAL battlefield scale (about 0.75 px per unit): two rows of the whole roster and a mixed crowd. The backdrop is a lighter dusk than the game's so pure ink reads; final units will be coloured and lit. */
const K2 = 0.75;
const all = factionOrder.flatMap((f) => ids.filter((id) => units.units[id].faction === f)).concat(['commander']);
const place = (id, cx, ground, k) => { const m = meta[id]; return `<div style="position:absolute;left:${cx}px;top:${ground - m.hover * (k / 0.75)}px;transform:translate(-50%,-100%)">${inline(id, k)}</div>`; };
const strip = (list, ground, k, startX, step) => { let gx = startX; return list.map((id) => { const w = Number(/width="(\d+)"/.exec(svg(id))[1]) * k; const html = place(id, gx + w / 2, ground, k); gx += Math.max(step, w * 0.62 + 10); return html; }).join(''); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const crowdIds = Array.from({ length: 30 }, () => all[Math.floor(rnd() * all.length)]);
const crowd = crowdIds.map((id, i) => place(id, 50 + i * 53 + rnd() * 16, 1010 + rnd() * 16, K2)).join('');
const band = (g) => `<div style="position:absolute;left:0;right:0;top:${g - 150}px;height:${150 + 40}px;background:linear-gradient(#5c6f82,#8f8d88 70%,#6d7a55 70.5%)"></div><div style="position:absolute;left:0;right:0;top:${g}px;height:3px;background:#46563a"></div>`;
const sheet2 = `<!doctype html><meta charset=utf-8><style>body{margin:0;width:1640px;height:1090px;position:relative;overflow:hidden;background:#5c6f82;font-family:system-ui,sans-serif;color:#1c2630}.t{position:absolute;left:14px;font-size:14px;font-weight:600}</style>
<div class=t style="top:8px">Silhouettes at REAL battlefield scale (about 75 px for a standard soldier). Row 1 and 2: the whole roster in order Tagalog, Pintado, Moro, Cordillera, Aswang, commander. Row 3: a mixed crowd, as in a fight. Ink on a lighter dusk than the game's so shapes read; final units are coloured and lit.</div>
${band(330)}${strip(all.slice(0, 14), 330, K2, 24, 66)}
${band(690)}${strip(all.slice(14), 690, K2, 24, 66)}
${band(1010)}${crowd}`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
for (const [name, html, w, h] of [['silhouette-sheet', sheet1, 1900, 1400], ['silhouette-battlefield-scale', sheet2, 1640, 1090]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(html);
  await page.screenshot({ path: `docs/art/${name}.png`, fullPage: name === 'silhouette-sheet' });
  await page.close();
}
await browser.close();
console.log(`wrote ${ids.length} silhouettes to ${OUT} and docs/art/silhouette-sheet.png, silhouette-battlefield-scale.png`);
