/**
 * Browser smoke test (SPEC §6.5): the game boots, a battle can be played to its end, and the console stays clean,
 * at 1280x720 and 1640x720. Runs against `npm run preview` on port 4173 (the CI job and `npm run smoke` start it).
 * Set CHROMIUM_PATH to use a specific browser binary.
 */
import { chromium } from 'playwright';

// Fixed seed so the smoke test is deterministic (seed 1 is a golden victory for this scenario).
const URL = (process.env.SMOKE_URL ?? 'http://localhost:4173/') + '?seed=1';
const executablePath = process.env.CHROMIUM_PATH || undefined;
const browser = await chromium.launch({ executablePath, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
const fail = (msg) => { console.error('✗', msg); failed = true; };

for (const [w, h] of [[1280, 720], [1640, 720]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.goto(URL);
    await page.waitForFunction(() => window.__game?.scene.isActive('MainMenu'), null, { timeout: 20000 });
    const size = await page.evaluate(() => [window.__game.scale.gameSize.width, window.__game.scale.gameSize.height]);
    if (size[1] !== 720 || size[0] < 1280 || size[0] > 1640) fail(`${w}x${h}: logical size ${size}`);

    // Start the first battle from the menu, let the battle AI play it at 8x speed, wait for the result panel.
    await page.evaluate(() => window.__game.scene.getScene('MainMenu').buttons[3].emit('pointerup')); // Skirmish
    await page.waitForFunction(() => window.__game.scene.isActive('Battle'), null, { timeout: 10000 });
    await page.evaluate(() => { const b = window.__game.scene.getScene('Battle'); b.auto = true; b.speed = 8; });
    await page.waitForFunction(() => !!window.__game.scene.getScene('Battle').overlay, null, { timeout: 120000 });
    const outcome = await page.evaluate(() => window.__game.scene.getScene('Battle').state.outcome);
    if (outcome !== 'victory') fail(`${w}x${h}: skirmish ended ${outcome}, expected victory`);

    // Back to the menu through the result panel's button, then confirm the menu is alive again.
    await page.evaluate(() => { const o = window.__game.scene.getScene('Battle').overlay; o.list.filter((x) => x.text?.text === 'Menu' || x.list).pop().emit('pointerup'); });
    await page.waitForFunction(() => window.__game.scene.isActive('MainMenu'), null, { timeout: 10000 });
    console.log(`✓ ${w}x${h}: boots, skirmish won with the battle AI, back to menu`);

    // Regiment battlefield (Battle System v3.4): deploy from the LEFT, advance RIGHT, the Aswang come from the RIGHT.
    await page.evaluate(() => window.__game.scene.getScene('MainMenu').fieldBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('Field'), null, { timeout: 10000 });
    await page.evaluate(() => window.__game.scene.getScene('Field').deployBtns.get('batukan').emit('pointerup'));
    await page.evaluate(() => window.__game.scene.getScene('Field').orderBtns.get('advance').emit('pointerup'));
    await page.waitForTimeout(6000);
    const f = await page.evaluate(() => { const s = window.__game.scene.getScene('Field').state; const p = s.regiments.find((r) => r.side === 'player'); const e = s.regiments.filter((r) => r.side === 'enemy'); return { px: p?.x, ex: Math.max(...e.map((r) => r.x)), n: p?.soldiers.length }; });
    if (!(f.px > 70) || f.px > 650) fail(`${w}x${h}: player regiment did not advance from the left spawn (x=${f.px})`);
    if (f.n !== 12) fail(`${w}x${h}: regiment has ${f.n} soldiers`);
    if (!(f.ex < 1260)) fail(`${w}x${h}: enemy did not advance from the right (x=${f.ex})`);
    console.log(`✓ ${w}x${h}: regiments deploy left, advance right, enemy comes from the right`);
  } catch (e) {
    fail(`${w}x${h}: ${e.message}`);
  }
  if (errors.length) fail(`${w}x${h}: console errors: ${errors.join(' | ')}`);
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
