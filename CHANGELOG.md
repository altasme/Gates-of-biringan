# Changelog

## Unreleased — Random swarms, Aswang advantage, higher Manananggal
- The Aswang now arrive as random swarms (random size, random mix of their units, random gap), seeded so a seed replays the same swarms.
- Aswang unfair advantage as data: three regiments of each unit (placeholder). The battle AI wins about 15% of battles instead of 100%.
- The Manananggal hovers higher (150 px). The commander is subject to the random 50% loss when withdrawing beyond 300 units.

## Unreleased — Correction: the roster number is troops per deploy
- One tap on a unit button brings out the whole group (Warrior 8, Archer 5, Spearman 3, Heavy 1, Support 1; Aswang 10 / 3 / 1 / 1 / 1), for one Command cost. Buttons show name, class and troop count, groups left and cost. The quantity counts groups (test config: one of each).

## Unreleased — Roster revamp, class matchups, morale/Rally/commander, Withdraw
- New roster: five factions (Tagalog, Visayan Pintado, Moro Sultanate, Cordillera Highland Alliance, Aswang) with the standard classes Infantry, Archer, Spearman, Heavy, Support (Special undefined). One deploy tap brings one soldier; quantities come from data (8/5/3/1/1; Aswang 10/3/1/1/1). Deploy buttons show name, class label, quantity and cost. `regiments.json` removed.
- Aswang army replaces Balbal/Kapre: Corrupted Soul, Manananggal (aerial lane, hovering with wings, tongue strike), Tikbalang, Kapre (Heavy), Mangkukulam, sent in waves.
- Class matchup system: `src/data/matchups.json` (validated and symmetric), inherited by all units; multipliers neutral until approved; target preference among enemies in reach. `npm run matchups` reports win rates.
- Morale (bar), Rally (button) and the commander (free deploy) restored.
- RETREAT now applies the Withdraw rule and ends the battle (escape within 300 units, 50% loss beyond, result with Cohesion -10).
- Command regenerates +1 per 3 s (master spec). Defeat when nothing is left on the field and nothing is affordable.

## Unreleased — No soldier limit
- Removed the 60-soldier field limit and the 30-soldier enemy cap: deployment is paced only by Command and unit quantity, Aswang waves only by their Brood. The counter now reads "Soldiers on field N". Removed the "field full" deploy state and `fieldLimit` / `enemyOnFieldCap` from the data.

## Unreleased — Empty battlefield, Brood waves, group healing
- The battlefield starts empty (Soldiers on field 0/60). The Aswang no longer stand on the field at the start: they walk out of their right-hand base in waves from a Brood budget (wave size = base + Frenzy/25 + 2 at night + 0-1, a Kapre after its wave, a cleared field pulls the next wave forward, waves wait while the field is full). Victory needs the Brood spent and no enemy left.
- Babaylan heal as a group: one 6 HP/s source per group, not per soldier; separate groups stack.

## Unreleased — Battle view restored to the original Stick War style
- The battlefield is the original single lane again: 2400 units (about three screens), side view, soldiers on one ground line at full size, bases at both ends (player LEFT, Aswang RIGHT), parallax sky/mountains/hills behind, the camera auto-follows the front line, with pan buttons, drag-to-pan and a minimap strip in the top HUD.
- Removed the experimental view: the whole-field-on-one-screen projection with depth scaling (`src/render/projection.ts`) and the scaled soldier placement.
- Soldiers show a health bar once hurt; damage numbers above the soldiers.
- Sim geometry back to the original lane: width 2400, bases at x 120 / 2280 (`field.*` in `balance.json`; test enemy groups moved to the right base in `fieldTest.json`). Visual depth is now a thin ground band.

## Unreleased — Line fights (director update to v4.0)
- Removed the regiment line style: no formation blocks, ranks, visual bands, queues or regiment labels. Every soldier is its own unit in one fighting line.
- All soldiers join the front-line fight: nobody blocks anybody, each soldier marches to its nearest foe and stops at a personal stand-off spot inside its reach (melee) or at 85% of its range (archers), so the army fans out along the front instead of queueing.
- Deploying brings the unit's soldiers out of the left spawn one by one (0.12 s apart); the soldier counter includes those still walking out.

## Unreleased — Battle System v4.0 (final baseline)
- The battle now follows v4.0: classic Stick War-style combat on the side-on battlefield (player LEFT, enemy RIGHT). Each soldier fights its nearest foe in reach with its own stats (range, armor, cleave, double vs Large, archer half in melee); archers stand and shoot once in range; regiments advance until their fronts meet; casualties are removed and the rear ranks close up; Babaylan heal; Aswang Frenzy; victory/defeat from the casualties.
- Autoresolve and `npm run sim` now run this same simulation headless.
- Menu is a single BATTLE entry. The earlier lane battle (scenes, morale/commander/Rally bars, six-scenario picker) was removed because v4.0 supersedes all previous battle prototypes.

## Unreleased — Battle System v3.4 foundation (side-on regiments)
- Reworked to v3.4: combat axis is horizontal, player spawns LEFT and advances right, Aswang occupy the RIGHT. Removed the top-versus-bottom field, depth movement, tap-to-move and flank groundwork of the earlier v3.1 prototype.
- Regiments deploy from the left spawn with Command (Heavy 3, Support 2, others 1); Hold / Advance / Retreat for all deployed regiments; opposing regiments stop where they meet and a frontline marker shows the contact; no combat yet.

## Superseded — Battle System v3.1, B1-B2 (regiment prototype)
- Angled battlefield (x width, y depth) with a projection to the screen, depth sorting, deployment zones; simulation coordinates are independent of the view.
- Regiments of individual soldiers: formation slots (frontage, ranks, centred rear rank), formation maintenance, casualties filled from the rear, orders Hold / Advance / Retreat / Move, no overlapping regiments, stuck timeout.
- New menu entry "Regiments (new, B1-B2)" with a playable prototype: tap to select, tap the ground to move, Lose 3 shows casualties.
- `docs/BATTLE_SYSTEM_v3.1.md` added.

## Unreleased — Phase 2 (Battle polish)
- Units: Tamingan (Heavy, shield, deploy 3, cleaves 2) and Babaylan (Support, heals 6 HP/s in 120 radius, deploy 2).
- Commander: deploys free, Rally (+20 morale, 45 s cooldown); commander death costs 25 morale and is reported in the result.
- Morale per side (Steady / Shaken / Broken): ally death -1, kill +1, Terror drain near the Kapre (halved with a Support unit), Rally; Shaken -15% damage and -10% speed; Broken: wounded soldiers flee and ADVANCE is ignored.
- Knockback on hits (Large units resist, Aswang at high Frenzy are immune), hit flashes, damage numbers, death puffs, Rally ring, camera shake on Kapre hits.
- HUD: Command, Morale and Aswang Frenzy bars; Rally button with cooldown; five deploy buttons with reserve and cost; battle picker with six scenarios (three army compositions for Gate A).
- Sound hooks (`sfx.play`) and haptics hooks, silent until licensed sounds are added.
- Clear-field rule: next Aswang wave arrives 4 s after the field empties.
- Capacitor 8 Android wrapper (landscape lock, pause/resume, Back button), CI jobs for a Playwright smoke test and a debug APK; deploy now needs the smoke test to pass.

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
