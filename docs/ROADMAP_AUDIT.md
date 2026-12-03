# Development Roadmap: first deliverable (audit and plan)

Nothing in the roadmap has been implemented yet. This is the audit the roadmap asks for first; Phase 1 waits for approval.

## 1. Current implementation audit (facts from the code, 657 tests passing)
- **Headless-capable simulation:** all campaign rules live in `src/sim/campaign/**` (ESLint forbids Phaser/DOM there). A full campaign can already be driven without rendering: `createOverworld(seed, setup)`, `campaignAi(state, faction)` for any human faction, `endPlayerTurn(state)` (runs every other faction and the Aswang up to the next player turn), `autoResolveBattle`, `concludeGame`/`finalResult`. The seed is deterministic.
- **Existing tools:** `tools/sim-runner.ts` and `matchup-report.ts` are BATTLE-level simulations only. There is no campaign-level simulation, no metrics collector and no batch runner.
- **Victory/defeat:** `victory.ts` (elimination, Aswang victory = all humans eliminated), `gameOver.ts` (`finalResult`, game-over screen, completed state saved). The screen states the result and reason; it does not list objectives or conditions during play.
- **Feedback:** `TurnEvent` exists (round/turn banners). There is no turn report, no alerts, no objective panel; the map shows no threat markers.
- **Movement preview:** reachable hexes and attack targets are tinted; no path line, no cost display, no "movement used" state beyond remaining 0 in the army panel.
- **Tutorial:** none.
- **Balance values** are centralized in JSON (`improvements.json`, `recruitment.json`, `units.json`, `aiBehaviour.json`, `horde.json`, `aswangStart.json`, `armies.json`, `territory.json`, `settlements.json`, `gameSetup.json`). All are flagged placeholders except the approved agriculture and ring values.
- **Platform:** Capacitor Android project, CI builds an APK, `Haptics.ts`, `Sfx.ts`, save manager with migrations and tests. No audio assets beyond Sfx, no profiling, no crash reporting.

## 2. Feature completion matrix
| Roadmap item | State | Notes |
|---|---|---|
| 1.1 Full campaign playtesting process | Not started | No 30-60 turn run has ever been done |
| 1.2 AI-vs-AI harness | Not started (all ingredients exist) | Needs a driver, metrics, report |
| 1.3 Economy balancing | Not started | Values centralized but untested |
| 1.4 Feedback and victory presentation | Partial | Game-over screen done; no objectives/threat/last-turn display |
| 2.1 Turn report | Not started | Needs a recorded event log (fog-filtered) |
| 2.2 Alerts | Not started | Depends on 2.1 and fog |
| 2.3 Movement preview | Partial | Range tint only |
| 2.4 Tutorial | Not started | |
| 3.1 Upkeep / 3.2 Iron / 3.3 Diplomacy / 3.4 Scouting | Not started | Proposals only, per the roadmap |
| 3.5 Aswang pressure | Partial | Horde interval, Portals, start corruption exist; AI is simple |
| 4.1 Save reliability | Partial | Per-feature migration tests; no long-session regression |
| 4.2 Android performance | Not started | Fog overlay is one image per hex (900); unmeasured |
| 4.3 Mobile usability | Not started | |
| 4.4 / 5 Art, audio, release | Not started | Procedural placeholders |

## 3. Recommended Phase 1 sequence
1. **Sim harness (1.2)** with a deterministic driver and JSON/Markdown report. Everything else in Phase 1 depends on it.
2. **Baseline batch:** 4 factions x 3 difficulties x ~20 seeds x 60 turns. Read results; list anomalies (no tuning yet).
3. **Balance recommendations (1.3):** one value group at a time, each change justified by a batch comparison and flagged for approval.
4. **Campaign feedback (1.4):** objective/status panel and richer game-over text (small, UI only), independent of 1-3, can run in parallel.
5. Manual playtest checklist (1.1) for what the harness cannot judge: fun, readability, pacing.

## 4. Harness architecture
- `tools/campaign-sim.ts` (run with `npm run campaign-sim -- --seeds=1-20 --turns=60 --factions=tagalog,pintado --difficulty=normal`), plain Node, no Phaser, imports `src/sim/campaign`.
- **Driver:** per game: `createOverworld`; loop: `campaignAi(state, playerFaction)` (the "player" is driven by the same AI), then `endPlayerTurn` (it already runs the other humans and the Aswang). Pending battles resolved with `autoResolveBattle`. Stop on `finalResult` or the turn limit.
- **Observers:** read-only per-turn snapshot function (settlements, tiers, armies, squads, stock, queues, improvements, corruption, Portals), plus counters taken from `TurnEvent` and state diffs (captures, battles, eliminations). No change to the rules code.
- **Safeguards:** per-game watchdog for no-progress (no state change for N turns = deadlock), wall-clock cap, deterministic seeds recorded in every result so any run is reproducible.
- **Output:** `results.json` (one record per game plus per-turn series) and `report.md` (tables).

## 5. Metrics and report format
Per game: seed, factions, difficulty, turns played, outcome (winner/Aswang/unfinished/deadlock), elimination turns. Per faction per turn: settlements, tier mix, armies, squads, soldiers, stock and income by resource, spending by category (recruit, build, improvement), construction started/finished. Global: captures, battles and win side, Portals alive per turn, corrupted/blighted hex counts. Summary: win rate by faction and by difficulty, mean/median duration, mean settlements, largest-faction share (snowball indicator), stalled-economy flags (resource at ceiling or zero for N turns), unfinished-game rate.

## 6. Known balance risks
- Every cost, yield and AI threshold is an unplayed placeholder; additional recruitment now precedes production improvements, so the AI economy may stall.
- Recruitment has no upkeep, so army stacking is free; iron has no use.
- Fog plus AI scouting may leave the AI idle when it knows no targets; unseen defenders count as zero strength.
- The Aswang AI targets the nearest settlement only; Aswang pressure and horde numbers are unvalidated.
- Faction asymmetry is only terrain and movement (Highland Clans and Aswang ignore mountain cost; each faction's agriculture needs different terrain), so some map seeds may favour one faction.
- Army vision is now 2 rings and settlements 2 rings (later directives), which makes fog weaker than the original brief assumed.
- Possible deadlocks: an occupied or low-gold AI that reserves for recruitment it cannot afford (guarded by per-resource reserve, untested at scale).

## 7. Dependencies
Harness (1.2) -> baseline batch (1.1) -> balance (1.3). Turn report (2.1) needs an event log -> alerts (2.2) need it plus fog filtering. Movement preview (2.3) and feedback (1.4) are independent. Phase 3 proposals need Phase 1 data (upkeep, Iron, Aswang curve). Android profiling (4.2) needs a device; save regression (4.1) can reuse harness games as long-session fixtures.
