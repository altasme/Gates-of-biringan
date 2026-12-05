/**
 * Asset intake (visual overhaul, BV-93): validate and process ONE generated image into game textures, then record it in the manifest.
 *   node tools/art/intake.mjs <asset-id> <image.png> [--check] [--manifest path] [--public dir] [--source dir]
 * What it does, by the asset's `kind` in src/assets/manifest.json:
 *  - every kind: keeps the raw original in art-source/<id>.png with its SHA-256, so any texture can be re-made from the source.
 *  - concept: stores the source only (style keys never enter the game).
 *  - texture: must be opaque; checks the four seams against the image's own detail (a visible seam fails); scales to size.w x2 (HIGH) and x1 (LOW).
 *  - object / sprite / icon / ui / portrait: needs transparency. A flat plain background (ImageGen fallback) is removed and reported; the object
 *    must not touch the image edges (cropped = rejected) and should keep about 8 % margin (warning); it is trimmed to its pixels and scaled so its
 *    target size (size.h or size.w, world px at zoom 1) is x`density` for HIGH (default 2) and half that for LOW.
 *  - parts: a character part sheet (cut-out animation). Needs real transparency; finds the separate pieces (connected areas over 200 px), sorts
 *    them left to right and names them from the manifest's `parts` list (the count must match; `mergePieces` joins the pieces of one icon,
 *    `pieceAlpha` finds pieces whose soft shadows touch); writes the whole sheet scaled by `sheetScale`
 *    (default 0.3; LOW half) and records each piece's rectangle in SOURCE pixels in files.parts, so the engine cuts frames from one texture.
 *  --seamless (textures): fixes a tile that does not wrap by cross-fading its border with a half-offset copy of itself (recorded in the notes).
 * Nothing is written when a check fails. --check validates without writing. Statuses only go missing/placeholder -> prototype; approval is the director's.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : def; };
const flag = (name) => { const i = args.indexOf(name); if (i >= 0) args.splice(i, 1); return i >= 0; };
const MANIFEST = opt('--manifest', 'src/assets/manifest.json'), PUBLIC = opt('--public', 'public'), SOURCE = opt('--source', 'art-source');
const CHECK = flag('--check');
/** --seamless (textures only): blend the tile with a half-offset copy of itself near the edges, so it wraps without a seam. Uses only the image's own pixels. */
const SEAMLESS = flag('--seamless');
const [id, input] = args;
if (!id || !input) { console.error('usage: node tools/art/intake.mjs <asset-id> <image.png> [--check]'); process.exit(2); }

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const entry = manifest.assets.find((a) => a.id === id);
if (!entry) { console.error(`✗ ${id}: not in ${MANIFEST}`); process.exit(1); }
if (entry.kind === 'parts' && !Array.isArray(entry.parts)) { console.error(`✗ ${id}: a part sheet needs "parts" (piece names, left to right) in the manifest`); process.exit(1); }
const raw = readFileSync(input);
const sha256 = createHash('sha256').update(raw).digest('hex');

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage();
const result = await page.evaluate(async ({ b64, entry, seamless }) => {
  const errors = [], notes = [];
  const img = new Image(); img.src = `data:image/png;base64,${b64}`;
  await img.decode().catch(() => errors.push('not a decodable image'));
  if (errors.length) return { errors, notes };
  const W = img.naturalWidth, H = img.naturalHeight;
  const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, W, H), d = data.data;
  // Wide interface strips (a top bar, a list row) are briefed as long thin images: for them the long side counts.
  const strip = entry.kind === 'ui' && Math.max(W, H) >= 1024 && Math.min(W, H) >= 128;
  if (Math.min(W, H) < 512 && !strip) errors.push(`too small: ${W}x${H} (expected 1024 on the short side)`);
  if (entry.kind === 'concept') return { errors, notes, W, H };
  const px = (x, y) => (y * W + x) * 4;
  // Downscale in halving steps for quality, then to the exact size.
  const scaleTo = async (src, w, h) => {
    let cur = src, cw = src.width, ch = src.height;
    while (cw / 2 >= w && ch / 2 >= h) { const n = new OffscreenCanvas(Math.round(cw / 2), Math.round(ch / 2)), ng = n.getContext('2d'); ng.imageSmoothingQuality = 'high'; ng.drawImage(cur, 0, 0, n.width, n.height); cur = n; cw = n.width; ch = n.height; }
    const out = new OffscreenCanvas(w, h), og = out.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(cur, 0, 0, w, h);
    const blob = await out.convertToBlob({ type: 'image/webp', quality: 0.92 });
    return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
  };
  const toB64 = (canvas, w, h) => scaleTo(canvas, w, h);

  if (entry.kind === 'parts') {
    let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 16) clear++;
    if (clear < W * H * 0.2) { errors.push('a part sheet needs a real transparent background'); return { errors, notes, W, H }; }
    const seen = new Uint8Array(W * H), rects = [], cut = entry.pieceAlpha ?? 12;
    for (let k0 = 0; k0 < W * H; k0++) {
      if (seen[k0] || d[k0 * 4 + 3] <= cut) continue;
      let n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; const st = [k0]; seen[k0] = 1;
      while (st.length) { const k = st.pop(), x = k % W, y = (k / W) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const nb of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1]) if (nb >= 0 && !seen[nb] && d[nb * 4 + 3] > cut) { seen[nb] = 1; st.push(nb); } }
      if (n > 200) rects.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1]);
    }
    // mergePieces: an icon drawn in several pieces (a broken circle, a broken spear, a plus beside a head) is one cell. Pieces that share most of
    // their width are merged first, until the count matches the names.
    if (entry.mergePieces) while (rects.length > entry.parts.length) {
      let best = [-Infinity, 0, 1];
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
        const A = rects[i], B = rects[j], ov = Math.min(A[0] + A[2], B[0] + B[2]) - Math.max(A[0], B[0]), r = ov / Math.min(A[2], B[2]);
        if (r > best[0]) best = [r, i, j];
      }
      const A = rects[best[1]], B = rects[best[2]], x0 = Math.min(A[0], B[0]), y0 = Math.min(A[1], B[1]);
      rects[best[1]] = [x0, y0, Math.max(A[0] + A[2], B[0] + B[2]) - x0, Math.max(A[1] + A[3], B[1] + B[3]) - y0]; rects.splice(best[2], 1);
    }
    rects.sort((a, b) => a[0] - b[0]);
    // pieceAlpha above 12 finds pieces whose soft shadows touch; each rectangle then grows back by `piecePad` source px to keep the shadow.
    if (cut > 12 && entry.piecePad) for (const r of rects) { const p = entry.piecePad; r[0] = Math.max(0, r[0] - p); r[1] = Math.max(0, r[1] - p); r[2] = Math.min(W - r[0], r[2] + 2 * p); r[3] = Math.min(H - r[1], r[3] + 2 * p); }
    notes.push(`${rects.length} pieces found`);
    if (rects.length !== entry.parts.length) { errors.push(`found ${rects.length} pieces, the manifest names ${entry.parts.length}; pieces must not touch`); return { errors, notes, W, H }; }
    const sc = entry.sheetScale ?? 0.3, ow = Math.round(W * sc), oh = Math.round(H * sc);
    return { errors, notes, W, H, outW: ow, outH: oh, parts: Object.fromEntries(entry.parts.map((name, i) => [name, rects[i]])), high: await toB64(cv, ow, oh), low: await toB64(cv, Math.round(ow / 2), Math.round(oh / 2)) };
  }
  if (entry.kind === 'texture') {
    if (seamless) {
      // Weight 1 in the middle, falling to 0 at the edges (smooth, 22 % band); the half-offset copy is continuous across the original edges.
      const src = new Uint8ClampedArray(d), band = 0.22, sm = (t) => t * t * (3 - 2 * t);
      const wOf = (u) => { const e = Math.min(u, 1 - u) / band; return e >= 1 ? 1 : sm(Math.max(0, e)); };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const w = Math.min(wOf(x / W), wOf(y / H)), i = px(x, y), j = px((x + W / 2) % W, (y + H / 2) % H);
        for (let c = 0; c < 3; c++) d[i + c] = src[i + c] * w + src[j + c] * (1 - w);
      }
      g.putImageData(data, 0, 0);
      notes.push('made seamless: border cross-faded with a half-offset copy of itself (22 % band)');
    }
    let transparent = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) transparent++;
    if (transparent > W * H * 0.001) errors.push('a ground texture must be opaque');
    // Seam check: the jump across each wrap edge, against the image's own typical neighbour difference.
    const diff = (a, b) => Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2]);
    let lr = 0, base = 0, tb = 0, baseV = 0;
    for (let y = 0; y < H; y++) { lr += diff(px(0, y), px(W - 1, y)); base += diff(px(W / 2, y), px(W / 2 + 1, y)); }
    for (let x = 0; x < W; x++) { tb += diff(px(x, 0), px(x, H - 1)); baseV += diff(px(x, H / 2), px(x, H / 2 + 1)); }
    const rH = lr / Math.max(1, base), rV = tb / Math.max(1, baseV);
    notes.push(`seams: left-right ${rH.toFixed(2)}x, top-bottom ${rV.toFixed(2)}x the normal neighbour difference`);
    if (rH > 2.5 || rV > 2.5) errors.push('not seamless: a visible seam at the tile edge (more than 2.5x the normal detail)');
    const dens = entry.density ?? 2, tw = entry.size.w * dens, th = entry.size.h * dens;
    return { errors, notes, W, H, outW: tw, outH: th, high: await toB64(cv, tw, th), low: await toB64(cv, tw / 2, th / 2) };
  }

  // Portraits keep their painted background: scaled whole to the target size.
  if (entry.kind === 'portrait') {
    const dens = entry.density ?? 2, ow = Math.round(entry.size.w * dens), oh = Math.round(entry.size.h * dens);
    return { errors, notes, W, H, outW: ow, outH: oh, high: await toB64(cv, ow, oh), low: await toB64(cv, Math.round(ow / 2), Math.round(oh / 2)) };
  }
  // Transparent kinds. A flat plain background is removed by flood fill from the edges.
  let transparent = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 16) transparent++;
  if (transparent < W * H * 0.02) {
    const corners = [px(0, 0), px(W - 1, 0), px(0, H - 1), px(W - 1, H - 1)];
    const c0 = [d[corners[0]], d[corners[0] + 1], d[corners[0] + 2]];
    const flat = corners.every((c) => Math.abs(d[c] - c0[0]) + Math.abs(d[c + 1] - c0[1]) + Math.abs(d[c + 2] - c0[2]) < 24);
    if (!flat) errors.push('no transparency and no flat background to remove');
    else {
      const tol = 40, seen = new Uint8Array(W * H), q = [];
      const near = (i) => Math.abs(d[i] - c0[0]) + Math.abs(d[i + 1] - c0[1]) + Math.abs(d[i + 2] - c0[2]) < tol;
      for (let x = 0; x < W; x++) q.push(x, (H - 1) * W + x); for (let y = 0; y < H; y++) q.push(y * W, y * W + W - 1);
      let removed = 0;
      while (q.length) { const k = q.pop(); if (seen[k]) continue; seen[k] = 1; const i = k * 4; if (!near(i)) continue; d[i + 3] = 0; removed++; const x = k % W, y = (k / W) | 0; if (x > 0) q.push(k - 1); if (x < W - 1) q.push(k + 1); if (y > 0) q.push(k - W); if (y < H - 1) q.push(k + W); }
      // Enclosed pockets of background (gaps between trunks, inside arches): near-background regions the edge fill could not reach.
      // Only large ones go (small light areas are real highlights: bone, flowers, foam).
      const lbl = new Int32Array(W * H), close = (i) => Math.abs(d[i] - c0[0]) + Math.abs(d[i + 1] - c0[1]) + Math.abs(d[i + 2] - c0[2]) < 30;
      let pockets = 0, pocketPx = 0;
      for (let k0 = 0; k0 < W * H; k0++) {
        if (lbl[k0] || d[k0 * 4 + 3] === 0 || !close(k0 * 4)) continue;
        const comp = [k0], st = [k0]; lbl[k0] = 1;
        while (st.length) { const k = st.pop(), x = k % W, y = (k / W) | 0; for (const n of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1]) if (n >= 0 && !lbl[n] && d[n * 4 + 3] !== 0 && close(n * 4)) { lbl[n] = 1; st.push(n); comp.push(n); } }
        if (comp.length >= 140) { for (const k of comp) d[k * 4 + 3] = 0; pockets++; pocketPx += comp.length; }
      }
      if (pockets) notes.push(`${pockets} enclosed background pockets removed (${pocketPx} px)`);
      // Soft edge and colour decontamination: pixels next to removed ones get alpha from their distance to the background colour, and the
      // background mixed into them is taken out again (c = (observed - (1 - a) * bg) / a), so no pale rim remains.
      const edge = [];
      for (let k = 0; k < W * H; k++) { const i = k * 4; if (d[i + 3] === 0) continue; const x = k % W, y = (k / W) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && d[(ny * W + nx) * 4 + 3] === 0) { edge.push(k); dy = 3; break; } } }
      for (const k of edge) {
        const i = k * 4, e = Math.abs(d[i] - c0[0]) + Math.abs(d[i + 1] - c0[1]) + Math.abs(d[i + 2] - c0[2]), a = Math.min(1, e / 140);
        if (a < 0.08) { d[i + 3] = 0; continue; }
        for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, Math.round((d[i + c] - (1 - a) * c0[c]) / a)));
        d[i + 3] = Math.round(255 * a);
      }
      g.putImageData(data, 0, 0);
      notes.push(`flat background removed (${Math.round((removed / (W * H)) * 100)} % of the image); check the edges by eye`);
    }
  }
  if (errors.length) return { errors, notes, W, H };
  // Animation strip (entry.frames = N poses side by side): split into the N separate poses, align each on its planted foot (lowest pixel) and its
  // body centre (mean x of the torso band), pack them into equal cells and scale so the tallest pose is size.h world px at the asset's density.
  if (entry.frames) {
    const seen = new Uint8Array(W * H), comps = [];
    for (let k0 = 0; k0 < W * H; k0++) {
      if (seen[k0] || d[k0 * 4 + 3] <= 12) continue;
      let n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; const st = [k0]; seen[k0] = 1;
      while (st.length) { const k = st.pop(), x = k % W, y = (k / W) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const nb of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1]) if (nb >= 0 && !seen[nb] && d[nb * 4 + 3] > 12) { seen[nb] = 1; st.push(nb); } }
      comps.push({ n, x0, y0, x1, y1 });
    }
    const big = comps.filter((c) => c.n > 3000).sort((a, b) => a.x0 - b.x0);
    // Small specks (a detached banner tail, a gap in a strap) join the pose whose box they fall in.
    notes.push(`${big.length} poses found`);
    if (big.length !== entry.frames) { errors.push(`found ${big.length} poses, expected ${entry.frames}; poses must not touch`); return { errors, notes, W, H }; }
    const touches = big.some((c) => c.x0 <= 1 || c.y0 <= 1 || c.x1 >= W - 2 || c.y1 >= H - 2);
    if (touches) errors.push('a pose touches the image edge (cropped)');
    for (const c of big) {
      const band0 = c.y0 + (c.y1 - c.y0) * 0.45, band1 = c.y0 + (c.y1 - c.y0) * 0.62; let sx = 0, sn = 0;
      for (let y = Math.round(band0); y <= band1; y++) for (let x = c.x0; x <= c.x1; x++) if (d[px(x, y) + 3] > 128) { sx += x; sn++; }
      c.cx = sn ? sx / sn : (c.x0 + c.x1) / 2;
    }
    const left = Math.max(...big.map((c) => c.cx - c.x0)), right = Math.max(...big.map((c) => c.x1 - c.cx)), up = Math.max(...big.map((c) => c.y1 - c.y0));
    const tallest = Math.max(...big.map((c) => c.y1 - c.y0 + 1)), sc = (entry.size.h * (entry.density ?? 2)) / tallest;
    const cw = Math.ceil((left + right + 6) * sc), ch = Math.ceil((up + 6) * sc);
    const strip = new OffscreenCanvas(cw * big.length, ch), sg = strip.getContext('2d'); sg.imageSmoothingQuality = 'high';
    big.forEach((c, i) => {
      // Only this pose's own pixels (by its box), drawn so its foot sits on the cell bottom and its body centre on the cell centre.
      const w0 = c.x1 - c.x0 + 1, h0 = c.y1 - c.y0 + 1, tile = new OffscreenCanvas(w0, h0); tile.getContext('2d').drawImage(cv, c.x0, c.y0, w0, h0, 0, 0, w0, h0);
      const dx = i * cw + (left + 3 - (c.cx - c.x0)) * sc, dy = ch - 3 * sc - h0 * sc;
      sg.drawImage(tile, dx, dy, w0 * sc, h0 * sc);
    });
    notes.push(`cells ${cw}x${ch} at density ${entry.density ?? 2}; poses aligned on foot and body centre`);
    const half = new OffscreenCanvas(Math.round(strip.width / 2), Math.round(ch / 2)); half.getContext('2d').drawImage(strip, 0, 0, half.width, half.height);
    const enc = async (c) => { const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.92 }); return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); }); };
    return { errors, notes, W, H, outW: strip.width, outH: ch, frameInfo: { count: big.length, cellW: cw, cellH: ch, anchor: [(left + 3) / (left + right + 6), 1 - 3 / (up + 6)] }, high: await enc(strip), low: await enc(half) };
  }
  // Bounding box of the object's pixels; it must not be cropped.
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[px(x, y) + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { errors: ['the image is empty after removing the background'], notes, W, H };
  const m = Math.min(x0 / W, y0 / H, (W - 1 - x1) / W, (H - 1 - y1) / H);
  if (m <= 0.002 && entry.allowEdge) notes.push('touches the image edge: accepted for a stretched strip (allowEdge)');
  else if (m <= 0.002) errors.push('the object touches the image edge (cropped); regenerate with more empty margin');
  else if (m < 0.08) notes.push(`margin only ${Math.round(m * 100)} % (8 % asked); fine if nothing is cut off`);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  notes.push(`object ${bw}x${bh} px in a ${W}x${H} image`);
  const trim = new OffscreenCanvas(bw + 4, bh + 4); trim.getContext('2d').drawImage(cv, x0 - 2, y0 - 2, bw + 4, bh + 4, 0, 0, bw + 4, bh + 4);
  const k = entry.size.h ? entry.size.h / bh : entry.size.w / bw;
  const dens = entry.density ?? 2, ow = Math.max(2, Math.round((bw + 4) * k * dens)), oh = Math.max(2, Math.round((bh + 4) * k * dens));
  return { errors, notes, W, H, outW: ow, outH: oh, high: await toB64(trim, ow, oh), low: await toB64(trim, Math.max(1, Math.round(ow / 2)), Math.max(1, Math.round(oh / 2))) };
}, { b64: raw.toString('base64'), entry, seamless: SEAMLESS });
await browser.close();

