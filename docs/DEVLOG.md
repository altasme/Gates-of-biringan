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
