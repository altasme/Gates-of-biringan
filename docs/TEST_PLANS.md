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

## Battle prototype device checklist, Build Spec v4.0 (Redmi 14C)
Menu -> BATTLE. Layout: top HUD (BACK, camera arrows, soldier counter, minimap, COMMAND), battlefield, deployment row, tactical/debug row. The lane is about three screens wide: the camera follows the fight, the arrows and dragging pan it.
- [ ] The battlefield starts EMPTY: Soldiers on field 0, COMMAND 10/10, only the bases visible; Tigbangkaw shows x0 and is greyed out
- [ ] Tap Batukan, Tigpana, Tamingan, Babaylan: each spawns on the LEFT, Command drops by 1 / 1 / 3 / 2, quantity shows x0 and the button greys out with a reason
- [ ] HOLD is highlighted at the start; ADVANCE sends your army RIGHT; RETREAT sends it back LEFT (labels show "«"); only one order is highlighted
- [ ] Your soldiers walk out of the LEFT one by one; the Aswang (purple, then a Kapre) walk out of the RIGHT-hand base in waves once you deploy; nothing of theirs is on the field before that
- [ ] The armies meet and EVERY soldier in reach joins the fight at the front line; nobody stands in a queue waiting behind others; soldiers fall and the fight keeps flowing
- [ ] Archers shoot from a distance; spearmen are strong against the Kapre; Babaylan heal nearby allies (6 HP/s for the whole group)
- [ ] The soldier counter rises as soldiers walk out and drops when they die; there is no limit
- [ ] RESET restores the very same start (the LOSE 3 button was dropped)
- [ ] A Kapre strike shows an orange ring and also hurts soldiers standing next to the one it hit
- [ ] VICTORY / DEFEAT banner appears and deployment and orders lock; BACK returns to the menu
- [ ] The view feels like the original Stick War battle: one ground line, full-size soldiers, a base at each end, camera following the front, minimap showing the whole lane
- [ ] Frame rate (30 fps floor), button size and readability, nothing overlapping or clipped
- [ ] Gate A (SPEC §7.2) is run on THIS battle: 10 battles, at least 3 army compositions, 3-6 minute battles, 30 fps floor, understandable and enjoyable
- [ ] (Stress, no limit) If you can raise the army in `src/data/fieldTest.json` (`player[].available`) and the Brood, note the soldier count at which the frame rate falls under 30 fps on the Redmi 14C

## Roster, matchups, morale and Withdraw device checklist (Redmi 14C)
- [ ] Six deploy buttons: Commander (free), Pintado Warrior 8 troops, Marksman 5, Spearman 3, Berserker 1, Shaman 1, each with its class label, groups left and Command cost
- [ ] One tap = the whole group walking out of your base one by one (Warrior 8, Marksman 5, Spearman 3, Berserker 1, Shaman 1); the ×groups counter counts down; Command refills +1 every 3 seconds
- [ ] The Aswang come in RANDOM swarms from the right (mixed units, different sizes and gaps each battle): Corrupted Souls, Manananggal flying high above the line (wings, tongue lashing down), Tikbalang, Kapre, Mangkukulam
- [ ] The Aswang feel unfairly strong (there are three times as many of them), but a good player can still win
- [ ] MORALE bar: drops with losses and near the Kapre, goes Shaken then Broken; RALLY (needs the commander on the field) lifts it and shows its cooldown
- [ ] RETREAT ends the battle at once as WITHDRAWN with how many escaped and were lost (soldiers within 300 units of your base always escape)
- [ ] Units are clear at battlefield scale: can you tell Infantry, Archer, Spearman, Heavy, Support and the Aswang apart without reading the names?

## Campaign map (Phase 3)
- [ ] CAMPAIGN opens a 12-hex map with your army (gold token, 31) on Home Town.
- [ ] Tap the army, tap a neighbour: MOVE claims an empty hex; a purple hex with a garrison says ATTACK.
- [ ] ATTACK starts a battle against that garrison; after it, CONTINUE returns to the map with the result (soldiers lost, hex taken or army lost).
- [ ] END TURN advances the turn and lets the army move again.
- [ ] Close the app and reopen CAMPAIGN: the campaign continues where you left it.
- [ ] NEW CAMPAIGN (tap twice) starts again. Taking the Gates of Biringan wins.

