/**
 * `npm run art:silhouettes`: writes public/art/silhouettes/<id>.svg and renders the approval sheets to docs/art/.
 * Art step 1 (Master Art Direction + Silhouette Refinement brief): silhouettes only, shown large, by class, and at real battlefield scale.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { COMMANDER_ART, FIGURES, svgFor } from './figures.mjs';

const units = JSON.parse(readFileSync('src/data/units.json', 'utf8'));
const OUT = 'public/art/silhouettes';
mkdirSync(OUT, { recursive: true });
mkdirSync('docs/art', { recursive: true });

const factionOrder = ['tagalog', 'pintado', 'moro', 'cordillera', 'aswang'];
const fname = (f) => (f === 'aswang' ? 'Aswang' : units.factions[f].name);
const ids = Object.keys(units.units);
const meta = {};
for (const id of ids) {
  const u = units.units[id];
  if (!FIGURES[id]) throw new Error(`missing silhouette for ${id}`);
  meta[id] = { name: u.name, faction: u.faction, cls: u.class ? units.classes[u.class].label : 'Commander', scale: u.scale, hover: u.hover ?? 0 };
}
for (const id of COMMANDER_ART) {
  const f = id.slice(10);
  meta[id] = { name: `${fname(f).split(' ')[0]} Commander`, faction: f, cls: 'Commander', scale: units.units.commander.scale, hover: 0 };
}
for (const id of Object.keys(meta)) writeFileSync(`${OUT}/${id}.svg`, svgFor(id, { scale: meta[id].scale }));
writeFileSync(`${OUT}/index.json`, JSON.stringify(meta, null, 2) + '\n');

const svg = (id) => readFileSync(`${OUT}/${id}.svg`, 'utf8');
const inline = (id, k, flip = false) => { const s = svg(id); const w = Number(/width="(\d+)"/.exec(s)[1]), h = Number(/height="(\d+)"/.exec(s)[1]); const r = s.replace(/width="\d+" height="\d+"/, `width="${w * k}" height="${h * k}"`); return flip ? `<span style="display:inline-block;transform:scaleX(-1)">${r}</span>` : r; };
const of = (f) => ids.filter((id) => units.units[id].faction === f && id !== 'commander');
const cmdOf = (f) => `commander_${f}`;
const classes = ['infantry', 'archer', 'spearman', 'heavy', 'support'];
const byClass = (f, c) => ids.find((id) => units.units[id].faction === f && units.units[id].class === c);

const IDENT = {
  tagalog: ['Royal, disciplined, organised', 'Deep forward lunge · red headband with long streaming tails · maroon vest with a gold-and-red baldric · embroidered apron · curved blade, bow, spear, round shield, ring staff, sun banner (reference-tagalog)'],
  pintado: ['Aggressive, fierce, war-clan', 'Wild streaming hair with a red headband · red vest with crossed gold straps · gold apron · patterned capes · heater shield, sun staff, feathers · tattooed limbs (reference-pintado)'],
  moro: ['Refined, martial, disciplined', 'Green or gold turbans with a trailing cloth · long tunics with gold sashes · straight sword, bow, low spear, great axe, crescent staff, crescent banner (reference-moro)'],
  cordillera: ['Rugged, grounded, highland', 'Orange, red and gold headbands · woven red vests and aprons in gold and black bands · bolo, javelin, pike, great axe, spiral staff, green robe (reference-cordillera)'],
  aswang: ['Unnatural, corrupted, supernatural', 'Solid black predators with glowing magenta eyes · purple bat wings and magic · gold horse head (aswang-reference)'],
};
const css = `body{margin:0;background:#d9d1bf;font-family:system-ui,sans-serif;color:#1c1a16}h1{margin:0;padding:18px 28px 2px;font-size:28px}p.s{margin:0 28px 8px;font-size:14px;color:#4a4436}
.row{display:flex;gap:22px;align-items:flex-end;padding:0 28px}.cell{text-align:center}.fig{display:flex;align-items:flex-end;justify-content:center;border-bottom:3px solid #8f8670}
.lab{display:flex;flex-direction:column;margin-top:5px;font-size:14px}.lab span{font-size:11px;color:#5a5340;text-transform:uppercase;letter-spacing:.06em}h2{margin:10px 28px 0;font-size:18px;color:#5a2f2f}`;
const cell = (id, k) => { const m = meta[id]; return `<div class="cell"><div class="fig" style="padding-bottom:${(m.hover / 0.75) * k}px">${inline(id, k)}</div><div class="lab"><b>${m.name}</b><span>${m.cls}</span></div></div>`; };

/** Five faction identity sheets. */
const sheets = [];
for (const f of factionOrder) {
  const K = 1.6, list = [...of(f), cmdOf(f)];
  const w = 1900, h = 520 + (f === 'aswang' ? 120 : 0);
  sheets.push([`faction-${f}`, `<!doctype html><meta charset=utf-8><style>${css}body{width:${w}px}</style><h1>${fname(f)}: ${IDENT[f][0]}</h1><p class=s>${IDENT[f][1]}</p><div class=row style="margin-top:6px">${list.map((id) => cell(id, K)).join('')}</div>`, w, h]);
}

