# Test Plans

## Automated (run in CI: `npm run check`)
| Area | Tests |
| --- | --- |
| RNG | determinism, range, resume from state |
| EventBus | delivery, unsubscribe during emit |
| Save envelope | round trip, invalid shapes, newer version, migration order |
| SaveManager | IndexedDB round trip, 3-slot rotation, manual overwrite confirm, failed verification keeps old saves, corrupt save backed up |
| Screen | logical size clamp 1280–1640 |
| Data | validator accepts shipped data, rejects missing/out-of-range values |
| Battle sim | armor/min damage, spear x2 vs Large, archer melee half, Command start/regen/cap/cost, Deploy all, on-field cap, no overlap, hold/advance/retreat, cleave, Frenzy rise/decay, Brood spent exactly, determinism, autoresolve cap, soldier accounting, balance band |
| Architecture | ESLint forbids `phaser`/DOM imports in `src/sim` |

## Browser (Playwright, 1280×720 and 1640×720)
Boot reaches MainMenu with WebGL; Start Test Battle opens Battle; pan button moves camera; Back returns; no console errors. (Scripted smoke test arrives in Phase 2.)

## Device checklist (Redmi 14C, manual)
- [ ] Menu fits in landscape, no clipped edges
- [ ] Buttons easy to hit with a thumb
- [ ] Battle lane pans via ◀ ▶ and by dragging
- [ ] Back returns to menu
- [ ] Switch away and back: game resumes
- [ ] Smooth, no stutter

## Phase 1 device checklist (Redmi 14C, manual)
- [ ] Batukan / Tigbangkaw / Tigpana buttons deploy and show reserve counts
- [ ] "All" deploys what Command allows; buttons grey out when Command is short
- [ ] Hold / Advance / Retreat change behaviour; active one is highlighted
- [ ] Camera follows the front line; pan buttons and drag take over for ~3 s
- [ ] Health bars, hits, deaths readable; Kapre is clearly larger
- [ ] Minimap shows both armies
- [ ] Battle ends with Victory/Defeat panel; Again and Menu work
- [ ] 3 different compositions played (use the scenario via `?` not yet exposed: Phase 2 adds army picking)
- [ ] Frame rate smooth in the biggest fights (30 fps floor)