## Campaign overworld (steps 1 to 4)
- [ ] CAMPAIGN opens a large hex landscape centred on a plains hex (the gold hex cursor).
- [ ] Drag pans; two fingers pinch to zoom; + and - zoom; the interface does not zoom with the map.
- [ ] Tap a hex: the cursor moves and the panel shows its coordinates, terrain, elevation, owner, settlement.
- [ ] Zoomed out you can see most of the 30 x 30 world; no gaps or seams between hexes; no lag while panning.

## Settlement buildings (overworld)
- [ ] Tap the village marker: the panel shows Starting Village, Small Village, population 20/30, Gold 100, Lumber 100, Food 50, 1 slot, a [placeholder values] badge.
- [ ] BUILD lists all 20 buildings over 5 pages (4 per page); one you cannot build explains why when tapped.
- [ ] Build a Farm (80 Gold): Gold drops to 20 at once; END TURN twice completes it; the next END TURN adds Food. The top bar tracks the totals.
- [ ] Pause, resume, cancel a project (cancel refunds nothing). Demolish asks for a second tap.
- [ ] Barracks lists Infantry as recruitable; demolish it and a dependent Armory goes INACTIVE (not removed).
- [ ] Marketplace shows its Gold bonus as PENDING and produces nothing.
- [ ] Close and reopen CAMPAIGN (or reload): the settlement, buildings, projects and resources come back.
- [ ] Automated: `settlement.test.ts` (rules, spending order, overflow, tiers, capture, determinism, the 20-building validator) and the smoke step (panel, Farm, END TURN).
- [ ] Review pass: open the page with `?dev=1`, TIER view: DEV: POP sets the population (testing only); without `?dev=1` no such button exists.
- [ ] Tier requirements show "(faction stock)" for Gold, Lumber, Iron; Population and buildings are the settlement's own.
- [ ] A Marketplace without a Warehouse reads "INACTIVE - NOT OPERATING. Missing: Warehouse L1" in orange and its effect is "PENDING and inactive".
- [ ] Automated: `review.test.ts` (faction-wide tier affordability, Treasury isolation per faction, migration, refunds vs capacity, all 20 buildings, all five unlocks, every tier transition).

## Campaign armies
- [ ] A new campaign shows a small Pintado shield marked 3 next to the village. Tapping it selects the army: the card lists The Pintado Confederacy - Army 1, Squads 3/10, Soldiers 24, Movement 4/4 and three Pintado Warrior (Infantry) 8/8 squads; reachable hexes glow green.
- [ ] Tap a green hex: the army moves, Movement drops by the distance, the range shrinks. A hex farther than the movement left shows "Too far".
- [ ] Dragging the map never moves or selects an army. Tapping the village centre still opens the settlement; SETTLEMENT in the army card does too.
- [ ] END TURN refreshes movement to the full allowance once.
- [ ] With two armies on one hex: NEXT ARMY cycles; MERGE lists the other army with the resulting squad count, a confirmation button merges (the other army disappears); TRANSFER moves one chosen squad (the last squad removes the empty army). Over 10 squads is refused with the reason.
- [ ] Reload the page: armies, squads and movement are as left.
- [ ] Automated: `armies.test.ts` (start, capacity, allowance, movement, preview = validation, terrain, enemy rejection, refresh per faction, merge, transfer, five factions, neutrality, migration) and the smoke step.

## Settlements on the overworld
- [ ] The starting village is a small cluster of 3 houses with a banner, its name under it; the army marker sits at its lower right without hiding it.
- [ ] Zoom out: the names disappear below 0.6, the houses become one silhouette with a bigger banner and one pip per tier; zoom in: houses return.
- [ ] Tapping the village centre or its name area opens the settlement panel even with the army there; tapping the army shield selects the army.
- [ ] Dragging across a settlement pans and opens nothing.
- [ ] Open the page with `?night=1`: windows are lit.
- [ ] Automated: `settlementVisual.test.ts` (tiers, five distinct identities, zoom thresholds, name persistence) and the smoke step.

## Settlement blockers (BV-55)
- [ ] A new village has 1 slot, population 20; the TIER view shows "Population 20/25" unmet and no way to upgrade without `?dev=1`. End many turns: population stays 20.
- [ ] With `?dev=1`: DEV: POP lets you walk the tiers; Large Village shows 2 slots, Town 3, City 4, Capitol 5, and earlier buildings stay in their slots.
- [ ] A faction with a Treasury shows a faction ceiling that is the sum of all local storage plus the Treasury's capacity.
- [ ] Automated: `blockers.test.ts` and the revised tier walk in `review.test.ts`.
- [ ] BV-56: the panel header reads 'Building slots n/N used. Buildings: M (C carried, no slot)'; after a tier upgrade carried buildings stay and work; with no free slot BUILD lists every building with 'No free building slot'.
- [ ] A second Treasury is refused in any settlement of the faction while one exists, even if it was carried over.

