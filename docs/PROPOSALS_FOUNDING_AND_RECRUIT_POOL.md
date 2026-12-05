# Proposals awaiting approval: settlement founding values and the recruit pool

Nothing in this file is implemented. Founding stays disabled (`src/data/founding.json`, status `unconfigured`) until the director approves values.
Numbers below come from the existing data (`settlements.json`, `units.json`, `buildings.json`); each proposal says what it is anchored to.

## What the code has today (audit)

| Item | Value | Where |
| --- | --- | --- |
| A new village starts with | 20 Population, 100 Gold, 100 Lumber, 50 Food (placeholder) | `settlements.json` `start` |
| Population capacity per tier | Small Village 30, Large 60, Town 120, City 240, Capitol 480 | `settlements.json` `tiers` |
| Population growth | +2 per owner turn, never above capacity (approved BV-63) | `populationGrowth` |
| Housing building | +20 / +40 / +80 capacity at levels 1 / 2 / 3 | `buildings.json` |
| Passive income per owner turn | Gold 10 (Small Village) to 30 (Capitol), Lumber 5 | `passiveIncome` |
| Tier upgrade, Small to Large Village | Population 25, 100 Gold, 100 Lumber, agricultural improvement | `upgrades` |
| One Infantry squad | 40 Gold, 16 Food, **8 Population** (decision register) | `units.json`, `recruitment.ts` |

## 1. Founding a settlement (decision register, item 3)

Questions to answer: Gold, Lumber, Food, the minimum population of the settlement that sends the settlers, and whether any population is consumed.

**Recommended:**

| Value | Proposal | Reason |
| --- | --- | --- |
| Gold | 150 | Between one Large Village upgrade (100) and a Town upgrade (250); about four Infantry squads, so it competes with the army. One Small Village earns 10 per turn, so it is fifteen turns of its income. |
| Lumber | 100 | The same as the Large Village upgrade. |
| Food | 40 | About two Infantry squads' Food (16 each). |
| Minimum population of the sending settlement | 20 | It must keep at least 10 after the settlers leave. |
| Population consumed | 10, and the new village starts with those 10 | Settlers move, nobody is created from nothing. Today a new village always starts at 20 (`START.population`), so this needs a small change: a start-population argument to `addSettlement`. The village then grows at +2 per turn like any other. |

**Alternatives:**
- *Cheap* (100 Gold, 100 Lumber, 40 Food, 10 population): fast expansion, the AI will found often.
- *Conserving the start value* (consume 20, the new village starts at 20 as today): a sender needs at least 25, so only a Large Village or a grown Small Village can found. It ties founding to progression.

Approved and already enforced: army on the exact hex, explored, free, not a Portal, not Corrupted or Blighted, claimable territory, at least 3 hexes from every settlement, Small Village start, no Available Recruits or Military Personnel used.

## 2. Recruit pool (BV-109)

Implemented now, as approved: 1 Population per soldier of the full squad, Available Recruits convert to Military Personnel, replenishment and transfer back are explicit actions, nothing is automatic.

**How the three numbers are represented (to prevent double counting):**
- *Total Population* is the one stored number (`settlement.population`).
- *Available Recruits* is derived: the whole Total Population is recruitable, because the pool's capacity and replenishment rate are not approved. There is one deduction of 1 per soldier, never two. When a separate pool is approved, one function (`availableRecruits` in `recruitment.ts`) changes.
- *Military Personnel* is derived from the squads (armies, waiting squads, squads in training) and is never stored, so it cannot drift.

**Outstanding decisions and proposals:**

| Decision | Proposal | Reason |
| --- | --- | --- |
| Natural replenishment rate | Keep the existing growth, +2 Population per owner turn | It already refills Available Recruits because they are part of the population. No new number. |
| Pool capacity | Keep the tier population capacity (30 / 60 / 120 / 240 / 480) | Same reason. |
| Building bonuses | Use the existing Housing building (+20 / +40 / +80 capacity) for now. Barracks gets no recruit bonus until a pool of its own exists. | Avoids new numbers. |
| Optional alternative | A separate Available Recruits pool: capacity 50% of population capacity (15 / 30 / 60 / 120 / 240), +1 per turn, starting at 10, Barracks adding +5 per level | Only if the director wants recruits to be a scarcer resource than population. It needs approval of every number here. |
| A floor on population after recruiting | None today (a settlement can recruit down to 0). Proposal: keep at least 5 | Stops a village emptying itself. Needs approval. |
| Replenishment price | Today per soldier: Infantry 40 Gold, 2 Food (the configured per-soldier values, as the decision register says). Topping up one soldier costs as much Gold as a whole new squad. | Please confirm that this is intended. |

**Effect measured:** three seeds, 60 rounds, four AI human factions, Aswang off. With the Population cost the factions end with somewhat lower population (for example 194 against 218, 94 against 110) and about the same number of squads, because the AI rarely recruits beyond its starting force. Tier progression was not slowed in these runs.

## Remaining human recruit-pool decisions
1. Whether Available Recruits become a separate pool (proposal above) or stay the whole population.
2. A minimum population after recruiting.
3. Whether Barracks or other buildings affect recruits or replenishment.
4. The replenishment price per soldier (see the table).
