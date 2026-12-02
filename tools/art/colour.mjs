/**
 * `npm run art:colour`: art step 3, the colour pass. Writes public/art/colour/<id>.svg (the approved silhouettes with the faction palette
 * and rim light; the shapes are not redrawn) and renders the colour approval sheets to docs/art/colour-*.png.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { PALETTES, svgFor } from './figures.mjs';

const OUT = 'public/art/colour';
mkdirSync(OUT, { recursive: true });
const meta = JSON.parse(readFileSync('public/art/silhouettes/index.json', 'utf8'));
const ids = Object.keys(meta);
for (const id of ids) writeFileSync(`${OUT}/${id}.svg`, svgFor(id, { scale: meta[id].scale, colour: true }));
writeFileSync(`${OUT}/index.json`, JSON.stringify(meta, null, 2) + '\n');

const factions = ['tagalog', 'pintado', 'moro', 'cordillera', 'aswang'];
const fname = { tagalog: 'Tagalog Rajahnate', pintado: 'Visayan Pintado', moro: 'Moro Sultanate', cordillera: 'Cordillera Highland Alliance', aswang: 'Aswang' };
const classes = ['infantry', 'archer', 'spearman', 'heavy', 'support'];
const svg = (id) => readFileSync(`${OUT}/${id}.svg`, 'utf8');
const inline = (id, k, flip = false) => { const s = svg(id); const r = s.replace(/width="(\d+)" height="(\d+)"/, (_, w, h) => `width="${w * k}" height="${h * k}"`).replace(/id="rim"/g, `id="rim${id}${k}"`).replace(/url\(#rim\)/g, `url(#rim${id}${k})`); return flip ? `<span style="display:inline-block;transform:scaleX(-1)">${r}</span>` : r; };
const unitsOf = (f) => ids.filter((id) => meta[id].faction === f && id !== 'commander' && !id.startsWith('commander_'));
const cmd = (f) => `commander_${f}`;
const byClass = (f, c) => ids.find((id) => meta[id].faction === f && meta[id].cls.toLowerCase() === c);
const cell = (id, k) => `<div class="cell"><div class="fig" style="padding-bottom:${(meta[id].hover / 0.75) * k}px">${inline(id, k)}</div><div class="lab"><b>${meta[id].name}</b><span>${meta[id].cls}</span></div></div>`;
const css = (bg) => `body{margin:0;background:${bg};font-family:system-ui,sans-serif;color:#e8e2d0}h1{margin:0;padding:18px 28px 2px;font-size:26px}p.s{margin:0 28px 8px;font-size:14px;color:#b9b3a1;max-width:1500px}
.row{display:flex;gap:22px;align-items:flex-end;padding:0 28px}.cell{text-align:center}.fig{display:flex;align-items:flex-end;justify-content:center;border-bottom:3px solid #4a5a3c}
.lab{display:flex;flex-direction:column;margin-top:5px;font-size:14px}.lab span{font-size:11px;color:#9a9482;text-transform:uppercase;letter-spacing:.06em}h2{margin:10px 28px 0;font-size:18px}`;
const NIGHT = '#20242C';
const sheets = [];

for (const f of factions) {
  const list = [...unitsOf(f), cmd(f)];
  sheets.push([`colour-faction-${f}`, `<!doctype html><meta charset=utf-8><style>${css(NIGHT)}body{width:2250px}</style><h1>${fname[f]}: colour pass</h1><p class=s>Master palette with the faction accents proposed below. Shapes are the approved silhouettes, unchanged.</p><div class=row style="margin-top:6px">${list.map((id) => cell(id, 1.6)).join('')}</div>`, 2250, 560]);
}

const K = 1.3;
const head = `<div class=row style="padding-left:130px;gap:0">${factions.map((f) => `<h2 style="margin:0;width:${200 * K}px;text-align:center">${fname[f].split(' ')[0]}</h2>`).join('')}</div>`;
const grid = [...classes.map((c) => [c, factions.map((f) => byClass(f, c))]), ['commander', factions.map(cmd)]].map(([c, row]) => `<div class=row style="gap:0;padding-left:20px;border-top:2px solid #3a4452"><div style="width:110px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#d9a85a">${c}</div>${row.map((id) => `<div class=cell style="width:${200 * K}px"><div class=fig style="padding-bottom:${(meta[id].hover / 0.75) * K}px">${inline(id, K)}</div><div class=lab><b>${meta[id].name}</b></div></div>`).join('')}</div>`).join('');
sheets.push(['colour-class-comparison', `<!doctype html><meta charset=utf-8><style>${css(NIGHT)}body{width:1480px}</style><h1>Class comparison in colour</h1><p class=s>Rows: classes. Columns: factions.</p>${head}${grid}`, 1480, 1900]);

// Battlefield scale on the game's own night backdrop, then the same strips in greyscale (faction/class must read without colour).
const K2 = 0.75;
const place = (id, cx, ground, flip = false) => `<div style="position:absolute;left:${cx}px;top:${ground - meta[id].hover}px;transform:translate(-50%,-100%)">${inline(id, K2, flip)}</div>`;
const band = (g, t) => `<div style="position:absolute;left:0;right:0;top:${g - 150}px;height:190px;background:linear-gradient(#0e1a2b,#1d3350 70%,#2d4a2b 70.5%)"></div><div style="position:absolute;left:0;right:0;top:${g}px;height:3px;background:#1f3320"></div><div class=t style="top:${g - 146}px">${t}</div>`;
const strip = (list, ground, gap) => { let x = 20; return list.map((id) => { const u = x + 40; x += gap * (meta[id].scale > 1.5 ? 1.6 : meta[id].scale > 1 ? 1.1 : 1); return place(id, u, ground); }).join(''); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mixed = classes.flatMap((c) => factions.map((f) => byClass(f, c)));
const A = factions.flatMap(unitsOf).concat(factions.map(cmd));
const players = factions.slice(0, 4).flatMap(unitsOf).concat(factions.slice(0, 4).map(cmd));
const aswang = unitsOf('aswang').concat(['corrupted_soul', 'corrupted_soul', 'mangkukulam', 'manananggal']);
const clashP = Array.from({ length: 16 }, () => players[Math.floor(rnd() * players.length)]);
const clashA = ['tikbalang', 'kapre', ...Array.from({ length: 13 }, () => aswang[Math.floor(rnd() * aswang.length)])];
const clash = clashP.map((id, i) => place(id, 60 + i * 48 + rnd() * 14, 1160 + rnd() * 16)).join('') + clashA.map((id, i) => place(id, 1480 - i * 46 + rnd() * 14, 1160 + rnd() * 16, true)).join('');
const field = (filter) => `<!doctype html><meta charset=utf-8><style>body{margin:0;width:1640px;height:1230px;position:relative;overflow:hidden;background:#0e1a2b;font-family:system-ui,sans-serif;color:#d8d2c0;filter:${filter}}.t{position:absolute;left:14px;font-size:13px;font-weight:600}</style>
${band(250, 'A. Individual lineup at real scale on the game night backdrop (standard soldier about 75 px)')}${strip(A.slice(0, 16), 250, 98)}
${band(560, 'A (cont.)')}${strip(A.slice(16), 560, 98)}
${band(870, 'B. Mixed lineup by class: Infantry / Archer / Spearman / Heavy / Support across all five factions')}${strip(mixed, 870, 55)}
${band(1160, 'C. Clash with overlapping units; Aswang mirrored')}${clash}`;
sheets.push(['colour-battlefield-scale', field('none'), 1640, 1230]);
sheets.push(['colour-greyscale-check', field('grayscale(1)'), 1640, 1230]);

const roles = ['cloth', 'cape', 'trim', 'head', 'shield', 'banner', 'feather'];
const sw = (c) => `<span style="display:inline-block;width:46px;height:30px;background:${c};border:1px solid #556;margin:3px;vertical-align:middle"></span>`;
const base = [['Battlefield', '#20242C'], ['Antique Gold', '#B79A5B'], ['Blood Red', '#773E3B'], ['Forest Green', '#526B51'], ['Weathered Steel', '#7C898C'], ['Bone', '#C5BBA7']];
const proposed = new Set(['#D9A848', '#20242C', '#B8602E', '#A83A32', '#7A3B2A', '#D9803F', '#8F3B36', '#3F5A47', '#8FB596', '#9A5A34', '#6B4A2E', '#3F5F86', '#6F95BF', '#6B3D7A', '#4B2A5A', '#C04FB5', '#6B2340', '#B070C8', '#6B4A2E']);
const rowsP = factions.map((f) => `<tr><td style="padding:6px 14px;font-weight:700">${fname[f]}</td><td>${roles.map((r) => `${sw(PALETTES[f][r])}<small style="color:#9a9482">${r}${proposed.has(PALETTES[f][r].toUpperCase()) ? '*' : ''}</small>`).join(' ')}</td></tr>`).join('');
sheets.push(['colour-palette', `<!doctype html><meta charset=utf-8><style>${css(NIGHT)}body{width:1900px}td{padding:4px}</style><h1>Colour palette</h1><p class=s>Master art bible palette: ${base.map(([n, c]) => `${sw(c)}${n} ${c}`).join(' &nbsp; ')}<br>Role colours per faction. * = proposed by me, outside the six master colours, awaiting director approval. Aswang bodies are tinted per unit (flesh, hide, bark).</p><table>${rowsP}</table>`, 1900, 460]);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
for (const [name, html, w, h] of sheets) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(html);
  await page.screenshot({ path: `docs/art/${name}.png`, fullPage: true });
  await page.close();
}
await browser.close();
console.log(`wrote ${ids.length} coloured figures to ${OUT} and ${sheets.length} sheets`);

// Detail pass (session 20): previous colour pass (left, uniform faction outline, crossed straps) against the detailed clothing and
// weapons (right, no outline), plus the two revised silhouettes in ink. Previous files: docs/art/previous-detail-pass/.
{
  const prevC = (id, k) => readFileSync(`docs/art/previous-detail-pass/${id}.svg`, 'utf8').replace(/width="(\d+)" height="(\d+)"/, (_, w, h) => `width="${w * k}" height="${h * k}"`).replace(/id="rim"/g, `id="prev${id}"`).replace(/url\(#rim\)/g, `url(#prev${id})`);
  const inkNow = (id, k) => readFileSync(`public/art/silhouettes/${id}.svg`, 'utf8').replace(/width="(\d+)" height="(\d+)"/, (_, w, h) => `width="${w * k}" height="${h * k}"`);
  const pair = (a, b, label) => `<div class=cell style="display:inline-block;margin:0 18px 18px 0"><div style="display:flex;align-items:flex-end;border-bottom:3px solid #4a5a3c">${a}${b}</div><div class=lab><b>${label}</b><span>before / after</span></div></div>`;
  const detail = ['tagalog_warrior', 'pintado_warrior', 'moro_infantry', 'bontoc_warrior', 'commander_cordillera', 'corrupted_soul', 'pintado_spearman', 'kapre'].map((id) => pair(prevC(id, 1.4), inline(id, 1.4), meta[id].name)).join('');
  const ink = ['pintado_spearman', 'kapre'].map((id) => pair(prevC(`${id}.ink`, 1.4), inkNow(id, 1.4), `${meta[id].name} (silhouette)`)).join('');
  const html = `<!doctype html><meta charset=utf-8><style>${css(NIGHT)}body{width:2400px}</style><h1>Detail pass: faction identity in clothing and weapons</h1><p class=s>Director: no faction outline; faction identity from detailed weapons and clothing. Left of each pair the previous colour pass, right the detail pass. Blades carry a bright edge, gold guards and pommels, wooden grips and shafts; Tagalog: painted kalasag, gold hem and baldric, kampilan tassel; Pintado: bordered bahag, red waist cloth, lacquered plate with rivets; Moro: gold-edged robes and waist sash, turban jewel, kris with gold hilt, crescent shield; Cordillera: woven stripes in bone, ink and indigo, painted shields, bead collars; Aswang: glowing eyes, ribs, claws, wing veins, club grain. Last row: the two revised silhouettes (Pintado Spearman thickened, Kapre club).</p><div style="padding:0 28px">${detail}</div><div style="margin:0 28px;padding:10px 0 0 10px;background:#8f8d88;color:#1c1a16;display:inline-block">${ink}</div>`;
  const browser2 = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser2.newPage({ viewport: { width: 2400, height: 800 } });
  await page.setContent(html);
  await page.screenshot({ path: 'docs/art/detail-pass.png', fullPage: true });
  await browser2.close();
}

// Aswang to the director's reference (BV-37): the reference sheet, then previous (left, faded) and new (right), colour and ink. Previous files: docs/art/previous-aswang-monsters/.
{
  const ids = ['corrupted_soul', 'manananggal', 'tikbalang', 'kapre', 'mangkukulam', 'commander_aswang'];
  const scaled = (s, k, tag) => s.replace(/width="(\d+)" height="(\d+)"/, (_, w, h) => `width="${w * k}" height="${h * k}"`).replace(/id="rim"/g, `id="${tag}"`).replace(/url\(#rim\)/g, `url(#${tag})`);
  const prev = (id, ink) => scaled(readFileSync(`docs/art/previous-aswang-monsters/${id}${ink ? '.ink' : ''}.svg`, 'utf8'), 1.1, `p${id}${ink}`);
  const now = (id, ink) => scaled(readFileSync(`public/art/${ink ? 'silhouettes' : 'colour'}/${id}.svg`, 'utf8'), 1.1, `n${id}${ink}`);
  const row = (ink) => ids.map((id) => `<div class=cell style="display:inline-block;margin:0 14px 14px 0"><div style="display:flex;align-items:flex-end;border-bottom:3px solid #4a5a3c"><div style="opacity:.55">${prev(id, ink)}</div>${now(id, ink)}</div><div class=lab><b>${meta[id].name}</b><span>before / after</span></div></div>`).join('');
  const html = `<!doctype html><meta charset=utf-8><style>${css(NIGHT)}body{width:3000px}</style><h1>Aswang drawn to the director's reference</h1><p class=s>Reference (below): solid black predators, glowing magenta eyes, purple wings and magic, a gold horse head. Director's answers: the Tikbalang keeps its spear; the Aswang Lord's wings replace the war standard; the Kapre keeps the knotted club; no attack effects yet. Side view only. Left of each pair the previous design (faded), right the new one.</p><img src="data:image/webp;base64,${readFileSync('docs/art/aswang-reference.webp').toString('base64')}" style="margin:0 28px 14px;width:1300px"><div style="padding:0 28px">${row(false)}</div><div style="margin:0 28px;padding:10px 0 0 10px;background:#8f8d88;color:#1c1a16;display:inline-block">${row(true)}</div>`;
  const browser3 = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser3.newPage({ viewport: { width: 3000, height: 800 } });
  await page.setContent(html);
  await page.screenshot({ path: 'docs/art/aswang-redesign.png', fullPage: true });
  await browser3.close();
}

// Human factions drawn to the director's roster references (BV-38): each reference, then the new roster with the previous art faded.
{
  const rowsH = { tagalog: ['tagalog_warrior', 'tagalog_bowman', 'tagalog_spearman', 'tagalog_champion', 'tagalog_conjurer', 'commander_tagalog'], pintado: ['pintado_warrior', 'pintado_marksman', 'pintado_spearman', 'pintado_berserker', 'pintado_shaman', 'commander_pintado'], moro: ['moro_infantry', 'moro_ranger', 'moro_spearguard', 'moro_executioner', 'moro_mystic', 'commander_moro'], cordillera: ['bontoc_warrior', 'kalinga_sharpshooter', 'ifugao_pikeman', 'ifugao_aristocrat', 'ibaloi_healer', 'commander_cordillera'] };
  const sc = (s, k, tag) => s.replace(/width="(\d+)" height="(\d+)"/, (_, w, h) => `width="${w * k}" height="${h * k}"`).replace(/id="rim"/g, `id="${tag}"`).replace(/url\(#rim\)/g, `url(#${tag})`);
  const pair = (id) => `<div class=cell style="display:inline-block;margin:0 6px 6px 0"><div style="display:flex;align-items:flex-end;border-bottom:3px solid #8f8670"><div style="opacity:.35">${sc(readFileSync(`docs/art/previous-human-reference/${id}.svg`, 'utf8'), 0.9, `ph${id}`)}</div>${sc(readFileSync(`${OUT}/${id}.svg`, 'utf8'), 1.5, `nh${id}`)}</div><div class=lab style="color:#2b2418"><b>${meta[id].name}</b></div></div>`;
  const html = `<!doctype html><meta charset=utf-8><style>${css('#efe4c8')}body{width:2700px;color:#2b2418}h1{color:#2b2418}h2{color:#5a2f2f}p.s{color:#4a4436}</style><h1>Human factions drawn to the director's roster references</h1><p class=s>Each faction: the reference, then the new roster (right of each pair) with the previous art faded on the left. Shared language: deep forward lunge, headband or turban with tails streaming behind, embroidered vest, belt and apron, weapon thrust forward. Pintado limbs keep their tattoos.</p>`
    + Object.entries(rowsH).map(([f, ids]) => `<h2>${fname[f]}</h2><img src="data:image/webp;base64,${readFileSync(`docs/art/reference-${f}.webp`).toString('base64')}" style="margin:4px 28px;width:1400px"><div style="padding:0 28px">${ids.map(pair).join('')}</div>`).join('');
  const browser4 = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser4.newPage({ viewport: { width: 2700, height: 800 } });
  await page.setContent(html);
  await page.screenshot({ path: 'docs/art/human-reference.png', fullPage: true });
  await browser4.close();
}
