# Campaign overworld redesign: assessment and plan (for director review)

Status: **approved by the director (BV decision, answers in section 7 below); steps 1 to 4 built, step 5 onward next.** (Original status: plan only.) Source: the director's task "Civilization-Style Campaign Overworld" (`docs/directives/CAMPAIGN_OVERWORLD_TASK.md`). The map **art** is done in another chat; this chat builds the rules, the data model, a placeholder renderer and the interface contract that chat draws to.

## 1. Current architecture (what exists, inspected)
| Area | Today |
|---|---|
| Campaign rules | `src/sim/campaign/` (about 370 lines with the scene): pure TypeScript, 12 predefined hexes from `src/data/campaign.json`, hex distance on odd-r offset coordinates, one army = soldiers per unit type + Commander + Cohesion, one move per turn, capture of empty hexes, `battleSetup` (army to a Field Battle) and `applyBattleResult` (casualties, Cohesion, hex taken), win by taking the stronghold. |
| Map screen | `src/scenes/CampaignScene.ts`: 12 baked hex "cards" with text labels, tap to select, no camera, no zoom. This is the "small disconnected hex map" the director rejects. |
| Battle | `src/sim/field/`: one real-time engine, FIELD_BATTLE only (vs Aswang: kill the Aswang Lord; vs human: Commander and all troops), `validateBattle` already refuses SIEGE_ATTACK / SIEGE_DEFENSE ("not implemented yet"). `FieldScene` accepts `{ setup, request }` and returns a result. Terrain is not an input to battle yet. |
| Saves | `SaveManager` (3 rolling autosaves, 3 manual slots, temp-key write and verify, migrations in `sim/core/save.ts`), IndexedDB storage; the campaign state is stored with its own `v: 1`. |
| UI | `Button`, `Bar`, `bake` (baked textures: Graphics redrawn each frame caused the phone lag, so large static drawing must be baked), theme, safe-area handling, Settings/device test (HIGH/LOW quality). |
| Data | `units.json` (roster, deploy costs, `troops` per group), `balance.json`, strings; validated by `npm run validate-data`. |
| Not present | camera pan/zoom on a world map, terrain data, squads, settlements, buildings, recruitment, economy, diplomacy, fog of war, turn order across factions, day/night on the map, Aswang AI, siege battles. |

## 2. Reuse / modify / create
**Reuse unchanged:** the battle engine and `FieldScene` hand-off, `SaveManager`, `bake`, `Button`/`Bar`, theme, safe-area, quality setting, the seeded RNG, the test and smoke harness, `battleSetup` / `applyBattleResult` as the pattern for the bridge.
**Modify:** campaign state shape (new `v`, with a migration that discards the placeholder slice save), `battleSetup` (army made of squads, terrain, reinforcement armies, encounter type), `applyBattleResult` (per-squad casualties), `CampaignScene` (replaced by a world scene), `campaign.json` (replaced by generated or authored world data), `validateBattle` once the siege types exist.
**Create:** `sim/campaign/` modules: `hex` (coordinates and distance in one place), `world` (hex store, generation or authored map, terrain, elevation), `army` (squads, capacity, movement allowance, merge, transfer), `settlement` (tiers, ownership, occupation), `buildings` (separate from army), `economy` (separate), `diplomacy` (separate), `turns` (faction order, day/night), `fog` (explored / visible), `encounter` (detect, bridge to battle, reinforcements, reconcile). Phaser side: `WorldView` (chunked baked terrain, camera pan/zoom, hex picking), army and settlement markers, top bar, selected-object panel, management panels.

## 3. Conflicts with earlier approved rules (need your ruling; I will not decide them silently)
| # | New task says | Earlier rule | Proposal until you decide |
|---|---|---|---|
| 1 | Five resources: Gold, Food, Lumber, Iron, Population | SPEC 5.4: Gold and Food only; "iron stays out of V1.0" | Follow the new task; build the economy structure with **no numbers** (the task forbids inventing rates, prices, upkeep). |
| 2 | Aswang take their turn last, at night; no night bonuses | SPEC 5.6: every third turn is Night with +1 monster movement and Frenzy 50 | Follow the new task; the old night bonuses stay off; the battle's `night` flag stays off. |
| 3 | Army = up to 10 squads; movement 4 / 3 / 2 hexes by squad count; no terrain movement costs | SPEC 4.1: army of up to 24 soldiers; SPEC 5.3: Cordillera "-1 movement on Plains" | Follow the new task; the Cordillera movement trait is **not applied** until you approve it. |
| 4 | Settlements: Small Village, Large Village, Town, City, Capitol | SPEC 5.4: Village, Town, Fortress | Follow the new task; the Fortress becomes a fort layer (the task calls "Settlement / Fort" a layer on terrain). |
| 5 | Terrain modifiers "already defined" | Only these exist in the spec: Coast port +40 gold +10 food on a settlement, Cordillera +2 armour and 2 ambushers in Forest/Mountain, Cordillera fortress +50% base HP on Mountain. None is in the code. | Store them as data, apply none until the economy and the battle terrain input exist; each is applied only when you confirm it. |
| 6 | Capture needs Siege Attack / Siege Defense | The siege battles are not built (you said: after Phase 3). | Build them before the capture step (see the order below). |
| 7 | A squad is a group of soldiers | We have soldiers per unit and "groups" of the roster number | **Squad = one unit type with 1 to its roster number of soldiers** (a Warrior squad has up to 8). Needs your confirmation. |
| 8 | Diplomacy: do not invent actions | SPEC 5.8 (Approved): War, Truce (10 turns), Alliance, hidden relation score, offer cards | Use SPEC 5.8 as the only defined set; build the state and the screen, no AI behaviour. |

