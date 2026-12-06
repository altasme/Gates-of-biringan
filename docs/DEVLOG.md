# DEVLOG

## Session 1 — Phase 0 Foundation

**Repo before work:** empty (no commits, no files).

**Phaser 4 API notes** (read `node_modules/phaser/skills/v3-to-v4-migration` and `scale-and-responsive`, `game-setup-and-config`):
- Installed `phaser@4.2.1` (npm `latest`), pinned exactly. Boots with the WebGL renderer in headless Chromium.
- Pipelines were replaced by render nodes; FX/masks are now Filters; `setTintFill` is removed (`setTintMode`); `Point` is `Vector2`; Canvas renderer deprecated. None affect Phase 0 code, which only uses rectangles, text and containers. Revisit when building unit rigs (Phase 1) and any custom effects.
- `fps.target` is advisory only; `fps.limit` is what enforces the 60 fps cap (and only slows, never speeds up).
- The Scale Manager FIT mode scales a fixed logical size. To flex the width 1280–1640 we recompute the logical size from the parent's aspect and call `scale.setGameSize` on resize; scenes re-layout on the `resize` event.
- `game.loop.sleep()/wake()` are used for pause/resume.

**Defaults and assumptions relied on (logged per SPEC §9):**
- Decisions and Risk register tabs were not supplied, so `docs/DECISIONS.md` and `docs/RISK_REGISTER.md` are placeholders. Replace them with the exports.
- U1: Balbal stands in as D5's Aswang; Kapre is an encounter unit (Phase 1 concern, nothing built yet).
- U5 (minimum Android/WebView) still pending; no Android build exists until Phase 2 (C4).
- "48 dp" touch targets: Redmi 14C is 1640×720 px at roughly 2× density, so 48 dp ≈ 96 logical px. `MIN_TOUCH = 96` in `src/platform/screen.ts`. Verify on device.
- Capacitor Filesystem `SaveStorage` and Capacitor `App` lifecycle are deferred to Phase 2 with the APK job; only the web implementations exist now.
- TypeScript pinned to 5.9.3 (not the newest major) for compatibility with typescript-eslint.
- Pages deploy runs on pushes to `main`; other `claude/**` branches run the checks only.
- `main` does not exist yet in the repo, so the Pages URL is not live until the first merge to `main`.

**Open for the director:** merge to `main` (or tell me to) to produce the Pages URL, then device-test on the Redmi 14C.

**Device test (Redmi 14C, 2026-12-01):** director confirmed the Pages build runs; menu and Test Battle open and both bases are visible. Touch-target size (96 px), pan feel and app-switch resume were not individually reported; re-check when Phase 1 adds real controls.


## Session 2 — Phase 1 Battle prototype

