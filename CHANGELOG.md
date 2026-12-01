# Changelog

## Unreleased — Phase 1 (Battle prototype)
- Pure-TS battle sim (`src/sim/battle`): 20 Hz fixed step, seeded RNG, single lane 2400 wide, soldiers with armor/range/cleave/spacing, Command economy (start 4, +1 per 3 s, cap 10), Deploy / Deploy all, Hold / Advance / Retreat, on-field cap 30.
- Aswang side: Brood budget spent in waves scaled by Frenzy and night; Balbal and Kapre (Large, cleaves 3); Frenzy 0-100 gives +10% attack and move speed per 25.
- Visayan units Batukan (Infantry), Tigbangkaw (Spearman), Tigpana (Archer) from class data in `src/data/units.json`.
- Win/loss, 10-minute stalemate cap, result object (killed, survivors, enemies slain).
- Battle AI + headless autoresolve; CLI `npm run sim -- --scenario=test-1 --runs=1000`.
- Playable Battle scene: part-based unit rigs, health bars, death, arrows, minimap, camera auto-follow plus pan, 96 px touch buttons, results panel.
- Data validator now covers units and scenarios (unknown ids, ranges, army size).

## Unreleased — Phase 0 (Foundation)
- Vite + strict TypeScript + Phaser 4.2.1 (pinned) project; sim/render split with ESLint boundary.
- Seeded RNG (mulberry32), EventBus, id generator.
- Versioned save envelope with migrations; `SaveStorage` interface, IndexedDB + in-memory implementations; `SaveManager` with temp-then-swap writes, 3 rolling autosaves, 3 manual slots, corrupt-save backup.
- `npm run validate-data` for `src/data/*.json`.
- Boot → MainMenu → empty Battle scene (lane, camera pan buttons and drag, back button).
- Screen scaling (720 high, 1280–1640 wide), 96 px touch targets, 60 fps render cap, pause/resume handling.
- CI: typecheck, lint, validate-data, tests, build, GitHub Pages deploy from `main`.
