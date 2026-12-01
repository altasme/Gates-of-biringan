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
