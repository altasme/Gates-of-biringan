# Settlement Building System: architecture assessment and plan (for director review)

Status: **plan only, nothing implemented.** Brief: `docs/directives/SETTLEMENT_BUILDINGS_TASK.md`.

## 1. Which campaign architecture is authoritative
| Piece | Verdict |
|---|---|
| `src/sim/campaign/CampaignSim.ts`, `types.ts`, `CampaignScene.ts`, `src/data/campaign.json` (the 12-hex slice) | **Obsolete prototype.** Its only "settlement" is a string on one hex. Kept only so the smoke test and its tests still run until the new battle integration replaces it. **Nothing is built on it.** |
| `src/sim/campaign/hex.ts`, `world.ts`, `WorldScene.ts`, `WorldRenderer.ts`, `src/data/map.json` (the 30 x 30 overworld) | **Authoritative.** The world already has a `settlement` layer (hex index to settlement id), an `owner` layer and a fog layer. `CAMPAIGN` on the main menu opens it. |
| `SaveManager` + `sim/core/save.ts` | Authoritative save system (3 rolling autosaves, 3 manual slots, temp-key write and verify, migrations). The overworld does **not** use it yet: it regenerates the world from a seed held in the scene registry. |

## 2. The gap that matters for this task
The brief says to connect to "existing campaign systems" and not duplicate a turn manager or economy. **The overworld has neither yet:** there is no campaign state object, no turn counter beyond the label "Turn 1", no resource ledger, no settlements as entities (only the empty layer), no starting village, and no overworld save. The old prototype's turn and army code must not be reused.