for (const n of result.notes ?? []) console.log(`  · ${n}`);
if (result.errors.length) { for (const e of result.errors) console.error(`✗ ${id}: ${e}`); process.exit(1); }
console.log(`✓ ${id}: ${entry.kind} ${result.W}x${result.H}${result.outW ? ` -> ${result.outW}x${result.outH} (HIGH)` : ''}`);
if (CHECK) process.exit(0);

const srcFile = `${SOURCE}/${id}.png`;
mkdirSync(dirname(srcFile), { recursive: true }); copyFileSync(input, srcFile);
if (entry.kind !== 'concept') {
  const rel = (q) => `${manifest.dirs[q]}/${entry.category}/${id}.webp`;
  for (const [q, b64] of [['high', result.high], ['low', result.low]]) { const f = `${PUBLIC}/${rel(q)}`; mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, Buffer.from(b64, 'base64')); }
  if (result.frameInfo) entry.files = { high: rel('high'), low: rel('low'), w: result.outW, h: result.outH, density: entry.density ?? 2, frames: result.frameInfo };
  else entry.files = entry.kind === 'parts' ? { high: rel('high'), low: rel('low'), w: result.outW, h: result.outH, sheetScale: entry.sheetScale ?? 0.3, parts: result.parts } : { high: rel('high'), low: rel('low'), w: result.outW, h: result.outH, density: entry.density ?? 2 };
}
entry.source = { file: srcFile, sha256, intake: new Date().toISOString().slice(0, 10), ...(result.notes.length ? { notes: result.notes } : {}) };
if (entry.status === 'missing' || entry.status === 'placeholder') entry.status = 'prototype';
writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
console.log(`  recorded in ${MANIFEST} (status ${entry.status}); source kept as ${srcFile}`);
