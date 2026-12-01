/**
 * Browser smoke test (SPEC §6.5, Build Spec v4.0 §22): the game boots, the battle screen works (deploy, orders, field limit,
 * LOSE 3, RESET), a battle can be played to its end by the battle AI, and the console stays clean, at 1280x720 and 1640x720.
 * Runs against `npm run preview` on port 4173 (the CI job and `npm run smoke` start it). Set CHROMIUM_PATH for a specific browser.
 */
import { chromium } from 'playwright';

// Fixed seed so the run is deterministic.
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
  const tag = `${w}x${h}`;
  try {
    await page.goto(URL);
    await page.waitForFunction(() => window.__game?.scene.isActive('MainMenu'), null, { timeout: 20000 });
    const size = await page.evaluate(() => [window.__game.scale.gameSize.width, window.__game.scale.gameSize.height]);
    if (size[1] !== 720 || size[0] < 1280 || size[0] > 1640) fail(`${tag}: logical size ${size}`);

    await page.evaluate(() => window.__game.scene.getScene('MainMenu').battleBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('Field'), null, { timeout: 10000 });
    const ui = () => page.evaluate(() => { const sc = window.__game.scene.getScene('Field'); const s = sc.state;
      return { phase: s.phase, command: s.command, soldiers: s.soldiers.length + s.spawning.reduce((n, j) => n + j.left, 0), order: s.order,
        tigbangkawEnabled: sc.deploy.button('tigbangkaw').alpha === 1, tamingan: sc.deploy.button('tamingan').alpha === 1 }; });

    // Start state: Ready, Command 10, an EMPTY battlefield (0 soldiers), Tigbangkaw (x0) disabled, order HOLD.
    const start = await ui();
    if (start.phase !== 'ready' || start.command !== 10 || start.soldiers !== 0 || start.order !== 'hold') fail(`${tag}: unexpected start ${JSON.stringify(start)}`);
    if (start.tigbangkawEnabled) fail(`${tag}: Tigbangkaw (x0) should be disabled`);

    // Deploy from the LEFT, ADVANCE to the RIGHT; the Aswang then walk out of the RIGHT-hand base.
    await page.evaluate(() => window.__game.scene.getScene('Field').deploy.button('batukan').emit('pointerup'));
    await page.evaluate(() => window.__game.scene.getScene('Field').tactical.button('advance').emit('pointerup'));
    // Wait for the real condition instead of a fixed time: CI machines render slowly, which slows the simulation clock.
    await page.waitForFunction(() => { const s = window.__game.scene.getScene('Field').state; const p = s.soldiers.filter((o) => o.side === 'player'); const e = s.soldiers.filter((o) => o.side === 'enemy');
      return p.length > 0 && Math.max(...p.map((o) => o.x)) > 220 && Math.min(...e.map((o) => o.x)) < 2100; }, null, { timeout: 60000 });
    const f = await page.evaluate(() => { const s = window.__game.scene.getScene('Field').state; const p = s.soldiers.filter((o) => o.side === 'player'); const e = s.soldiers.filter((o) => o.side === 'enemy'); return { px: Math.max(...p.map((o) => o.x)), n: p.length + s.spawning.reduce((n, j) => n + j.left, 0), ex: Math.min(...e.map((o) => o.x)), command: s.command, order: s.order, phase: s.phase }; });
    if (f.px > 1400) fail(`${tag}: player soldiers jumped too far (x=${f.px})`);
    if (f.n !== 12 || f.command !== 9 || f.order !== 'advance' || f.phase !== 'active') fail(`${tag}: deploy/order wrong ${JSON.stringify(f)}`);

    // Debug controls: LOSE 3 removes three player soldiers; RESET restores the initial test.
    await page.waitForFunction(() => window.__game.scene.getScene('Field').state.spawning.length === 0, null, { timeout: 30000 });
    const beforeLose = (await ui()).soldiers;
    await page.evaluate(() => window.__game.scene.getScene('Field').debug.lose.emit('pointerup'));
    const lost = await ui();
    if (lost.soldiers !== beforeLose - 3) fail(`${tag}: LOSE 3 went from ${beforeLose} to ${lost.soldiers} soldiers`);
    await page.evaluate(() => window.__game.scene.getScene('Field').debug.reset.emit('pointerup'));
    await page.waitForTimeout(600);
    const reset = await ui();
    if (reset.phase !== 'ready' || reset.command !== 10 || reset.soldiers !== 0 || reset.order !== 'hold') fail(`${tag}: RESET did not restore the test ${JSON.stringify(reset)}`);

    // A whole battle: the battle AI plays at 8x speed until victory or defeat.
    await page.evaluate(() => { const sc = window.__game.scene.getScene('Field'); sc.auto = true; sc.speed = 8; });
    await page.waitForFunction(() => ['victory', 'defeat'].includes(window.__game.scene.getScene('Field').state.phase), null, { timeout: 150000 });
    const end = await page.evaluate(() => { const s = window.__game.scene.getScene('Field').state; return { phase: s.phase, killed: s.killed }; });
    if (end.killed.player + end.killed.enemy === 0) fail(`${tag}: battle ended with no combat`);
    // Deployment is refused and orders are locked once the battle has ended; BACK returns to the menu.
    const locked = await page.evaluate(() => { const sc = window.__game.scene.getScene('Field'); return sc.deploy.button('tamingan').alpha < 1 || sc.state.reserve.length === 0; });
    if (!locked) fail(`${tag}: deployment still open after the battle ended`);
    await page.evaluate(() => window.__game.scene.getScene('Field').hud.back.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('MainMenu'), null, { timeout: 10000 });
    console.log(`✓ ${tag}: boots, deploy left, advance right, enemy from the right, LOSE 3, RESET, battle played to ${end.phase}, back to menu`);
  } catch (e) {
    fail(`${tag}: ${e.message}`);
  }
  if (errors.length) fail(`${tag}: console errors: ${errors.join(' | ')}`);
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
