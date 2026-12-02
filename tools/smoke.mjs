/**
 * Browser smoke test (SPEC §6.5, Build Spec v4.0 §22): the game boots, the battle screen works (empty start, deploy, orders, Rally,
 * RETREAT = run back to base, RESET), a battle can be played to its end by the battle AI, and the console stays clean,
 * at 1280x720 and 1640x720. Runs against `npm run preview` on port 4173 (the CI job and `npm run smoke` start it).
 */
import { chromium } from 'playwright';

// Fixed seed so the run is deterministic.
const URL = (process.env.SMOKE_URL ?? 'http://localhost:4173/') + '?seed=1';
const executablePath = process.env.CHROMIUM_PATH || undefined;
const browser = await chromium.launch({ executablePath, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
const fail = (msg) => { console.error('✗', msg); failed = true; };
const scene = (page, fn, arg) => page.evaluate(fn, arg);
const deployBtn = (page, id) => page.evaluate((i) => window.__game.scene.getScene('Field').deploy.button(i).emit('pointerup'), id);

for (const [w, h] of [[1280, 720], [1640, 720]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const tag = `${w}x${h}`;
  try {
    await page.goto(URL);
    await page.waitForFunction(() => window.__game?.scene.isActive('MainMenu'), null, { timeout: 20000 });
    const size = await scene(page, () => [window.__game.scale.gameSize.width, window.__game.scale.gameSize.height]);
    if (size[1] !== 720 || size[0] < 1280 || size[0] > 1640) fail(`${tag}: logical size ${size}`);
    await scene(page, () => window.__game.scene.getScene('MainMenu').battleBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('Field'), null, { timeout: 10000 });
    const ui = () => scene(page, () => { const sc = window.__game.scene.getScene('Field'); const s = sc.state;
      return { phase: s.phase, command: s.command, morale: s.morale, soldiers: s.soldiers.filter((o) => o.id !== s.leaderId).length + s.spawning.reduce((n, j) => n + j.left, 0), order: s.order, cooldown: s.rallyCooldown, buttons: ['commander', 'pintado_warrior', 'pintado_marksman', 'pintado_spearman', 'pintado_berserker', 'pintado_shaman'].map((id) => !!sc.deploy.button(id)) }; });

    // Start state: Ready, Command 10, morale 100, an EMPTY battlefield, all six deploy buttons, order HOLD.
    const start = await ui();
    if (start.phase !== 'ready' || start.command !== 3 || start.morale !== 100 || start.soldiers !== 0 || start.order !== 'hold' || start.buttons.includes(false)) fail(`${tag}: unexpected start ${JSON.stringify(start)}`);

    // Deploy from the LEFT (one soldier per tap), ADVANCE to the RIGHT; the Aswang then walk out of the RIGHT-hand base.
    await deployBtn(page, 'commander'); await deployBtn(page, 'pintado_warrior'); // one tap = the whole group of 8 Warriors
    await scene(page, () => window.__game.scene.getScene('Field').tactical.button('charge').emit('pointerup'));
    await page.waitForFunction(() => { const s = window.__game.scene.getScene('Field').state; const p = s.soldiers.filter((o) => o.side === 'player'); const e = s.soldiers.filter((o) => o.side === 'enemy');
      return p.length >= 9 && Math.max(...p.map((o) => o.x)) > 220 && e.length > 0 && Math.min(...e.map((o) => o.x)) < 3300; }, null, { timeout: 150000 }); // the Aswang gate is at x 3480 on the 3600-unit lane: 3300 means they have walked out
    const f = await ui();
    if (f.command < 1.9 || f.command > 6 || f.soldiers < 9 || f.order !== 'charge' || f.phase !== 'active') fail(`${tag}: deploy/order wrong ${JSON.stringify(f)}`);

    // Rally (the commander is on the field): cooldown starts.
    await scene(page, () => window.__game.scene.getScene('Field').tactical.rallyBtn.emit('pointerup'));
    if ((await ui()).cooldown < 40) fail(`${tag}: RALLY did not start its cooldown`);

    // RETREAT is an ordinary order: the army turns back and runs to its base, and the battle goes on (it does not end or withdraw).
    const frontBefore = await scene(page, () => Math.max(...window.__game.scene.getScene('Field').state.soldiers.filter((o) => o.side === 'player').map((o) => o.x)));
    await scene(page, () => window.__game.scene.getScene('Field').tactical.button('retreat').emit('pointerup'));
    await page.waitForTimeout(2500);
    const rt = await scene(page, () => { const s = window.__game.scene.getScene('Field').state; return { phase: s.phase, order: s.order, front: Math.max(...s.soldiers.filter((o) => o.side === 'player').map((o) => o.x)) }; });
    if (rt.phase !== 'active' || rt.order !== 'retreat' || !(rt.front < frontBefore)) fail(`${tag}: RETREAT did not turn the army back ${JSON.stringify({ frontBefore, ...rt })}`);

    // RESET restores the initial test.
    await scene(page, () => window.__game.scene.getScene('Field').debug.reset.emit('pointerup'));
    await page.waitForTimeout(600);
    const reset = await ui();
    if (reset.phase !== 'ready' || reset.command !== 3 || reset.soldiers !== 0 || reset.order !== 'hold' || reset.morale !== 100) fail(`${tag}: RESET did not restore the test ${JSON.stringify(reset)}`);

    // A whole battle: the battle AI plays at 8x speed until victory or defeat.
    await scene(page, () => { const sc = window.__game.scene.getScene('Field'); sc.auto = true; sc.speed = 8; });
    await page.waitForFunction(() => ['victory', 'defeat'].includes(window.__game.scene.getScene('Field').state.phase), null, { timeout: 240000 });
    const end = await scene(page, () => { const s = window.__game.scene.getScene('Field').state; return { phase: s.phase, killed: s.killed }; });
    if (end.killed.player + end.killed.enemy === 0) fail(`${tag}: battle ended with no combat`);
    await scene(page, () => window.__game.scene.getScene('Field').hud.back.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('MainMenu'), null, { timeout: 10000 });
    // Settings and the device test: open Settings, run a very short device test, check it reports numbers and a recommendation, apply nothing, go back.
    await scene(page, () => window.__game.scene.getScene('MainMenu').settingsBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('Settings'), null, { timeout: 15000 });
    await scene(page, () => window.__game.scene.start('DeviceTest', { ms: 400 }));
    await page.waitForFunction(() => window.__game.scene.getScene('DeviceTest')?.result, null, { timeout: 90000 });
    const bench = await scene(page, () => window.__game.scene.getScene('DeviceTest').result);
    if (bench.stages.length !== 4 || bench.stages.some((s) => !(s.fps > 0)) || !['high', 'low'].includes(bench.recommended)) fail(`${tag}: device test result wrong ${JSON.stringify(bench)}`);
    await scene(page, () => window.__game.scene.start('MainMenu'));
    await page.waitForFunction(() => window.__game.scene.isActive('MainMenu'), null, { timeout: 10000 });

    // The silhouette approval screen loads all 32 silhouettes and its zoom buttons work.
    await scene(page, () => window.__game.scene.getScene('MainMenu').silhouetteBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('Silhouettes'), null, { timeout: 15000 });
    await page.waitForFunction(() => Object.keys(window.__game.textures.list).filter((k) => k.startsWith('sil-')).length === 32, null, { timeout: 15000 });
    await scene(page, () => { const sc = window.__game.scene.getScene('Silhouettes'); sc.btns[2].emit('pointerup'); sc.btns[4].emit('pointerup'); sc.btns[0].emit('pointerup'); });
    await page.waitForFunction(() => window.__game.scene.isActive('MainMenu'), null, { timeout: 10000 });
    console.log(`✓ ${tag}: boots, empty start, deploy left, advance right, Aswang from the right, Rally, RETREAT runs back, RESET, battle played to ${end.phase}, silhouette screen, back to menu`);
  } catch (e) {
    fail(`${tag}: ${e.message}`);
  }
  if (errors.length) fail(`${tag}: console errors: ${errors.join(' | ')}`);
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
