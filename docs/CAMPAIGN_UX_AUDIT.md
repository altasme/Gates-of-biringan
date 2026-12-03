# Campaign Usability Audit (BV-90): encounters, sieges, armies, world events, movement decisions

Audit of the real code (commit before BV-90). Labels: **CONFIRMED BUG**, **MISSING INTERFACE**, **PROPOSED** (new behaviour, needs approval), **APPROVED** (already-approved rule, reused). Only the two confirmed army bugs were fixed in this step (see 3); everything else is a plan.

## 1. Unexpected battle transitions
**Flow today (CONFIRMED).** `WorldScene.tapWorld` step 0: a tap on a hex in `attackTargets(...)` calls `startBattle` and immediately `scene.start('Field')`. AI attacks: `endTurn` -> `advanceTurn` sets `state.pendingBattle`; `endTurn` then starts the Field scene at once (`WorldScene.ts` ~413), and a save resumed mid-battle does the same. Result: `applyBattleResult` writes back once (idempotent via `resolvedBattles`), and the scene returns to the world with no summary.
**Root cause.** No pre-battle step exists on either path, and nothing records or shows the cause. The data is mostly there: `BattleRequest` (id, type FIELD_BATTLE / SIEGE_ATTACK / SIEGE_DEFENSE, hex, round, attacker/defender faction, frozen `ArmySnapshot`s, settlement/portal) is a structured encounter record already. **Missing:** terrain, known-vs-hidden composition (intelligence), initiating action, a result record (only `lastBattle`, no history), and the screens.
**Files:** `battles.ts` (`defendersAt`, `attackTargets`, `startBattle`, `battleSetupFor`, `applyBattleResult`), `WorldScene.ts` (`tapWorld`, `endTurn`, create), `FieldScene.ts`, `turnManager.ts` (`pendingBattle` stops the AI turn), `fog.ts`.
**Proposed flow (no rule change).** Extend `BattleRequest` with `terrain`, `initiatingAction`, and `intel` (what the player may see). Add an **Encounter** scene/overlay between decision and Field: attacker, defender, location, battle type, terrain, own army composition, enemy composition only as known (soldier counts of unexplored/unseen armies hidden; a settlement defence shown as its known garrison only), buttons CONFIRM / CANCEL for the player's own attack (cancel leaves the army where it is, nothing spent); for a defence the same screen is a notification with a single CONTINUE (a withdraw/retreat option would be a new rule and is NOT proposed). Which encounters trigger battles does not change.

## 2. Post-siege decisions
**Today (CONFIRMED).** A won Siege Attack calls `beginOccupation` silently inside `applyBattleResult`; the only UI is the text `OCCUPIED by X: n of 3 turns` in the hex info line (`WorldScene.territoryInfo`). The interruption rule exists only in `occupation.ts` comments and data. No decision screen.
**APPROVED rules reused:** occupation lasts 3 consecutive campaign turns of the occupier; the occupier's army must be on the hex at the start of its faction's turn, else progress resets (`processOccupations`); ownership transfers once after the third turn; production/recruitment are suspended meanwhile.
**MISSING INTERFACE (A. Annex / Occupy).** A post-siege screen after the battle returns: current owner, attacking faction, occupying army, progress `n / 3`, required consecutive turns, what interrupts it, when ownership transfers, one active button (OCCUPY, which only acknowledges the already-started occupation). No state change beyond what exists.
**PROPOSED, NOT IMPLEMENTED (needs your rules): Raid and Ravage.** I need: Raid: what is taken (which resources, how much, from which stock, caps, once per siege?), what happens to the settlement afterwards and whether the army must stay. Ravage: what building/improvement/population damage, recovery time and cost, whether it can destroy a settlement, effect on the owner's production, AI behaviour. Until then they are not shown as buttons (an explanatory "not yet available" line at most).

## 3. Army creation and data integrity
**Pipeline traced:** `queueRecruit` (cost spent atomically) -> job -> `processRecruitment` (finished job becomes ONE garrison `Squad` of N soldiers with a stable id) -> `formArmy` (atomic validation, then army with those squads, full movement for its size) -> `WorldScene.drawArmies` -> save/load.
**Exact findings.**
1. **CONFIRMED BUG, squad-vs-soldier display.** The overworld marker label printed `a.squads.length`. Eight recruited soldiers are one squad, so the new army read "1". The state held eight soldiers (the army card already listed them). It is NOT data loss, rendering of the roster, initialisation or turn-refresh. Fixed: the marker now shows soldiers (big) and squads (small "1s"), via `armyMarkerLabel`.
2. **CONFIRMED BUG, army not drawn until the next turn.** The Settlement panel's change callback redrew fog, improvements, territory and settlements but never `drawArmies`, so a freshly formed army (and an assigned squad) stayed invisible until something else (end turn) redrew. Fixed: the callback now runs `afterArmyChange` (derived world, all layers incl. armies, reach overlay, army panel, autosave).
3. **Verified OK by tests (`armyIntegrity.test.ts`):** eight soldiers stay one squad of eight with the same squad id and unit type, no loss or duplication, the army is in the state immediately, save/load round-trips the composition, and a failed `formArmy` (missing squad, duplicate id, wrong faction) takes nothing and creates no army.
4. **Observation, not changed:** a newly formed army gets its full movement allowance that turn (`rebalanceMovementFresh`); whether that should instead be the squad's already-spent movement is a rules question for you. Max 10 squads and costs untouched.
**Not verified:** the marker and redraw fixes were checked by code reading, the unit tests above and the existing smoke suite, not by a scripted click-through of the recruit panel.

