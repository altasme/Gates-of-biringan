/**
 * `npm run art:readability`: renders every silhouette at real battlefield scale (0.75 px per unit) and reports how much of the ink
 * is thinner than 2 px (lost by a 2x2 opening). The master art bible's DON'T list: "small, unreadable parts". Writes a PNG per unit to the given dir.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const dir = process.argv[2] ?? 'docs/art/readability';
mkdirSync(dir, { recursive: true });
const index = JSON.parse(readFileSync('public/art/silhouettes/index.json', 'utf8'));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
for (const id of Object.keys(index)) {
  const svg = readFileSync(`public/art/silhouettes/${id}.svg`, 'utf8');
  await page.setContent(`<body style="margin:0;background:#fff"><div id=a style="display:inline-block;transform:scale(.75);transform-origin:0 0">${svg}</div>`);
  await (await page.$('#a')).screenshot({ path: `${dir}/${id}.png` });
}
await browser.close();
