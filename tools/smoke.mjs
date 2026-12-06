/**
 * Browser smoke test (SPEC §6.5, Build Spec v4.0 §22): the game boots, the battle screen works (empty start, deploy, orders, Rally,
 * RETREAT = run back to base, RESET), a battle can be played to its end by the battle AI, and the console stays clean,
 * at 1280x720 and 1640x720. Runs against `npm run preview` on port 4173 (the CI job and `npm run smoke` start it).
 * Note: actions that only press a button use `void`, so the page never returns a Phaser object (Playwright would try to serialise the whole game graph and can die with ERR_STRING_TOO_LONG).
 */
import { chromium } from 'playwright';

// Fixed seed so the run is deterministic.
const URL = (process.env.SMOKE_URL ?? 'http://localhost:4173/') + '?seed=1';
const executablePath = process.env.CHROMIUM_PATH || undefined;
const browser = await chromium.launch({ executablePath, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
const fail = (msg) => { console.error('✗', msg); failed = true; };
// A call's result is copied back to Node: never return a game object (scene.start returns the scene plugin, i.e. the whole game graph) -- use void.
const scene = (page, fn, arg) => page.evaluate(fn, arg);
// Tap the enemy army until the briefing shows: the map ignores taps while it is locked (turn banners, transitions), exactly as for a player.
const tapEnemy = async (page, armyId) => {
  for (let n = 0; n < 12; n++) {
    await page.waitForFunction(() => { const w = window.__game.scene.getScene('World'); return w.game_state && !w.locked; }, null, { timeout: 20000 });
    await scene(page, (id) => { const w = window.__game.scene.getScene('World'); if (w.selectedArmy !== id) w.selectArmy(id); w.tapWorld(w.markerAt('army-99')); }, armyId);
    if (await page.waitForSelector('[data-testid="battle-briefing"]', { timeout: 1500 }).then(() => true, () => false)) return;
  }
};
// FIGHT starts the Field scene asynchronously (autosave first); a Field from an earlier battle may still be live, so wait for the NEW start.
const clickFight = async (page) => {
  await scene(page, () => { const F = window.__game.scene.getScene('Field'); globalThis.__fieldStarts = 0; if (!F.__hooked) { const oi = F.init; F.init = function (d) { globalThis.__fieldStarts++; return oi.call(this, d); }; F.__hooked = true; } });
  await page.click('[data-testid="briefing-fight"]');
  await page.waitForFunction(() => globalThis.__fieldStarts > 0 && window.__game.scene.isActive('Field') && window.__game.scene.getScene('Field').hud, null, { timeout: 15000 });
};
// A player reads the end-of-turn report (it is shown once the map is free) before acting on.
const readReports = async (page) => {
  for (let quiet = 0, n = 0; quiet < 3 && n < 30; n++) {
    const up = await page.evaluate(() => { const b = document.querySelector('[data-testid="report-continue"]'); if (b) b.click(); return !!b; });
    quiet = up ? 0 : quiet + 1; await page.waitForTimeout(400);
  }
};
const deployBtn = (page, id) => page.evaluate((i) => void window.__game.scene.getScene('Field').deploy.button(i).emit('pointerup'), id);

const SIZES = process.env.SMOKE_SIZES ? process.env.SMOKE_SIZES.split(',').map((x) => x.split('x').map(Number)) : [[1280, 720], [1640, 720]]; // SMOKE_SIZES=1640x720 runs one size
for (const [w, h] of SIZES) {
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
    await scene(page, () => void window.__game.scene.getScene('MainMenu').battleBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('Field'), null, { timeout: 10000 });
    const ui = () => scene(page, () => { const sc = window.__game.scene.getScene('Field'); const s = sc.state;
      return { phase: s.phase, command: s.command, morale: s.morale, soldiers: s.soldiers.filter((o) => o.id !== s.leaderId).length + s.spawning.reduce((n, j) => n + j.left, 0), order: s.order, cooldown: s.rallyCooldown, buttons: ['commander', 'pintado_warrior', 'pintado_marksman', 'pintado_spearman', 'pintado_berserker', 'pintado_shaman'].map((id) => !!sc.deploy.button(id)) }; });

    // Start state: Ready, Command 10, morale 100, an EMPTY battlefield, all six deploy buttons, order HOLD.
    const start = await ui();
    if (start.phase !== 'ready' || start.command !== 3 || start.morale !== 100 || start.soldiers !== 0 || start.order !== 'hold' || start.buttons.includes(false)) fail(`${tag}: unexpected start ${JSON.stringify(start)}`);

    // Deploy from the LEFT (one soldier per tap), ADVANCE to the RIGHT; the Aswang then walk out of the RIGHT-hand base.
    await deployBtn(page, 'commander'); await deployBtn(page, 'pintado_warrior'); // one tap = the whole group of 8 Warriors
    await scene(page, () => void window.__game.scene.getScene('Field').tactical.button('charge').emit('pointerup'));
    await page.waitForFunction(() => { const s = window.__game.scene.getScene('Field').state; const p = s.soldiers.filter((o) => o.side === 'player'); const e = s.soldiers.filter((o) => o.side === 'enemy');
      return p.length >= 9 && Math.max(...p.map((o) => o.x)) > 220 && e.length > 0 && Math.min(...e.map((o) => o.x)) < 3300; }, null, { timeout: 150000 }); // the Aswang gate is at x 3480 on the 3600-unit lane: 3300 means they have walked out
    const f = await ui();
    if (f.command < 1.9 || f.command > 6 || f.soldiers < 9 || f.order !== 'charge' || f.phase !== 'active') fail(`${tag}: deploy/order wrong ${JSON.stringify(f)}`);

    // Rally (the commander is on the field): cooldown starts.
    await scene(page, () => void window.__game.scene.getScene('Field').tactical.rallyBtn.emit('pointerup'));
    if ((await ui()).cooldown < 40) fail(`${tag}: RALLY did not start its cooldown`);

    // RETREAT is an ordinary order: the army turns back and runs to its base, and the battle goes on (it does not end or withdraw).
    const frontBefore = await scene(page, () => Math.max(...window.__game.scene.getScene('Field').state.soldiers.filter((o) => o.side === 'player').map((o) => o.x)));
    await scene(page, () => void window.__game.scene.getScene('Field').tactical.button('retreat').emit('pointerup'));
    await page.waitForTimeout(2500);
    const rt = await scene(page, () => { const s = window.__game.scene.getScene('Field').state; return { phase: s.phase, order: s.order, front: Math.max(...s.soldiers.filter((o) => o.side === 'player').map((o) => o.x)) }; });
    if (rt.phase !== 'active' || rt.order !== 'retreat' || !(rt.front < frontBefore)) fail(`${tag}: RETREAT did not turn the army back ${JSON.stringify({ frontBefore, ...rt })}`);

    // RESET restores the initial test.
    await scene(page, () => void window.__game.scene.getScene('Field').debug.reset.emit('pointerup'));
    await page.waitForTimeout(600);
    const reset = await ui();
    if (reset.phase !== 'ready' || reset.command !== 3 || reset.soldiers !== 0 || reset.order !== 'hold' || reset.morale !== 100) fail(`${tag}: RESET did not restore the test ${JSON.stringify(reset)}`);

    // A whole battle: the battle AI plays at 8x speed until victory or defeat.
    await scene(page, () => { const sc = window.__game.scene.getScene('Field'); sc.auto = true; sc.speed = 8; });
    await page.waitForFunction(() => ['victory', 'defeat'].includes(window.__game.scene.getScene('Field').state.phase), null, { timeout: 240000 });
    const end = await scene(page, () => { const s = window.__game.scene.getScene('Field').state; return { phase: s.phase, killed: s.killed }; });
    if (end.killed.player + end.killed.enemy === 0) fail(`${tag}: battle ended with no combat`);
    await scene(page, () => void window.__game.scene.getScene('Field').hud.back.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('MainMenu'), null, { timeout: 10000 });
    // Settings and the device test: open Settings, run a very short device test, check it reports numbers and a recommendation, apply nothing, go back.
    await scene(page, () => void window.__game.scene.getScene('MainMenu').settingsBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('Settings'), null, { timeout: 15000 });
    await scene(page, () => void window.__game.scene.start('DeviceTest', { ms: 400 }));
    await page.waitForFunction(() => window.__game.scene.getScene('DeviceTest')?.result, null, { timeout: 90000 });
    const bench = await scene(page, () => window.__game.scene.getScene('DeviceTest').result);
    if (bench.stages.length !== 4 || bench.stages.some((s) => !(s.fps > 0)) || !['high', 'low'].includes(bench.recommended)) fail(`${tag}: device test result wrong ${JSON.stringify(bench)}`);
    await scene(page, () => void window.__game.scene.start('MainMenu'));
    await page.waitForFunction(() => window.__game.scene.isActive('MainMenu'), null, { timeout: 10000 });

    // The campaign map (Phase 3): 12 hexes, move an army, end the turn, attack a defended hex, play the battle at speed, write the result back.
    // The overworld: the world has 900 hexes, the view draws chunks, a tap selects a hex, zoom and pan move the camera.
    // Battle types: the three siege battles start with the right objective HUD and objects (Portal, Walls, timer, committed army).
    await scene(page, () => void window.__game.scene.getScene('MainMenu').battleTypesBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('BattleSelect'), null, { timeout: 10000 });
    for (const [type, enemy, text] of [['SIEGE_ATTACK', 'ASWANG', 'DESTROY THE PORTAL'], ['SIEGE_ATTACK', 'HUMAN', 'DESTROY THE BASE'], ['SIEGE_DEFENSE', 'ASWANG', 'SURVIVE'], ['SIEGE_DEFENSE', 'HUMAN', 'COMMITTED: 38']]) {
      await scene(page, (a) => void window.__game.scene.getScene('BattleSelect').start(a[0], a[1]), [type, enemy]);
      await page.waitForFunction(() => window.__game.scene.isActive('Field') && window.__game.scene.getScene('Field').hud, null, { timeout: 15000 });
      await page.waitForTimeout(300);
      const bt = await scene(page, () => { const f = window.__game.scene.getScene('Field'); f.deploy.button('pintado_warrior').emit('pointerup'); return { type: f.state.battle.type, obj: !!f.state.baseObjective, timer: f.state.defenseTimer, committed: f.state.committed, hud: f.hud.soldiers.text }; });
      if (bt.type !== type || !bt.hud.includes(text)) fail(`${tag}: ${type} vs ${enemy} wrong ${JSON.stringify(bt)}`);
      if (type === 'SIEGE_ATTACK' && !bt.obj) fail(`${tag}: ${type} has no objective`);
      await scene(page, () => void window.__game.scene.start('BattleSelect'));
      await page.waitForFunction(() => window.__game.scene.isActive('BattleSelect'), null, { timeout: 10000 });
    }
    await scene(page, () => void window.__game.scene.start('MainMenu'));
    await page.waitForFunction(() => window.__game.scene.isActive('MainMenu'), null, { timeout: 10000 });
    // Conquest Mode setup: pick factions and the player, an invalid choice blocks the start, a valid one starts a new Conquest game with its own saves; Campaign afterwards is untouched.
    await scene(page, () => void window.__game.scene.getScene('MainMenu').conquerBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('ConquerSetup'), null, { timeout: 10000 });
    const cs = await scene(page, () => { const s = window.__game.scene.getScene('ConquerSetup'); const a = s.btns.length; s.toggle('tagalog'); s.toggle('moro'); s.toggle('pintado'); const noPlayer = s.result; const blocked = s.start(); s.setPlayer('moro');
      const r = s.result; return { a, noPlayerOk: noPlayer.ok, blocked: blocked.length, active: window.__game.scene.isActive('ConquerSetup'), ok: r.ok, order: r.ok ? r.setup.turnOrder : null, ai: r.ok ? r.setup.aiFactions : null }; });
    if (cs.a < 8 || cs.noPlayerOk || !cs.blocked || !cs.active || !cs.ok || cs.order.join() !== 'tagalog,moro,aswang' || cs.ai.join() !== 'tagalog') fail(`${tag}: conquer setup wrong ${JSON.stringify(cs)}`);
    await scene(page, () => void window.__game.scene.getScene('ConquerSetup').start());
    await page.waitForFunction(() => window.__game.scene.isActive('World') && window.__game.scene.getScene('World').game_state, null, { timeout: 15000 });
    const cw = await scene(page, () => { const w = window.__game.scene.getScene('World'); const g = w.game_state; return { mode: g.setup.mode, player: g.faction, order: g.setup.turnOrder.join(), armies: Object.keys(g.armies).length, info: w.turnInfo.text }; });
    if (cw.mode !== 'conquer' || cw.player !== 'moro' || cw.order !== 'tagalog,moro,aswang' || cw.armies !== 3) fail(`${tag}: conquer game wrong ${JSON.stringify(cw)}`);
    // Diplomacy HUD (Phase 3C): the button sits clear of the bell and minimap, the list shows only met factions (never the Aswang), the detail explains disabled actions, Send Gift stays disabled, offers are answerable, and nothing overflows.
    await page.waitForFunction(() => { const w = window.__game.scene.getScene('World'); return w.game_state && !w.locked; }, null, { timeout: 20000 });
    const dip = await scene(page, () => {
      const w = window.__game.scene.getScene('World'), g = w.game_state, out = {}; const W = w.scale.gameSize.width, H = w.scale.gameSize.height;
      const b = w.diploBtn, bell = w.bell; out.btn = { x: b.x, y: b.y, w: b.boxW ?? 96, h: b.boxH ?? 96 }; out.bell = { y: bell.y }; out.onScreen = b.x + 48 <= W && b.y + 48 <= H;
      out.noMet = (w.toggleDiplomacy(), w.drawer.spec.rows.length); w.drawer.close();
      g.diplomacy.met[['tagalog', g.faction].sort().join('|')] = { turn: g.turn, by: g.faction }; w.refreshAlerts();
      w.toggleDiplomacy(); out.rows = w.drawer.spec.rows.map((r) => r.title); out.hasAswang = JSON.stringify(w.drawer.spec).toLowerCase().includes('aswang');
      w.openDiplomacy('tagalog'); out.detail = w.drawer.spec.rows.map((r) => r.title + ' | ' + (r.text ?? ''));
      w.diploAct('nap', 'tagalog'); out.offers = g.diplomacy.offers.length; w.diploAct('war', 'tagalog'); out.warAfterOneTap = Object.keys(g.diplomacy.war).length;
      // An incoming Military Access offer (long terms and a duration): all its text is shown (nothing ends in an ellipsis) and ACCEPT / Reject are visible controls on screen, on whichever page holds them.
      g.diplomacy.offers = [{ id: 'o-900', kind: 'access', from: 'tagalog', to: g.faction, turn: g.turn }]; w.openDiplomacy('tagalog');
      const texts = w.drawer.objs.filter((o) => typeof o.text === 'string').map((o) => Object.assign(o, { flat: o.text.replace(/\s+/g, ' ') })), area = { r: W, b: H };
      out.cut = texts.filter((o) => o.text.endsWith('\u2026')).map((o) => o.text); out.hasTerms = texts.some((o) => o.flat.includes('may enter and travel through')) && texts.some((o) => o.flat.includes('signing round is not counted'));
      out.accept = texts.some((o) => o.text === 'ACCEPT' && o.y + o.height <= area.b) && texts.some((o) => o.text === 'Reject' && o.y + o.height <= area.b);
      out.dbg = texts.map((o) => `${o.flat.slice(0, 24)}@${Math.round(o.y)}+${Math.round(o.height)}`); out.minFont = Math.min(...texts.map((o) => parseInt(String(o.style.fontSize), 10)));
      g.diplomacy.offers = []; g.diplomacy.events.length = 0; w.drawer.close(); out.closed = !w.drawer.isOpen; return out;
    });
    if (dip.noMet !== 0 || dip.rows.length !== 1 || dip.hasAswang || !dip.onScreen || dip.btn.y - dip.bell.y < 96 || !dip.detail.some((r) => r === 'Send Gift | Not yet available.') || dip.offers !== 1 || dip.warAfterOneTap !== 0 || !dip.closed || dip.cut.length || !dip.hasTerms || !dip.accept || dip.minFont < 11) fail(`${tag}: diplomacy HUD wrong ${JSON.stringify(dip)}`);
    else { const wid = await scene(page, () => window.__game.scale.gameSize.width); void wid; }
    // Battle from the map: attacking an adjacent enemy army starts a field battle from the real armies; finishing it writes the result back once.
    // The game opens with the AI turn banners (the map is locked until the player's turn); wait for the player's turn before tapping.
    await page.waitForFunction(() => { const w = window.__game.scene.getScene('World'); return w.game_state && !w.locked; }, null, { timeout: 20000 });
    const bt = await scene(page, () => { const w = window.__game.scene.getScene('World'); const g = w.game_state; const a = Object.values(g.armies).find((x) => x.faction === g.faction); const hex = { col: a.col + 1, row: a.row };
      g.diplomacy.war[['tagalog', g.faction].sort().join('|')] = { since: g.turn }; // new campaigns start at peace: the scenario puts the two factions at war first
      g.armies['army-99'] = { id: 'army-99', faction: 'tagalog', col: hex.col, row: hex.row, squads: [{ id: 'squad-99', unitId: 'tagalog_warrior', soldiers: 8 }], movementAllowance: 4, remainingMovement: 4, refreshedTurn: g.turn };
      w.afterArmyChange(); const ids = a.squads.map((q) => q.id); return { ids, armyId: a.id }; });
    await tapEnemy(page, bt.armyId); bt.pending = await scene(page, () => { const g = window.__game.scene.getScene('World').game_state; return g.pendingBattle ? g.pendingBattle.type : null; });
    // Pre-battle preparation: tapping the enemy opens a briefing and commits NOTHING; BACK TO MAP changes nothing; FIGHT commits and launches the battle.
    if (bt.pending !== null) fail(`${tag}: the battle was committed before the briefing ${JSON.stringify(bt)}`);
    await page.waitForSelector('[data-testid="battle-briefing"]', { timeout: 5000 }).catch(() => fail(`${tag}: no briefing appeared`));
    const brief = await page.evaluate(() => { const b = document.querySelector('[data-testid="battle-briefing"]'); return { text: b ? b.innerText : '', buttons: [...document.querySelectorAll('[data-testid^="briefing-"]')].map((x) => x.dataset.testid) }; });
    if (!/ESTIMATED OUTCOME - NOT GUARANTEED/.test(brief.text) || !/Kill the enemy Commander/.test(brief.text) || !['briefing-fight', 'briefing-simulate', 'briefing-retreat', 'briefing-cancel'].every((x) => brief.buttons.includes(x))) fail(`${tag}: briefing content wrong ${JSON.stringify(brief)}`);
    await page.click('[data-testid="briefing-cancel"]');
    const cn = await scene(page, (b) => { const g = window.__game.scene.getScene('World').game_state; const a = g.armies[b.armyId]; return { pending: !!g.pendingBattle, moved: a.remainingMovement === 0, resolved: (g.resolvedBattles || []).length, open: !!document.querySelector('[data-testid="battle-briefing"]') }; }, bt);
    if (cn.pending || cn.moved || cn.open) fail(`${tag}: cancelling the briefing changed something ${JSON.stringify(cn)}`);
    await page.waitForFunction(() => !window.__game.scene.getScene('World').locked, null, { timeout: 10000 });
    await tapEnemy(page, bt.armyId);
    await page.waitForSelector('[data-testid="briefing-fight"]', { timeout: 5000 }).catch(() => fail(`${tag}: briefing did not reopen`)); await clickFight(page);
    await scene(page, () => { window.__game.scene.getScene('Field').state.phase = 'victory'; });
    await page.waitForFunction(() => window.__game.scene.getScene('Field').continueBtn, null, { timeout: 10000 });
    await scene(page, () => void window.__game.scene.getScene('Field').continueBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('World') && window.__game.scene.getScene('World').game_state, null, { timeout: 15000 });
    const bd = await scene(page, (b) => { const g = window.__game.scene.getScene('World').game_state; const a = g.armies[b.armyId]; return { pending: !!g.pendingBattle, resolved: (g.resolvedBattles || []).length, same: !!a && a.squads.map((q) => q.id).join() === b.ids.join(), foe: !!g.armies['army-99'], last: g.lastBattle && g.lastBattle.winner }; }, bt);
    if (bd.pending || bd.resolved !== 1 || !bd.same || bd.last !== 'attacker') fail(`${tag}: map battle write-back wrong ${JSON.stringify(bd)}`);
    await readReports(page);
    // Defence: when an AI faction attacks the player, the turn stops at a battle the player fights as the defender; its result is written back and the turns resume.
    await page.waitForFunction(() => { const w = window.__game.scene.getScene('World'); return !w.locked && !w.saving; }, null, { timeout: 20000 });
    const df = await scene(page, () => { const w = window.__game.scene.getScene('World'); const g = w.game_state; delete g.armies['army-99']; const a = Object.values(g.armies).find((x) => x.faction === g.faction); const taken = new Set(Object.values(g.armies).map((x) => x.col + ',' + x.row));
      const hex = [{ col: a.col - 1, row: a.row }, { col: a.col + 1, row: a.row }, { col: a.col, row: a.row + 1 }, { col: a.col, row: a.row - 1 }].find((h) => h.col >= 0 && h.row >= 0 && !taken.has(h.col + ',' + h.row));
      g.armies['army-98'] = { id: 'army-98', faction: 'tagalog', col: hex.col, row: hex.row, squads: [1, 2, 3, 4, 5, 6].map((n) => ({ id: 'squad-98' + n, unitId: 'tagalog_warrior', soldiers: 8 })), movementAllowance: 4, remainingMovement: 4, refreshedTurn: 0 };
      w.instantTurns = true; w.endTurn(); return { pending: g.pendingBattle ? { side: g.pendingBattle.playerSide, def: g.pendingBattle.defenderFaction, id: g.pendingBattle.id } : null, player: g.faction }; });
    if (!df.pending || df.pending.side !== 'defender' || df.pending.def !== df.player) fail(`${tag}: defence not started ${JSON.stringify(df)}`);
    await page.waitForSelector('[data-testid="briefing-fight"]', { timeout: 20000 }).catch(() => fail(`${tag}: no defence briefing`));
    const noReport = await page.evaluate(() => { const r = document.querySelector('[data-testid="turn-report"]'); return r ? r.innerText.slice(0, 300) : ''; }); if (noReport) fail(`${tag}: the report appeared during an unresolved defence: ${noReport} ${JSON.stringify(await scene(page, () => { const g = window.__game.scene.getScene('World').game_state; return { shown: g.turnReport.shown, pend: g.turnReport.pending && g.turnReport.pending.cycleId, pb: !!g.pendingBattle, turn: g.turn }; }))}`);
    await clickFight(page);
    await scene(page, () => { window.__game.scene.getScene('Field').state.phase = 'victory'; });
    await page.waitForFunction(() => window.__game.scene.getScene('Field').continueBtn, null, { timeout: 10000 });
    await scene(page, () => void window.__game.scene.getScene('Field').continueBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('World') && window.__game.scene.getScene('World').game_state && !window.__game.scene.getScene('World').game_state.pendingBattle, null, { timeout: 15000 }).catch(async (e) => { fail(`${tag}: defence resume stuck ${JSON.stringify(await scene(page, () => { const g = window.__game.scene.getScene('World').game_state; return { world: window.__game.scene.isActive('World'), field: window.__game.scene.isActive('Field'), pb: g?.pendingBattle && { id: g.pendingBattle.id, side: g.pendingBattle.playerSide, att: g.pendingBattle.attackerArmyId }, order: g?.setup.turnOrder[g.turnState.index], phase: g?.turnState.phase }; }))} errors: ${errors.join(" | ")}`); throw e; });
    const dd = await scene(page, () => { const g = window.__game.scene.getScene('World').game_state; return { pending: !!g.pendingBattle, resolved: (g.resolvedBattles || []).length, active: g.setup.turnOrder[g.turnState.index], phase: g.turnState.phase }; });
    if (dd.pending || dd.resolved < 2 || dd.active !== 'moro') fail(`${tag}: defence write-back/resume wrong ${JSON.stringify(dd)}`);
    // The end-of-turn report: it appears once the whole cycle is done, can be read, and is shown once.
    await page.waitForSelector('[data-testid="turn-report"]', { timeout: 8000 }).catch(() => fail(`${tag}: the end-of-turn report did not appear after the defence`));
    const rtx = await page.evaluate(() => { const r = document.querySelector('[data-testid="turn-report"]'); return r ? r.innerText : ''; });
    if (!/END OF TURN REPORT/.test(rtx) || !/Resources/.test(rtx) || !/Military/.test(rtx)) fail(`${tag}: report content wrong ${rtx.slice(0, 200)}`);
    await page.click('[data-testid="report-continue"]');
    const ra = await scene(page, () => { const g = window.__game.scene.getScene('World').game_state; return { pending: !!(g.turnReport && g.turnReport.pending), open: !!document.querySelector('[data-testid="turn-report"]'), shown: g.turnReport ? g.turnReport.shown.length : 0 }; });
    if (ra.pending || ra.open || ra.shown < 1) fail(`${tag}: report not cleared once read ${JSON.stringify(ra)}`);
    await page.waitForFunction(() => { const w = window.__game.scene.getScene('World'); return !w.locked && !w.saving; }, null, { timeout: 20000 });
    // Game over: when every faction is gone the Aswang win, the screen appears once, and nothing can be played afterwards; the manual save works.
    const go = await scene(page, async () => { const w = window.__game.scene.getScene('World'); const g = w.game_state; w.instantTurns = true; let saved = false; for (let i = 0; i < 20 && !saved; i++) { saved = await w.saveGame(); if (!saved) await new Promise((r) => setTimeout(r, 500)); } const t0 = g.turn; // a save is refused while the map is locked: try again like a player would
     
      for (const s of Object.values(g.settlements)) delete g.settlements[s.id]; for (const a of Object.values(g.armies)) delete g.armies[a.id]; w.endTurn();
      const first = { kind: g.finalResult && g.finalResult.kind, shown: g.finalResult && g.finalResult.shown, over: w.overObjs.length, saved, t0 }; const n = w.overObjs.length; w.checkGameOver(); w.endTurn(); w.tapWorld({ x: 100, y: 100 });
      return { ...first, again: w.overObjs.length === n, turn: g.turn, ended: g.turn === t0 + 1 || g.turn === t0, info: w.turnInfo.text }; });
    if (go.kind !== 'defeat' || !go.shown || go.over < 4 || !go.saved || !go.again || !go.info.includes('GAME OVER')) fail(`${tag}: game over wrong ${JSON.stringify(go)}`);
    await scene(page, () => void window.__game.scene.start('MainMenu'));
    await page.waitForFunction(() => window.__game.scene.isActive('MainMenu'), null, { timeout: 10000 });
    await scene(page, () => void window.__game.scene.getScene('MainMenu').campaignBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('World') && window.__game.scene.getScene('World').world, null, { timeout: 15000 });
    await page.waitForTimeout(0);
    const wv = await scene(page, () => { const w = window.__game.scene.getScene('World'); const z0 = w.cameras.main.zoom; w.zoomTo(0.6); const z1 = w.cameras.main.zoom; w.select({ col: 10, row: 10 }); return { hexes: w.world.terrain.length, chunks: w.terrainView.chunksDrawn, z0, z1, sel: w.selected, start: w.world.playerStart }; });
    if (wv.hexes !== 900 || wv.chunks < 1 || !(wv.z1 < wv.z0) || wv.sel.col !== 10) fail(`${tag}: overworld wrong ${JSON.stringify(wv)}`);
    // Armies: the start army is selectable by tapping its marker, shows its squads and range, moves by tapping a reachable hex, and a tap on the village centre still opens the settlement.
    const ar = await scene(page, () => { const w = window.__game.scene.getScene('World'); const id = Object.keys(w.game_state.armies)[0]; const m = w.markerAt(id); w.tapWorld(m);
      return { sel: w.selectedArmy === id, id, reach: w.reachImgs.length, squads: w.game_state.armies[id].squads.length, moves: w.game_state.armies[id].remainingMovement, panelOn: w.armyPanel.btns.length > 0 }; });
    if (!ar.sel || ar.squads !== 3 || ar.moves !== 3 || ar.reach < 3 || !ar.panelOn) fail(`${tag}: army select wrong ${JSON.stringify(ar)}`);
    // Settlements: painted villages where the art exists, else a baked texture per tier and faction, near and far; a tap on the village centre opens the settlement even with an army on the hex; the marker tap still selects the army.
    const sv = await scene(page, () => { const w = window.__game.scene.getScene('World'); const v = w.game_state.settlements['village-1']; const e = w.settleImgs[0]; w.zoomTo(1); const near = e.img ? e.img.texture.key : 'painted'; const labelNear = e.label.visible;
      w.zoomTo(0.4); const far = e.img ? e.img.texture.key : 'painted'; const labelFar = e.label.visible; w.zoomTo(1);
      const px = e.label.x, py = e.label.y - 40; w.tapWorld({ x: px, y: py }); const opened = !!w.settlementPanel; w.settlementPanel?.destroy(); w.settlementPanel = undefined;
      return { near, far, labelNear, labelFar, opened, armyStill: w.selectedArmy !== undefined, n: w.settleImgs.length, name: v.name, painted: (w.settleLayer?.objects.length ?? 0) > 0 }; });
    // A painted village (visual overhaul) has no icon texture; the older icon (tiers not painted yet) has a near and a far texture.
    if (!(sv.near === 'painted' ? sv.painted && sv.far === 'painted' : sv.near.includes(':near:') && sv.far.includes(':far:')) || !sv.labelNear || sv.labelFar || !sv.opened || !sv.armyStill || sv.n !== 1) fail(`${tag}: settlement art/interaction wrong ${JSON.stringify(sv)}`);
    const ar2 = await scene(page, () => { const w = window.__game.scene.getScene('World'); const a = w.game_state.armies[w.selectedArmy]; const t = w.reachImgs[0]; w.tapWorld({ x: t.x, y: t.y });
      return { moved: a.col !== w.game_state.settlements['village-1'].col || a.row !== w.game_state.settlements['village-1'].row, rem: a.remainingMovement, layer: Object.keys(w.world.armies).length }; });
    if (!ar2.moved || ar2.rem >= 4 || ar2.layer !== 1) fail(`${tag}: army move wrong ${JSON.stringify(ar2)}`);
    await scene(page, () => { const w = window.__game.scene.getScene('World'); w.selectArmy(undefined); });
    // Turns: END TURN runs the queue (the Aswang act last, at night), plays banners and a night fade with input locked, and ends on the player's turn in daytime.
    const tn = await scene(page, () => { const w = window.__game.scene.getScene('World'); w.instantTurns = false; const r0 = w.game_state.turn; w.endTurn(); const e = w.settleImgs[0]; w.tapWorld({ x: e.label.x, y: e.label.y - 40 });
      return { r0, locked: w.locked, banner: w.banner.visible, text: w.banner.text, panel: !!w.settlementPanel, state: w.game_state.turn }; });
    if (!tn.locked || !tn.banner || !tn.text.includes('ASWANG') || tn.panel || tn.state !== tn.r0 + 1) fail(`${tag}: turn playback wrong ${JSON.stringify(tn)}`);
    await page.waitForFunction(() => !window.__game.scene.getScene('World').locked, null, { timeout: 12000 });
    const tn2 = await scene(page, () => { const w = window.__game.scene.getScene('World'); return { info: w.turnInfo.text, overlay: w.nightOverlay.alpha, banner: w.banner.visible, night: w.night, end: w.endBtn.alpha }; });
    if (!tn2.info.includes('you') || !tn2.info.includes('Day') || tn2.overlay !== 0 || tn2.banner || tn2.night) fail(`${tag}: after the turn wrong ${JSON.stringify(tn2)}`);
    await scene(page, () => { window.__game.scene.getScene('World').instantTurns = true; });
    // Settlement buildings: the village opens its panel, a Housing is queued, END TURN builds it, resources show in the top bar.
    const sb = await scene(page, () => { const w = window.__game.scene.getScene('World'); const v = w.game_state.settlements['village-1']; w.openSettlement('village-1'); const p = w.settlementPanel; const had = p.btns.length;
      p.slot = 0; p.mode = 'pick'; p.render(); const picks = p.btns.length; const r = (window.__farm = { gold0: v.inventory.gold }); void r; return { slots: v.buildings.filter((b) => !b || !b.builtIn).length, had, picks, tier: v.tier, pop: v.population }; });
    if (sb.tier !== 'smallVillage' || sb.slots !== 1 || sb.pop !== 22 || sb.had < 3 || sb.picks < 8) fail(`${tag}: settlement panel wrong ${JSON.stringify(sb)}`);
    const sb2 = await scene(page, () => { const w = window.__game.scene.getScene('World'); const v = w.game_state.settlements['village-1']; const p = w.settlementPanel;
      let fb; for (let pg = 0; pg < 4 && !fb; pg++) { p.page = pg; p.render(); fb = p.btns.find((b) => b.labelText.startsWith('Housing')); } fb.emit('pointerup'); const queued = v.projects.length; p.destroy(); w.settlementPanel = undefined;
      for (let i = 0; i < 2; i++) w.btns[3].emit('pointerup'); return { queued, built: v.buildings[0]?.id, turn: w.game_state.turn, top: w.topBar.text }; });
    if (sb2.queued !== 1 || sb2.built !== 'housing' || sb2.turn !== 4 || !sb2.top.includes('Gold 90')) fail(`${tag}: settlement build/turn wrong ${JSON.stringify(sb2)}`);
    // Territory: the player's controlled plains hex offers the faction's agricultural tile improvement (no building slot used); building it spends and records it.
    const tr = await scene(page, () => { const w = window.__game.scene.getScene('World'), st = w.game_state, v = st.settlements['village-1']; v.inventory.gold = 500; const cols = w.world.cols;
      const hex = Object.keys(st.territory).map(Number).find((i) => w.world.terrain[i] === 'plains' && !st.improvements[i] && i !== v.row * cols + v.col); if (hex === undefined) return { none: true };
      w.select({ col: hex % cols, row: Math.floor(hex / cols) }); const label = w.territoryBtns[0]?.labelText ?? ''; const slots = v.buildings.length, projects = v.projects.length; w.territoryBtns[0]?.emit('pointerup');
      return { label, built: st.improvements[hex]?.id, level: st.improvements[hex]?.level, slotsSame: v.buildings.length === slots, projSame: v.projects.length === projects, edges: w.terrImgs.length, after: w.territoryBtns[0]?.labelText ?? '' }; });
    if (!tr.none && (!tr.label.startsWith('BUILD ISLAND GARDENS') || tr.built !== 'island_gardens' || tr.level !== 0 || !tr.slotsSame || !tr.projSame || tr.edges < 6)) fail(`${tr.none ? 'none' : tag}: territory/improvement wrong ${JSON.stringify(tr)}`);
    // Settlement panel: more than two projects are all listed (paged), rename keeps the id, and a manual save does not advance the turn.
    const pj = await scene(page, () => { const w = window.__game.scene.getScene('World'); const v = w.game_state.settlements['village-1']; v.tier = 'capitol'; v.buildings = [null, null, null, null, null]; v.projects = ['barracks', 'warehouse', 'granary', 'housing', 'palisade'].map((b, i) => ({ id: i + 1, kind: 'build', building: b, slot: i, toLevel: 1, turnsLeft: 2, paid: {}, state: i < 3 ? 'active' : 'queued' }));
      w.openSettlement('village-1'); const p = w.settlementPanel; p.mode = 'projects'; p.render(); const labels = () => p.btns.map((b) => b.labelText); const page1 = labels().filter((x) => x === 'CANCEL').length; p.projPage = 1; p.render(); const page2 = labels().filter((x) => x === 'CANCEL').length;
      const id = v.id, turn = w.game_state.turn; const bad = p.rename('   '), ok = p.rename('Zed Keep'); p.destroy(); w.settlementPanel = undefined; return { page1, page2, badOk: bad.ok, ok: ok.ok, same: w.game_state.settlements[id] === v, name: v.name, label: w.settleImgs[0].label.text, turn: w.game_state.turn === turn }; });
    if (pj.page1 !== 4 || pj.page2 !== 1 || pj.badOk || !pj.ok || !pj.same || pj.name !== 'Zed Keep' || pj.label !== 'Zed Keep' || !pj.turn) fail(`${tag}: projects/rename wrong ${JSON.stringify(pj)}`);
    // Recruitment: the panel offers only what the settlement can recruit, a recruitment starts and spends, and a finished squad can be assigned.
    const rc = await scene(page, () => { const w = window.__game.scene.getScene('World'); const v = w.game_state.settlements['village-1']; v.projects = []; v.tier = 'smallVillage'; const a0 = Object.values(w.game_state.armies).find((x) => x.faction === w.game_state.faction); a0.col = v.col; a0.row = v.row; a0.squads = a0.squads.slice(0, 3); v.buildings = [null]; v.inventory = { gold: 900, lumber: 100, iron: 0, food: 200 };
      w.openSettlement('village-1'); const p = w.settlementPanel; p.mode = 'recruit'; p.render(); const names = p.btns.map((b) => b.labelText); const offered = names.filter((x) => x.includes('(melee)') || x.includes('(ranged)')).length; const gold = v.inventory.gold;
      const btn = p.btns.filter((b) => b.labelText === 'RECRUIT SQUAD').pop(); btn.emit('pointerup'); const queued = (v.recruiting || []).length; const spent = gold - v.inventory.gold; v.garrison = [{ id: 'squad-777', unitId: 'pintado_warrior', soldiers: 4 }]; p.render();
      const assign = p.btns.find((b) => b.labelText.startsWith('TO ARMY')); const hadArmy = !!assign; if (assign) assign.emit('pointerup'); p.destroy(); w.settlementPanel = undefined; const a = Object.values(w.game_state.armies).find((x) => x.faction === w.game_state.faction);
      return { offered, queued, spent, hadArmy, joined: a.squads.some((q) => q.id === 'squad-777'), left: (v.garrison || []).length }; });
    if (rc.offered !== 1 || rc.queued !== 1 || rc.spent <= 0 || !rc.hadArmy || !rc.joined || rc.left !== 0) fail(`${tag}: recruitment wrong ${JSON.stringify(rc)}`);
    // (The earlier 12-hex campaign slice stays reachable until the new battle integration replaces it.)
    await scene(page, () => void window.__game.scene.start('Campaign'));
    await page.waitForFunction(() => window.__game.scene.isActive('Campaign') && window.__game.scene.getScene('Campaign').state, null, { timeout: 45000 });
    const camp = () => scene(page, () => { const c = window.__game.scene.getScene('Campaign'); return { turn: c.state.turn, hexes: Object.keys(c.state.hexes).length, armyHex: c.state.armies[0]?.hex, mine: Object.values(c.state.hexes).filter((h) => h.owner === 'player').length, last: c.state.lastBattle, phase: c.state.phase }; });
    const c0 = await camp(); if (c0.hexes !== 12 || c0.armyHex !== 'home' || c0.turn !== 1) fail(`${tag}: campaign start wrong ${JSON.stringify(c0)}`);
    await scene(page, () => { const c = window.__game.scene.getScene('Campaign'); c.tap('home'); c.tap('rice-fields'); c.actionBtn.emit('pointerup'); });
    const c1 = await camp(); if (c1.armyHex !== 'rice-fields' || c1.mine !== 2) fail(`${tag}: campaign move/capture wrong ${JSON.stringify(c1)}`);
    await scene(page, () => void window.__game.scene.getScene('Campaign').endBtn.emit('pointerup'));
    if ((await camp()).turn !== 2) fail(`${tag}: END TURN did not advance`);
    await scene(page, () => { const c = window.__game.scene.getScene('Campaign'); c.tap('rice-fields'); c.tap('haunted-plain'); c.actionBtn.emit('pointerup'); });
    await page.waitForFunction(() => window.__game.scene.isActive('Field'), null, { timeout: 15000 });
    await scene(page, () => { const sc = window.__game.scene.getScene('Field'); sc.auto = true; sc.speed = 16; });
    await page.waitForFunction(() => ['victory', 'defeat'].includes(window.__game.scene.getScene('Field').state.phase), null, { timeout: 240000 });
    await scene(page, () => void window.__game.scene.getScene('Field').continueBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('Campaign') && window.__game.scene.getScene('Campaign').state?.lastBattle, null, { timeout: 15000 });
    const c2 = await camp(); if (!c2.last || (c2.last.result === 'victory' && c2.armyHex !== 'haunted-plain') || (c2.last.result === 'defeat' && c2.phase !== 'lost')) fail(`${tag}: campaign battle write-back wrong ${JSON.stringify(c2)}`);
    await scene(page, () => void window.__game.scene.start('MainMenu'));
    await page.waitForFunction(() => window.__game.scene.isActive('MainMenu'), null, { timeout: 10000 });

    // The silhouette approval screen loads all 32 silhouettes and its zoom buttons work.
    await scene(page, () => void window.__game.scene.getScene('MainMenu').silhouetteBtn.emit('pointerup'));
    await page.waitForFunction(() => window.__game.scene.isActive('Silhouettes'), null, { timeout: 15000 });
    await page.waitForFunction(() => Object.keys(window.__game.textures.list).filter((k) => k.startsWith('sil-')).length === 32, null, { timeout: 15000 });
    await scene(page, () => { const sc = window.__game.scene.getScene('Silhouettes'); sc.btns[2].emit('pointerup'); sc.btns[4].emit('pointerup'); sc.btns[0].emit('pointerup'); });
    await page.waitForFunction(() => window.__game.scene.isActive('MainMenu'), null, { timeout: 10000 });
    console.log(`✓ ${tag}: boots, empty start, deploy left, advance right, Aswang from the right, Rally, RETREAT runs back, RESET, battle played to ${end.phase}, campaign, silhouette screen, back to menu`);
  } catch (e) {
    fail(`${tag}: ${e.stack.split("\n").slice(0,4).join(" | ")}`);
  }
  if (errors.length) fail(`${tag}: console errors: ${errors.join(' | ')}`);
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