So the first deliverable is the **minimal single foundations** that later steps extend rather than replace (so nothing is duplicated):
- `OverworldState` (seed, turn, faction, resources, settlements, and the world's dynamic layers), saved through `SaveManager`.
- **One** turn function (`advanceTurn`) with a hook list; the turn manager step (faction order, Aswang last, day/night) extends this same function.
- **One** resource ledger (Gold, Food, Lumber, Iron, Population); the economy step (upkeep, income rules) extends it.
- Settlement entities, with the player's **Small Village** placed at the start hex (the approved start: 1 army of 3 Infantry squads in a Small Village; the army itself stays for step 5).

## 3. Reused / modified / created
**Reused unchanged:** `hex.ts`, `world.ts`, `SaveManager`, `bake`, `Button`, theme, safe-area, baked-texture rule (no per-frame Graphics), the test and smoke harness.
**Modified:** `WorldScene` (tap a settlement opens its panel; END TURN; resource bar shows real numbers), `WorldRenderer`/scene (a placeholder village marker; art chat replaces), `sim/core/save.ts` (a migration entry only if the envelope version must change; I expect it does not, the new state has its own `kind: 'overworld'` so old 12-hex saves are ignored, never deleted or broken), `validate-data`.
**Created** (all in `src/sim/campaign/`, pure TypeScript, plus data):
`state.ts` (OverworldState, create, serialise), `turns.ts` (the one turn function), `economy.ts` (ledger, spend, produce, caps), `settlements.ts` (entities, tiers, slots, tier upgrade), `buildings.ts` (catalog access, construct, upgrade, demolish, queue, pause, reorder, cancel, prerequisites, active/inactive, effects) and data `src/data/settlements.json` (tiers) and `src/data/buildings.json` (catalog). Phaser side: `SettlementPanel` (building management UI) opened from `WorldScene`.

## 4. Design as I will build it (data-driven, no logic in code)
- **Tiers:** Small Village, Large Village, Town, City, Capitol. Per tier: building slots, simultaneous constructions, the next-tier requirements (population, resources, required buildings) and which building level is allowed.
- **Catalog:** the 18 buildings in six categories. Per building: id, per-faction display name, category, description, minimum tier, per-level cost (Gold, Lumber, Iron), per-level duration in turns, prerequisites (building and level), 3 levels, and per-level **effects** as typed records (`produce` resource per turn, `storageLocal`, `storageFaction`, `populationCapacity`, `unlockRecruit` class, `unlockUpgrade` tier, `defense`, `watchRange`, `transport`, `development`, `tradeBonus`, `garrison`).
- **Construction:** costs are paid up front, progress in turns, tier-limited parallel builds, queue with reorder, cancel, pause and resume (progress kept), demolish and replace a slot, and prerequisite checks. If a prerequisite is demolished, dependants stay but go **inactive** (no effects, no unlocks) and reactivate when it is restored. Construction pauses on siege or capture only (the siege state arrives with the siege battles; the hook and the rule are implemented and tested now).
- **Effects are real wherever the target system exists:** production adds resources in `advanceTurn`; storage caps the ledger; population capacity caps Population; recruitment and squad-upgrade unlocks are queried by `canRecruit` / `canUpgrade` (the recruitment step calls them); defense rating is exposed as `defenseOf(settlement)` for the siege battles.
- **UI:** tap a settlement: panel with name, tier, slot grid, built buildings (level, active or not), an inspect view showing "provides now / provides next level / cost / duration / missing prerequisites", buttons BUILD, UPGRADE, DEMOLISH, a queue list with progress, up/down, pause, cancel. Landscape, mobile first, existing UI style.

## 5. Values: what I will and will not invent
The brief forbids inventing balance values; SPEC 5.4 approves a few. I propose:
- **Use the approved numbers where they map:** Farm = SPEC "Rice Fields" (Food +40 / +80 / +120 per turn; 80 / 160 / 320 Gold; 2 / 3 / 4 turns); Marketplace costs 100 / 200 / 400 Gold, 2 / 3 / 4 turns (its +Gold in the spec becomes `tradeBonus`; its effect needs your ruling below); Fortifications +25 / +50 / +100% base HP, 120 / 240 / 480 Gold. Town has 2 building slots (spec).
- **Everything else is a flagged placeholder** in the data (every record carries `"placeholder": true` until you approve it): costs, durations, production, storage, slot counts for the other tiers, tier-upgrade requirements. The validator lists unapproved values so none hides. The system works with them and each is one edit in JSON.

## 6. Conflicts and gaps I need you to rule on
1. **Effects whose game system does not exist yet:** Transport Hub (no transport or transfers), Watchtower (fog and vision ranges undecided), Garrison (no garrison mechanic), Marketplace trade and transfers (no trading), Armory equipment, Administrative Hall development, population growth rule (Housing "supports growth": growth speed undecided). Proposal: define their effects as data and expose them through queries, show them honestly in the UI ("takes effect when X exists"), and implement the consuming system only when you approve it. They are not described-only labels, but their consumers do not exist.
2. **Which building unlocks which unit class:** brief gives Barracks = Infantry, Archery Range = Archer. Spearman, Heavy and Support are unassigned. Proposal: Armory unlocks Spearman (level 1) and Heavy (level 2); Support (Shaman and equivalents) by Warrior Academy level 2? Needs your ruling.
3. **Squad upgrades:** "basic" and "advanced" squad upgrades do not exist as a system. I will implement the unlock gates only (Training Grounds basic, Warrior Academy advanced) and no upgrade effects.
4. **Local versus faction resources:** Warehouse and Granary are local storage, Treasury is faction-wide. Proposal: each settlement holds its own stock (capped by its Warehouse and Granary); the faction total is their sum, capped by the Treasury; spending draws from the faction total, taking from the settlement that builds first. Confirm, or say how stock should move between settlements.
5. **Resources from the five-resource list:** Population is both a capacity-limited stock (Housing) and a recruitment cost. OK as proposed?
6. **Which settlement exists at the start:** one Small Village at the start hex (approved). Others (neutral villages, the Aswang's places) wait for the settlement-placement step.
7. **Capitol and Treasury:** the main Treasury belongs in the Capitol. Proposal: the Treasury is buildable only in a Capitol (levels 1 to 3), other tiers cannot build it, and with no Capitol the faction cap is the sum of local storage.
8. **Tier upgrade requirements:** population, resources and infrastructure requirements are placeholders (section 5); the number of upgrade steps and what "infrastructure" means (a required building?) need confirming. Proposal: a required building and level per tier.
9. **Aswang** do not use the system: enforced (the system refuses an Aswang owner).

## 7. Order of work (each a reviewable push with the seven-point report)
1. Foundations: `OverworldState`, ledger, `advanceTurn`, settlement entity, the Small Village at the start, save and load through `SaveManager`, END TURN, a real resource bar. Tests.
2. Data: tiers, catalog, validator (placeholder flags).
3. Building simulation and effects, with the full test list from the brief.
4. UI: settlement panel and queue management; smoke test coverage.
5. Verification: typecheck, lint, tests, data validation, build, and a phone check.

## 8. Questions for the director before step 1
Rulings on section 6, items 1, 2, 4, 7 and 8 (the others I will follow as proposed), and whether the proposed use of the approved SPEC 5.4 numbers is right.
