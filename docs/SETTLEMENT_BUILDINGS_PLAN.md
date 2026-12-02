> **BV-56 update:** `slots` is now `constructionSlots` (room for new buildings only; carried buildings may exceed it) and building limits count carried buildings (see DECISIONS BV-56).
>
> **BV-55 update:** slots are 1/2/3/4/5, the Treasury is additional per-resource storage, and population growth is deferred (see DECISIONS BV-55). The older text below that says otherwise is superseded.
>
> **STATUS (implemented):** this plan was approved with the director's rulings (spending order, Treasury Option A, overflow, flagged placeholders, tier-upgrade spending at initiation, zero refunds, SPEC 5.4 mappings, 20 buildings). The authoritative record is DECISIONS BV-49 and BV-50. Where this plan's older text differs (for example "18 buildings", or Treasury spend order undecided), the rulings win.

# Settlement Building System: architecture review (version 2, for director approval)

Status: **plan only, nothing implemented; waiting for approval.** Briefs: `docs/directives/SETTLEMENT_BUILDINGS_TASK.md` and the stricter `..._v2.md`, which answers most of version 1's questions (unit unlocks, local and faction stock, the Treasury, tier requirements, pending-effect status). Version 1 of this plan is replaced by this one.

## 1. Architecture assessment
| Piece | Verdict |
|---|---|
| 12-hex slice (`CampaignSim.ts`, `types.ts`, `CampaignScene.ts`, `campaign.json`) | **Obsolete.** Its only settlement is a string on a hex. Not extended. Kept only until the new battle integration retires it. |
| Overworld (`hex.ts`, `world.ts`, `WorldScene.ts`, `WorldRenderer.ts`, `map.json`) | **Authoritative.** `world.settlement` (hex index to settlement id) and `world.owner` layers exist and are empty. |
| `SaveManager` + `sim/core/save.ts` | Authoritative saves (3 rolling autosaves, 3 manual slots, temp-key verify, migration table). The overworld does not use it yet (it regenerates from a seed kept in the scene registry). |
1. **Existing settlement representation:** only the empty `world.settlement` layer. 2. **Ownership and faction data:** `world.owner` layer; faction roster and units in `units.json`. 3. **Turn progression:** none on the overworld (the label "Turn 1"). 4. **Resources and population:** none; the top bar shows dashes. 5. **Save architecture:** SaveManager as above. 6. **UI to reuse:** `Button`, `Bar`, `bake`, theme, safe-area, the world-camera plus interface-camera pattern in `WorldScene`. 7. **Tests and validation:** vitest suites beside the code, `tools/validate-data.ts` (`npm run validate-data`), `smoke.mjs`.
**The gap:** because the overworld has no campaign state, turn function, ledger or settlement entities, phase 1 must create the *single* versions of them (`OverworldState`, one `advanceTurn`, one inventory model, settlement entities, the player's Small Village at the start hex) which the later turn-manager and economy steps extend. Nothing is duplicated because nothing exists to duplicate.

## 2. Reused / files
**Reused unchanged:** hex and world maths, SaveManager and `SaveStorage`, migrations table, bake/Button/theme, validation and test patterns, units roster (faction-specific recruit mapping).
**Create** (pure TypeScript, `src/sim/campaign/`): `state.ts` (OverworldState, create, serialise, validate), `turns.ts` (`advanceTurn`, ordered hook list), `inventory.ts` (local inventories, capacity, faction aggregate, central spending, overflow), `settlements.ts` (entities, tiers, slots, tier progression), `buildings.ts` (catalog access, build, upgrade, demolish, prerequisites, active/inactive, effect totals, queue, pause, reorder, cancel, siege and capture interruption), `recruitment.ts` (`unlockedClasses`, `unitFor(faction, class)`; the recruiting action itself is a later step). Data: `src/data/settlements.json` (tiers), `src/data/buildings.json` (catalog, effects with a status field). Phaser: `src/scenes/SettlementPanel.ts` (building management), small changes to `WorldScene` (settlement marker, tap opens the panel, END TURN, a real top bar).
**Modify:** `WorldScene`, `WorldRenderer` (village marker, placeholder), `tools/validate-data.ts`, `docs`. `sim/core/save.ts` only if needed (see section 6).

## 3. Data model (essentials)
```ts
OverworldState { kind: 'overworld'; v: 1; seed; turn; faction: 'pintado'; world layers (sparse);
  settlements: Record<id, Settlement>; }
Settlement { id; name; faction; hex; tier: 'smallVillage'|'largeVillage'|'town'|'city'|'capitol';
  population; inventory: { gold; lumber; iron; food };            // local, capped by Warehouse / Granary
  buildings: (Building|null)[];                                    // fixed slots, length from the tier
  projects: Project[];                                             // active, paused and queued, in queue order
  status: 'normal'|'besieged'|'captured' }
Building { id: BuildingId; level: 1|2|3 }          // active/inactive is DERIVED from prerequisites, never stored
Project { kind: 'build'|'upgrade'; building: BuildingId; slot; toLevel; turnsLeft; paid: Cost; state: 'active'|'paused'|'queued' }
BuildingDef { id; names per faction; category; description; minTier; levels: [{ cost; turns; requires: [{building, level}]; effects: Effect[] }]; maxLevel: 3 }
Effect { type: 'produce'|'storage'|'populationCapacity'|'unlockRecruit'|'unlockUpgrade'|'defense'|'treasuryCapacity'|'tradeBonus'|'transport'|'watchRange'|'garrison'|'equipment'|'administration'|'populationGrowth'; status: 'active'|'pending'; ... }
```
Only `active` effects enter any calculation; `pending` ones are shown ("This effect will become available when the corresponding game system is implemented.") and never change gameplay.

## 4. Rules I will implement, with the proposals you asked for
- **Recruitment unlocks (approved):** Barracks 1 Infantry; Archery Range 1 Archer; Armory 1 Spearman, Armory 2 Heavy; Warrior Academy 1 Support, resolved to the settlement faction's unit of that class from the roster. Armory equipment and all other pending effects never block an unlock.
- **Tier upgrades:** per tier: population, resources and a list of `{ building id, level }`. No category-wide shortcut. All values data, flagged until approved.
- **Slots:** fixed per tier, visible in the panel; an upgrade uses no extra slot.
- **Construction:** up-front cost, turns, shared tier capacity (build plus upgrade), queue with automatic start when capacity frees, reorder, cancel, pause and resume (a paused project keeps its progress **and its construction slot**), demolition and replacement. Siege or capture interrupts (progress kept, nothing restarts by itself, resume after the siege or recapture). Enemy proximity never interrupts.
- **Dependants:** demolishing a prerequisite leaves dependants standing but inactive; restoring it reactivates them. Inactive means no production, no unlocks, no effect totals.
- **Aswang excluded:** the system refuses a non-human owner.
- **PROPOSED deterministic spending rule (needs your approval):** for each resource, take first from the settlement that owns the project, then from the other settlements in ascending settlement id; stop when the amount is met; reject the whole purchase if the faction total is short (no partial payment); never go below zero.
- **PROPOSED overflow policy (needs your approval):** when capacity falls (demolition, damage, capture) **nothing is deleted**. Stock above capacity stays, spending works as normal, and production and any credit for that resource in that settlement stops until it is back under the limit. The panel shows "over capacity" in red.
- **PROPOSED Treasury capacity calculation (needs your ruling, see conflict C1):** without a Treasury the faction ceiling per resource is the sum of local capacities.
- **Capture and siege (config, not invented):** a `capture` section in the data with damage chance, level loss, progress loss, repair costs, all **unset and flagged**; the hooks (`onSiege`, `onCapture`) exist, change status, interrupt projects and apply whatever the data says (nothing by default). No occupation, resistance or loyalty system.

## 5. Conflicts between the documents and the briefs (and gaps)
| # | Conflict | Proposal |
|---|---|---|
| C1 | **Treasury:** "the Treasury establishes the faction-wide storage ceiling", "local storage limits remain applicable", and "do not add Treasury capacity on top of local". Read together, a Treasury larger than the sum of the local limits could never be used (stock cannot exceed any settlement's limit), so it could only lower the ceiling. | Please rule. Option A (my recommendation): with an active Treasury the ceiling per resource is the Treasury capacity, and a settlement may hold stock above its local limit as long as the faction total stays within the ceiling (the local limit then only governs where *production* is credited first). Option B: the ceiling is min(Treasury, sum of locals) (the Treasury only ever restricts). |
| C2 | SPEC 5.4's building list (Rice Fields, Marketplace +Gold, Fortifications, Village/Town/Fortress, "Forge and iron out of V1.0") against the new catalog, five resources and five tiers. | The new briefs win. The spec's Rice Fields numbers are used for Farm (Food +40 / +80 / +120; 80 / 160 / 320 Gold; 2 / 3 / 4 turns), Fortifications +25 / +50 / +100% base HP (120 / 240 / 480 Gold), Marketplace 100 / 200 / 400 Gold over 2 / 3 / 4 turns, Town 2 slots. The spec's Marketplace +Gold becomes a pending trade effect, not production. |
| C3 | SPEC says a Village recruits Infantry, Spear, Archer and a Town adds Heavy and Babaylan. | Replaced by the building unlock table (approved). |
| C4 | Many numbers are unapproved (costs, durations, production, storage, other slot counts, tier requirements, tier construction capacity, capture damage). | **Decision for you:** (A, recommended) ship them as flagged placeholders so the system is playable and testable; the UI marks them "placeholder", the validator lists them, each is one JSON edit. (B) leave them unset: the UI works but cannot build anything until you fill them in. |
| C5 | Population is "tracked separately", yet tier upgrades need population and recruitment spends it; growth is pending. | Each settlement has a population number and a capacity (Housing, active effect); no growth is simulated. Where does the starting population come from? Proposal: a data value for the Small Village, flagged. |
| C6 | "Squad upgrades must reuse existing approved upgrade systems": none exists. | Training buildings expose the unlock gates `basic` and `advanced` only; no upgrade effects until an upgrade system is approved. |
| C7 | Recruitment itself (spending Population and Gold to make a squad) belongs to a later step. | This task provides `unlockedClasses(settlement)` and `unitFor`; no recruit button. |

## 6. Saves and compatibility
The overworld gets its own state with `kind: 'overworld'` and its own `v`, stored in the existing envelope through `SaveManager` (no envelope version bump expected). The old 12-hex slice saves have another shape: the loader recognises only the new `kind` and **leaves old saves untouched** (backed up if corrupt, never deleted, never mis-read). Later changes to the state shape bump `v` with a migration function. The world terrain is regenerated from the seed, so saves hold only dynamic data.

## 7. UI plan
Tap the Small Village: a landscape side panel (existing style, safe-area aware, interface camera): overview (name, faction, tier, population, slots used of total, stock and capacity per resource, over-capacity warnings); slot grid with each building's level and an Inactive tag; tap a slot: details (what it provides now, what the next level provides, cost, turns, missing prerequisites with the reason, effect status Active / Pending with the standard wording), buttons BUILD / UPGRADE / DEMOLISH (with confirm), PAUSE / RESUME; a catalog list by category for empty slots; a queue section with capacity "n of m", reorder arrows, cancel; a tier progression card with each requirement shown met or missing. Every unavailable action states why. The world map is not redesigned.

## 8. Testing plan (matches the brief's list)
Slot and tier rules; building, upgrade, max level; prerequisites, inactive and reactivation; demolition; all five recruit unlocks and the faction unit mapping; pending effects change nothing; production, Warehouse and Granary caps; faction aggregation; cross-settlement spending in the fixed order; Treasury (Capitol only, one active, ceiling); no negative stock, no duplication; capacity reduction and overflow; turn progression; capacity sharing, queue, automatic start, reorder, pause, resume, cancel; siege and capture interruption; tier progression with population, resources and exact building levels; slot unlocks; save and reload of every part including active construction and queues; old saves untouched. Plus `validate-data` for the new JSON, typecheck, lint, build, a smoke step, and a mobile-viewport check.

## 9. Phases (each pushed for review with the report)
1 Data model and persistence (state, turn, inventories, the village) 2 Building definitions and catalog 3 Slots and prerequisites 4 Inventories, storage and spending 5 Construction and upgrades 6 Tier progression 7 Recruitment unlock integration 8 UI 9 Tests, validation, balance configuration.

## 10. Needed from you before phase 1
C1 (Treasury option A or B), the spending rule, the overflow policy, C4 (placeholders A or B), C5 (starting population source). Everything else follows the brief.
