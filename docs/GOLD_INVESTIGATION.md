# Gold progression investigation (BV-87) — findings only, nothing changed

Tool: `npx tsx tools/gold-investigation.ts --scenario=dev|recruit [--faction=pintado] [--seeds=1,3] [--aswang=off|on] [--policy=current|essential]`. It diffs the state around each AI action and each turn change, so every figure below is measured from the real rules. Benchmarks use **Aswang OFF**; one Aswang-ON run is shown only as a labelled stress test. Factions are economically identical (their faction buildings have pending effects only), so Pintado is representative.

## Measured: development-only, Campaign, seeds 1 and 3 (identical)
| Phase | Turns | Income | Spent | Biggest spending |
|---|---|---|---|---|
| Small Village (t1-21) | 21 | 215 (passive 10/turn) | 300 | Lumber Yard 120, tier upgrade 100, Island Gardens 80 |
| Large Village (t22-65) | 44 | 665 (passive 15/turn) | 650 | tier upgrade 250, Island Gardens L2-L3 160, Lumber Yard 160, Barracks 50, Warehouse 30 |
| Town (t66-100) | 35 | 700 (passive 20/turn) | 520 | Iron Diggings 120, **War Tattoo Hall build+upgrade 180 (pending effects)**, Barracks L2 100, Granary 120 |

Income sources: passive Gold is the **only** Gold source in these runs (no Gold Mine is built: it needs Mountains in territory). Gold held averages 37 / 87 / 60 per phase: the AI never saves. Gold is never lost to overflow in the current policy. Gold spent on recruitment: 0 in the development-only test; 960 in the recruit scenario (below). At turn 100 the City check reads: Population ok, Lumber ok, Iron ok (240/200), Granary/Barracks ok, **Gold 210/600**.

## Root cause
1. **Arithmetic:** Town is reached at turn 66 and earns 20 Gold/turn, so only about 680 Gold arrives by turn 100. City needs 600 Gold **plus** about 340 Gold of prerequisites (Iron Diggings 120, Barracks L2 100, Granary L2 120). 940 needed against about 700-890 available (including carry-over): City is out of reach by turn 100 **even with perfect saving**, unless Town comes earlier.
2. **Optional spending delays Town:** the AI has no notion of saving for the next tier. Everything after the single required action each settlement/turn goes to optional improvements and faction buildings. In the Large Village phase 44 turns were spent although only 17 were waiting on Gold alone; optional spending there was 320 Gold (Island Gardens L2-L3, Lumber Yard) = about 21 turns of Large Village income.
3. **Pending-effect spending:** 180 Gold at Town (and the equivalent earlier) buys War Tattoo Hall levels whose effects are all pending.
4. **Storage ceiling, if the AI did save:** Gold storage is 200 at Large Village and 400 at Town (plus Warehouse/Treasury), so saving toward 600 is capped. In the counterfactual below, 450 Gold overflowed and was lost in the Large phase.

## Counterfactual (NOT implemented): skip every optional (lower-stage) purchase
Large Village at turn 10 (was 21), but Town at turn 72 (was 66): Gold overflows at the storage ceiling (450 lost) and Lumber stays at 30 of 500 because the Lumber Yard was skipped. So simply "stop optional spending" is not a fix on its own.

## Recruit scenario (Conquer, one AI opponent, Aswang OFF, seed 1)
Town at turn 38, income 2460 over 63 Town turns (several settlements), spending 2330: recruitment 960 (41%), Iron Diggings 280, Lumber Yard 240, Barracks/Granary 360, Island Gardens 160, tier upgrade 250. Final: Gold 185/600, Iron 165/200. Recruitment competes with saving but is not the sole cause. A labelled **Aswang-ON** run ends with the faction at 0 Gold and no growth (the Aswang eliminate it by about turn 33): useless for economy conclusions.

## Proposed solutions (for review, none implemented)
- **A. Tier-saving rule in the AI:** when a settlement's next tier is waiting only on Gold/Lumber/Iron, skip optional Gold spending that would push the tier back more than a configured number of turns (placeholder), but still allow improvements that produce the missing resource (Lumber Yard).
- **B. Stop AI spending on pending-effect upgrades:** do not upgrade faction buildings or take branches whose effects are all pending, until they have a gameplay effect.
- **C. Storage:** let the AI raise Gold storage (Warehouse levels) ahead of a saving goal, or review whether the 400 Town ceiling is intended to sit below a 600 requirement without a Warehouse.
- **D. Decision for you:** City's Gold requirement versus Town income is structurally steep (15 turns slower than needed even with perfect play). Options include an earlier Town (A), more income (needs approval) or a different City cost (needs approval). No values were changed.