## 4. Technical risks
- **Large map on a phone:** terrain must be chunked and baked (per 16 x 16 hex chunk), only visible chunks drawn, fog as a baked mask; hex picking by coordinate maths, not per-hex interactive objects (the first slice's per-hex Images do not scale).
- **Art dependency:** the other chat draws terrain tiles, transitions, settlements, banners. Until then a placeholder flat-colour renderer behind one texture-pack interface (below), so art can be swapped without touching rules.
- **Save compatibility:** new state version, migration discards the placeholder campaign; autosave size grows with the world (store hexes sparsely: only non-default fields).
- **Battle bridge:** reinforcements from the same or an adjacent hex add squads to the committed army; deployment must never exceed it (the Siege Defense accounting in the build spec applies); a combined army above 10 squads in one battle is allowed only if you confirm.
- **Determinism:** world generation and AI use the campaign seed; same seed gives the same world.

## 5. Implementation plan (your order, each step a reviewable push with the seven-point report)
1. Hex grid and world data: `hex.ts`, `world.ts`, generated 80 x 60 world with all 8 terrain categories and elevation (placeholder generator, seeded). Tests: adjacency, coordinate round trip, distance, neighbours at edges.
2. Terrain rendering: chunked baked placeholder renderer behind the texture-pack interface.
3. Camera pan and zoom (mouse wheel, drag, pinch) and 4. hex selection and inspection panel.
5. Army markers and selection. 6. Movement and range (4 / 3 / 2 by squad count; tests at 3, 4, 6, 7, 10 squads). 7. Merge and transfer (cap 10).
8. Settlement markers and info. 9. Turn manager (human factions in order, Aswang last). 10. Day/night transition (visual only).
11. Battle integration (squads in, casualties out, terrain passed through, reinforcements). **Before 12: Siege Attack and Siege Defense** (the build spec) so a siege can run.
12. Occupation (3 consecutive turns after the siege, then ownership changes).
13. Buildings and recruitment (structure only). 14. Economy (structure only). 15. Fog of war. 16. Diplomacy and the Aswang AI (only what the spec defines).

## 6. Texture-pack interface for the map-art chat
`public/art/map/terrain/<terrain>.webp` (seamless tile variants), `transitions/<a>-<b>.webp` (edge blends), `settlements/<tier>.webp` (+ `fort`), `markers/army-<faction>.webp`, `banners/<faction>.webp`, `fog.webp`, plus a day and a night grade. Hex size and chunk size are in `src/data/map.json` (to be created in step 2). Until delivered, the placeholder renderer fills the same keys.

## 7. Questions for the director before step 1
1. Squad = one unit type with 1 to roster-number soldiers (row 7)?
2. World size for step 1 (proposed 80 x 60 hexes; the spec said about 30 for the full campaign, so this is a big jump) and one human faction to start, or several?
3. Rulings on conflict rows 1 to 6 (proposals are in the table).
4. Starting position: how many armies and squads does the player begin with, and which settlement tier?
5. Confirm the siege battles are built before the capture step (row 6).

## 8. Director's answers (approved)
1. Squad = one unit type with 1 up to its roster number of soldiers: yes.
2. World: 30 x 30 hexes; acts and stories later.
3. Conflict rulings 1 to 6 (and 8): approved for now; each will get its own system later.
4. Start: 1 army of 3 Infantry squads in a Small Village.
5. Siege battles before capture: yes.

## 9. Progress
- Steps 1 to 4 (hex grid and world, terrain rendering, camera pan and zoom, hex selection and inspection): built, tested (`world.test.ts`), in the smoke test.
- Steps 5 to 8 are built (see section 10). Next: 9 turn manager, 10 day/night, then 11 battle integration (with the siege battles first).

## 10. Status after BV-52 (approved design vs implemented vs future)
**Approved design rules** (DECISIONS BV-47, BV-52): armies of up to 10 squads; movement 4 / 3 / 2 hexes by squad count with no terrain cost; same-hex, same-faction merging and transfers; every other faction is an enemy until diplomacy exists; merging never restores movement; the last squad may be transferred; human factions take daytime turns, the Aswang always act last at night, the next human turn restores daytime.
**Implemented:** world and camera (steps 1 to 4); armies, squads, markers, selection, range, movement, per-faction movement refresh, merge, transfer, army panel and save v3 (steps 5 to 7); settlement markers and names (step 8); the settlement building system.
**Implemented since:** the turn manager with faction order, the Aswang last, and the visual day/night cycle (steps 9 and 10, DECISIONS BV-58).
**Not implemented (future):** battle integration and encounters (11), occupation (12), recruitment into armies, economy upkeep (14), fog (15), diplomacy and AI (16). AI behaviour for any faction is a no-op until designed.
**Known limitations:** no battles or encounters, no casualties, no recruitment into armies, several armies on one hex are drawn side by side with small markers.
