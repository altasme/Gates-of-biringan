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
