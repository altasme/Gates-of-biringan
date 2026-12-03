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