/** Class comparison: rows = class, columns = faction. The same class must read as the same job in every faction, and the faction must read in every class. */
const K3 = 1.3;
const head = `<div class=row style="padding-left:130px">${factionOrder.map((f) => `<h2 style="margin:0;width:${200 * K3 * 1.0}px;text-align:center">${fname(f).split(' ')[0]}</h2>`).join('')}</div>`;
const cmp = [...classes.map((c) => [c, factionOrder.map((f) => byClass(f, c))]), ['commander', factionOrder.map(cmdOf)]];
const grid = cmp.map(([c, row]) => `<div class=row style="align-items:flex-end;padding-left:20px;border-top:2px solid #b7ad94"><div style="width:110px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#5a2f2f">${c}</div>${row.map((id) => `<div class="cell" style="width:${200 * K3}px"><div class="fig" style="padding-bottom:${(meta[id].hover / 0.75) * K3}px">${inline(id, K3)}</div><div class="lab"><b>${meta[id].name}</b></div></div>`).join('')}</div>`).join('');
sheets.push(['class-comparison', `<!doctype html><meta charset=utf-8><style>${css}body{width:1480px}.row{gap:0}</style><h1>Class comparison: same job, five faction languages</h1><p class=s>Rows are classes (Infantry, Archer, Spearman, Heavy, Support, Commander); columns are factions. Silhouette only.</p>${head}${grid}`, 1480, 1900]);