---

# Part 2 — Feasibility review of the City bottleneck (BV-88)

Investigation and proposals only. **Nothing in the game was changed.** Tool: `npx tsx tools/gold-feasibility.ts [--faction=…] [--seeds=…]` (policies are tool-side models; scenario C raises Town Gold storage in memory for its own run only). Sections are labelled **CONFIRMED FACT** (read from the code/data), **TEST OBSERVATION** (measured), **THEORETICAL** (arithmetic), **PROPOSAL** and **DECISION NEEDED**.

## 1. Confirmed implementation facts
**Storage (CONFIRMED FACT, `src/sim/campaign/inventory.ts`, `settlements.json`, `buildings.json`):**
1. Local capacity of a settlement per resource = its tier's `baseStorage` (Small 100, Large 200, Town 400, City 800, Capitol 1600) + active storage buildings. Warehouse levels add +200 / +400 / +800 to Gold, Lumber and Iron (Granary does the same for Food). A carried Warehouse keeps its effect.
2. The **faction ceiling** = the SUM of every settlement's local capacity + the Treasury's additional capacity (`factionCeiling`). So more settlements raise it.
3. The Treasury (1000 / 2500 / 5000 per resource) needs a **Capitol**, so it cannot contribute to a Town→City requirement.
4. Spending is faction-wide and atomic: `spend` checks the whole faction stock, then deducts owner settlement first, other settlements in ascending id, Treasury last. A requirement larger than any one settlement's capacity is payable as long as the faction total covers it.
5. Gold above capacity is **not stored**: `credit` stores up to the faction ceiling and the remainder is not produced (lost). Stock already above a lowered ceiling is kept, never deleted.
6. Town→City requires Population 100, **Gold 600, Lumber 500, Iron 200**, Granary L2, Barracks L2. Large→Town requires Gold 250, Lumber 250, Warehouse L1, Barracks L1 (and Pop 50).
7. Is storage a hard blocker? **No, but it has zero margin.** The Warehouse L1 that Town already requires brings the Town Gold ceiling to 400 + 200 = **600, exactly the City requirement** (measured: ceiling 600 at Town in the current AI). Every Gold point above 600 is lost, and if the Warehouse were demolished or inactive the ceiling falls to 400 and City becomes impossible. A faction with two settlements has a higher ceiling.

**Spending facts (CONFIRMED FACT):** `aiDevelop` takes at most one action per settlement per turn: 'essential' = tier upgrade or the first unmet tier prerequisite (building/improvement), 'lower' = production improvement upgrades/builds, then faction buildings. Nothing in it targets a Gold reserve; the 'lower' stage runs every turn.

## 2. City affordability
**THEORETICAL** (one settlement, passive Gold only): the Town→City cost is Gold 600 + Granary L1+L2 (120) + Barracks L2 (100) + Iron Diggings L1 (40) = **860 Gold minimum** (1140 if Diggings are taken to L3 for 15 Iron/turn). Iron 200 needs 40 turns at L1 (5/turn) or about 14 turns at L3.

| Town reached at turn | Gold earned to turn 100 (20/turn) | needed (860) | surplus | earliest City turn if every Gold point is saved |
|---|---|---|---|---|
| 66 (current AI) | 680 | 860 | **-180** | 109 |
| 45 | 1100 | 860 | +240 | 88 |
| 38 (recruit scenario) | 1240 | 860 | +380 | 81 |
| 30 | 1400 | 860 | +540 | 73 |

So City by turn 100 is **mathematically impossible** at Town turn 66, and only feasible if Town comes by about turn 45 and Gold is mostly saved.