## Turn system and day/night (BV-58)
- [ ] The top right shows 'Round 1 | The Pintado Confederacy (you) | Day'. END TURN: the Aswang banner appears, the map darkens with a faint fog and the top-right text turns purple 'Aswang (AI) | Night'; END TURN and map taps do nothing meanwhile; then the map brightens and 'Your turn - Round 2' shows; Round increases by one.
- [ ] Settlement production and construction happen once per END TURN, at your turn; the army's movement refreshes to its allowance.
- [ ] Reload the page after END TURN: round, resources and army are as left, and it is your turn in daytime.
- [ ] Settlement windows are lit during the night fade.
- [ ] Automated: `turnManager.test.ts` (queue, rotation, hooks, no-op and failing AI, day/night, save/load mid-round and on the Aswang turn, army and settlement integration, migration) and the smoke turn-playback step.

## Conquer Mode setup (BV-59)
- [ ] The main menu shows CAMPAIGN and CONQUER side by side; CONQUER opens 'CONQUER MODE - NEW GAME' with Pintado IN and YOU, the other three OUT.
- [ ] Tap a faction to include it (count and turn order update); tap YOU/PLAY AS to choose who you play; the others read AI. The turn order always lists the Aswang last, at night.
- [ ] Exclude the faction you play: the orange message 'No player faction is selected.' appears and START GAME is disabled; choose a player and it enables.
- [ ] Difficulty cycles easy/normal/hard and the screen says it has no gameplay effect yet; the map reads 30 x 30 hexes, only size supported.
- [ ] START GAME enters the overworld as the chosen faction; END TURN runs the other chosen factions then the Aswang at night, in order; reload and CONQUER does not start over (the game is saved in its own slots); then CAMPAIGN still opens the Campaign game untouched.
- [ ] Automated: `conquer.test.ts`, `ConquerSave.test.ts`, the smoke setup step.

## Aswang objective and victory (BV-60)
- [ ] Automated only (no screen yet): `conquer.test.ts` 'Aswang objective': full corruption never wins, all participating humans eliminated wins for the Aswang, excluded humans do not count, corruption and elimination are independent, battle rules untouched.

## Siege battles (BV-62)
- [ ] Main menu BATTLE TYPES lists six battles. FIELD BATTLE vs ASWANG is the old test battle.
- [ ] SIEGE ATTACK vs ASWANG: the top shows 'OBJECTIVE: DESTROY THE PORTAL', 'PORTAL HEALTH: 3000 / 3000'; a Portal with a purple bar stands at the right base. Walk soldiers there: the health falls; at zero you win even if the Aswang Lord lives; killing the Lord alone does not win.
- [ ] SIEGE ATTACK vs HUMAN: 'DESTROY THE BASE' and 'BASE HEALTH'; the enemy faction's base is the target (no wall, no Gates of Biringan); your soldiers swing and shoot at it and numbers rise from it; zero health wins; killing the Commander alone does not.
- [ ] SIEGE DEFENSE vs ASWANG: 'SURVIVE' and a TIME REMAINING countdown from 2:00; at zero with defenders alive you win; if every defender dies first you lose; the Lord dying changes nothing.
- [ ] SIEGE DEFENSE vs HUMAN: 'COMMITTED: 38 DEPLOYED UNDEPLOYED REMAINING' falling as the attackers (a Kingdom of Lusong army of 38) walk out; no more than 38 ever appear; you win when all 38 are dead even if their Commander lives.
- [ ] Your Commander dying alone never loses the battle; losing every defender does.
- [ ] Automated: `siege.test.ts` and the smoke battle-types step.

## Conquer foundations (BV-63)
- [ ] CONQUER with three factions: each AI faction has its own village and army on the map (spread out); every village shows its owner in the hex panel.
- [ ] END TURN a few times: your village population rises by 2 per round up to its capacity, AI villages too (from round 2); Campaign Mode population stays 20.
- [ ] At 25 population (with a Farm) the Large Village upgrade becomes available by play, no dev tool.
- [ ] The hex panel shows 'Corruption: pure'. (Nothing is corrupted at the start: the Aswang have no starting territory yet.)
- [ ] Automated: `foundations.test.ts` (population, elimination, corruption, starts, difficulty) and the siege rule tests for BV-62.

