# 100-turn economy progression failure: findings (no balance values changed)

**Reproduction.** The save from the playtest lives in the player's browser and is not available here, so it is NOT reproduced from it. The failure was reproduced from the current rules with `tools/economy-probe.ts` (repeatable: `npx tsx tools/economy-probe.ts --mode=campaign --faction=pintado --seed=1`): a single human settlement driven for 100 turns doing only development (the best case for progression), 4 factions x 3 seeds x 2 modes, plus 100-turn AI-vs-AI games. Every run stalls identically.

## 1. Root cause
**Nothing in the game produces Gold at the start, and the first tier upgrade costs Gold.** Settlements have no base income; Gold comes only from a Gold Mine improvement, which needs Mountains and a Large Village, and a Large Village needs 100 Gold. A circular dependency: Small Village -> (100 Gold) -> Large Village -> (allows Gold Mine) -> Gold. The start stock is 100 Gold and the first agricultural improvement (required for the same upgrade) costs 80 Gold, leaving 20 forever.

Second, independent blocker in **Campaign Mode only**: `modeRules.campaign.populationGrowth` is `false`, so population stays at 20 while Small -> Large needs 25 (Conquer Mode grows +1 per turn and reaches 30 of 30).

## 2. Resources responsible
Gold (no source, first upgrade 100, all later tiers 250 / 600 / 1500). Lumber is a second, weaker bottleneck: it starts at 100 with no source unless the settlement has a Forest hex in its territory (Lusong, Pintado and Sultanates ended every run with Lumber stuck at 100, 0 per turn). Iron is 0 with no source until an Iron Mine building is built (see 5).

## 3. Exact figures (turn 100, development-only, Campaign Mode, seeds 1-3, all four factions)
| Faction | Gold | Lumber | Food | Production per turn | Improvements | Tier |
|---|---|---|---|---|---|---|
| Lusong, Pintado, Sultanates (all 9 runs) | 20 / ceiling 100 | 100 / 100 | 100 / 100 | gold 0, lumber 0, iron 0, **food 40** | 1 agricultural L1 | Small Village |
| Highland Clans (all 3) | 60 | 100 | 50 | gold 0, **lumber 10**, food 0 | 1 Lumber Yard L1 (no Hills/Mountains in ring 1 for Rice Terraces) | Small Village |
Spent over 100 turns: Gold 80 (Lusong/Pintado/Sultanates) or 40 (Clans), nothing else. Storage is not the limit (ceiling 100, stock 20-100); Food reaches its 100 ceiling and the surplus is wasted. Conquer Mode is identical except population (30/30). Checkpoints at turns 1, 10, 20, 30, 40, 50, 60, 80, 100 are printed by the tool and show the same figures from turn 10 on: **the economy stops supporting progression at turn 1.**
AI factions suffer the same: in 100-turn Conquer games (Normal and Hard, seeds 1-2) Lusong and the Sultanates AIs finished at **Small Village with 20-60 Gold**, every time.

## 4. Requirements that block progression
Small -> Large: Population 25 (Campaign: never reached), **Gold 100 (never reached)**, Lumber 100 (met), agricultural improvement L1 (met by turn 10, except Clans without Hills/Mountains nearby).
Later tiers (never reached without income): Large -> Town Gold 250, Lumber 250, Warehouse + Barracks; Town -> City Gold 600, Lumber 500, **Iron 200**, Granary L2, Barracks L2, Population 100; City -> Capitol Gold 1500, Lumber 1000, Iron 500, Administrative Hall, Warehouse L3, Population 200.

## 5. Circular dependencies and inaccessible resources
1. **Gold: Large Village needs Gold; the only Gold source (Gold Mine) needs Large Village and Mountains.** Real circular dependency (the root cause).
2. **Campaign population:** growth switched off, requirement 25 > start 20.
3. **Lumber:** only from Lumber Yards on Forest; none in ring 1 for three of four factions in these seeds.
4. **Iron:** only the Iron Mine building produces it (5/10/15 per turn). It is buildable (a Town keeps a free slot) but nothing guides the player to it, and the AI never builds it (iron is not in its tier-prerequisite path), so no AI reaches City.
5. Not a deadlock but worth noting: Large Village storage (200) is below the Town upgrade's 250 Gold/Lumber, so the Warehouse (also required) must come first, which it does.
Faction-wide aggregation and the shared Treasury were checked: resources are summed across settlements and spent correctly; no resource was inaccessible because of the spending system.

## 6. Population growth rule
Conquer: +1 per owner turn up to Housing capacity, once per turn, no starvation: verified (20 -> 30 by turn 10, then capped by capacity 30). Campaign: disabled by configuration, which is a conflict with "population increases +1 per owner turn" if that rule was meant for both modes. The approved rule itself is not changed here.

## 7. What-if evidence (experiment switches in the probe, not in the game)
Campaign, Pintado seed 1 / Lusong seed 2, development-only, population growth on, a flat Gold credit per settlement per turn:
| Extra Gold per turn | Large Village | Town | City by turn 100 |
|---|---|---|---|
| 0 (today) | never | never | no |
| +5 | ~t50 | no | no |
| +10 | ~t30 | ~t90 | no |
| +20 | ~t20 | ~t50 | no (Iron 0 and Gold ceiling 600 reached, nothing builds the Iron Mine) |
| +30 | ~t10 | ~t30 | no (same Iron reason) |
With growth off in Campaign, no value of extra Gold gets past Small Village (population 20 < 25).

## 8. Recommended changes (proposals; NOT applied, awaiting approval)
1. **Base Gold income per settlement** (new config in `settlements.json`, per tier, centralized): the single change that removes the deadlock. Suggested start: **+10 Gold per turn at a Small Village** (Large by about turn 30, Town by about 90 for one settlement, faster with more settlements and Gold Mines), scaling with tier (placeholders to tune with the harness). Expected impact: every faction can leave Small Village; AI factions escape the stall too.
2. **Base Lumber income** (suggested +5 per turn, Small Village), so factions without Forest in range are not locked at 100 Lumber. Expected impact: Town upgrade (250 Lumber) becomes reachable without luck of terrain.
3. **Campaign population growth on** (`modeRules.campaign.populationGrowth = true`), or lower the first requirement. Needs your decision because Campaign was meant to stay unchanged unless its config enables a mechanic. Expected impact: Large Village reachable in Campaign.
4. **Iron path:** let the AI build the Iron Mine when a tier needs Iron, and surface the need to the player; also consider a Town-tier Iron source. Expected impact: City/Capitol become reachable; also the roadmap's Iron design (3.2) should decide the terrain rule.
5. **Resource allocation (AI):** treat the first tier upgrade's Gold as essential-development reserve so the AI does not spend its last Gold on lower-priority items (the Clans AI built a Lumber Yard before the agricultural improvement). Expected impact: fewer stalled AIs.
Not recommended: making everything cheaper (the cause is a missing source, not high costs); the approved agricultural values stay (80/160/320, +40/+80/+120): evidence shows they are fine, the starting Gold is simply spent on them with nothing to refill it.

## 9. Regression tests required once approved
- A settlement with only base income reaches Large Village within a bounded number of turns, for each human faction and 3 seeds (Campaign and Conquer).
- Population in Campaign reaches the Large Village requirement within a bounded number of turns (if growth is enabled).
- No faction is left at Small Village with no income source after N turns (deadlock detector, also used by the Phase 1 harness).
- AI factions in a 100-turn Conquer game reach at least Large Village.
- Base income respects storage ceilings and is not produced for occupied settlements (existing production rules).
- Config validation: base income values are non-negative integers per tier, flagged placeholder.
