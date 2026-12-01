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
| Phase 2 rules | commander free, Rally +20 and cooldown, commander death -25, ally death/kill morale, Terror drain and Support halving, Shaken -15% damage, Broken flee/ignore ADVANCE, Babaylan heal radius and cap, knockback (Large, max Frenzy immune, never through units), Tamingan/Babaylan deploy costs |
| Golden battles | fixed seeds for five scenarios; a rules change shows up as a snapshot diff |
| Smoke (Playwright, CI `smoke` job and `npm run smoke`) | boots at 1280x720 and 1640x720, a battle is played to victory by the battle AI at 8x speed, back to menu, zero console errors |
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

## Gate A checklist (after Phase 2, Redmi 14C, SPEC §7.2)
Install the debug APK (GitHub Actions run -> artifact `gates-of-biringan-debug-apk`; allow "install unknown apps") or use the Pages URL.
- [ ] 10 battles played on the device
- [ ] At least 3 army compositions tried: Balanced warband, Shield wall, Skirmishers (battle picker)
- [ ] Battles last 3-6 minutes (note actual times; the two small tests are shorter)
- [ ] Frame rate stays at or above 30 fps in the biggest fights (note any stutter and the scenario)
- [ ] Touch controls usable: deploy buttons, Rally, orders, pan, no mis-taps (note which buttons feel small)
- [ ] Battles understandable and enjoyable: can you tell what Morale, Frenzy and Rally do?
- [ ] App switch and return resumes the battle; the Android Back button goes to the menu
- [ ] APK stays landscape

## v3.4 regiment battlefield device checklist (Redmi 14C)
Menu -> "Regiments (new, v3.4)". The Aswang already stand on the RIGHT and advance. No combat yet: armies stop where they meet.
- [ ] Your regiments appear on the LEFT when you deploy and walk RIGHT on Advance; the Aswang come from the RIGHT
- [ ] The dashed gold frontline appears between the armies and moves as they advance, retreat or are stopped
- [ ] Soldiers are individually visible and the regiments (Batukan, Tigbangkaw, Tigpana, Tamingan, Babaylan, Balbal, Kapre) are easy to tell apart at phone size
- [ ] Labels readable; deploy buttons (cost shown) and Hold / Advance / Retreat comfortable to tap
- [ ] "Lose 3" shrinks the front-most regiment and the rear ranks step up; Reset restarts
- [ ] Frame rate smooth with the full lineup (about 80 soldiers in total, above the 60 target, on purpose)
