# Changelog

## Unreleased — Phase 0 (Foundation)
- Vite + strict TypeScript + Phaser 4.2.1 (pinned) project; sim/render split with ESLint boundary.
- Seeded RNG (mulberry32), EventBus, id generator.
- Versioned save envelope with migrations; `SaveStorage` interface, IndexedDB + in-memory implementations; `SaveManager` with temp-then-swap writes, 3 rolling autosaves, 3 manual slots, corrupt-save backup.
- `npm run validate-data` for `src/data/*.json`.
- Boot → MainMenu → empty Battle scene (lane, camera pan buttons and drag, back button).
- Screen scaling (720 high, 1280–1640 wide), 96 px touch targets, 60 fps render cap, pause/resume handling.
- CI: typecheck, lint, validate-data, tests, build, GitHub Pages deploy from `main`.