## Battles from the map (BV-65)
- [ ] CONQUER: select your army; hostile hexes within reach glow red. Tap one: the battle starts from your real squads and the enemy army's real soldiers; BACK is disabled; at the end CONTINUE returns to the map.
- [ ] After the battle your squads show the survivors only (same squad ids, empty squads gone); if you lost and a friendly hex is next to the battle you retreat there, otherwise you stay.
- [ ] Reload mid-battle: the battle resumes; after finishing it the result is applied once.
- [ ] Automated: `battles.test.ts` and the smoke map-battle step.

## Recruitment (BV-66)
- [ ] Open a settlement, tap RECRUIT: with no buildings only the faction's Infantry is offered; the other classes are explained at the bottom (Archery Range, Armory 1 and 2, Warrior Academy). Build the unlocks and they appear.
- [ ] BV-109: there is no size picker. Each class shows RECRUIT SQUAD with `Squad = N Soldiers`, Gold, Food, turns and queue state; one press queues exactly one full squad (Infantry: 40 Gold, 16 Food); a fourth press with 3 queued is refused. The cost is taken at once; after the training turns the squad waits under 'Waiting squads'.
- [ ] TO ARMY puts it into an army on the settlement's hex (disabled with no army or a full army); NEW ARMY forms an army from it; nothing is lost if there is no room.
- [ ] Automated: `recruitment.test.ts` and the smoke recruitment step.

## Campaign AI (BV-68)
- [ ] CONQUER with three or four factions: END TURN. The AI factions' armies walk toward the nearest enemy settlement or army (they move up to their allowance each round, 4, 3 or 2 hexes), and you see their banners in turn.
- [ ] When an AI army reaches your army or village it attacks: the result is resolved automatically and your squads show the survivors; the loser retreats one hex if it can.
- [ ] CAMPAIGN mode: no AI armies move.
- [ ] Easy, Normal and Hard behave the same for now (difficulty is saved but not used by the AI yet).
- [ ] Automated: `ai.test.ts`.

## Territory and tile improvements (BV-69)
- [ ] Tap a hex next to your village: the panel shows its territory owner and ring; a Plains hex offers BUILD FARM, Forest BUILD LUMBER YARD, Mountains BUILD GOLD MINE; a hex you do not control offers nothing.
- [ ] Building an improvement spends its cost at once, uses no building slot, and END TURN completes it; production starts the turn after.
- [ ] Upgrade the village to a Large Village (25 population, Farm improvement): the territory outline grows by one ring.
- [ ] Load an older save: it opens, its Farm/Lumber Mill/Gold Mine buildings appear as improvements.
- [ ] Automated: `territory.test.ts`.

## Design decisions, corruption, migration, AI strategy (BV-74 to BV-76)
- [ ] Start a Conquer game: two Portals appear far from the villages, each with a purple Corrupted hex next to it; one Aswang army of three Corrupted Soul squads stands on the first Portal.
- [ ] Play past round 3: a new Corrupted Soul squad appears at each active Portal; later rounds generate more often.
- [ ] Select a hex with an improvement after it turns Corrupted: the panel says INACTIVE; production does not include it; BUILD/UPGRADE are refused on Corrupted hexes.
- [ ] Siege a village, win, and hold it: while OCCUPIED it produces nothing and cannot queue recruits; after 3 turns it changes owner.
- [ ] Load an older save whose Farm cannot be placed: the hex panel of that settlement lists the unplaced improvement and offers PLACE on an eligible hex.
- [ ] Hard AI plays differently from Easy (develops, plans, falls back with weak armies).
- [ ] Automated: `territory.test.ts`, `occupation.test.ts`, `horde.test.ts`, `aswangStart.test.ts`, `strategy.test.ts`.

## Ownership, movement, fog, agriculture, AI spending (manual checks)
- [ ] Tap an enemy settlement you can see: the message says it belongs to another faction and no management panel opens.
- [ ] The Army Panel shows one line per unit type (count and soldiers), no squad ids; Transfer still lists individual squads.
- [ ] A 4-squad army moves up to 3 hexes once per turn; a 9-squad army 1 hex; mountains cost 2 (not for Aswang or Highland Clans); rivers cannot be crossed.
- [ ] New game: only your territory and your armies' ring are bright; the rest is black. Move an army: the hexes it saw stay dark-veiled (explored), enemy armies there disappear from view.
- [ ] Tap an unexplored hex: the panel only says Unexplored. Save, reload: explored areas are kept; capture a village: its territory becomes visible, the old owner's view of it ends.
- [ ] Build each faction's agricultural improvement on its allowed terrain; the picture appears on the hex, changes with level, shows a scaffold while building and a purple cross when the hex is Corrupted.
- [ ] Large Village needs the faction's agricultural improvement (any ring); a Corrupted one does not count.
- [ ] Hard AI answers a nearby army with recruitment before development; Easy does not.
- [ ] Automated: `fog.test.ts`, `movement.test.ts`, `ownership.test.ts`, `agriculture.test.ts`, `aiSpending.test.ts`, `armies.test.ts`.