**TEST OBSERVATION — simulated (development only, Campaign, tool-side policy models, Pintado seeds 1/3/4; Highland seeds 1/3/4/5 and Sultanates seed 1 give the same pattern):**
| Scenario | Large | Town | City | Gold / Lumber / Iron at turn 100 |
|---|---|---|---|---|
| **A** current AI | 21 | 65 | not reached (Highland 21–29 / 65–83) | 210 / 600 / 240 |
| **B** saves for the next tier (optional spending only once the reserve for that tier's Gold is secured; production of a resource the tier lacks counts as needed) | 9 | 39 | **94** | 25 / 245 / 315 (City bought at 94) |
| **C** = B, no optional/pending-effect upgrades, Town Gold storage raised to 1000 | 9 | 39 | **94** | identical to B |
| **D** = C with Iron developed one tier earlier (Large Village) | 9 | 58 | not reached | 485 / 600 / 600 |

Reading these honestly: B's reserve is never "secured" before City, so optional spending never runs and C equals B; **storage did not matter** (the 600 ceiling was enough because Warehouse L1 is a Town prerequisite). D shows that starting Iron earlier *costs* Town 19 turns, so Iron timing is a tradeoff, not a free fix. Optional spending removed by B/C in scenario A: about **180 Gold + 450 Lumber** of pending-effect buildings (Warrior Lodge L2/L3 = 360 Lumber at Large Village; War Tattoo Hall build + upgrade = 180 Gold + 90 Lumber at Town) plus 320 Gold of farm/Lumber Yard upgrades. These are **model results, not AI behaviour in the game**; they exclude recruitment, defence and multi-settlement growth. In the earlier recruit scenario (Conquer vs one AI) recruitment took 41% of Town-phase Gold, which a reserve rule must reckon with.

## 3. Storage solutions (no choice made)
| | Change | Impact | Gameplay consequence |
|---|---|---|---|
| **S0 — leave as is** | none | Warehouse L1 already gives the 600 ceiling at Town | Works, but with zero margin; any Gold above 600 is wasted and demolishing/deactivating the Warehouse makes City impossible. Needs the AI to keep Gold at 600 only at the moment of the upgrade |
| **S1 — raise Town storage** | `settlements.json` Town `baseStorage.gold` (and optionally all resources) from 400 to e.g. 800 | one data value, no code | Margin for every Town faction; also lifts Lumber/Iron/Food ceilings if applied to all; makes Warehouse L1 less valuable at Town; Large Village storage unchanged. Needs approval (changes storage capacities) |
| **S2 — faction-wide reserve** | give every faction a shared base reserve (a Treasury-like pool) or allow the Treasury below Capitol (e.g. from City) | new rule or `minTier` change plus validation, tests | Makes required Gold accessible across settlements; a Treasury at City does **not** help Town→City (the Gold must exist first), so only a base pool from Town helps; stronger for multi-settlement factions, a new hidden-looking bonus unless clearly shown in the UI |
| **S3 — adjust the City Gold requirement** | `settlements.json` upgrades town→city gold (600 → e.g. 450) | one data value | Removes the need for the full ceiling and shortens saving by 150 Gold (about 8 Town turns); changes a requirement, so it needs your evidence-based approval; keeps storage untouched |

## 4. Proposed AI Gold-reserve behaviour (PROPOSAL, not implemented)
1. Each turn compute the **next-tier target**: the tier's Gold + the Gold cost of its unmet prerequisite buildings/improvements (and note its Lumber/Iron). Treat any resource-producing improvement that supplies a resource the tier lacks as part of the target (Lumber Yard, Iron Diggings), as in model B.
2. Keep a **reserve** toward the target: optional Gold spending is allowed only if `stock - cost >= reserve`, where the reserve is the target if the upgrade is reasonably achievable (placeholder: reachable within N turns at current income) and 0 if it is not.
3. **Emergency defence overrides:** urgent recruitment (the existing 'urgent defence' priority, which is already first in `aiSpending`) may spend the reserve; the reserve rebuilds afterwards. Normal/additional recruitment respects the reserve like other optional spending (this is the interaction with the existing recruitment reserve: both are reserves, urgent defence wins over both, minimum recruitment per settlement keeps its place).
4. Resume optional spending when the reserve is secured, or when the upgrade is impossible (a prerequisite is blocked, e.g. no deposit or no eligible hex), or when the ceiling makes the target unreachable (then spend instead of wasting income at the ceiling).
5. **Consequences:** in model B Large Village arrives at 9 (was 21) and Town at 39 (was 65). That **changes the agreed regression baseline** (Large 21, Town 65, Highland 22.6/75), so adopting it means re-baselining with your approval; the Highland fix still holds (all four seeds reach Large at 9, Town at 39, City at 94). Recruitment will be slower early on unless urgent defence triggers; this is the main risk to Conquer balance.

## 5. Proposed handling of pending-effect spending (PROPOSAL, not implemented)
Classify a building level for its current owner:
- **Active:** at least one effect with `status: 'active'` and the owner supports the building (`supportsBuilding`).
- **Partial:** active and pending effects (for example Armory: Spearman unlock active, equipment pending). Allowed.
- **Entirely pending:** every effect pending (all 13 faction buildings and every branch). The AI must not **build or upgrade** these, nor choose branches, until an effect becomes active.
- **Inactive for the owner:** a captured faction-exclusive building (`supportsBuilding` false). The AI must not upgrade it; demolishing it only when its slot is needed.

Implementation sketch: one helper `hasActiveBenefit(def, level, faction)` in `catalog.ts`, used by `tryFactionBuilding` and the branch choice in `strategy.ts` (and a `buildingPreferences` entry that becomes live again automatically once an effect is flagged active). **Player construction options are unchanged**, as instructed. Effect in model A→B/C: the 180 Gold + 450 Lumber above.

## 6. Recommended order (PROPOSAL)
1. Pending-effect rule (smallest, no baseline change except Lumber/Gold saved; low risk).
2. S0 for now (document the 600 ceiling), choose S1 or S3 only if you want margin.
3. AI next-tier reserve with urgent-defence override (largest effect; needs the baseline re-set).
4. Re-run the 100-turn dev-only, recruitment and Aswang-OFF AI-versus-AI benchmarks, then Aswang-ON stress tests (labelled separately).

## 7. Risks and regression tests
- **Risks:** earlier tiers shift the whole campaign timeline and the recruitment pace; AI saving can starve defence if urgent defence is mis-detected; an unreachable target (blocked prerequisite) must release the reserve or the AI would hoard; the Warehouse/ceiling zero margin; Iron needing 40 turns at L1 makes the Iron start time as important as Gold (model D).
- **Tests to add when implemented:** Large/Town turns by faction and seed (new baseline); City reachable by turn 100 in dev-only; Highland seeds with no Hills still progress; reserve released under urgent defence and when blocked; no optional spending while a reachable reserve is unsecured; pending-effect buildings never built/upgraded by the AI but still buildable by the player; Iron Diggings, deposit guarantee, built-in structure, +2 population and recruitment rules unchanged; storage ceiling never exceeded and spending still atomic.

## 8. Decisions needed from you
1. Approve re-baselining of Large/Town turns if the reserve rule is adopted (Large 9, Town 39 in the model).
2. Storage: S0, S1, S2 or S3.
3. Approve the pending-effect AI rule (and whether branch choices and the built-in structure's upgrades are covered).
4. How much should urgent defence be allowed to spend of the reserve (all, or a floor)?

---

# Part 3 — BV-88 implementation: Gold reserve and pending-effect rule (approved)

Approved decisions: re-baseline settlement progression; **S0** (storage unchanged, 600 City Gold unchanged); pending-effect AI rule; Gold reserve with a 50% urgent-defence floor and a logged emergency override. Historical baseline (kept for comparison, no longer a target): Large about turn 21, Town about turn 65, City not reached in 100 turns.

## Implementation (CONFIRMED FACT)
- `src/sim/campaign/effects.ts` (new): `classifyOption` → `active | partial | pending | inactive` and `aiMayInvest`. An option is judged by the effects its owner actually gets: the target level's effects plus the chosen branch's; for an upgrade only the effects the NEW level adds count (Barracks L2 only adds a pending effect, so it is `pending`; Warehouse L2 adds active storage, so it is allowed); a captured faction-exclusive building is `inactive` for its new owner. The player's construction options are not filtered by it.
- `strategy.ts`: `tryFactionBuilding` (faction buildings, built-in structure upgrades, shared preferred buildings, branch choices) is gated by `aiMayInvest`. `aiDevelop` takes `progressionGold`: optional spending (production improvements, faction buildings) may not leave stock below recruitment reserve + tier reserve. The essential stage (tier upgrade, prerequisites) is never held back by the tier reserve. Production of a resource the next tier lacks (Lumber Yard, Iron Diggings) is progression and is exempt (without it Lumber starved in the BV-87 counterfactual).
- `reserve.ts` (new): `goldReserve(state, faction)` = tier Gold + Gold of unmet prerequisites (building levels and improvement levels still to buy; work already paid counts as done). With several settlements the goal is the cheapest to finish. Recalculated every call (every turn and before every spending step). **Released** (0) with a reason while blocked: projected Gold ceiling (current ceiling plus the storage of the tier's own unmet Warehouse prerequisites) below the tier Gold; population capacity below the required population; no slot or no site for a prerequisite; no possible Iron source. Affordability is never a block. No "turns to reach" horizon (would be an invented number).
- `aiSpending.ts`: minimum and additional recruitment may not take Gold below the full reserve. Urgent defence may spend down to the floor (`floorFraction` 0.5 of the reserve). Below the floor only a genuine emergency: an enemy army within `emergencyRadius` whose strength beats the defence the settlement has at that moment (garrison, army and queued squads). Each such spend is appended to `state.aiEmergencies` (turn, faction, settlement, threat, defence, Gold spent, reserve, reserve left). Routine recruitment, optional military development and offence can never use it. Faction without development (Easy) has no tier reserve. `aiDevelopTurn` = development-only AI turn used by the benchmarks.
- Config (`aiBehaviour.json` `goldReserve`): `floorFraction` 0.5 (approved), `emergencyRadius` 2 (**unapproved placeholder**), `exemptTierPrerequisites` true (see below).

## Deviations and flags for the director
1. **Tier prerequisites are exempt from the pending-effect rule** (`exemptTierPrerequisites`). Capitol requires Administrative Hall (all effects pending) and City requires Barracks L2 (only adds a pending effect); applied literally the AI could never reach City or Capitol. Set the flag to `false` to apply the rule literally; the consequence is no City for the AI. Measured: City Administrative Hall (150 Gold) is bought for the Capitol path.
2. **Needed-resource production exempt from the Gold reserve** (Lumber Yard / Iron Diggings levels while the next tier lacks the resource). It consumed 360–520 Gold of Lumber Yard and 240–560 Gold of Diggings upgrades over the Town phase in the recruitment runs, which delays City; this is the largest remaining optional-looking spend.
3. `emergencyRadius` 2 is a placeholder; no override occurred in any simulation (see below), so it is only covered by unit tests.

## Measured results (development only, real AI rules; `npx tsx tools/gold-benchmark.ts`, 4 factions x seeds 1-5, Campaign, 100 turns, Aswang irrelevant)
Every faction and seed produced the same result: **Large 9, Town 39, City 94, Capitol not reached (0/20)**; City reached within 100 turns in 20 of 20 runs. Mean Gold at turns 10/20/30/50/100: 15 / 45 / 115 / 60 / 10 (Highland 66 at turn 100; seeds differ only after City). Gold reserve held at those turns: 330 / 250 / 250 / 700 / 1680 (Capitol 1500 + 180). Gold spent over 100 turns: essential development 1480 (Highland 1330-1480), optional development 400 (Highland 400-480; this is entirely needed Lumber Yard/Iron Diggings production, 0 on non-needed improvements or faction buildings), recruitment 0 (none in this scenario). Gold retained for progression = the reserve above. Urgent-defence overrides: 0 (no enemies in this scenario). The Highland fix holds. Versus history: Large 21 → 9, Town 65 → 39, City never → 94.

**Why the identical seeds:** the development-only run has no randomness once the start village is placed; the seeds change the map, not the timing.

## Recruitment and AI-versus-AI (`tools/ai-sim.ts`, Aswang OFF; before = BV-87 commit f43d4aa, after = BV-88)
- Recruit scenario (Conquer, faction vs one AI, seeds 1-5): Town 32-48 (was 37-47), City reached in 4 of 5 seeds per faction by turn 100 (was 0 of 5). **Recruitment dropped: 1-2 squads recruited, peak 4-5 (was 3 recruited, peak 6).** Urgent-defence overrides: 0.
- AI-versus-AI (4 factions, seeds 1-3): the pintado faction (the only one surviving) reaches Town 39/53/41 (was 36/65/39); squads peak 10-12 (was 12/8/12); overrides 0. The others are eliminated by turn 100 as before (existing balance, unchanged).
- Aswang ON stress (seeds 1-2): the approved Aswang defaults still erase the human faction before it can recruit (0 squads, no settlements); not a basis for judging the human economy and unchanged by this task.
- Honest reading: the reserve moves Gold from routine recruitment to City progression, as expected. In the recruit scenario the faction ends with fewer squads (4-5 against 6) because minimum/additional recruitment waits for Gold above the reserve and the override never fired (no enemy came within 2 hexes in these runs). Whether that weakens defence in real play is not measured here and should be checked with a defence-stress run before tuning.

## Tests
`goldReserve.test.ts` (13 tests): classification (active/partial/pending/inactive, upgrade increments, AI never builds a pending faction building), reserve amount and recalculation, release reasons and recovery, Warehouse-projected ceiling, optional spending held / resumed, needed production allowed, deterministic development turn, routine recruitment blocked, urgent defence above the floor, a genuine emergency below the floor with its log entry, and no override without an emergency. `npm run check`: 744 tests (51 files).

---

# Part 4 — BV-89: exemptions, emergency radius and defence stress test

## 1. Tier-prerequisite exemption (approved, retained)
Only the unmet buildings of the CURRENT tier's own upgrade (`tryBuildingRequirement`) are exempt from the pending-effect rule; the exemption is re-evaluated every call against the current tier and what is actually unmet, so a prerequisite stops being exempt as soon as it is built or the tier changes. Unrelated pending buildings/upgrades (Marketplace, Transport Hub, faction buildings, branch choices outside the tier path) stay ineligible. No effect was activated. Test: Capitol's Administrative Hall is queued by a City, and a Town never builds it nor any other unrelated pending building.

## 2. Progression-enabling production (approved, refined)
Lumber Yard / Iron Diggings levels are bought under the reserve-exempt payment only while the next tier would still lack the resource: `shortfall = need - stock - projected income x turns`, where the projected income is passive Lumber plus existing production plus works under construction counted as finished, and the turns are those the tier's Gold still needs at the projected Gold income (`turnsToGold`). One level is added per turn only while a shortfall remains, so production never overshoots the projected need; with no shortfall the same improvement is optional spending under the reserve. Costs, production values, tier requirements and construction/terrain/ownership rules are unchanged.
**Effect on the baseline (decision needed):** removing the unnecessary levels moved the development-only result from Large 9 / Town 39 / City 94 (BV-88) to **Large 9 / Town 34 / City 81, City in 20/20 runs, Capitol not reached**, optional Gold 272 (was 400, mean over 20 runs). It is a direct, measured consequence of requirement 2 ("avoid unnecessary upgrades"), not a forced change; if you want the BV-88 numbers kept as the benchmark, the refinement has to be dropped or loosened. Gold at turns 10/20/30/50/100 (mean): 15 / 45 / 195 / 65 / 95; reserve held 330 / 250 / 250 / 600 / 1500.

## 3. Emergency radius
`emergencyRadius` = 2 stays in `aiBehaviour.json` `goldReserve` as the provisional configurable value. An enemy within 2 hexes does NOT trigger the override by itself: the enemy must also beat the defence the settlement has at that moment (`threat x attackMargin > defence`). Logging in `state.aiEmergencies` (threat, defence, Gold spent, reserve, reserve left) is unchanged, and the override is used only by urgent defence (routine recruitment, offence and optional development cannot use it). Unit test: a strong defence with an enemy at distance 1 produces no override.

## 4. Defence stress test (`tools/defense-stress.ts`)
**Method.** The same file was run against the previous AI (a checkout of f43d4aa, no Gold reserve) and the current AI. Equivalent conditions: Conquer map, ONLY the tested faction human (so it has no conquest to march off to; an earlier two-human version was discarded because the AI sent its only army to conquer the enemy village and left its home empty), difficulty normal, Aswang start army and horde OFF (the Aswang faction is only the source of scripted waves; no Aswang value changed), fog off, seeds 1-3 x the four human factions = 12 runs per scenario, 130 turns, the tested faction plays `campaignAi` (recruitment + development). A scripted wave is an Aswang army of N squads (a squad = 10 corrupted souls; the start army is 3 squads of 8) placed at a given distance from the first settlement and driven by the normal turn engine. If the lone army is destroyed the game would end as a human victory; that result is cleared so the run measures what happens next (a defeat is never cleared). Scenarios: **none** (control), **ordinary** (t50, 3 squads, d4), **overwhelming** (t50, 6 squads, d3), **prolonged** (t40...96 every 8 turns, 4 squads, d4, rotating side), **late** (t72, 4 squads, d3, while the current AI banks Gold for City), **lateNear** (t72, 4 squads, d2), **lateOverwhelming** (t72, 8 squads, d2), **multi** (two settlements, waves of 4 squads every 8 turns from t56). The timing matters: a squad costs 320 Gold and income is 20 Gold/turn, and recruitment needs a Barracks, so early waves find nobody able to recruit in either version.
Approximations: "Gold retained for progression" = Gold held at the first wave and at the end plus the City turn; "reinforcements" counts armies that moved while an enemy stood within 3 hexes of a settlement (0 in single-settlement runs); recovery = turns from the first threatened recruitment until Gold regains its earlier level.

**Results (12 runs each; previous AI -> current AI).**
| Scenario | Recruited (Gold) | Gold at first wave | Waves defended | Settlements lost | Enemy armies eliminated | Overrides | Recovery | City |
|---|---|---|---|---|---|---|---|---|
| none (control) | 0 -> 0 | - | - | 0 -> 0 | - | 0 -> 0 | - | never -> t81 (12/12), Town 66 -> 34 |
| ordinary | 0 -> 0 | 42 -> 65 | 12/12 -> 12/12 | 0 -> 0 | 12/12 -> 12/12 | 0 -> 0 | - | never -> t81 |
| overwhelming | 0 -> 0 | 42 -> 65 | 0/12 -> 0/12 | 12 -> 12 | 0/12 -> 0/12 | 0 -> 0 | - | none |
| prolonged | 0 -> 0 | 52 -> 45 | 84/96 -> 84/96 | 12 -> 12 (all) | 4/16 -> 4/16 | 0 -> 0 | - | none |
| late (d3) | 0.3 (107) -> 0 | 75 -> 425 | 12/12 -> 12/12 | 0 -> 0 | 12/12 -> 12/12 | 0 -> 0 | - | never -> t81 |
| lateNear (d2) | 0.3 (107) -> 1 (320) | 75 -> 425 | 12/12 -> 12/12 | 0 -> 0 | 12/12 -> 12/12 | 0 -> **12** | **16 turns** | never -> t97 (+16 vs control) |
| lateOverwhelming (d2, 8 squads) | 0 -> 1 (320) | 75 -> 425 | 0/12 -> 0/12 | 12 -> 12 | 0/12 -> 0/12 | 0 -> 12 | - | none |
| multi (2 villages) | 3 (960) -> 2.7 (853) | 63 -> 300 | 48/72 -> 48/72 | 24 -> 24 (all) | 24/48 -> 20/44 | 0 -> 8 | - | none; Town 68 -> 46 |

Squads at the end in the won scenarios: 3 -> 3 (ordinary), 3 -> 3.7 (lateNear). Reinforcement moves (multi): 4.7 -> 3.

**Reading (facts first).**
- The override works in real simulations: 12/12 lateNear runs and 8 multi runs logged an override (an automated test also covers it with a real sim); it bought one squad (320 Gold) that the previous AI could not afford at all (it held 75 Gold), the wave was beaten with one more squad left, and City slipped 16 turns (t81 -> t97), still within 100.
- In every scenario where the previous AI held, the current AI held; where the previous AI collapsed (overwhelming, prolonged, lateOverwhelming, multi) the current one collapsed identically. No scenario got worse for the reserve. The reduced recruitment seen in BV-88 is mostly the previous AI spending its Gold on recruitment in the two-faction Conquer scenario; with a squad at 320 Gold and 20 Gold/turn neither version can recruit meaningfully early.
- A wave at distance 3 (inside the urgent radius, outside the emergency radius) never spent banked Gold, and in these runs it was beaten by the standing army anyway; whether a faster or larger enemy would find the settlement short is NOT shown by these scenarios (the 6 and 8 squad waves are overwhelming at any radius with one affordable squad).

**Conclusion.** The reserve does not create an unacceptable defensive weakness in these scenarios; it makes banked Gold available through the logged override where the old AI had none. The large losses (overwhelming/prolonged/multi) are the same in both versions and come from the recruitment price against income and the army size, which this task does not change.

## 5. Open issues for design approval
1. Baseline: the refined production rule gives Large 9 / Town 34 / City 81 (not 9/39/94). Keep it (recommended: it is what requirement 2 asks for) or loosen it.
2. A wave at distance 3 can reach the settlement in the following engine turn; `emergencyRadius` 2 may be shorter than a fast enemy's reach. Not changed (reviewing results first), a radius of 3 is the obvious test to approve.
3. A single squad (320 Gold) cannot answer an overwhelming wave; recruitment cost or Gold income would have to change for the AI to survive overwhelming or prolonged pressure (out of scope here).
4. Recruitment pacing: `additionalTargetSquadsPerSettlement` (3) equals the start army, so a single-settlement faction never recruits except urgently.
