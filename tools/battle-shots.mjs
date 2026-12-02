/**
 * Battle screenshots for art review: `node tools/battle-shots.mjs <outDir>` against `npm run preview` (port 4173).
 * Deploys the whole test army, lets the battle AI play, and captures the field at several moments (1640x720, device scale 2).
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const out = process.argv[2] ?? 'docs/art/battle';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1640, height: 720 }, deviceScaleFactor: Number(process.env.DPR ?? 2) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto((process.env.URL ?? 'http://localhost:4173/') + '?seed=3&auto=1');
await page.waitForFunction(() => window.__game?.scene.isActive('MainMenu'), null, { timeout: 20000 });
await page.evaluate(() => window.__game.scene.getScene('MainMenu').battleBtn.emit('pointerup'));
await page.waitForFunction(() => window.__game.scene.isActive('Field'), null, { timeout: 20000 });
const shots = (process.env.AT ?? '4,12,20,30').split(',').map(Number);
let t = 0;
for (const at of shots) {
  await page.waitForTimeout((at - t) * 1000); t = at;
  await page.screenshot({ path: `${out}/battle-${String(at).padStart(2, '0')}s.png` });
}
console.log(errors.length ? `console errors:\n${errors.join('\n')}` : 'no console errors');
await browser.close();