## Economy Progression Fix (BV-84)
Automated: `economyFix.test.ts` (income per tier and faction, no duplicate processing, overflow, atomic spend, agriculture unchanged, Campaign growth capped by Housing and disable-able, deadlock detector). Measurement: `npx tsx tools/progression-report.ts --player=dev|ai --seeds=1,2,3,4,5`.

## Settlement & Building Redesign (BV-85)
Automated: `redesign.test.ts` (tier placements frozen, faction catalogs, branch rules/persistence/exclusivity/pending effects, capture, Root Gardens, AI branch choice and legality). Measurement: `npx tsx tools/progression-report.ts --player=dev` (prints buildings and branches built).

## Iron and built-in structure (BV-86)
Automated: `ironBuiltIn.test.ts`. Measurement: `npx tsx tools/progression-report.ts --player=dev` (dev-only; prints deposits, accessible, mines, Iron produced) and `npx tsx tools/ai-sim.ts --scenario=recruit|aivai [--aswang=on]` (separate recruitment/AI-versus-AI results).

## Gold reserve (BV-88)
Automated: `goldReserve.test.ts`. Measurement: `npx tsx tools/gold-benchmark.ts` (development only, 4 factions x seeds 1-5), `npx tsx tools/ai-sim.ts --scenario=recruit|aivai` (Aswang OFF) and `--aswang=on` stress. Manual: none (no UI change).

## Defence stress (BV-89)
`npx tsx tools/defense-stress.ts --turns=130 [--scenario=none|ordinary|overwhelming|prolonged|late|lateNear|lateOverwhelming|multi|extra]` on the current tree, and the same file copied into a checkout of f43d4aa for the previous AI. Aswang start/horde OFF; Aswang-enabled stress runs stay separate (`tools/ai-sim.ts --aswang=on`).

## Army integrity (BV-90)
Automated: `armyIntegrity.test.ts`. Manual: recruit 8 soldiers, press NEW ARMY, the army marker must appear at once showing 8 (big) and 1s (small); the army card shows 1 squad, 8 soldiers.

## Full-squad recruitment (BV-109)
Automated: `recruitment.test.ts` (full squad only, unit size, 40 Gold / 16 Food, queue 3, one at a time, grandfathered partial jobs after save/load, damaged squads stay damaged) and `goldReserve.test.ts` (override still logged). Measurement: `npx tsx tools/defense-stress.ts --scenario=all --seeds=1,2,3`. Not yet testable: Available Recruits, replenishment, transfer back (awaiting the population model decision).

## Unit class system (BV-110)
Automated: `matchups.test.ts` (all 25 pairings, no old ids in data, unit identity), `recruitment.test.ts` (old-save migration), `validate-data.test.ts`. Manual: open the recruit panel, classes read Melee / Ranged / Polearm / Tank / Magic with the same unit names; an old save with a recruitment in progress loads and the squad arrives.

## End-of-Turn Report and pre-battle briefing (BV-111)
Automated: `turnReport.test.ts` (reconciliation, fog filtering, once-only, save/load), `battlePrep.test.ts` (preview commits nothing, stale preview refused, commit once, simulate write-back, retreat legality, estimator). Smoke (`tools/smoke.mjs`, 1280x720 and 1640x720): briefing opens without committing, BACK TO MAP changes nothing, FIGHT/defence launch the Field, report shown once after the defence and cleared once read.

## Decision register round 2 (BV-118)
Automated: `horde.test.ts` (round 6 start), `portalHp.test.ts`, `founding.test.ts` (reserve rule), `aswangExempt.test.ts`, `recruitPools.test.ts`, `attackerWithdraw.test.ts`, `matchups.test.ts`, `FieldSim.test.ts`. Manual: recruit an Infantry squad (Population falls by 8, shown in the settlement header as Available Recruits and Military Personnel); RECRUIT > TOP UP / STAND DOWN lists squads standing at the settlement; attack an enemy army, deploy, press WITHDRAW twice (second press within four seconds), CONTINUE returns to the map with the survivors.