/** Battlefield scale (about 0.75 px per unit): A individual lineup, B mixed faction lineup by class, C a clash with overlapping units. */
const K2 = 0.75;
const place = (id, cx, ground, k, flip = false) => `<div style="position:absolute;left:${cx}px;top:${ground - meta[id].hover * (k / 0.75)}px;transform:translate(-50%,-100%)">${inline(id, k, flip)}</div>`;
const band = (g, t) => `<div style="position:absolute;left:0;right:0;top:${g - 150}px;height:${150 + 40}px;background:linear-gradient(#5c6f82,#8f8d88 70%,#6d7a55 70.5%)"></div><div style="position:absolute;left:0;right:0;top:${g}px;height:3px;background:#46563a"></div><div class=t style="top:${g - 146}px">${t}</div>`;
const strip = (list, ground, startX, gap) => { let x = startX; return list.map((id) => { const u = x + 40; x += gap * (meta[id].scale > 1.5 ? 1.6 : meta[id].scale > 1 ? 1.1 : 1); return place(id, u, ground, K2); }).join(''); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const players = factionOrder.slice(0, 4).flatMap(of).concat(COMMANDER_ART.slice(0, 4));
const aswang = of('aswang').concat(['corrupted_soul', 'corrupted_soul', 'tikbalang', 'mangkukulam', 'manananggal']);
const mixed = classes.flatMap((c) => factionOrder.map((f) => byClass(f, c)));
const A = factionOrder.flatMap(of).concat(COMMANDER_ART);
const clashP = Array.from({ length: 16 }, () => players[Math.floor(rnd() * players.length)]);
const clashA = ['tikbalang', 'kapre', ...Array.from({ length: 13 }, () => aswang[Math.floor(rnd() * aswang.length)])];
const clash = clashP.map((id, i) => place(id, 60 + i * 48 + rnd() * 14, 1330 + rnd() * 16, K2)).join('') + clashA.map((id, i) => place(id, 1480 - i * 46 + rnd() * 14, 1330 + rnd() * 16, K2, true)).join('');
const sheet2 = `<!doctype html><meta charset=utf-8><style>body{margin:0;width:1640px;height:1380px;position:relative;overflow:hidden;background:#5c6f82;font-family:system-ui,sans-serif;color:#1c2630}.t{position:absolute;left:14px;font-size:13px;font-weight:600}</style>
${band(250, 'A. Individual lineup at real scale (standard soldier about 75 px): Tagalog, Pintado, Moro, Cordillera, Aswang, then the five commanders')}${strip(A.slice(0, 16), 250, 20, 98)}
${band(570, 'A (cont.)')}${strip(A.slice(16), 570, 20, 98)}
${band(890, 'B. Mixed faction lineup, grouped by class: Infantry / Archer / Spearman / Heavy / Support, each across all five factions')}${strip(mixed, 890, 16, 55)}
${band(1330, 'C. Clash: player factions from the left, Aswang from the right (mirrored), overlapping as in a real fight')}${clash}`;
sheets.push(['silhouette-battlefield-scale', sheet2, 1640, 1380]);


/** Revision round: the eight revised silhouettes (previous on the left, revised on the right) and the five commanders. Approved silhouettes are not redrawn: only these eight SVG files changed. */
const REVISED = ['pintado_warrior', 'pintado_marksman', 'pintado_spearman', 'commander_pintado', 'ifugao_aristocrat', 'commander_cordillera', 'mangkukulam', 'commander_aswang'];
const prev = (id, k) => readFileSync(`docs/art/previous/${id}.svg`, 'utf8').replace(/width="(\d+)" height="(\d+)"/, (_, w, h) => `width="${w * k}" height="${h * k}"`);
const rv = REVISED.map((id) => `<div class="cell" style="width:${200 * 1.5 * 2 + 20}px;display:inline-block"><div style="display:flex;align-items:flex-end"><div style="opacity:.35">${prev(id, 1.5)}</div><div style="border-bottom:3px solid #8f8670;flex:1;display:flex;justify-content:center">${inline(id, 1.5)}</div></div><div class="lab"><b>${meta[id].name}</b><span>previous (faded) / revised</span></div></div>`).join('');
sheets.push(['revision-sheet', `<!doctype html><meta charset=utf-8><style>${css}body{width:2200px}</style><h1>Revision round: the eight revised silhouettes</h1><p class=s>Pintado: crown-like heads replaced by long hair and headband (Warrior, Commander), top-knot (Marksman), knotted headcloth and ponytail (Spearman). Cordillera: Aristocrat wears a kadangyan hornbill-beak kango headdress, bead collar and a ceremonial axe-staff, upright; Commander stands tall with a draped blanket, bead collar and a plumed standard spear. Aswang: Mangkukulam is a floating, legless, many-armed hooded sorcerer with a voodoo doll on a thread and orbiting skulls; the Commander is a tall antlered, cloaked, claw-armed lord with a skull standard. All other 22 silhouettes are unchanged.</p><div style="padding:0 28px;display:flex;flex-wrap:wrap;gap:30px 40px">${rv}</div>`, 2200, 1000]);
sheets.push(['commander-variants', `<!doctype html><meta charset=utf-8><style>${css}body{width:1700px}</style><h1>Commander variants</h1><p class=s>One per faction, each with a war standard so it reads as its own tier.</p><div class=row style="margin-top:6px">${COMMANDER_ART.map((id) => cell(id, 1.7)).join('')}</div>`, 1700, 560]);

/** Master alignment pass: every silhouette before (faded) and after the stroke-weight and detail pass. */
const prevAll = (id, k) => readFileSync(`docs/art/previous-master-pass/${id}.svg`, 'utf8').replace(/width="(\d+)" height="(\d+)"/, (_, w, h) => `width="${w * k}" height="${h * k}"`);
const allIds = [...factionOrder.flatMap(of), 'commander_tagalog', ...COMMANDER_ART.slice(1)];
const cellsA = allIds.map((id) => `<div class="cell" style="display:inline-block;width:${200 * 0.9 * 2 + 10}px"><div style="display:flex;align-items:flex-end;border-bottom:3px solid #8f8670"><div style="opacity:.35">${prevAll(id, 0.9)}</div><div>${inline(id, 0.9)}</div></div><div class="lab"><b>${meta[id].name}</b></div></div>`).join('');
sheets.push(['master-alignment', `<!doctype html><meta charset=utf-8><style>${css}body{width:2100px}</style><h1>Master alignment pass: before (faded) and after</h1><p class=s>Per the master art bible: bolder limbs and weapon shafts (nothing thinner than 4.2 units, about 3 px in battle), hairline strings dropped, the Mangkukulam simplified. Shapes, poses, faction language and sizes are unchanged.</p><div style="padding:0 20px;display:flex;flex-wrap:wrap;gap:16px 10px">${cellsA}</div>`, 1900, 1500]);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
for (const [name, html, w, h] of sheets) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(html);
  await page.screenshot({ path: `docs/art/${name}.png`, fullPage: true });
  await page.close();
}
await browser.close();
console.log(`wrote ${Object.keys(meta).length} silhouettes to ${OUT} and ${sheets.length} sheets in docs/art/`);
