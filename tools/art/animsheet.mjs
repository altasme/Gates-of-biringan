/**
 * `npm run art:animsheet`: animation approval sheets (art step 4). One sheet per faction, one row per figure, every frame of
 * idle / walk / attack / hit / death in order, drawn from the same rig and clips as the battle atlases. docs/art/animation-<faction>.png
 */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { COMMANDER_ART, frameSvg } from './figures.mjs';
import { clipsFor } from './anim.mjs';

const registry = JSON.parse(readFileSync('src/data/units.json', 'utf8')), units = registry.units;
const factions = Object.fromEntries(Object.entries(registry.factions).map(([id, f]) => [id, f.name])); // display names come from the faction registry
const BOX = [-125, -200, 250, 225];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
for (const [f, name] of Object.entries(factions)) {
  const ids = [...Object.keys(units).filter((id) => units[id].faction === f && id !== 'commander'), COMMANDER_ART.find((c) => c.endsWith(f))];
  const head = Object.entries(clipsFor(ids[0])).map(([n, c]) => `<div style="width:${c.frames.length * 154}px;border-bottom:2px solid #b79a5b;margin-right:10px">${n.toUpperCase()} <small>${c.frames.length} frames · ${c.fps} fps${c.loop ? ' · loop' : ''}</small></div>`).join('');
  const rows = ids.map((id) => {
    const scale = Math.min(id.startsWith('commander_') ? 1.2 : units[id].scale, 1.6), k = 0.6 / Math.max(1, scale / 1.2);
    const clips = clipsFor(id);
    return `<div class=row><div class=lab>${id.replace(/_/g, ' ')}</div>${Object.entries(clips).map(([, c]) => `<div class=clip>${c.frames.map((p, i) => `<div class="f${c.impact === i ? ' hit' : ''}">${frameSvg(id, p, { px: k, box: BOX })}</div>`).join('')}</div>`).join('')}</div>`;
  }).join('');
  const html = `<!doctype html><meta charset=utf-8><style>body{margin:0;background:#2b2838;font-family:system-ui,sans-serif;color:#e8e2d0;width:4300px}h1{margin:0;padding:16px 24px 4px;font-size:26px}p{margin:0 24px 8px;color:#b9b3a1;font-size:14px}
.hd{display:flex;padding:0 24px 4px 184px;font-size:13px;font-weight:700;color:#e9cf8a}.row{display:flex;align-items:flex-end;padding:0 24px;border-bottom:1px solid #3d3950}.lab{width:160px;font-size:13px;font-weight:700;text-transform:capitalize;padding-bottom:8px}
.clip{display:flex;margin-right:10px}.f{width:150px;display:flex;justify-content:center;margin-right:4px}.f svg{width:150px;height:auto}.hit{background:#4a3a2a;border-radius:6px}</style>
<h1>${name}: frame animation</h1><p>Every frame drawn from the approved silhouettes by the pose rig (no redrawing). Highlighted frame: where the blow lands or the shot leaves.</p><div class=hd>${head}</div>${rows}`;
  const page = await browser.newPage({ viewport: { width: 4300, height: 400 } });
  await page.setContent(html);
  await page.screenshot({ path: `docs/art/animation-${f}.png`, fullPage: true });
  await page.close();
}
await browser.close();
console.log('wrote docs/art/animation-<faction>.png');
