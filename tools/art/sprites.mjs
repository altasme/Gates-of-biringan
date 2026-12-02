/**
 * `npm run art:sprites`: art step 4, real frame animation. Draws every clip of every figure (anims in anim.mjs, rig in figures.mjs),
 * trims each frame to its ink, packs one texture atlas per figure and writes:
 *   public/art/units/<id>.webp + <id>.json   (Phaser JSON-hash atlas with trimmed frames; frame names `<clip>_<n>`)
 *   src/render/unitArt.json                   (per figure: clips with fps / loop / impact frame, origin, pixel density)
 * Frames are rasterised at 2x the battle size (0.75 px per unit) so they stay sharp on phone screens; very large figures are capped
 * to keep texture memory reasonable on mobile.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { COMMANDER_ART, frameSvg, rigInfo } from './figures.mjs';
import { clipsFor, FLYERS, MUZZLE, PROJECTILE, STYLE, WALK_AMP } from './anim.mjs';

// QUALITY=low: the same figures at half the pixel density (1x instead of 2x) for weaker phones, into public/art/units-low plus src/render/unitArt.low.json (pixel density only).
const LOW = process.env.QUALITY === 'low';
const OUT = LOW ? 'public/art/units-low' : 'public/art/units';
mkdirSync(OUT, { recursive: true });
const units = JSON.parse(readFileSync('src/data/units.json', 'utf8')).units;
const ids = [...Object.keys(units).filter((id) => id !== 'commander' && id !== 'aswang_lord'), ...COMMANDER_ART];
const only = process.argv[2] ? new Set(process.argv[2].split(',')) : null;
const BOX = [-200, -250, 400, 290]; // figure units: room for raised weapons, flags and a full fall backwards; feet on y = 0
const PX_PER_UNIT = 0.75, DENSITY = LOW ? 1 : 2, MAX_PX = LOW ? 1.0 : 2.0;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage();
const META = LOW ? 'src/render/unitArt.low.json' : 'src/render/unitArt.json';
const meta = only ? JSON.parse(readFileSync(META, 'utf8')) : {};
let bytes = 0;
for (const id of ids) {
  if (only && !only.has(id)) continue;
  const scale = id.startsWith('commander_') ? units.commander.scale : units[id].scale;
  const px = Math.min(PX_PER_UNIT * DENSITY * scale, MAX_PX);
  const clips = clipsFor(id);
  const frames = Object.entries(clips).flatMap(([name, c]) => c.frames.map((pose, i) => ({ name: `${name}_${i}`, svg: frameSvg(id, pose, { px, box: BOX }) })));
  const out = await page.evaluate(async (frames) => {
    const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(s))); });
    const cut = [];
    for (const f of frames) {
      const img = await load(f.svg);
      const W = img.width, H = img.height, c = new OffscreenCanvas(W, H), g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, W, H).data;
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(W - 1, x1 + 1); y1 = Math.min(H - 1, y1 + 1);
      cut.push({ name: f.name, src: c, W, H, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
    }
    // Shelf packing, tallest first, 2 px padding.
    const pad = 2, area = cut.reduce((a, f) => a + (f.w + pad) * (f.h + pad), 0);
    const maxW = Math.min(4096, Math.max(512, 2 ** Math.ceil(Math.log2(Math.sqrt(area * 1.15)))));
    let x = 0, y = 0, row = 0;
    for (const f of [...cut].sort((a, b) => b.h - a.h)) {
      if (x + f.w > maxW) { x = 0; y += row + pad; row = 0; }
      f.ax = x; f.ay = y; x += f.w + pad; row = Math.max(row, f.h);
    }
    const AW = maxW, AH = y + row;
    const atlas = new OffscreenCanvas(AW, AH), ag = atlas.getContext('2d');
    for (const f of cut) ag.drawImage(f.src, f.x, f.y, f.w, f.h, f.ax, f.ay, f.w, f.h);
    const blob = await atlas.convertToBlob({ type: 'image/webp', quality: 1 });
    const b64 = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(blob); });
    const json = { frames: Object.fromEntries(cut.map((f) => [f.name, { frame: { x: f.ax, y: f.ay, w: f.w, h: f.h }, rotated: false, trimmed: true, spriteSourceSize: { x: f.x, y: f.y, w: f.w, h: f.h }, sourceSize: { w: f.W, h: f.H } }])), meta: { size: { w: AW, h: AH }, scale: '1' } };
    return { b64, json, AW, AH };
  }, frames);
  const buf = Buffer.from(out.b64, 'base64');
  bytes += buf.length;
  out.json.meta.image = `${id}.webp`;
  writeFileSync(`${OUT}/${id}.webp`, buf);
  writeFileSync(`${OUT}/${id}.json`, JSON.stringify(out.json));
  // Ground covered per walk cycle (art units): each leg's stance pushes the body 2 L sin(amp), two stances per cycle.
  frameSvg(id, clips.idle.frames[0], { px: 0.1, box: BOX });
  const stride = FLYERS.has(id) ? 0 : Math.round(4 * Math.abs(rigInfo().hipY) * Math.sin((WALK_AMP * Math.PI) / 180) * 0.92 * 10) / 10;
  meta[id] = {
    px, style: STYLE[id], ...(PROJECTILE[id] ? { projectile: PROJECTILE[id] } : {}), ...(MUZZLE[id] ? { muzzle: MUZZLE[id] } : {}), origin: [-BOX[0] / BOX[2], -BOX[1] / BOX[3]],
    clips: Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { frames: c.frames.length, fps: c.fps, loop: c.loop, ...(c.impact !== undefined ? { impact: c.impact } : {}), ...(n === 'walk' ? { stride } : {}) }])),
  };
  console.log(`${id.padEnd(22)} ${frames.length} frames  atlas ${out.AW}x${out.AH}  ${(buf.length / 1024).toFixed(0)} KB`);
}
writeFileSync(META, JSON.stringify(meta, null, 2) + '\n');
await browser.close();
console.log(`total ${(bytes / 1024 / 1024).toFixed(2)} MB`);
