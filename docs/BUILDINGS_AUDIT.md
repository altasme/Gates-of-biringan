# Settlement & Civilization Development Redesign — Part 1 Audit (no code changed)

Status: audit only. Nothing below is implemented; waiting for director decisions listed at the end.

## 1. Existing system → proposed system

| Spec item | Where it lives today | Notes |
|---|---|---|
| Tiers, slots, project capacity | `src/data/settlements.json` `tiers[]` (`buildingSlots` 1/2/3/4/5, `constructionCapacity` 1/1/2/2/3) | Already matches Part 2 exactly. Enforced in sim (`canBuild`, `startQueued`, `constructionCapacity` in `buildings.ts`), not only UI. |
| Building catalog | `src/data/buildings.json`: 17 shared ids (barracks, archery_range, armory, training_grounds, warrior_academy, iron_mine, marketplace, granary, housing, warehouse, treasury, transport_hub, administrative_hall, palisade, fortifications, watchtower, garrison), 3 levels each, `names` per faction already exist | No faction-exclusive records, no branches. |
| Levels / upgrades | `queueUpgrade`, `canUpgrade`; building instance `{id, level, carried?}` | Upgrade uses no extra slot (matches). No branch field. |
| Construction queue | `Settlement.projects`, `progressConstruction`, pause/resume/move/cancel | Persisted; captures rescale turns via `CAPTURE`. |
| Effects | Effect types with `status: 'active' \| 'pending'`; read by code: `unlockRecruit` (recruitment.ts), `populationCapacity`, `storage`/`treasuryCapacity` (inventory.ts), `defense` (battles/catalog), `produce` (iron mine). Everything else (`tradeBonus`, `transport`, `administration`, `watchRange`, `garrison`, `unlockUpgrade`, `equipment`, `recruitCapacity`) is data only / pending | Part 6's active/pending split already exists (`activeEffects`, `pendingEffects`, `describeBuilding`). |
| Recruitment unlocks | `unlockRecruit` effects + `recruitment.ts` | Matches Part 9 (Basic Infantry everywhere). |
| Agriculture | `improvements.json` four faction improvements, original Farm numbers; Large Village requires `{improvement:'agricultural', level:1}` | Highland blocker confirmed (below). |
| Storage / Treasury | `inventory.ts`; Treasury limit `perFaction: 1` in `buildings.json` `limits` | Spending order owner → ascending ids → Treasury last, atomic. |
| AI development | `strategy.ts` `aiDevelop`, `aiSpending.ts` | Picks from the shared catalog by stage; no faction preference table, no branches. |
| UI | `src/ui/SettlementPanel.ts` (slots, pick, queue) and `WorldScene` territory buttons | No Overview/Buildings/Construction/Specializations/Territory sections yet. |
| Save/migration | `OverworldState` v4, optional fields added without version bump; `migrateOverworld`; `migrateGenericFarms` precedent | Branch field would be an additive optional field (idempotent). |
| Capture | `captureSettlement`: random level loss per `CAPTURE`, projects rescaled, buildings stay | No faction check on building ids today. |

Faction ids: Kingdom of Lusong = `tagalog`, Pintado = `pintado`, Sultanates = `moro`, Highland Clans = `cordillera`. Internal ids stay; only names/descriptions change.

## 2. Conflicts between the spec and the current approved data

1. **Population growth**: spec says +1/turn, the approved rate (BV-63) is +2 (`settlements.json` `populationGrowth.perTurn`). Same conflict as the economy task; left at +2 unless told otherwise.
2. **Tier placement differs from current data** (current → spec): Barracks small → large; Warehouse small → large; Watchtower small → large; Marketplace town → large; Training Grounds large → town; Fortifications large → town; Garrison large → town; Administrative Hall town → city; Transport Hub town → city. Moving minimum tiers changes what Small/Large villages can build and could strand the existing AI build order and tests (Barracks at Small Village is how early recruitment works today). I will not move them without approval.
3. **Iron Mine** is not in the spec catalog but exists and is the only Iron source. It must stay (Part 8 forbids Iron changes). The City Iron blocker remains a separate issue.
4. **Small Village has one slot** but the spec lists Housing, Granary, Palisade plus a faction building at Small Village; players pick one. Fine by rule, but the faction Small Village building competes with Housing, which gates population growth. Intended?
5. **Spec "Marketplace: do not invent Gold bonus"** — current data has a `tradeBonus` effect; it must stay pending (it is).
6. **Lusong Royal Military Council / Pintado War Council / Sultanates Royal Garrison / Highland Clan Bastion** overlap with shared Garrison / Fortifications. Need a ruling: replace, or sit alongside?
7. **Highland count**: spec lists six unique Highland buildings (two Town, one City) but only five tier slots of cadence; Capitol has no Highland building (shared Treasury only). Intended.
8. **Faction buildings and recruitment**: any alternative recruitment path must be surfaced; I will add none.

## 3. Highland agriculture blocker (reproduced)

`rice_terraces` needs hills/mountains; Cordillera's 7-hex starting territory has none on seeds 1, 2, 3 and 5, so Large Village is unreachable (100-turn run: stuck, deadlock detector flags it; gold sat at the ceiling 88 turns). Proposed Highland Root Gardens needs a terrain decision. My placeholder proposal: eligible terrain `plains`, `forest`, `hills`; costs/turns/output = the same placeholder table as the other three (80/160/320, 2/3/4, +40/+80/+120) flagged **unapproved**; counts toward the agricultural prerequisite. Rice Terraces untouched.

## 4. Proposed implementation order (each step tested and pushed)
1. Data model: building `faction`, `branches`, `branchExclusive`, `aiPriority`, `asset`, instance `branch?`, validation, migration (additive, idempotent).
2. Branch framework in sim (choose at upgrade, persisted, no switching) + tests.
3. Highland Root Gardens + deadlock regression test.
4. Faction catalogs (names/descriptions/effects; unimplemented effects PENDING) + capture compatibility rule.
5. AI preferences and branch choice.
6. Settlement UI sections.
7. 100-turn multi-seed report for all factions.

## 5. Decisions needed before coding
- Tier placements (conflict 2): keep current data, or move to the spec's placements?
- Faction military buildings vs shared (conflict 6): replace or coexist?
- Population +1 vs +2.
- Root Gardens terrain and numbers (placeholder above OK?).
- Captured faction-exclusive building: my proposal is to keep the record, level and ownership with its effects **inactive** for a non-owner faction (nothing deleted, no bonus granted), shown as "Captured — inactive" and demolishable.
- Art: new procedural art per building is a large asset set; ship with shared placeholder art per category first?