## 4. World events and notifications
**Today (CONFIRMED).** `TurnEvent` (roundStart/turnStart/aiAction/aiFailed/turnEnd/roundEnd) is returned by `advanceTurn` and drives only the turn banners; it is not stored. Persisted: `lastBattle` (one record), `resolvedBattles` (ids). No feed, no history, no unread state, no scout/messenger layer. Fog (`fog.ts`) gives Visible/Explored/Unexplored per hex and `knowledge.sees(army)`.
**Proposed architecture (one source of truth).** Add optional `state.events: CampaignEvent[]` (append-only, capped and versioned without a save-version bump, like `deposits`): `{ id, type, round, faction(s), hex?, entityIds, payload, visibleTo/knowledge: 'own' | 'observed' | 'scout' | 'messenger' }`. Events are emitted by the existing authoritative functions (`createArmy/formArmy`, `mergeArmies`, `startBattle/applyBattleResult`, `beginOccupation/transferSettlement`, `upgradeTier`, `addSettlement`, portal creation/destruction in `corruption.ts`, `updateEliminations`) through ONE `emit()` that assigns the id from a counter (so a reload or re-applied result cannot duplicate; idempotent by `(type, entity, round)` key). A pure `visibleEvents(state, faction)` filters by the player's knowledge: own events always; observed only if the hex was visible at the time (`observedAt` stored on emit); anything else is hidden until a scout/messenger report, deterministic and derived from the event, never invented. The UI reads, never mutates, and keeps a separate `readUpTo` counter for unread state (a notification disappearing never deletes an event). Old events are not replayed on load because nothing is emitted on load.
**Dependencies:** events need stable ids (counter in state) and the Fog `sees` snapshot at emit time.
**MISSING INTERFACE:** feed with Critical/Important/Info grades (grade is a table by event type), history panel, location jump. Messenger/scout reports: rules for who reports what and when are PROPOSED (see 8).

## 5. Occupied-hex movement decisions
**Today (CONFIRMED).** Tap on a friendly army hex selects it (merge/transfer only through the army panel when two friendly armies share a hex); tap on a hostile army/settlement hex inside `attackTargets` starts the battle at once (no choice); tap on a settlement opens its panel; illegal terrain is refused by `moveArmy` with reasons; out-of-reach hostile hexes fall through to a move failure message.
**Proposed (no rule change).** One authoritative `resolveDestination(state, armyId, hex)` in `src/sim/campaign` returning `{ actions: Move | Merge | Attack | Siege | OpenSettlement | Cancel, reasons }`, built from the existing `moveArmy`/`reachable`, `canMerge`, `attackTargets`/`defendersAt`. The scene shows an action menu from it; the confirmed action calls the same functions, which re-validate (UI never duplicates the checks). AI keeps using `startBattle`/`moveArmy` unchanged. Neutral/other-faction territory follows the current ownership rules; nothing diplomatic is added.

## 6. Shared UX architecture
Encounter screen, battle confirmation, siege/post-siege screen, army-formed confirmation, movement action menu, notification feed and messenger reports share: (a) the event log above as the only record, (b) a single campaign "decision/notice" overlay component taking a typed payload (title, facts, actions) so each screen is data, (c) validated sim actions (`resolveDestination`, `startBattle`, `formArmy`, `beginOccupation`) as the only mutators.

## 7. Dependencies and recommended sequence
1. **Army integrity fixes (done in this step).**
2. Event log + `emit()` + visibility filter (sim only, tested) because every screen needs it.
3. `resolveDestination` + movement action menu (replaces the instant attack).
4. Encounter record extension + Encounter screen (uses 2 and 3); defence notification.
5. Post-siege screen for Annex/Occupy (uses 2 and 4's overlay).
6. Notification feed + history UI.
7. Messenger/scout reports (needs your reporting rules).
8. Raid/Ravage only after you approve their rules.

## 8. Decisions I need
1. Encounter screen: is CANCEL allowed for the player's own attack (nothing spent), and is the defender's screen informational only?
2. Intel shown for an enemy army that is visible: exact soldier counts, or squads/class only?
3. Event grades (Critical / Important / Info) per event type and the history size cap.
4. Messenger/scout reporting: who reports, delay in turns, what facts, per faction voice (proposal after 2-6 are in).
5. Raid and Ravage rules (see 2).
6. New army movement: full allowance (current) or inherit from the garrison squad?

## 9. Testing plan and regression risks
Tests per workstream as listed in the master proposal: army pipeline (done), `resolveDestination` for every destination class (empty, friendly army, enemy army, enemy settlement, friendly settlement, water, out of reach) with the AI path unchanged; encounter creation with correct sides/terrain/intel under fog; battle result applied once; post-siege progress 1-2-3 and interruption reset; events emitted once, filtered by visibility, persisted, never replayed on load; messenger reports deterministic. Risks: save compatibility (only optional fields are added), the `pendingBattle` resume path (a save during an unconfirmed encounter must resume at the encounter screen, not skip it), accidental movement refresh when cancelling, hidden-composition leaks through the encounter record (store `intel`, never show the raw snapshot), and the smoke suite's taps on hostile hexes (they will need the confirmation step).
