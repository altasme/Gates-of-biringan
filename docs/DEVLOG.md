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