**Approved:** Phase 0 approved; U1 default confirmed by the director (Balbal = D5's Aswang; Kapre = encounter unit). "Aswang" is the enemy faction umbrella.

**Assumptions to verify (Roster tab not supplied):**
- Unit-to-class mapping inferred from Visayan word roots: Batukan = Infantry, Tigbangkaw = Spearman (bangkaw = spear), Tigpana = Archer (pana = bow/arrow). Flag for the cultural/linguistic review (SPEC §3.6) and correct if the Roster says otherwise.
- Visayan faction trait (Blood Momentum) and its -10% HP cost are not applied yet; only the shared class stats are used. Trait work is scheduled with the faction systems.
- Frenzy bonus (+10% per 25) is applied to attack speed and move speed. A Frenzy of 100 grants no knockback immunity yet because knockback arrives with hit feedback in Phase 2.
- Morale (bar, Shaken/Broken) and Terror are Phase 2; Phase 1 outcomes are by annihilation only (Field win condition: enemy reserve empty and none on field).
- Archers deal half damage if the target is within 40 units; unit spacing is 20 units (visual overlap at 14).
- Battle is a pure 1-D lane; units are blocked by whatever is ahead of them, so only the front rank of melee units can fight. Ranged and spear range reach over it.
- Autoresolve uses a simple deterministic player AI (mix of 40% infantry / 30% spear / 30% archers; holds until 6 deployed then advances).

**Balance (1000 seeded runs per scenario, battle AI only):**
| Scenario | Army | Win | Median length |
| --- | --- | --- | --- |
| test-1 | 14 vs 20 Balbal | 95.6% | 2:54 |
| test-night | 14 vs 19 Balbal, night | ~60% | 2:12 |
| test-kapre | 24 vs 31 Balbal + Kapre | ~60% | 4:27 |
Outcomes are steep in enemy size (a few Brood points flips 95% to 5%), which is typical of line fights. test-1 and test-night finish under the 3-6 min target; lengthen with wave interval or bigger armies when tuning for Gate A on the device.
Sim speed: about 12 ms per autoresolved battle.

**Not done / deferred:** commander and Rally (P2), morale/Frenzy bars and knockback (P2), army picking UI and per-run scenario choice (P3 campaign launches battles), siege/defense/escort battle types.

## Session 2b — reference repo altasme/phaser4-gamedev

Cloned read-only (a Claude plugin: 26 Phaser 4 skills, 5 agents, a playtest harness; not installed into this repo). Adopted now:
- Build-only Content-Security-Policy meta tag, Phaser in its own cache-friendly chunk, `sourcemap: false` (skills/phaser-build/references/production-hardening.md). Verified: both viewports run with no CSP console errors.
- CI: `persist-credentials: false` on checkout, `npm audit --omit=dev --audit-level=high`.
- Second `fit()` 300 ms after Phaser READY for late-settling mobile viewports (device-profiles.md).

Queued for later phases (read these skills first):
- Phase 2 smoke tests: its Playwright playtest harness (`skills/phaser-playtest`, `phaser-init/template/playtest/smoke.mjs`) for "game boots, a battle can be won, no console errors".
- Phase 2 hit feedback: `phaser-particles`, `phaser-fx`. Phase 2 APK: `phaser-mobile` Capacitor notes (Android back button `popstate`, WebGL context loss, min SDK). Phase 3 saves: `phaser-saveload`.
- Still to do: pin GitHub Actions to commit SHAs; add Dependabot config.

## Session 2c — reference repo Donchitos/Claude-Code-Game-Studios

Cloned read-only (MIT; a full studio framework: ~49 agents, 78 skills, hooks, `project.yaml`, staged workflow). Not installed: its stages, `design/`/`production/` layout and hooks would duplicate and conflict with this project's SPEC, DECISIONS and gates.

Adopted: golden seeded battles (`src/sim/battle/golden.test.ts`): re-play fixed seeds after every change and show the difference. Also its "NOT ASSESSED" principle: a check with no data is reported as not assessed, never as a pass (matches our "Not yet verified" level).

Use as checklists when the time comes (read, do not install): `balance-check` (Phase 5/Gate B tuning), `playtest-report` (Gate A and C testers), `art-bible` + `localize` (Phase 9a, cultural review), `qa-plan`, `release-checklist`, `launch-checklist`, `day-one-patch` (Phase 12 store release), `scope-check` (against R1 content risk).

## Session 2d — Phase 1 device feedback: "no victory even though I win"
Director saw no Victory after clearing the field. Reproduced with a real-time browser run: victory does fire (t=167 s), but the field sat empty for ~18 s between waves while Brood remained, and nothing said the battle was still going. Fix: HUD shows "Aswang left N · next wave in Ns". Not changed: wave timing (a clear field does not pull the next wave forward; candidate for Phase 2 tuning, since test-1 runs shorter than 3 min anyway).

## Session 2e — reference repo altasme/codixel
Cloned read-only (MIT, a Claude Code skill with a 2000-line JS pixel-art toolkit `core/pixel.js`: reference-to-pixels, bone rigs, spine bending, hue-shifted palettes, dither, outlines, sprite-sheet packing, fire/smoke/beam/water effects). Not installed into the repo. Its rules are recorded in docs/ART_BIBLE.md ("Asset pipeline") for when art design starts: director-supplied references, step-by-step approval, no AI-made sound.

## Session 2f — standing approvals and early waves
- Director: always push to `main` (standing approval); tags may be created by Claude.
- Rule change (approved): a cleared field pulls the next wave forward to 4 s (`battle.clearFieldWaveDelaySecs`). Golden runs changed as intended (test-1 seed 1: 172 s -> 158 s; test-kapre seed 3: defeat -> victory). 300-run autoresolve: test-1 98% / 2:42, test-night 61% / 2:12, test-kapre 85% / 3:57. test-1 and test-night remain under the 3-minute target; tune at Gate A with real play.


## Session 3 — Phase 2 Battle polish
**Approved:** Phase 1 approved by the director. U6 (commander scope for Release 0.5) was not supplied; default used: one unnamed "Commander" unit, deployed free, with Rally only. Name and art are placeholders: no names invented (SPEC §3.3). Commander fate rolls (wounded/captured/killed, §5.10) are Phase 7; the result only reports alive/dead.

**Assumptions and clarifications**
- Tamingan = Heavy class (Visayan *taming* = shield) and Babaylan = Support class (as in SPEC); both mapped from the Roster names, flag for review with the Roster tab.
- Morale applies to the player side only; Aswang use Frenzy (SPEC §5.5). Starting morale is the scenario's `cohesion` (default 100) until campaign Cohesion exists (Phase 4). No natural recovery; kills +1 and Rally +20 are the only gains.
- Terror: radius 200 around a Terror monster; drain 2/s, halved while any Support unit is on the field (reads "Support: -Terror"). Shaken (<50) penalties also apply while Broken (<20).
- Broken: soldiers under 50% HP retreat to base; the rest treat ADVANCE as HOLD. The commander is not exempt.
- Knockback per hit: Infantry 4, Spearman 6, Heavy 10, Balbal 5, Kapre 20; Large targets take 25% of it. Immunity at Frenzy >= 95 (the spec says "at 100", but Frenzy decays 1 per second so exactly 100 is almost unreachable).
- Hit feedback is cosmetic: damage numbers, flash, camera shake on Kapre hits, death puffs, Rally ring. Sound is hooks only (`src/platform/Sfx.ts`): no audio yet; licensed real sounds to be sourced. Haptics use the Vibration API on web (Capacitor Haptics later).
- Army picking: the battle picker offers six fixed scenarios (three compositions for Gate A). A real army-building screen belongs to the campaign (Phase 3-4).
- Test hooks: `?seed=N`, `?speed=N` (1-16), `?auto=1` (battle AI plays), `?scenario=<id>` (skip the menu).

**Android**
- Capacitor 8.6.3 (not 9: the Capacitor 9 CLI needs Node 24, this project and CI use Node 22). Capacitor 8.3.x failed `npm audit` with a critical advisory (GHSA-rvm3-566m-v7fv) and was upgraded in the same session.
- U5 (minimum Android/WebView) still pending; default is Capacitor's: minSdk 24 (Android 7), target/compile SDK 36. App id `app.gatesofbiringan.game` is a placeholder; the director must confirm the final Google Play package name before any release because it cannot change.
- The `android/` project is committed (generated by `npx cap add android`, landscape lock added to the manifest). CI builds `assembleDebug` with JDK 21 and uploads the APK (about 4 MB).
- Verified only in CI: the APK builds. Not yet installed or run on the Redmi 14C. The CSP meta tag has not been tested inside the Android WebView.

**Balance (300 autoresolved runs, battle AI)**
| Scenario | Army | Win | Median |
| --- | --- | --- | --- |
| test-1 Skirmish | 14 | 99% | 2:50 |
| test-night Night raid | 14 | ~100% | 2:15 |
| test-kapre Kapre encounter | 23 (full roster) | 100% | 5:32 |
| comp-balanced Balanced warband | 18 | 73% | 5:31 |
| comp-shield Shield wall | 18 | 100% | 5:28 |
| comp-skirmish Skirmishers | 18 | 85% | 4:38 |
Findings: the Shield wall (Tamingan + Babaylan) is clearly the strongest composition against Balbal swarms (armor 4 plus healing); Skirmishers are the weakest. test-1, test-night and the small tests finish under 3 minutes. The battle AI is a simple bot, so real players will differ: use Gate A device play to retune. Suggested knobs: Babaylan heal rate, Tamingan cost, brood sizes.

**Not done / deferred:** commander ability beyond Rally (Phase 7), per-archetype commands, siege/defense/escort battle types, audio, final art. Frame rate on the Redmi 14C is unmeasured (headless software rendering reached about 30 fps).


## Session 4 — Battle System v3.1 adopted (B1-B2 built)
**Input:** director uploaded Battle System v3.1 (saved as `docs/BATTLE_SYSTEM_v3.1.md`). It supersedes the single-lane battle. Director answers are in `docs/DECISIONS.md` (BV-1..BV-4).

**Conflicts found and handled**
- v3.1 header says Phaser 3 vs approved D2 (Phaser 4). Kept Phaser 4 (BV-4); the director's answer "Will re write" was read as rewriting that header. **Assumption: if a Phaser 3 rebuild was meant, tell Claude.**
- Master spec §4.1 (one unit = one soldier, 24-soldier cap) is replaced by regiments (BV-2). Needs numbers: soldiers per regiment, regiments per army, on-field cap. Prototype values: Batukan 12, Tigbangkaw 10, Tigpana 8, Tamingan 8, Babaylan 4, Balbal 12, Kapre 1.
- v3.1 morale is per regiment; master spec §5.5 had one bar per side. Using v3.1 from B7.
- v3.1 §28 caps total soldiers at about 60 (was 30 per side).
- Regiment names: roster names kept (BV-3).

**Phase mapping.** The roadmap's P1-P2 battle work is replaced by v3.1 phases B1-B12. Planned order: B1-B2 now; B3 deployment (tap to place, Command); B4 clash (melee, casualties); B5 tactical movement (Hold/Advance/Retreat, flanking detection) -> the lane battle is removed and **Gate A is run on the new battle**; B6 archetypes; B7 morale/cohesion; B8 commander; B9 Aswang (Brood, Frenzy, night); B10 campaign write-back; B11 autoresolve on the same sim; B12 mobile optimisation. Campaign phases P3+ proceed after Gate A.

**Built (B1-B2)**
- `src/sim/field/`: field state, formation slots, regiment movement with overlap avoidance (slide along an axis, stuck timeout), orders, casualty reflow. `src/render/projection.ts` maps world to the angled screen and back (tested). `SoldierRig` is a front/back-facing part-based soldier. `FieldScene` is the playable prototype (menu: "Regiments (new, B1-B2)").
- 96 automated tests pass, smoke test covers the prototype at both screen sizes. Not yet verified on the Redmi 14C.

**Design choices to confirm**
- Player faces up the screen, Aswang face down; formation is a horizontal line (frontage x ranks); the facing does not rotate yet (flanking comes with B5).
- Field is 1300 x 800 world units (x width, y depth), zones 72-96% (player) and 4-28% (enemy) of the depth. All data in `balance.json` `field`.
- The prototype stress lineup is 79 soldiers (target 60) to check performance on the phone.
- Old lane files stay until B5; `Phase 2` APK, smoke, saves, CI and golden-seed tests are reused.


## Session 5 — Battle System v3.4 (orientation corrected): foundation rebuilt
**Input:** `docs/BATTLE_SYSTEM_v3.4.md`. It corrects v3.1 to a horizontal axis (player LEFT, enemy RIGHT), says Phaser 4 (settles BV-4), and forbids inventing mechanics: free two-axis RTS movement, formation geometry, targeting, flanking, tactical commands, camera/zoom, terrain effects, reinforcement and victory rules are all listed as *not yet established*.

**Removed from the v3.1 prototype** (it was built top-versus-bottom): depth-axis movement, tap-to-move, flank groundwork, the perspective-trapezoid projection and the zone overlays.

**Built (foundation only)**
- `src/sim/field/`: side-on field (x = combat axis, 1300 units; y is a visual band only), regiments with individual soldiers, formation slots, regiment movement along x, casualty reflow, Command-based deployment from the LEFT spawn, orders Hold / Advance / Retreat for all deployed regiments, frontline calculation.
- `src/render/projection.ts` (side-on), `SoldierRig` (side view, player faces right, Aswang left), `FieldScene` (menu: "Regiments (new, v3.4)"): parallax-style backdrop, spawn areas, decorative trees (no gameplay effect), frontline marker, labels, HUD.
- 98 automated tests (orientation, spawn side, advance direction, no vertical movement, formation, Command costs, deployment limits, lanes, frontline, casualties, determinism), smoke test at 1280x720 and 1640x720.

**Placeholders I had to choose (not approved; please confirm or replace)**
1. Soldiers per regiment: Batukan 12, Tigbangkaw 10, Tigpana 8, Tamingan 8, Babaylan 4, Balbal 12, Kapre 1.
2. Formation geometry: a block of `frontage` soldiers across the lane and several ranks along the combat axis (frontage 4 for all but Kapre). Soldiers walk to their slots; gaps fill from the rear.
3. "Lanes": regiments are shown in 2 visual bands so they do not stack on top of each other; a regiment moves only along x, it does not choose a band, and friendly regiments in the same band queue behind each other. This is the smallest layout that shows several regiments; v3.4 §13 lists "multiple lanes or unrestricted movement" as undecided.
4. Contact: advancing opposing regiments stop at a small gap (14 units). That is a stand-in for engagement so that a frontline exists; there is no damage, targeting or morale yet.
5. Orders apply to all deployed regiments at once, as in the approved master spec §4.2. Command start 4, +1 per 3 s, cap 10; costs by class as in v3.1 §7.6 (Infantry/Spearman/Archer 1, Heavy 3, Support 2).
6. Deployment: tapping a roster button spawns that regiment at the left edge (no placement); a button greys out while the spawn is occupied. The v3.1 placement flow is suspended (BV-5).
7. Camera: the whole field fits the screen, no pan or zoom. Scenery is decoration only.
8. Placeholder campaign army: Batukan x2, Tigbangkaw, Tigpana, Tamingan, Babaylan (6 regiments). Enemy: 2 Balbal regiments and 1 Kapre. The sample totals about 80 soldiers (target 60) on purpose, to stress the phone.

**Questions for the director (they block combat work, not the foundation):** regiment sizes and army cap; how regiments engage (targeting, melee/archer behaviour, whether soldiers fight individually); whether multiple lanes or free movement are approved; tactical commands; morale/cohesion at regiment level; commander role; victory/defeat rules; reinforcements; terrain effects.

**Reused unchanged:** RNG, Command, Frenzy/Brood and morale rules (still in the lane sim), autoresolve and golden-seed tests, saves, CI, smoke test, APK job. The lane battle stays until the new battle has combat and Gate A is rerun on it.


## Session 6 — Final Battle System v4.0
**Input:** `docs/BATTLE_SYSTEM_v4.0.md`: FINAL BASELINE, supersedes every earlier battle spec. Classic Stick War-style battle, side view, player LEFT / enemy RIGHT, keep the existing test layout, no experimental combat redesign, no unrequested mechanics.

**What I did (v4.0 §21 order)**
1. Inspected: the repo had two battle implementations: the Phase 1-2 lane battle (per-soldier classic combat, Command, morale, commander/Rally, Frenzy) and the v3.4/v3.5 regiment screen (v4.0's layout, no combat).
2. Joined them: the v3.5 screen and regiment deployment stay; the classic per-soldier combat from the lane sim now drives them. Reused: `src/data/units.json` stats, damage rules (`src/sim/battle/rules.ts`), Frenzy, Babaylan healing, seeded RNG, the 20 Hz step. Removed (superseded): the lane scene and view, `BattleSim`/`BattleAI`/`autoresolve`, scenario picker and `scenarios.json`, morale/commander/Rally bars, their tests and golden runs. They remain in git history (commit `b60e037` and earlier) if the director wants morale, commander or Rally back.
3. Combat, per v4.0 §4 and the master spec (no new mechanics): every soldier attacks its nearest foe within its range at its own attack rate; damage = attack - armor (min 1), spearmen double vs Large, archers half in melee, cleave for Heavy and Kapre; regiments advance until their fronts meet (a small gap); ranged regiments stop at 85% of their range and shoot; dead soldiers are removed and the ranks behind move up; a retreating army does not fight; victory when no enemy soldiers remain, defeat when the player has none on the field and nothing left to deploy.
4. Autoresolve and `npm run sim -- --runs=1000` run this same simulation headless, 10-minute cap.
5. Tests: 83 automated (data validation, formation, deployment, orders, battle states, combat matchups, golden seeded runs), browser smoke at both sizes plays a whole battle.

**Things I removed because v4.0 does not list them:** morale bar, Rally button, commander unit, Terror, knockback. They were approved in the master spec (SPEC §5.5, §5.10) but are not in the v4.0 test layout and v4.0 forbids new controls and unrequested redesign. **Question: should morale, Rally and the commander return, and where in the UI?**

**Assumptions to confirm**
- Retreat is the order only (army walks back left, does not fight). The master spec's Withdraw rule (end the battle; soldiers within 300 units of the base escape, others 50% loss) is not implemented; v4.0 says follow established rules, so please confirm Withdraw should become a battle outcome.
- Aswang Frenzy is kept (master spec; v4.0 §17 lists Frenzy), with no UI: it speeds up Frenzy-tagged enemies.
- Each Babaylan soldier heals 6 HP/s in 120 units; the 4 soldiers of a regiment stack to 24 HP/s. Per-regiment healing would be a one-line data change.
- Regiment sizes, formation (4 across, ranks behind) and the two visual bands are placeholders from earlier (Session 5); soldiers fight from their slots, so the front rank engages first.
- The Command rate is unchanged from Session 5: start 10, cap 10, no regeneration (regeneration only if the director sets `command.regenPerSecs` in `src/data/fieldTest.json`).
- Balance: with the example army (Batukan, Tigpana, Tamingan, Babaylan vs 2 Balbal regiments and the Kapre) the AI wins every time in about 0:28 losing about 1 soldier. That is far from the 3-6 minute Gate A target. Tuning is data (regiment sizes, enemy composition, stats): needs the director's encounter numbers. I did not invent them.

**Next:** director device test of the v4.0 checklist, then answers on morale/Rally/commander, Withdraw, regiment sizes and the encounter, then Gate A.


## Session 7 — Line fights: regiment line style removed
**Director instruction:** "Remove the regiment line style. We revert to the original stick war battle system with line fights. The difference is, all units should be able to join in on the fight in the front line instead of waiting in a queue to attack." Recorded as BV-7. It overrides v4.0 §4.3 (which had discarded overlapping melee); treated as the newer decision.

**Removed:** formation slots and the formation module, regiment footprints, the two visual bands and lane queueing, contact-stop between regiment blocks, regiment labels, soldier reflow. `regiments.json` lost `frontage` and `spacing`.

**How it works now (`src/sim/field/FieldSim.ts`):**
- State is a flat list of soldiers (`group` records which deployed unit they came from, for campaign casualty write-back) plus a spawn queue.
- Deploy: costs Command, consumes the quantity, and the unit's soldiers appear at the left spawn 0.12 s apart (small personal offset). They count on the HUD immediately, so the 60-soldier cap holds.
- Movement: each soldier walks to its nearest foe (horizontal distance) and stops at its own stand-off spot: archers at 85% of their range, melee soldiers at 55-95% of their reach (a stable per-soldier hash, no RNG), so a crowd spreads along the front. No soldier blocks another, so the whole army reaches the fight.
- Combat unchanged otherwise: each soldier attacks its nearest foe in reach at its attack rate; armor, double vs Large, archer half in melee, cleave, healing, Frenzy. A retreating army walks back left and does not fight.
- `y` is a stable per-soldier visual depth offset (drawn smaller far, larger near); it never affects movement or combat. The side-on view and left/right orientation are unchanged.

**Effects (for tuning):** with everyone hitting at once, fights are faster. 12 Batukan now beat the Kapre; the example army beats the example enemy in about 25 s losing about 6 soldiers (AI, 100% of seeds). That is still far below the 3-6 minute Gate A target; it is data (group sizes, enemy composition, stats), which needs the director's numbers. 76 automated tests plus the browser smoke pass, including a test that all 12 Batukan attack the same enemy at once.

**Still open from earlier:** morale/Rally/commander (removed in Session 6), Withdraw rule, regiment sizes and the real encounter, Babaylan healing per soldier vs per group.


## Session 8 — Battle view restoration (original Stick War style)
**Instruction:** restore the original Stick War-style battle view; keep units, factions, mechanics, HUD; remove the experimental view; do not invent a replacement if the original cannot be established; report the missing reference.

**Inspection (before changing anything)**
- Files that controlled the experimental view: `src/scenes/FieldScene.ts` (drawing), `src/render/projection.ts` (fit the whole field to one screen with depth perspective), `src/render/SoldierRig.ts` (depth-scaled placement), `src/sim/field/FieldSim.ts` (`depthOf`, a visual-only value) and `balance.json` `field` (1300 x 220 world). The HUD in `src/ui/battle/*` is separate and was kept.
- Rendering is separate from the simulation: the scene only reads `FieldState`.
- Where the original view is defined in the project: master spec §4.2 (single horizontal lane 2400 x 540, about three screens, camera pans, minimap strip at the top; one soldier figure per unit, Stick War readability), §6.6 (part-based rigs) and the original lane scene in git history (`be59049` to `ebac0d8`), which implemented it and which the director played on the phone.
- **Missing reference:** there is no image of the intended Stick War look anywhere in the repo (no screenshot, mock-up or asset), and the "Trench Warfare 1917 Remake" screenshot mentioned in v3.4 was never supplied. The restoration is therefore anchored to the spec's geometry and camera and to the original implementation; the art details are my plain interpretation and should be checked against the director's reference.

**Done**
- New `FieldScene`: world 2400 wide, single ground line near the bottom of the battlefield band, soldiers at 1.25x rig size (about 85 px tall), thin ground band (30 px) so overlapping soldiers stay readable, parallax sky/mountains/hills, ground flecks and thirds markers, a fort at each end with a door, "Your base"/"Enemy base" labels, frontline marker, health bars when hurt, damage numbers.
- Camera auto-follows the fight (rules from the original: 3 s after the last manual pan it resumes), pan buttons and drag-to-pan; HUD objects are fixed to the screen. Minimap strip added to `BattleHUD` (also pan buttons).
- Sim geometry back to the original lane (`field.width` 2400, spawns at 120 and 2280). With the longer lane the example battle takes about 0:42 (was 0:25) with about 11 soldiers lost.
- Removed `projection.ts` and its tests. Nothing mixed: one view only.
- Preserved: units/factions data, deployment and Command, HOLD/ADVANCE/RETREAT, HUD layout, field limit, casualties and results, seeded sim, autoresolve. There is no campaign-to-battle integration in the code yet (campaign phases have not started), so none was changed.
- Checked at 1280x720, 1640x720 and 800x360 viewports; 73 automated tests, build and the browser smoke pass (full battle played to victory at both screen sizes).

**Open (unchanged):** real encounter and unit sizes, morale/Rally/commander return, Withdraw rule, Babaylan healing granularity. New: a reference image of the intended Stick War look for the finer art (backdrop colours, soldier proportions, base design).


## Session 9 — Empty start, Brood waves, group healing
**Director:** "Babaylan heals as a group" and "You are aware that the battlefield starts empty, right?" I had pre-placed the Aswang on the field at the start (Sessions 5-8); that was my mistake.

**Done**
- `fieldTest.json` `enemy` is now a Brood (`brood` 30, `kapre` 1 after wave 4, 30 s between waves, first wave 5 s, base wave 3, `night` false). The old pre-placed groups survive only as a test/debug `placed` option. The field and the counter start at 0.
- `sendWaves` in `FieldSim.ts` ports the original lane rules: size = base + floor(Frenzy/25) + 2 at night + rng(0..1), capped by the remaining Brood; a Kapre follows after its wave or when the Brood runs out; a cleared field pulls the next wave forward to 4 s; a wave waits (nothing spent) while the enemy cap (30) or the shared soldier limit would be exceeded. Waves start only once the battle is Active (first deployment); soldiers walk out of the right-hand base 0.12 s apart.
- Victory now needs the Brood and Kapre budget spent and no enemy soldier left; defeat unchanged.
- Healing: one 6 HP/s source per healing group (any living healer within reach of the ally counts), groups stack.
- Tests: 76 pass (empty start, Ready spawns nothing, waves from the right, exact Brood spending, night Frenzy 50, early next wave, full-field hold, group healing incl. 3 of 4 healers dead, two groups stack); smoke updated (0 soldiers at start and after RESET).

**Balance, for the record:** the AI with the example army (Batukan 12, Tigpana 8, Tamingan 8, Babaylan 4) wins every time in about 1:25, losing about 2-3 soldiers. Brood size, wave timing and army sizes are data and still need the director's real encounter to reach the 3-6 minute Gate A target.


## Session 10 — Soldier limit removed
**Director:** "Remove the limit of soldiers in the battlefield." Recorded as BV-11 (overrides v4.0 §10).

**Done:** removed `fieldLimit` (state, setup, `fieldTest.json`, validator, HUD) and the `field-full` deploy result; removed `enemyOnFieldCap` and the rule that held an Aswang wave back while the field was full. The HUD reads "Soldiers on field N". Tests: 78 pass, including a 200-soldier deployment and a huge enemy wave coming out in full.

**Performance note (measured):** the simulation is cheap: 451 soldiers on the field cost 0.25 ms per 20 Hz tick on average and 3.3 ms worst on this machine (budget 50 ms). Drawing is the risk: each soldier is a rig of about 14 Phaser objects, so 400+ soldiers means 5000+ objects, which will likely fall under 30 fps on the Redmi 14C. The earlier performance budget (SPEC §6.7: at most 30 soldiers per side) no longer protects the phone. Options if needed, none started: pool rigs, draw far or small soldiers as simpler sprites, bake each unit type into a texture, or cap the on-screen rig count. Needs device measurements first.


## Session 11 — Roster revamp, class matchups, morale/Rally/commander, Withdraw, art direction
**Inputs:** the director's answers (restore morale/Rally/commander; RETREAT applies Withdraw; the Decisions and Risk register exports are not complete in the repo and will not be supplied: the placeholders stay), the Unit Class & Roster Revamp, the Class Matchup addendum, the Master Art Direction and the reference sheet. Copies are in `docs/directives/` and `docs/art/`. Decisions BV-12 to BV-17.

### Approach (explained before changing architecture, as the roster brief asks)
- One roster data file: `src/data/units.json` now holds the five standard classes (with UI labels), five factions and all 26 units (25 faction units plus the commander). `regiments.json` is gone: deploy cost comes from the class (1/1/1/3/2), visuals from the unit entry. Unit stats are inherited from the class; the only overrides are the stat blocks that already existed (Pintado = old Batukan/Tigpana/Tigbangkaw/Tamingan/Babaylan, Corrupted Soul = old Balbal, Kapre), so there is **no balance change** from the revamp itself.
- One soldier per deploy (BV-14). The group-of-soldiers-per-tap placeholders (12/10/8/8/4) and the `group` accounting are gone. The reserve holds one entry per available soldier.
- The Aswang army is the Aswang roster (10 Corrupted Souls, 3 Manananggal, Tikbalang, Kapre, Mangkukulam), sent in waves drawn from `fieldTest.json` (`pool` and `drawOrder`). The wave-size rule is unchanged (base + Frenzy/25 + night + 0-1; a cleared field pulls the next wave forward).
- Manananggal: aerial is data (`tags: aerial`, `hover: 70`). It hovers 70 px above the ground line with wings, a shadow on the ground and a small bob, and its attack is a thread-like tongue lashing diagonally down. **The combat simulation is unchanged**: it is still the one lane, so melee units can hit it from below. (Whether melee should be unable to reach flyers is a design decision, below.)
- Matchups: `src/data/matchups.json` plus `src/sim/battle/matchups.ts`. Units only have a class; `damageBetween` multiplies by the configured value; target choice among enemies already in reach prefers advantaged classes (`targeting.preferAdvantaged`). Movement still goes to the nearest foe.
- Morale, Rally, commander: ported from the Phase 2 simulation into the flat soldier model (`FieldSim.ts`). HUD: a MORALE bar under COMMAND, a RALLY button (cooldown shown) next to the orders, a "Commander" deploy button (free).
- Withdraw: RETREAT calls `withdraw()`: seeded 50% loss beyond 300 units of the base, result `withdrawn` with escaped/lost counts and `cohesionDelta` (win +10, loss -20, withdraw -10 as in the master spec).
- Defeat now also applies when you have nothing on the field and cannot afford anything while Command is not regenerating (fixes a battle that could never end).

### Matchup report (director: values need approval)
Seeded 8 v 8 fights, same faction stats on both sides, row beats column. Regenerate with `npm run matchups`.

**Active multipliers (strong 1, weak 1)** (row beats column, 8 v 8, 60 seeded runs)

| | infantry | archer | spearman | heavy | support |
| --- | --- | --- | --- | --- | --- |
| infantry | - | 100% | 100% | 0% | 100% |
| archer | 0% | - | 0% | 0% | 100% |
| spearman | 7% | 100% | - | 0% | 100% |
| heavy | 100% | 100% | 100% | - | 100% |
| support | 60% | 0% | 48% | 0% | - |

**Proposed multipliers (strong 1.25, weak 0.8)** (row beats column, 8 v 8, 60 seeded runs)

| | infantry | archer | spearman | heavy | support |
| --- | --- | --- | --- | --- | --- |
| infantry | - | 0% | 100% | 0% | 100% |
| archer | 100% | - | 0% | 0% | 100% |
| spearman | 0% | 100% | - | 0% | 0% |
| heavy | 100% | 100% | 100% | - | 100% |
| support | 0% | 0% | 100% | 0% | - |


**Reading it:**
- The current stat blocks do NOT produce the intended wheel. With neutral multipliers: Heavy beats everything (including Spearmen and Support, which should beat it), Archers lose to Infantry (they should win), Spearmen lose to Infantry only 7% of the time but also beat Archer, Support beats Infantry 60%.
- Proposed 1.25 strong / 0.8 weak fixes 16 of the 20 relations. The four that still fail all involve the Heavy: **Spearman vs Heavy, Support vs Heavy (both should win) and Heavy vs Spearman, Heavy vs Support (both should lose)**. Heavy HP 260 and armor 4 swamp a 25% bonus.
- Results are close to 0% or 100% in 8 v 8: with every soldier joining the fight, equal numbers make a favourable matchup an automatic win. Mixed armies and cost-weighted comparisons would show softer outcomes.
- **Director must choose:** (a) approve strong 1.25 / weak 0.8; (b) a Heavy-specific treatment (examples, none implemented: Spearman/Support armor-piercing against Heavy, or lower Heavy armor/HP, or a larger multiplier only for Heavy pairs); (c) whether favourable matchups should be softer than the numbers above.

### Decisions that need the director (not assumed)
1. Matchup multipliers and the Heavy problem above (the system ships neutral).
2. Commander stats (160 HP, 14 damage, Infantry-like) and whether Rally has any other effect.
3. Withdraw: the commander always escapes and soldiers still walking out escape; is that right?
4. Aerial Manananggal: may melee units hit it? (today yes). Should only ranged/Spearman units reach the upper lane?
5. Abilities not invented: only the Pintado Shaman heals (it inherits the old Babaylan 6 HP/s). Tagalog Conjurer, Moro Mystic, Ibaloi Healer and the Mangkukulam have no abilities until defined. Tikbalang, Kapre, Manananggal have the Frenzy tag from the master spec; Kapre keeps Terror and Large.
6. The Aswang wave composition (`drawOrder` in `fieldTest.json`) and the test army sizes are placeholders.
7. The Special slot is not defined for any faction (nothing created).
8. Faction colours: from the reference sheet's palette family; purely placeholder pending silhouette approval.
9. Command regeneration is on (+1 per 3 s, BV-16) because the master spec defines it; say so if you want it off.

### Art direction (BV-17)
Recorded in `docs/ART_BIBLE.md`. The next art step per the production rule is **silhouette approval**: nothing detailed has been made. The rigs on screen are generic placeholders (class weapon + faction colour). Proposed next step: a silhouette sheet of the 25 units at real battlefield scale on the phone for approval.

### Verification
116 automated tests (roster, matchups, withdrawal, morale, Rally, Brood, combat, goldens, data validation), build, and the browser smoke at 1280x720 and 1640x720 (empty start, deploy, Aswang from the right, Rally, LOSE 3, RETREAT withdraws, RESET, a whole battle). Not yet device-tested.


## Session 12 — Correction: roster numbers are troops per deploy (BV-18)
**Director:** "The unit numbers are the number of troops that spawn... when I click to spawn this unit, it spawns a whole regiment of 8 Pintado Warriors, not 1 click = 1 unit." My Session 11 reading (one tap = one soldier, roster number = how many taps) was wrong.

**Changed**
- `units.json` has `troops` per unit (the roster number; commander 1). One deploy spawns `troops` soldiers (walking out 0.12 s apart); the reserve holds groups, and `remaining()` counts groups. The test config (`fieldTest.json`) offers `available: 1` group of each unit (a configurable test value; the v4.0 example had 1, 0, 1, 1, 1). The setup can override `troops` per entry (used by tests that need single soldiers).
- Deploy buttons now read: unit name / `CLASS · N TROOPS` / `×groups · COMMAND: cost`. The Aswang pool counts are the same roster numbers, so one full Aswang army = 10 + 3 + 1 + 1 + 1 = 16 soldiers sent in waves.
- Withdraw and results count a group's soldiers: `survivors` adds the undeployed troops.
- Tests: 118 pass (new: each deploy spawns the roster number, one cost per group, quantity counts groups). Browser smoke updated (one tap = 8 Warriors).

**Effect on the sample battle:** your army of 18 troops (plus the commander) now fights the 16 Aswang; the AI wins every time in about 1:07 losing about 4. Command regeneration (+1 per 3 s, BV-16) is no longer needed for this sample, because the whole army costs 8 Command, but it stays at the master-spec default; set `command.regenPerSecs` to 0 in `fieldTest.json` if you want it off.


## Session 13 — Director's answers, random swarms, Aswang advantage
**Answers applied (BV-19):** commander stats kept; melee can hit the Manananggal and it now hovers at 150 px (was 70); the commander's withdrawal is a random 50% beyond 300 units like everyone else; no new Support abilities; swarms are random.

**Random swarms (seeded, `sendWaves` in `FieldSim.ts`):** swarm size = base 3 + floor(Frenzy/25) + 2 at night + random 0..5; every unit in a swarm is drawn at random from what is left of the Aswang army (weighted by how many remain), so the mix varies and Kapre and Tikbalang show up at random; the gap to the next swarm is 30 s plus or minus up to 10 s; a cleared field still pulls the next swarm forward to 4 s. The same seed replays the same swarms (tested). The fixed draw order is gone.

**Aswang advantage (BV-20):** the director's note was a principle without numbers, so I did not touch unit stats. The advantage is in the army size, as data: three regiments of each Aswang unit (48 soldiers) vs your one regiment of each (18 + the commander). Battle AI results over 200 seeded runs, by Aswang regiments of each unit: 1 → AI wins 100% (the previous state, which contradicted the note); 2 → 58%; **3 → 15% (chosen placeholder)**; 4 → 3%. Median length with 3 is about 1:47 and the AI loses about 18 soldiers. A human player does better than the AI, so 15% for the AI is not a human win rate. Please set the real strength: regiments of each unit, swarm size and timing, or stat bonuses (none made).

**Other:** deploy button text shrunk (15 px) so the class/troop line fits. 121 automated tests pass, browser smoke at both screen sizes (the sample battle now ends in defeat for the AI, as intended).


## Session 14 — Silhouette sheet
Art pipeline step 1 per the Master Art Direction. Generated 26 original single-ink silhouettes from code (`tools/art/figures.mjs`), rendered the faction sheet and a battlefield-scale sheet (0.75 px/unit, mixed crowd), and added a SILHOUETTES viewer scene. Kapre and Tikbalang were redesigned after the first sheet read weakly. Honest findings: at battlefield scale Infantry/Archer/Spearman of different factions differ mainly by headgear and weapon, so faction separation will rely on colour in the next step; the Kapre cigar ember is the one colour accent; the commander design is generic. All are proposals awaiting approval. 124 tests pass; smoke passes at both sizes.


## Session 15 — Silhouette refinement and faction visual identity
Redrew all 25 unit silhouettes plus five faction-specific commanders (`commander_<faction>`; `commander` stays the Tagalog one, so the unit ID is unchanged). Faction language is now structural, not costume: Tagalog upright with flared tunic and hexagonal kalasag; Pintado forward-leaning, bare-limbed, spiky hair, one oversized shoulder plate; Moro slender in long robes and turbans with kris/barong and round bossed shields; Cordillera stocky, short-legged, hourglass shields and head-axes; Aswang hunched, asymmetric and non-human. Director note applied: the four human factions are strictly human (no tails, no horn-like ornaments) and every weapon reads as a weapon (sword with guard and hilt, axe, kris, spear). Every commander carries a war standard so they read as a distinct tier. Silhouette-only: no colour, texture or armour detail. Deliverables are under `docs/art/`: `faction-<id>.png` (5), `class-comparison.png`, `silhouette-battlefield-scale.png` (individual lineup, mixed-faction lineup by class, overlapping clash). Rig/sim untouched: unit IDs, data, combat and deployment unchanged. The viewer scene now shows each faction's own commander. 126 tests and the smoke test pass.


## Session 16 — Director review of the faction silhouettes
Approved unchanged: all Tagalog, all Moro, Pintado Berserker and Shaman, Bontoc Warrior, Kalinga Sharpshooter, Ifugao Pikeman, Ibaloi Healer, Corrupted Soul, Manananggal, Tikbalang, Kapre. Only eight SVG files changed (checked with git): Pintado Warrior (long hair, headband), Marksman (top-knot, single feather), Spearman (knotted headcloth, ponytail), Visayan Commander (long hair, bead collar, armbands); Ifugao Aristocrat (upright, kadangyan kango-style hornbill-beak headdress, bead collar, ceremonial axe-staff, no hourglass shield); Cordillera Commander (tall, draped blanket, bead collar, plumed standard spear); Mangkukulam (floating hooded sorcerer, four arms, voodoo doll on a thread, orbiting skulls); Aswang Commander (tall antlered lord, tattered cloak, claw arm, skull standard). Reference: Ifugao kango headdress per museum records; I found no source for a Kalinga chief's headdress, so the Cordillera Commander design is an assumption. Previous versions are kept in `docs/art/previous/` for the before/after sheet (`docs/art/revision-sheet.png`), plus `commander-variants.png`, the five faction sheets and the battlefield-scale sheet.


## Session 17 — Master alignment pass
The director made the Stick War Reference Art Bible the primary reference (BV-21). Measured against its DON'T list ("small, unreadable parts") with a new tool, `npm run art:readability` (renders each silhouette at 0.75 px/unit and reports the share of ink thinner than 3 px). Before: Mangkukulam 15.5%, Conjurer 14.9%, Manananggal 14.7%, Pintado Spearman 14.6%, Marksman 11.1%, Sharpshooter 10.8%. Pass: every stroke at least 4.2 units wide (about 3 px in battle) and 18% heavier, hairline strings removed (they vanish at 75 px), Mangkukulam simplified (two thick arms, doll in hand, no orbiting skulls or thread). After: Pintado Spearman 12%, Shaman 6%, Marksman 5%, Sharpshooter 5%, all others 3% or less. Shapes, poses, faction language and sizes are unchanged; unit IDs untouched. Previous versions in `docs/art/previous-master-pass/`; sheet `docs/art/master-alignment.png`. Open: the Pintado Spearman spear and ponytail are still thin; the Kapre keeps its spear (director-approved) although the master image shows a club.


## Session 19 — Colour pass (art step 3)
Silhouettes approved (BV-22), so colour started. The approved SVG shapes are untouched (git shows no change under `public/art/silhouettes/`); colour is applied by role through the same drawing helpers: cloth, cape, trim, headgear, shields, banners, feathers, metal blades, wood bows; humans get a chest cross-strap and an eye; each faction has a thin rim light so dark figures read on the dark ground; Aswang bodies are tinted per unit (corrupted flesh, hide, bark). Palette: master six colours plus faction accents I propose (see BV-22 and `docs/art/colour-palette.png`, proposals marked *). Checks: battlefield scale on the game's night backdrop with a mixed lineup and a clash, and a greyscale version to confirm faction and class still read without colour. Viewer: COLOUR / INK toggle. Not done: animation, textures, tattoo or weave patterns (kept for later), wiring the coloured art into the battle rig. 127 tests and smoke pass.


## Session 21 — Kapre AOE, LOSE 3 dropped
**Kapre AOE (BV-23):** `aoe: { radius, splash }` is now unit data; the Kapre's strike hits its target and everything on the opposing side within 90 units of that target for 50% damage (matchup and armour per victim), with an orange ground-slam ring in the battle view. This replaces its placeholder cleave of 3. The numbers are mine (the director gave none): please set the real radius and splash. Effect on the sample battle: the battle AI's win rate went from about 15% to 13.3% over 1000 seeded runs (median 1:35); the seed 2 golden battle changed (defeat at 101 s instead of 138 s) and was updated after review. **LOSE 3 dropped:** the button, its command and its smoke step are gone, RESET stays and now works after a battle ends (it had been disabled together with LOSE 3 by the end-of-battle logic; fixed). 128 tests and smoke pass.
## Session 20 — Director decisions, detail pass, frame animation, battlefield and UI art
Director answers on the open art questions (BV-23 to BV-28): palette approved; Pintado Spearman improved; Kapre gets a club; commander by army faction; Special not yet; real frame animation. Mid-session the director added: no faction outline colour, faction identity from detailed weapons and clothing.
- **Detail pass** (`tools/art/figures.mjs`): weapon and clothing detail in the colour layer only, so the ink silhouettes stay byte-identical (checked by diff and a pixel compare; only the Pintado Spearman and the Kapre changed, as asked). Coloured outline removed. Before/after: `docs/art/detail-pass.png`.
- **Frame animation**: a pose rig in `figures.mjs` (planted feet with knee bend, weapon arm about the shoulder, lean by shear about the hip with the legs counter-sheared, wings, fall); clips in `tools/art/anim.mjs`; `npm run art:sprites` renders 26 frames per figure, trims and packs them into `public/art/units/<id>.webp|json` (9 MB in all, largest atlas 2048x1264) and writes `src/render/unitArt.json`. Battle uses `src/render/UnitSprite.ts` (contact shadow, hit flash and flinch, death clip then fade, flyers drop to the ground); arrows fly on an arc and turn, casters throw a bolt, hits give a short spark. Review sheets: `docs/art/animation-<faction>.png`; viewer: ANIMATE toggle.
- **Battlefield** (`npm run art:battlefield`): dusk layers with parallax, an earth path lighter than the soldiers so they read, the kuta and the Gates of Biringan.
- **UI**: shared theme, buttons, bars, minimap, deploy cards with portraits, title screen.
Checks: 131 tests, lint, build, smoke at 1280 and 1640 pass. Not done: phone test on a real device, tattoos, Special class, sound for new effects.

Kapre AOE values set by the director: radius 120, splash 50% (was my placeholder 90).

## Session 22 — Pintado tattoos and a charging advance
Director: add the Pintado tattoos; make the walk natural (it looked like walking sideways) and look like charging; asked why units suddenly walked faster. Answer: no speed changed; the old walk clip cycled its legs at a fixed 1.5 cycles/s while soldiers cover about one stride a second, so the legs looked hurried and the feet slid. Done (BV-31, BV-32): tattoo layer for every Pintado figure; walk rebuilt as a 12-frame profile charge (legs pass each other, knee drive, bounce, hard lean, far-arm pump, weapon at the ready per attack style); `unitArt.json` records ground covered per walk cycle and `UnitSprite` sets the clip's time scale from measured speed. Silhouettes unchanged (compared with main). Checks: 132 tests, lint, build, smoke (both sizes) pass.

## Session 22 — Camera smoothing and a longer battlefield
Measured in the browser: the units' world speed was constant (about 45 to 60) through the first kill, but the camera, which follows the midpoint of your front and the nearest foe, lunged forward at up to about 350 units/s when that foe died. Camera focus is now speed-limited and eased (focus 120, camera 200 units/s): around a kill the camera now moves about 10 units/s. The lane grew from 2400 to 3600 units (balance.json field.width, enemy spawn 3480; the validator allows up to 10000), ground and hills tiled by mirroring (a 3600 wide ground at the 1.5x raster would exceed common phone texture limits). Golden seed 2 updated after review. The longer approach lowers the battle AI's win rate (5.5%, was 13.4%); the length is a placeholder.

## Session 23 — APK did not fit the phone
Director report: on the phone the interface was cropped. Cause found in the Android wrapper: with targetSdk 36 the app draws edge-to-edge (behind the status bar, the navigation bar and the camera cutout). Capacitor's SystemBars plugin hands the insets to the page as `--safe-area-inset-*` CSS variables, while `index.html` only read `env(safe-area-inset-*)`, which many Android WebViews report as 0. The game area is now positioned inside the larger of the two (`index.html`), and Phaser sizes itself to that area. Verified in the browser with injected insets (the canvas stays inside them); not yet verified on the device. The main menu now shows a small build and screen readout (commit, window size and pixel ratio, insets, logical size), so a device screenshot says which build it runs and how it fits.

## Session 24 — Lag on the phone (investigation)
Director: the APK fits now but feels a little laggy. Measured what I can without the device: per frame, the game's own code (rigs, camera, UI, frontline) costs under 1 ms even with 26 soldiers and a 4x CPU slowdown, so the cost is in drawing, not in the logic. Texture memory in a battle is about 108 MB (units 90 MB, backdrop 18 MB): the unit atlases are drawn at 2x density (each figure is 4x the pixels it shows, because the canvas is 720 px high and a Redmi 14C is 720 px high too). That is the main suspect for GPU memory and bandwidth pressure on a Mali-class phone. Not proven: headless software rendering cannot measure a real GPU. Added a small `fps | soldiers` readout (battle, bottom-left next to DEBUG, green/yellow/red at 50/30) so the director can read the real frame rate. Proposed next: regenerate the atlases at 1.25x or 1x density (art chat's `tools/art/sprites.mjs`), then compare. Backdrop layers are rasterised at 1.5x as well.

## Session 25 — Settings and device test
Added SETTINGS to the main menu (picture quality AUTO/HIGH/LOW, saved in IndexedDB) and a device test scene, plus LOW art: unit atlases at half density (4.2 MB, `public/art/units-low`, generated by `QUALITY=low node tools/art/sprites.mjs`; pixel densities in `src/render/unitArt.low.json`) and a 1x backdrop. A battle's textures drop from about 108 MB to about 36 MB at LOW. The test runs a warm-up first so the first measured stage is not favoured, then HIGH/LOW at 30 and 60 soldiers, and can copy the result as text for the director. `?quality=low` previews a quality without saving. Smoke covers Settings and a short device test. Honest limit: headless software rendering gives about 10 fps and no HIGH versus LOW difference (the CPU, not the GPU, does the drawing), so the real recommendation can only come from a phone. Also seen in headless: Phaser's fps reading falls from about 36 to 17 in the first 12 s of an idle menu with nothing growing (no leak: object counts, heap and tweens are flat), which is the software renderer settling, not the game.

## Session 26 — The real lag: the interface was drawn with Graphics
Director's phone (Redmi 14C, Mali-G52): the device test ran at about 45 fps and was identical at HIGH and LOW and at 30 and 60 soldiers (so pictures and soldiers are not the limit), while the real battle read 7 to 10 fps. Profile in the browser (4x CPU slowdown, 26 soldiers): drawing took 20.1 ms per frame; hiding everything built from Phaser Graphics (buttons, bars, minimap, frontline, shades) cut it to 2.7 ms, while hiding the soldiers saved only about 1.4 ms. A Graphics object is re-processed every frame (rounded corners and strokes are re-tessellated), and the interface had about 20 of them. Fix: `src/ui/bake.ts` bakes each drawing into a texture once; Button panels (per size and state), Bar frames and fills (fill cropped to the value; a partly full bar now has a flat right end), the minimap frame and camera window, the dashed frontline (tinted image) and both shades are now plain images. Only the minimap soldier ticks and short-lived sparks are still Graphics. Result: drawing time 20.1 ms to 3.6 ms per frame in the same test; the look is unchanged. Not yet measured on the phone.

Director tested the APK built from 803d683 on the Redmi 14C: smoother and much better (no fps number recorded yet).

## Session 27 — Aswang redesign
Director: make the Aswang scarier, more detailed and expertly designed, ruthless monsters. Added organic drawing tools to `tools/art/figures.mjs` (Bezier strands, tapering sinew, hooked claws, swept fur and spines, fangs, tattered hems, sinew and shade overlays) and redrew all six Aswang on the existing rig (BV-36). Silhouettes checked in ink (each reads on its own: ghoul, winged torso, horse-skull giant, shaggy giant with a visible head, hooded witch, antlered lord) and at battle scale in the lineup and clash sheets. Before/after: `docs/art/aswang-redesign.png` (previous files in `docs/art/previous-aswang-redesign/`). Atlases rebuilt for both quality levels; animation sheets regenerated. Checks: 132 tests, lint, build, smoke at both sizes pass.

## Session 28 — Aswang to the director's reference
Director shared an Aswang roster sheet as the reference and answered: keep the Tikbalang's spear, wings replace the Lord's standard, keep the Kapre's knotted club, no effects yet (BV-37). Saved the sheet as `docs/art/aswang-reference.webp`. Redrew all six Aswang in its language (black bodies, magenta eyes, purple wings and magic, gold horse head) with a shared `batWing` builder and an `eyes` helper; the previous version is kept in `docs/art/previous-aswang-monsters/`, the before/after with the reference on top in `docs/art/aswang-redesign.png`. Both atlas quality sets, colour, silhouette and animation sheets, battle screenshots regenerated. Checks: 132 tests, lint, build, smoke at both sizes pass.

## Session 29 — Human factions to the director's references
Director supplied roster references for Tagalog, Pintado, Moro and Cordillera and asked for units as close and as detailed as them (BV-38). Saved them as `docs/art/reference-<faction>.webp`. Replaced the geometric human figures with a `hero()` generator in `tools/art/figures.mjs` (lunge stance on the rig, headband tails and banners that flutter with the animation phase, vest/robe/apron with embroidery, capes, hair, turbans) and defined all 20 human units and 4 commanders with it; removed the old human helpers. Before/after with each reference: `docs/art/human-reference.png` (previous art kept in `docs/art/previous-human-reference/`). Atlases for both quality levels, colour, silhouette and animation sheets, battle screenshots regenerated. Checks: 132 tests, lint, build, smoke at both sizes pass.

## Session 27 — Balance pass 1
Swept 200 seeded battles per setting (about 90 settings): Aswang regiments per unit (2, 3, 4), swarm base size (2 to 5), swarm gap (30, 45, 60), first swarm (5, 25 s) and the clear-field pull-forward (4 to 30 s). The gap and first-swarm timers changed nothing; the pull-forward delay is what sets the pace (4 s gives the 2-minute battles seen so far; 25 s gives 3 to 6 minutes). Chosen: delay 25 s, 4 regiments of each unit, base size 3, gap 30 s. 1000 runs: AI win 15.2%, median 3:44, p10 1:45, p90 5:56, average 17.5 soldiers lost. Also checked the live site: it serves the same art files as the repo (the latest art is deployed). Gate A may now change these numbers; the sheet's answers decide.
## Session 30 — Javelin, colours approved, pointed spears, proper flags
Director: javelin for the Kalinga Sharpshooter, approve both proposed colours, make the spears look like actual pointed spears, and redesign the flags as proper flags (the Moro and Pintado flags looked odd) (BV-40). Added a `throw` attack style and an `empty` pose flag (hand empty after release), a `PROJECTILE` table in `anim.mjs` carried into `unitArt.json`, and a javelin flight in `FieldScene.arrow`. New `spear()` head and a shared `flagArt()` used by `banner()` and by the fort towers in `battlefield.mjs` (fort art 30 units taller so the flag fits). Palette sheet no longer stars any colour as a proposal. Both atlas sets, colour, silhouette and animation sheets, battlefield and battle screenshots regenerated. Checks: 132 tests, lint, build, smoke at both sizes pass.

## Session 31 — Manananggal tongue, armed heavies
Director: the Manananggal does tongue attacks, not lasers; give the Tagalog Champion and Pintado Berserker a weapon, not just a shield (BV-41). Tongue moved out of the arm group into the head with a coiled-to-lashed `tongue` pose value; `MUZZLE` table in `anim.mjs` carried into `unitArt.json`; `FieldScene.tongue()` draws a tapered, wavy, barbed tongue from the mouth that follows the target and retracts. Note for testing: the lash lasts 340 ms, shorter than a frame or two of the software-rendered test browser, so `tools/battle-shots.mjs` rarely catches one; slow the scene's tweens to capture it (`docs/art/battle/manananggal-tongue.png`). Heavies: `held` weapon raised behind, new `shieldslash` clip. Atlases for both quality levels and sheets regenerated. Checks: 132 tests, lint, build, smoke at both sizes pass.

## Session 28 — Field Battle rules, Aswang Lord, Command changes
Applied the Field Battle part of the new build specification (the siege battles wait). The Aswang Lord (`aswang_lord`, a new unit with placeholder stats, drawn with the Aswang Commander figure) stands at the gate; killing him is victory against the Aswang, and the human-faction rule (Commander AND all troops) is implemented and tested for the later campaign. Defeat is all player units eliminated; Commander death alone is not defeat. `validateBattle` rejects bad configs; the siege types are refused for now. 25 new tests in `FieldBattle.test.ts`. Findings: the Lord makes battles end sooner (the aggressive battle AI marches straight to him: median about 2 minutes, AI wins about 43% with the extra test regiments), so the 3 to 6 minute target of the Gate A sheet may need a different lever (Lord strength, or longer lane), to be judged from the director's own play. Also the director's request: Command starts at 3 and accumulates slowly, better units cost more, kills add Command, and one more Warrior and Marksman group for testing (decision BV-43). Smoke test now expects Command 3 and ignores the Lord when counting soldiers.

## Session 29 — Orders: HOLD / CHARGE / RETREAT
Director: RETREAT must not mean withdraw or surrender; it makes units disengage, turn back and run to the base unless ordered otherwise, and ADVANCE becomes CHARGE. Done: the order value `advance` is now `charge` everywhere (sim, AI, tests, smoke, strings, buttons); RETREAT no longer calls the Withdraw rule and the battle goes on; retreating units do not attack while running (and so cannot be stopped by a fight) and defend the base once there (decision BV-44). Two new tests cover it; the old withdrawal tests now call `withdraw()` directly. Smoke now checks that RETREAT turns the army back and the battle stays active.

Director approved the four flagged Field Battle rules (Lord stats for now, a tie is defeat, what counts as player units, undeployed human troops still deploy after their Commander dies). Recorded in the Field Battle decision.

## Session 30 — Gate A passed
Director's result: about 3 minutes, a win, smooth (fps varies green/yellow/red by battle). Fixes: retreating units now face the way they run (the sprite flips with the walking direction and turns back toward the enemy when it stops); Tikbalang HP 300, Kapre HP 900, Mangkukulam range 240 (decision BV-45); the battle AI now wins about 34% of sample battles, median 2:03. Gate A is closed; next is Phase 3, the campaign map. The siege battles wait for Phase 3 (director).

## Session 31 — Phase 3 first slice (campaign map)
Pure rules in `src/sim/campaign/` (types, `CampaignSim`: hex adjacency, `moveArmy`, `endTurn`, `battleSetup`, `survivorsOf`, `applyBattleResult`) with 11 tests plus a save round-trip test, map data in `src/data/campaign.json`. `FieldScene` now takes a battle setup (the old test battle is still the BATTLE button) and ends a campaign battle with CONTINUE, which hands the result back. New `CampaignScene`: 12 baked hex tiles (no Graphics redraws, per the earlier lag fix), army token with its soldier count, tap to select and target, MOVE / ATTACK, END TURN, MENU, NEW CAMPAIGN (tap twice), autosave. The main menu has CAMPAIGN. Smoke covers a move, a capture, END TURN, an attack with a full battle played at 16x and the write-back. Armies are stored as soldiers per unit and brought out in groups of the roster number with a smaller last group for any remainder. Not in this slice: manual save slots UI (autosave only, the manager supports 3 manual slots), terrain effects, recruitment, income, enemy movement, retreat of a defeated army, story. Open design questions are in the decision above.

## Session 32 — Campaign map redesign
The director will redesign the campaign map. `docs/ART_HANDOFF.md` now has a section describing the placeholder map (data, rules, scene, saves, tests, smoke ids), the rules the redesign must keep, and the decisions the director still owes.

## Session 33 — Campaign overworld: assessment and plan
The director's brief for a Civilization-style overworld arrived (saved as `docs/directives/CAMPAIGN_OVERWORLD_TASK.md`). As it requires, nothing was built: `docs/CAMPAIGN_REDESIGN_PLAN.md` has the architecture assessment, what to reuse, modify and create, eight conflicts with earlier rules (resources, night, army size and movement, settlement tiers, terrain modifiers, siege dependency, squad definition, diplomacy), the risks, the 16-step plan in the director's order, the texture-pack interface for the map-art chat, and five questions. The map art is done in another chat.

## Session 34 — Overworld steps 1 to 4
Director approved the plan (30 x 30 world, start with 1 army of 3 Infantry squads in a Small Village, all rulings approved for now). Built the hex maths, the seeded 30 x 30 world, the chunked placeholder terrain renderer, camera pan/zoom/pinch and hex inspection; the CAMPAIGN menu button now opens the new world (`WorldScene`). The 12-hex slice (`CampaignScene`) stays reachable only from the smoke test until the new battle integration replaces it. 10 new tests; smoke checks the world (900 hexes, chunks drawn, zoom, selection). Not yet: armies, settlements, turns, economy, fog, diplomacy, the starting army and village (steps 5 to 8).

## Session 35 — Settlement building system: assessment and plan
The director's task for the Settlement Building System arrived (saved as `docs/directives/SETTLEMENT_BUILDINGS_TASK.md`). As required, nothing was built: `docs/SETTLEMENT_BUILDINGS_PLAN.md` identifies the authoritative architecture (the 30 x 30 overworld; the 12-hex slice is obsolete), the key gap (the overworld has no campaign state, turn function, resource ledger, settlement entities or save yet, so the first step builds those single foundations that later steps extend), the design, how approved SPEC 5.4 numbers are used and every other number flagged as a placeholder, nine rulings needed, and the order of work.

## Session 36 — Settlement building system: architecture review v2
The director's stricter brief (`SETTLEMENT_BUILDINGS_TASK_v2.md`) answered most version-1 questions (unit unlock table, local inventories with a faction total, Treasury rules, exact building levels for tier upgrades, an Active / Pending status per effect). `docs/SETTLEMENT_BUILDINGS_PLAN.md` was rewritten as the required architecture review (assessment, reuse, files, data model, rules with the proposed spending rule and overflow policy, document conflicts including the Treasury ceiling contradiction, save compatibility, UI plan, tests, phases). Still no implementation; waiting for approval.

## Session — Settlement Building System
**Built:** `buildings.json` (20 buildings), `settlements.json` (tiers, upgrades, start, refunds, capture), `src/sim/campaign/{catalog,state,inventory,buildings,turns,recruitment}.ts`, `src/ui/SettlementPanel.ts`, WorldScene wiring (village marker, panel, END TURN, resource bar, overworld autosave/load), validator `validateSettlementData`, `settlement.test.ts`, a smoke step.
**Architecture:** one data-driven catalog; building active/inactive is derived from prerequisites, never stored; effects have `status: active|pending` and only active ones feed calculations; projects share tier construction capacity; one `advanceTurn` that the later turn manager extends; the sim imports nothing from Phaser.
**Findings:** `MIN_TOUCH` is 96 logical px, so every button is 96 high; the panel therefore uses a numbered slot strip and 4-per-page lists. Lint rejected unused imports twice after pushing; `npm run check` must be run before committing.
**Remaining:** recruitment itself, siege battles before capture, the other overworld steps (armies, movement, turn manager, fog, diplomacy). See DECISIONS BV-49/50 for flagged values.

## Session — Campaign Army System
**Built:** `src/data/armies.json`, `src/sim/campaign/armies.ts`, state v3 with the v1/v2 to v3 migration, `refreshMovement` in `advanceTurn`, `src/ui/ArmyPanel.ts` (card, merge and transfer dialogs), WorldScene markers, range overlay and tap handling, `armies.test.ts`, a smoke step.
**Notes:** no day/night exists in the campaign yet (the briefs call it established; it is not in the code), so the army system is merely proven neutral to it. The range overlay is at most 60 baked-image hexes rebuilt only on change; markers are rebuilt only when armies change. The settlement system's single-army-per-hex assumption does not exist; stacks are drawn side by side.
**Remaining:** battles and encounters, the turn manager (per-faction order, Aswang last, night), diplomacy (what counts as an enemy), recruitment into armies.

## Session — Settlements on the overworld
**Built:** `src/data/settlementArt.json`, `src/render/settlementVisual.ts` (pure data), `src/render/SettlementArt.ts` (baked placeholder art), WorldScene `drawSettlements` / zoom detail switching, validator `validateSettlementArt`, tests, a smoke step. The old placeholder village circle is gone.
**Reused:** settlement state (name, faction, tier), the settlement panel, the army markers and the tap logic.
**Not done:** a day/night state (none exists), final art, Aswang settlement rules (none), settlement capture visuals beyond ownership change.

## Session — Campaign Turn System and Day/Night
**Built:** `gameSetup.json` and `gameSetup.ts`, `turnManager.ts`, `processFactionEconomy` in `turns.ts`, state v4 (setup, turnState) with the v3 migration, WorldScene turn playback (banners, night overlay, input lock, indicator), `turnManager.test.ts`, a smoke step.
**Notes:** the engine runs a whole round synchronously and the result is saved before the picture plays, so a reload during the animation lands on a stable state; the scene replays only banners and the fade. `advanceTurn` is now a wrapper over `endPlayerTurn`. Several existing tests needed no change; two version assertions moved to v4.
**Remaining:** AI behaviour, the Conquer setup screen, campaign scenario data, other map sizes, a settlement-owner capture hook for the economy.

## Session — Conquer Mode setup and Aswang victory
**Built:** `ConquerSetupScene`, main menu CONQUER button, `buildConquerSetup` and registry-derived human factions, map size reaching the generator, `SaveManager` namespaces (Conquer slots apart from Campaign), `victory.ts` (corruption, elimination, evaluator), `validateGameSetupData`, tests (`conquer.test.ts`, `ConquerSave.test.ts`), a smoke step.
**Found and fixed:** WorldScene reused its previous run's objects when started again (a latent bug that the second World start exposed); a scene that is not yet 'active' during create() made the async start abort silently; both fixed (reset on create and shutdown, an `alive` flag).
**Findings to report:** the brief said five human factions, the registry has four plus the Aswang; difficulty has no approved definition; AI factions have no starting content.
**Remaining:** AI behaviour, the settlement ownership-change economy hook, the definition of elimination, corruption mechanics, a game-over flow, additional map sizes.

## Session — Siege battles
**Built:** siege objectives, defense timer, committed-army accounting and a deterministic victory/defeat evaluator in the existing field engine; `siege.ts` (accounting and HUD text), `campaignBridge.ts`, `testBattles.ts`, `siegeTest.json`, FieldScene objective drawing and HUD text, `BattleSelectScene` and a BATTLE TYPES menu button, `siege.test.ts` (33 tests), a smoke step.
**Reused unchanged:** the combat step, spawning and waves, morale, terrain and camera. Field Battle behaviour is unchanged (all earlier field tests pass; one old test that pinned 'siege not implemented' now pins the new validation).
**Remaining:** launching sieges from armies on the map, reconciling survivors and losses, defender Walls, human AI deployment, approved Portal/Wall/timer numbers, the five unresolved rules in BV-62.

## Session — Five foundations and the BV-62 approvals
**Built:** population growth, `elimination.ts`, `corruption.ts` (with the map overlay and hex panel line), AI starting settlements and armies in Conquer, `startPositions.ts`, `aswangStart.json`, `corruption.json`, mode rules and difficulty profiles in `gameSetup.json`, `aiConfigFor`, `foundations.test.ts`; the BV-62 confirmations (tests for all five rules, `RECONCILIATION_IMPLEMENTED = false`, docs).
**Changed behaviour:** round 1 is pre-processed for every human faction at creation (nobody gets free production or growth), so an AI faction's first production is its round-2 turn; one older turn test was updated for that.
**Remaining:** AI behaviour, the Aswang starting configuration, recruitment, battle write-back to campaign armies (BV-62 rule 4), corruption numbers, game-over flow.

## Session — Seven briefs: BV-63 values, Conquer fixes, battles, recruitment, horde, AI
**Built:** BV-63 approved values (siege 3000/2500/300, Portal-based corruption with per-hex Blight clock, AI starts 10 hexes apart); Conquer fixes (rename button, every project listed and paged, manual save, game-over screen, CONTINUE for a saved Conquer game); the director's battle corrections (base objective not a wall, no Gates of Biringan against humans, visible strikes); battle integration with campaign army write-back (`battles.ts`); human recruitment (`recruitment.ts`); the Aswang horde architecture (`horde.ts`, numbers undecided); the first campaign AI (`ai.ts`). Test count 496.
**Not built from the briefs:** the settlement territory and tile improvements brief (Farm, Lumber Yard, Gold Mine on map hexes, ring territory, first-claim ownership): it restructures the building catalog and needs its own pass.
**Remaining:** territory and improvements, AI strategy beyond approach and attack, interactive defence during AI turns, settlement capture and occupation, the Aswang starting configuration and horde numbers, difficulty effects.

## Settlement territory and tile improvements (BV-69)
Built `territory.ts` (rings, first-claim ownership, improvements, production, migration, validation), data files `territory.json` and `improvements.json`, economy hooks (improvement production on the owner's turn, improvement construction beside building construction), tier requirement for a Farm improvement, world overlay (faction-coloured boundary edges) and a build/upgrade button for a selected controlled hex. Existing tests that used Farm as a generic building now use Housing; 21 new tests in `territory.test.ts`. Open: ring counts, improvement numbers, Iron, the Large Village prerequisite wording.

## Conquer roadmap milestones (this pass)
Territory and improvements (BV-69), player-controlled defensive battles (BV-70), settlement capture and three-turn occupation (BV-71), AI recruitment/defence/retreat with difficulty as decision quality (BV-72), Aswang starting-configuration system left undecided (BV-73). Recruitment, horde engine, corruption and elimination were already built (BV-63 to BV-68) and are integrated with these. Open: every placeholder flagged in those rows, the occupation interruption rule, Aswang start values, horde numbers, ring counts, improvement numbers.

## Design decisions, corruption effects, safe migration, AI strategy (BV-74 to BV-76)
Applied the approved rings, occupation side effects (suspended production/recruitment/recruitment progress), Aswang start and horde defaults (`horde.ts` interval schedule with saved `hordeLastRound`, `aswangStart.ts` adjacent starting corruption); corruption makes improvements inactive; `migrateToTerritory` now keeps unplaceable legacy improvements as unplaced records with a placement UI; added `strategy.ts` (roles, saved objectives, no-duplicate planning, development) behind difficulty switches. Test setup neutralizes the Aswang start and horde for older tests (`src/test/setup.ts`).

## Ownership, movement, fog of war, faction agriculture, AI spending (BV-77 to BV-79)
Settlement management is limited to the player's faction in the UI and the simulation; the Army Panel groups squads by unit. Army movement uses the size-based allowance, one action per turn, mountain cost and impassable water (heap Dijkstra). Fog of war (`fog.ts`) with a per-hex overlay and no information leaks; AI limited to what it can see or has explored. The generic Farm became four faction agricultural improvements with map art; the Large Village prerequisite is faction-aware and ignores inactive improvements; AI spending follows five configurable priorities with a recruitment reserve (`aiSpending.ts`).


## Economy Progression Fix (BV-84)
Passive income (`settlements.json` `passiveIncome`), Campaign population growth on by default, `src/sim/campaign/progression.ts` (`upgradeBlockers`, `DeadlockDetector`), `tools/progression-report.ts` (multi-seed 100-turn measurement), `economyFix.test.ts`, `passiveIncome` data validation. Findings: see the final report in the task hand-off (Town reached ~turn 65, City blocked by Iron; Cordillera can be permanently stuck at Small Village when no Hills/Mountains lie in its 1-ring territory).

## Settlement & Building Redesign (BV-85)
Data: `buildings.json` (faction names/descriptions, 13 faction buildings, branches, assets), `improvements.json` (root_gardens), `aiBehaviour.json` (buildingPreferences). Code: `catalog.ts` (supportsBuilding, branchesFor, levelName, buildingAsset), `buildings.ts` (branch rules, foreign-building inactivity), `territory.ts` (agriculturalOptions), `strategy.ts` (aiBranch, tryFactionBuilding), `SettlementPanel.ts` (names, branch picker, captured notice), art for root gardens. Tests: `redesign.test.ts` (28). Highland blocker fixed: all five seeds reach Large Village (turn 21-29).

## Iron accessibility and built-in Small Village structure (BV-86)
`deposits.ts`, `improvements.json` (iron_diggings, ironDeposits), `territory.ts` (deposit rule), `strategy.ts` (iron priority and deposit-hex avoidance), `state.ts` (builtIn, ensureBuiltInStructures, deposits), `buildings.ts` (built-in rules), `settlements.json` (builtInStructures), `tools/ai-sim.ts` (recruitment and AI-versus-AI runs), `ironBuiltIn.test.ts`.

## Follow-up: retired Iron Mine, deposit markers, Gold investigation (BV-87)
`buildings.json` (iron_mine retired), `buildings.ts` (retired rule), `SettlementPanel.ts` (hidden from the picker), `deposits.ts` (`depositMarker`), `WorldScene.ts` (markers + hex panel text), `tools/gold-investigation.ts`, `tools/ai-sim.ts` (labelled configs), `followup.test.ts`, `docs/GOLD_INVESTIGATION.md`.

## Gold reserve and pending-effect rule (BV-88)
`effects.ts`, `reserve.ts` (new), `strategy.ts`, `aiSpending.ts`, `state.ts` (`aiEmergencies`), `aiBehaviour.json` (`goldReserve`), `goldReserve.test.ts`, `tools/gold-benchmark.ts`, `tools/ai-sim.ts` (override count). Storage, costs, income, Iron, recruitment costs, Aswang untouched.

## Reserve refinements and defence stress test (BV-89)
`strategy.ts` (`resourceShortfall`, `incomeProjection`, `turnsToGold`; production gated by projected shortfall), `goldReserve.test.ts` (prerequisite exemption, shortfall, real-sim override), `tools/defense-stress.ts` (new). No cost, income, recruitment, reserve percentage or emergency condition changed.

## Campaign usability audit and army fixes (BV-90)
`armies.ts` (`armyMarkerLabel`), `WorldScene.ts` (marker label, settlement-panel change callback redraws armies), `armyIntegrity.test.ts`, `docs/CAMPAIGN_UX_AUDIT.md`.

## Art handoff updated for the full art revamp (BV-91)
`docs/ART_HANDOFF.md`: new top section (scope, contracts, open decisions, suggested order), earlier sections relabelled as the previous generation. Docs only.

## Session — Visual overhaul Phase 0 audit (visual session)
Read the director's visual overhaul specification and locked decisions (BV-92) and the updated art handoff (BV-91). Audited the campaign rendering (`WorldScene`, `src/render`, `src/ui`), the data the art must represent (7 terrains, 5 settlement tiers with 1 to 5 slots, 30 buildings in 6 categories, 8 improvements, deposits, Portals, fog), and file ownership by commit session trailers (167 files campaign only, 5 visual only, 19 both). Wrote `docs/visual-overhaul/PHASE0_AUDIT.md`: classified inventory, architecture, proposed ownership, integration requests R1 to R7 to the campaign session (movement presentation events, renderer and HUD mount points, battle effects module, Portal getter, event kinds), Phase 1 art standards, asset requirements with counts and texture budget, the seven-prototype plan, risks and questions. Saved the brief and the decisions under `docs/directives/`. No code, data or art changed.

## Session — Visual overhaul Phase 1 foundations (visual session)
Director accepted Phase 0 and authorised Phase 1 (BV-93). Built, without touching any campaign file: the art bible (`docs/visual-overhaul/ART_BIBLE.md`: look, 55-degree three-quarter view with untouched hex geometry, upper-left light and engine contact shadows, palette, scale table, character rules, architecture directions, how each asset type is made with ImageGen including style anchors and part sheets instead of frame sheets, pipeline, typography, readability gates); briefs for batch 1 (two style keys) and batch 2 (seven seamless ground textures and seven map objects including the Portal); the asset manifest (34 planned assets, all `missing`) with a registry, visible placeholders and a validation test; the intake tool (`tools/art/intake.mjs`: keeps the raw source with its SHA-256, rejects cropped objects and visible texture seams, removes a flat fallback background, trims, scales to HIGH 2x and LOW 1x, records files and status `prototype`), verified on five synthetic cases (two accepted objects, one rejected crop, one accepted seamless texture, one rejected seam); the bundled fonts; the terrain layer (feathered terrain blending, deterministic scatter of standing objects, cached shadow and edge stamps; an 18x12-hex region bakes in about 1 s in the software-rendered test browser, down from 12.6 s in the first version); and the prototype app on the real generated world, served on its own (`npx vite --config tools/prototype/vite.config.ts`, open `/prototype.html`). All seven prototype tabs exist; tab 1 renders the real map with striped placeholders until the art arrives, tabs 2-7 list what each needs and its status. Checks: tests, lint, build and smoke pass.

## Session — Visual overhaul: batch 2 terrain integrated (visual session)
The director delivered all 14 batch 2 images. Intake gained `--seamless` (border cross-fade with a half-offset copy, for textures that do not tile; used on river and forest), enclosed-pocket removal and edge colour decontamination for flat white backgrounds. Terrain layer: scale variation per object (never mirrored), fewer and clustered hills, mountain ranges with a second smaller peak, rotated and wider feathered edge stamps, bigger padding. Prototype 1 shows the real map with all 14 assets and a review-only Portal with an engine glow. Review: `docs/visual-overhaul/reviews/batch-02-terrain.md` (limits: one mountain image, hex-shaped coast and river, Portal placement). Next: batch 3 brief (Small Village of The Kingdom of Lusong, 4 images), `briefs/batch-03-lusong-village.md`.

## Session — Visual overhaul: batch 3 Lusong Small Village integrated (visual session)
Four images from the director (hall, two houses, clearing) passed intake. New `SettlementLayer` composes a settlement from parts by tier layout; terrain layer takes hexes to keep clear; manifest `density` per asset (settlement parts at 4x; intake and registry honour it, `texelsOf`). Prototype tab 2 shows the village on the real map. Review: `docs/visual-overhaul/reviews/batch-03-lusong-village.md`. Next: batch 4 brief (`briefs/batch-04-lusong-army.md`): the Lusong standard-bearer miniature and a part sheet for cut-out animation.

## Session — Visual overhaul: batch 4 Lusong army miniature, prototypes 3 and 7 (visual session)
Two transparent images (standing figure, 9-piece part sheet). Intake handles part sheets; `ArmyPuppet` animates the pieces (idle, walk, turn, stop, banner flutter); prototype tabs 3 (miniature on the map with count plate) and 7 (walk along a prototype hex route) work. Review: `docs/visual-overhaul/reviews/batch-04-lusong-army.md`. Next: batch 5, the Kapre.

## Session — Visual overhaul: painted walk cycle for the Lusong miniature (visual session)
Director rejected the cut-out puppet (wrong anatomy, crab walk); the miniature now uses painted art only. Director chose a drawn walk cycle; one 6-pose strip delivered and checked pose by pose. Intake splits and aligns animation strips (`frames` in the manifest); `ArmyMiniature` plays them. See `docs/visual-overhaul/reviews/batch-04-lusong-army.md`.

## Session — Visual overhaul: smoother walk, walk directions (visual session)
Director asked for walk-up and walk-down animations and a smoother walk. `ArmyMiniature` now cross-fades each walk pose into the next (smoothstep, 10 poses a second) and picks a strip from the movement vector (side, up = away to the upper right, down = toward the viewer to the lower right; mirrored for left). Brief `batch-04c-lusong-walk-directions.md` asks for three 8-pose strips (side redo, up, down); until they arrive, all directions use the 6-pose side strip.

## Session — Visual overhaul: batch 6, prototypes 5 and 6 (visual session)
Nine images (buildings, scaffold, panel, button, icon sheet, messenger). Intake: opaque portraits; `partFrame` for icon sheets. New `src/prototype/uiKit.ts` (nine-slice panel, three-slice button, icons, art boxes) and `src/prototype/screens.ts` (construction screen from `buildings.json` and the tier data; landscape HUD). All seven prototype tabs now show integrated art. Review: `docs/visual-overhaul/reviews/batch-06-construction-and-hud.md`.

## Session — Visual overhaul: direction approved, production started (visual session)
Director approved the seven prototypes and asked to mass-produce the rest (BV-95). Wrote `docs/visual-overhaul/PRODUCTION_PLAN.md` and the first three production briefs (Pintado, Sultanates and Highland faction sets: village parts, army figure with three walks, messenger), added their 24 manifest entries, and mapped their settlement parts in `SettlementLayer`.

## Session — Visual overhaul: faction sets P1 to P3 integrated (visual session)
- **Delivered:** 23 of the 24 images for the Pintado, Sultanates and Highland sets: village hall and two houses, army figure with three walk strips, and messenger. Only `army_pintado_base` is still missing; a walk pose stands in for it.
- **Intake:** removed the white backgrounds and padded three images that sat at the canvas edge. File names were mapped to the manifest ids.
- **Prototype:** takes `?faction=` (tabs 2, 3 and 7), so every faction's village and army can be reviewed.
- **Review:** `docs/visual-overhaul/reviews/prod-faction-sets.md`.

## Session — Visual overhaul: armies move like chess pieces (visual session)
- **Change:** director's call (BV-98). `ArmyMiniature` now moves its standing figure hex by hex like a chess piece: eased glide, a small lift arc with a slight forward lean, the shadow shrinking under it, and a mirror flip to turn.
- **Walk strips:** still supported with `motion = 'walk'`, but unused.
- **Production plan:** army batches now ask for the standing figure only; P4 and P5 are merged into one 4-image Aswang batch.

## Session — Visual overhaul: army chess pieces (visual session)
- **Direction:** the director chose painted figurines on carved bases (BV-99).
- **Brief:** `briefs/batch-07-army-chess-pieces.md` covers 5 images: the four human factions and the Kapre, all on one shared narra base with faction-colour bands; the Kapre stands on a stone base.
- **Manifest:** five `army_*_piece` entries, status missing.
- **Engine:** `ArmyMiniature` draws the piece as soon as it is delivered and moves it as in BV-98; until then it falls back to the standing figure.

## Session — Visual overhaul: batch 7 army chess pieces integrated (visual session)
- **Delivered:** the Lusong, Pintado, Sultanates, Highland and Kapre pieces passed intake (white removed; four padded at the edge).
- **Size:** the director asked for all pieces to be the same size, so every piece is 40 px tall, the Kapre included.
- **Count plate:** positioned from the piece's size (`ArmyMiniature.artSize`).
- **Review:** `docs/visual-overhaul/reviews/batch-07-army-pieces.md`.

## Session — Visual overhaul: Aswang chess-piece brief (visual session)
- **Brief:** `briefs/batch-08-aswang-chess-pieces.md`, batch P4. It covers the Corrupted Soul, Manananggal (flying, on a root flight stand), Tikbalang and Mangkukulam.
- **Look:** on the Kapre's stone base, drawn from the approved roster reference (BV-37), 40 px like every piece.
- **Manifest:** four `army_*_piece` entries, status missing.

## Session — Visual overhaul: batch 8 Aswang chess pieces integrated (visual session)
- **Delivered:** the Corrupted Soul, Manananggal, Tikbalang and Mangkukulam pieces, with real transparency; three were padded at the edge. All nine armies now have their chess piece, each 40 px tall.
- **Prototype:** takes `?army=<unit>` on tabs 3 and 7.
- **Review:** `docs/visual-overhaul/reviews/batch-08-aswang-pieces.md`.

## Session — Visual overhaul: building and battle direction (visual session)
- **Buildings (BV-100):** the director chose a version per faction for every shared building, and new images for levels 2 and 3. Building art is on hold until the building system is settled.
- **Battle (BV-101):** the battle units become painted side-view soldiers matching the chess pieces. The animation method is still open.

## Session — Visual overhaul: battle pilot brief (visual session)
- **Method:** the director asked to keep today's smooth battle animation but paint the soldiers. The plan is painted cut-outs on the existing skeleton (`tools/art/figures.mjs`, `anim.mjs`): the same poses, rendered into the same frame atlases, with no game-code change.
- **Pilot brief:** `briefs/batch-09-battle-pilot-lusong-warrior.md` asks for a reference figure plus a parts sheet for the Lusong warrior. The pose guide is `briefs/ref/battle-pose-tagalog-warrior.png`.

## Session — Visual overhaul: silhouette battlers everywhere (visual session)
- **Battle pilot dropped:** the painted Lusong warrior parts were cut and assembled on the battle skeleton; the director judged the result wrong and chose to keep the silhouette style for all units (BV-102). No pilot code, parts or atlases were kept; the battle art is unchanged.
- **World map (BV-102):** `ArmyMiniature` now draws each army as its unit's battle silhouette (`ARMY_BATTLER` in `src/render/campaign/ArmyPuppet.ts`: Lusong = tagalog_warrior, Pintado = pintado_warrior, Sultanates = moro_infantry, Highland = bontoc_warrior, the Aswang armies = their creature), 40 px tall, with the battle idle clip when standing and the battle walk while moving. The prototype preloads those atlases. The chess pieces stay in the manifest, unused.
- **Manifest:** removed the two pilot entries (`battle_tagalog_warrior_ref`, `_parts`).

## Session — Visual overhaul: silhouette armies on the live campaign map (visual session)
- **Live map (BV-102, director: "merge all to main and ensure it will reflect"):** `WorldScene.drawArmies` now draws each army as its battle silhouette, standing on a ring (gold: yours, red: others; brighter when selected), with the soldiers and squads counts beside it (BV-90). Presentation only: positions, hit areas and rules are unchanged.
  - **Which figure:** the unit of the army's first non-commander squad, otherwise the faction's basic warrior (`src/render/campaign/armyBattler.ts`).
  - **Loading:** atlases load on demand, and the old faction shield stands in until a figure's atlas has loaded.
  - **No double load:** the map's loading never adds an atlas that a battle's loader has already queued (`QUEUED_ATLASES` in `unitArt.ts`).
- **Deploys:** the CI smoke test failed intermittently at 1640x720 because it tapped the map during the opening AI turn banner, while input is locked. Every deploy since `0f04578` was skipped, BV-102 included. The smoke test now waits for the player's turn before tapping.

## Session — Visual overhaul: painted world in the live game (visual session)
- **Director:** the live game still looked old, because the painted art had only lived in the visual prototype. Asked to bring it into the game (BV-103).
- **Terrain:** `WorldScene` draws `TerrainLayer` in place of the flat `WorldRenderer`: painted ground and objects over the whole world. `TerrainLayer.show()` bakes only the chunks around the view, once each. No trees on settlement hexes.
- **Villages:** painted Small Villages for the four human factions through `SettlementLayer`. Other tiers and the Aswang keep the older icon (`hasSettlementArt`).
- **Loading:** the terrain and village art is preloaded by `WorldScene.preload`.
- **Smoke test:** accepts a painted village, which has no icon texture.
- **Review:** `docs/visual-overhaul/reviews/live-map-painted-near.png` and `-far.png`.

## Session — Visual overhaul: region names (visual session)
- **Region names (BV-104):** made-up names for the natural regions, for example "Duwan Range", "Bupay Wildwood", "Natog Lake", "Tayan Fen" and "The Rihabay Plains".
  - **Generator:** syllables with a name pattern per kind (`regionNames.ts`, with a unit test). The names come from the world seed and are unique on the map. A blocklist keeps real and rude words out.
  - **Display:** labels sit over the land and villages, under the armies and the fog. They show once explored, scale with the zoom, and drop out where they would overlap.
- **Review:** `docs/visual-overhaul/reviews/live-map-region-names.png`.

## Session — Visual overhaul: the rest of the art in the game (visual session)
- **BV-105 (director: "apply all art to the game except for the army"):** every delivered piece of art outside the army now shows in the game, loaded at boot (`src/render/gameArt.ts`).
  - **Buttons:** the painted plaque (`ui_button`) is three-sliced so the sun ends keep their shape. The ends may squeeze to 75 %. A button too square for the plaque keeps the lacquer body, and labels shrink to fit. `Button.labelText` replaces the index-based label lookup in the smoke test.
  - **Settlement panel:** the painted frame, plus building art at the right of the slot view (barracks, granary, palisade; the scaffold while under construction).
  - **Campaign map:** resource icons in the top bar (the plain text line stays as the fallback and the test hook), messenger portraits beside toasts and turn banners, and active Portals with a pulsing glow on visible hexes.
- **Review:** `docs/visual-overhaul/reviews/bv105-*.png`.

## Session — Visual overhaul: complete campaign HUD (visual session)
- **BV-106 (director's brief "Complete HUD architecture and information design"):** audit of every campaign HUD component, then one HUD system. The inventory (before and after, with whether each function was preserved) and the design system are in `docs/visual-overhaul/HUD.md`.
  - **New modules:** `src/ui/hud/` holds `hudStyle.ts` (tokens, surfaces, gold line icons), `IconButton.ts`, `ContextPanel.ts`, `Drawer.ts` and `alerts.ts` (unit-tested; reads only visible state).
  - **WorldScene changes:** builds the regions, routes hex and army selection into the one context panel, lists empire data in drawers, keeps a session report log, and relays out on resize.
  - **ArmyPanel** now supplies a context spec instead of drawing its own card; its dialogs keep their logic and gain the painted frame.
  - **SettlementPanel** can open straight into recruitment. `Button` gains a `plain` option.
  - **Test hooks kept:** the hidden `topBar` and `turnInfo` text and `btns[3]` = END TURN. `territoryBtns` and `armyPanel.btns` now come from the context panel.
- **Review:** `docs/visual-overhaul/reviews/bv106-*.png` (1280 and 1640 wide).

## Session — Visual overhaul: ancient-map edge, plain names, HUD art brief (visual session)
- **BV-107 ancient-map edge:** `MapBorder.ts` paints a parchment sheet around the world on one half-resolution canvas under the terrain. It has a torn, scorched rim, engraved coast lines and inked waves, a graduated border, a compass rose and a cartouche. The camera's background is a dark table, and its bounds now reach the sheet's border.
- **Region names:** no pattern starts with "The"; a test checks seven worlds.
- **BV-108:** HUD and UI art brief (P18, 12 images) and the map-edge art brief (P19, 7 images) added to the production plan.
- **Review:** `docs/visual-overhaul/reviews/bv107-*.png`.

## Session - Full-squad recruitment (BV-109)
- `queueRecruit`/`canRecruit` lost the soldier argument; a recruitment is one full squad (unit `troops`). Gold per squad = per-soldier Gold value once (Infantry 40); Food = per-soldier x soldiers (16). Panel: RECRUIT SQUAD per class, 'Squad = N Soldiers' wording.
- Old saved partial jobs/squads finish unchanged (tested). AI logic unchanged.
- Defence stress (seeds 1-3, 4 factions, 12 runs each), previous vs now: control, ordinary, late and lateNear all defended 12/12 (previous also 12/12); overwhelming 0/12 both; lateOverwhelming 0/12 both; prolonged 84/96 both; multi 48/72 both, enemy armies eliminated 20/44 -> 11/34 and settlements lost 24 -> 24. Progression unchanged (Large 9 / Town 34 / City 81, Capitol not reached). Recruitment Gold spent is far lower (lateNear 320 -> 80). Emergency overrides now fire only when Gold is within one 40-Gold squad of the floor (lateNear 12 -> 0 because the cheap squads fit above the floor).
- Not built: Available Recruits / Military Personnel / replenishment / transfer back (no such model in the code; see BV-109).

## Session - Unit Class System v2.0 (BV-110)
- Class ids renamed (Infantry, Archer, Spearman, Heavy, Support to Melee, Ranged, Polearm, Tank, Magic) in data, code, tools and tests; unit names/ids/stats untouched. New matchup matrix in `matchups.json` (asymmetric, qualitative, multipliers still 1.0). Save migration for recruitment jobs. 766 tests; one golden-battle snapshot re-recorded (target preference now follows the new matrix); `defense-stress` results identical to before the rename.

## Session - End-of-Turn Report and pre-battle preparation (BV-111)
- Recorder, aggregator, selectors, overlays (report, briefing, result) and the preview/commit battle split; WorldScene wiring; smoke updated (taps wait for the map to unlock; FIGHT waits for the new Field start, since an earlier Field instance stays alive).

## Session — Visual overhaul: briefs for all remaining art (visual session)
- **BV-119:** briefs `batch-12` to `batch-24` written; every production batch now has a brief. Buildings 74 images at level 1 plus 154 level images (on hold, BV-100); 91 images outside the buildings (P12 to P19) ready to generate.
- `PRODUCTION_PLAN.md` rows point at the briefs; B1 marked excluded (BV-102).
- **BV-117:** battle set-piece brief (B2, 10 images): fortress and camp per faction, Gate to Biringan, summoning circle, chosen by battle type. Backdrop (B3) deferred until the battlefield length is settled.

## Session - Aswang/Human AI audit (BV-112)
- Audit with seeded Conquest runs; fixed Portal self-destruction and the frozen AI (own-hex vision); Conquest display name; tests `aswangRework.test.ts`, `conquestName.test.ts`.

## Session - Horde spawning and settlement founding (BV-113)
- Per-Portal horde spawning with the approved size table; founding rules, AI founding and the FOUND SETTLEMENT action. Cost and population left unapproved.

## Session — Visual overhaul: painted HUD kit (visual session)
- **BV-115:** the HUD kit (12 images) through intake and into the game; `hudStyle.ts` paints every surface, tile and icon with drawn fallbacks; crests and alert marks in rows, scroll behind notices, END TURN plaque via a new `Button` art option, DESELECT gets its own icon.
- Intake: `mergePieces`, `pieceAlpha`/`piecePad` for part sheets; `allowEdge` and a long-side size rule for wide strips.
- **Review:** `docs/visual-overhaul/reviews/bv115-hudkit-*.webp` (1280 and 1640).

## Session — Visual overhaul: HUD fit and finish (visual session)
- **BV-116:** every HUD text fits its painted piece (`fitText`), drawer rows and headings, tile captions, status plate, gold-rimmed badges, painted tiles for square buttons, the message slip moves with drawers, more room in the context panel.
- Settlement screen rebuilt: icon-tile header, painted resource rows, two-column flow layout (fixes branch buttons over DEMOLISH). Merge and transfer dialogs share the stage.
- **Review:** `docs/visual-overhaul/reviews/bv116-*.webp`.
## Session - Intelligence and Portal targeting (BV-114)
- intel.ts, Aswang hunting from memory, human Portal targeting, Portal map presentation and panel; tests `intel.test.ts`.

## Session - Decision register round 2 (BV-118)
- Hordes start at round 6 (`firstSpawnRound`); Portal health persists between assaults (`Portal.hp`, saved); founding needs an own army on the hex (fixed), values still unapproved and founding disabled; the AI keeps one squad per settlement plus threat-based reserve before founding.
- Recruitment costs 1 Population per soldier; replenishment, transfer back, derived Available Recruits and Military Personnel; the turn report shows the population that became Military Personnel.
- Class multipliers 1.25 / 0.8 active (4 FieldSim tests and 2 golden snapshots updated on purpose); attacker WITHDRAW in committed field battles; improvement construction can no longer advance for the Aswang.
- Numbering: BV-115 was the HUD kit already, so the art entries are now BV-119 (briefs) and BV-117 (set pieces); BV-116 went to the HUD fit and finish pass in parallel.

## Session — Visual overhaul: premium campaign HUD (visual session)
- **BV-120:** faction medallion, resource sockets with real gain per turn, faction ribbon, navigation spine, minimap, turn medallion and END TURN pulse, framed selection-card picture, vignette, hover lift, restyled pop-ups (`premium.ts`, `Minimap.ts`).
- 27 new art slots with labelled placeholders; brief `briefs/batch-26-premium-hud.md` (P20), manifest entries status missing.
- **Review:** `docs/visual-overhaul/reviews/bv120-*.webp`.

## Session — Human faction diplomacy, phases 1 and 2 (BV-121)
- **Core:** `diplomacy.ts` (scores -100..100 with labels, pair war state, treaties, discovery, history, one `atWar` for combat, AI targeting and movement), `diplomacyTerritory.ts` (unauthorised entry is an unjust war; `forbiddenHexes`), `diplomacyTurn.ts` (treaty expiry and border incidents once per round), `aiDiplomacy.ts` (deliberate war declaration, policy OFF), `diplomacy.json` (approved: NAP 20 / Access 20 / Truce 10 turns, trade +5%; everything under `proposed` is a placeholder).
- **AI safety:** `reachable` blocks forbidden foreign territory for every non-player faction, so `stepToward`, `attackTargets`, `pathTo` and `moveArmy` agree; a declared war lifts the block. The player is never blocked: a route through foreign land is an unjust war at the first such hex.
- **Raw comparisons audited:** hostility and threat checks now use `atWar` (`ai.ts` targets, hunting and threat, `aiSpending` threat, `aiFounding` threat, `strategy` targets and foe strength, `battles` hostile settlement). Ownership, occupancy and identity checks were left as they are.
- **Alliance vision:** `fog.ts` `visibleSet` = own vision + each ally's current vision, derived each call; explored history and first contact use own vision only.
- **Trade:** `processFactionEconomy` multiplies each resource's income by `tradeMultiplier` (once for any active pact), rounded to whole units.
- **Tests:** `diplomacy.test.ts`, `diplomacyPhase2.test.ts`; test setup starts new campaigns at war (the old assumption), diplomacy tests use the peace default. `tools/smoke.mjs` puts the two factions at war before its map battle.

## Session — Diplomacy HUD and event response, Trade Pact carryover (BV-121, Phase 3C)
- **Sim presentation layer:** `diplomacyView.ts` (pure selectors: discovered-faction rows, treaty lines with remaining turns, action availability with reasons, event and offer cards with priorities, unread count) and the player's own actions (propose, answer, declare war, mark read) through the same validated simulation functions the AI uses. `DiploEvent.kind` and `DiplomacyState.readThrough` are optional saved fields; nothing is deleted when letters are read.
- **HUD:** a Diplomacy button under the notification bell (the navigation rail has no room for a sixth), opening the existing drawer: faction list, then a faction detail (relationship, offers with effects and limits, treaties, actions with disabled reasons, history). Unread important letters and pending offers also appear in the bell. Declare War needs a second tap. Send Gift is shown disabled: "Not yet available."
- **Trade Pact carryover (approved):** `tradeBonusUnits` carries the fraction in integer basis points in the one saved field `diplomacy.tradeRemainder`; the bonus is exact over time, applied once per faction, and dropped when the pact ends.
- **Left off:** gifts, AI war policy, AI offers (switch still off), AI treaty ending, Alliance grace, "End agreement" action.
## Session — Diplomacy HUD decision update (BV-121)
- **Offers never expire (approved):** the 5-round placeholder and `expireOffers` are gone. An offer stays until answered, or until a war, truce or agreement already in force makes it impossible (`offerStillValid` / `invalidateOffers`: removed once, one `offerInvalid` letter, checked each round and before any answer; an invalid offer can never be signed). `declareWar` no longer deletes offers silently. Old `offerExpired` letters from earlier saves still display.
- **Treaty duration convention kept:** the signing round is active and not counted; a new 20/20/10-turn agreement shows 20/20/10 and stays in force through the next N full turns. The HUD now says "after this round" and offers say "the signing round is not counted".
- **Offer text:** Drawer rows can be `full` (grow to show all their text, no clamp, no shrink below 14); an offer's terms come first, then ACCEPT / Reject.

## Session — Visual overhaul: HUD and map motion (visual session)
- **BV-122:** gleams on the medallions, END TURN embers, ribbon sway, breathing selection, Portal motes, unrolling message scroll, resource count-up and badge pop (`premium.ts`: `addGleam`, `sparkKey`).
