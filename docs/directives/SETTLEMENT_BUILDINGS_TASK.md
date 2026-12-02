# IMPLEMENTATION TASK: Settlement Building System
## Gates of Biringan

I have provided the current project repository. Implement the Settlement Building System within the existing architecture.

### FIRST: Understand the existing project

Before coding, inspect:

- `docs/SPEC.md`
- `docs/DECISIONS.md`
- `docs/CAMPAIGN_REDESIGN_PLAN.md`
- `docs/BACKLOG.md`
- `src/sim/campaign/`
- `src/scenes/CampaignScene.ts`
- `src/scenes/WorldScene.ts`
- `src/data/`
- `src/platform/SaveManager.ts`

Important: The project contains an older 12-hex CampaignSim prototype and a newer seeded overworld implementation in `src/sim/campaign/world.ts`.

Identify which campaign architecture is currently authoritative. Build settlements into the correct system. Do not extend an obsolete prototype simply because it already contains a settlement string.

Do not start implementing until you have presented a concise architecture assessment and implementation plan.

### OBJECTIVE

Create a functional settlement management system where the player can select a settlement, inspect its buildings, construct new buildings, upgrade existing buildings, and understand exactly what each building provides.

Keep this task limited to:

1. Settlement tiers.
2. Building slots.
3. Building catalog.
4. Building construction.
5. Building upgrades.
6. Building prerequisites.
7. Building benefits and effects.
8. Construction queues and campaign-turn progression.
9. Settlement building management UI.
10. Save/load persistence.

Do not implement governance, diplomacy, loyalty, rebellion, trade diplomacy or the wider settlement simulation in this task.

### 1. Settlement tiers

Implement:

- Small Village
- Large Village
- Town
- City
- Capitol

Each tier has configurable building slots.

Higher tiers unlock additional slots and higher-tier building options.

Settlement tier upgrades require configurable population, resource and infrastructure requirements.

### 2. Building categories

Use these six categories:

- Military
- Training
- Economy
- Agriculture
- Infrastructure
- Defense

### 3. Initial building catalog

**Military**
- Barracks — unlocks Infantry recruitment.
- Archery Range — unlocks Archer recruitment.
- Armory — unlocks advanced military equipment or specialized recruitment.

**Training**
- Training Grounds — unlocks basic squad upgrades.
- Warrior Academy — unlocks advanced squad upgrades.

**Economy**
- Gold Mine — produces Gold.
- Iron Mine — produces Iron.
- Lumber Mill — produces Lumber.
- Marketplace — improves resource trading and transfers.

**Agriculture**
- Farm — produces Food.
- Granary — increases local Food storage.
- Housing — increases population capacity and supports population growth.

**Infrastructure**
- Warehouse — increases local Gold, Lumber and Iron storage.
- Treasury — increases faction-wide resource storage capacity. The main Treasury belongs in the Capitol.
- Transport Hub — improves transportation speed and capacity.
- Administrative Hall — supports settlement development and administration.

**Defense**
- Palisade — provides basic settlement defense.
- Fortifications — strengthens settlement walls and siege defense.
- Watchtower — improves surveillance and warning of approaching enemy armies.
- Garrison — supports stationed troops and settlement security.

Keep the catalog data-driven.

### 4. Building information

Every building must have a clear definition containing:

- Building ID.
- Display name.
- Category.
- Description.
- Minimum settlement tier.
- Construction resource costs.
- Construction duration.
- Prerequisites.
- Maximum upgrade level.
- Level-specific benefits.
- Faction-specific display name and visual identity where applicable.

Most importantly, the player must be able to see exactly what a building provides before constructing or upgrading it.

### 5. Building upgrades

Each building has three levels.

- Level 1: Basic functionality.
- Level 2: Improved functionality.
- Level 3: Maximum functionality.

Upgrades improve the existing building's function.

Examples:
- Gold Mine: increased Gold production.
- Farm: increased Food production.
- Warehouse: increased storage capacity.
- Barracks: increased Infantry recruitment capacity.
- Fortifications: improved settlement defense.

Keep numerical values configurable. Do not invent permanent balancing values where the project has no approved values.

### 6. Construction and prerequisites

Implement:

- Fixed building slots.
- Construction resource costs.
- Campaign-turn construction durations.
- Tier-based simultaneous construction capacity.
- Construction queues.
- Queue reordering and cancellation.
- Pause and resume.
- Progress retention.
- Building demolition and replacement.
- Prerequisite validation.

When a prerequisite building is demolished, dependent buildings remain but become inactive. Their benefits and unlock functions are suspended until the prerequisite is restored.

Construction is interrupted by siege or capture, not merely by an approaching enemy army.

### 7. Building benefits

Building effects must be real gameplay effects, not descriptions only.

Examples:

- Production buildings add resources during campaign-turn progression.
- Storage buildings increase resource capacity.
- Recruitment buildings unlock eligible unit classes.
- Training buildings unlock eligible squad upgrades.
- Housing affects population capacity.
- Defense buildings affect settlement defense calculations.
- Infrastructure buildings provide their configured transportation or development effects.

Connect to existing campaign systems where they already exist.

Do not create duplicate economy, resource or campaign turn managers.

### 8. Settlement management UI

When the player selects a settlement, provide a building management interface.

The player must be able to:

- View settlement name and tier.
- View building slots.
- View constructed buildings.
- Inspect each building.
- See its current level.
- See what it currently provides.
- See what the next upgrade provides.
- See construction costs.
- See construction duration.
- See missing prerequisites.
- Construct buildings.
- Upgrade buildings.
- Demolish buildings.
- View construction progress.
- Manage construction queues.

The interface should fit the existing mobile-first, landscape campaign presentation.

Use the existing art direction. Do not redesign the entire campaign map.

### 9. Faction building identity

All four human factions share building functionality:

- Tagalog Rajahnate.
- Visayan Pintados.
- Moro Sultanate.
- Cordillera Highland Alliance.

Building names, architecture and artwork can vary by faction.

Gameplay definitions and calculations remain shared.

Aswang do not use this human settlement building system.

### 10. Persistence

Settlement building state must survive saving and loading.

Persist:

- Settlement tier.
- Building slots.
- Constructed buildings.
- Building upgrade levels.
- Active/inactive status.
- Construction projects.
- Construction progress.
- Construction queue.
- Relevant resource state.

Respect the existing save envelope and migration strategy. Do not break existing campaign saves.

### 11. Tests

Add tests covering:

- Settlement tier requirements.
- Building slot limits.
- Building construction.
- Resource costs.
- Building upgrades.
- Building prerequisites.
- Dependent building deactivation/reactivation.
- Construction queues.
- Campaign-turn progression.
- Building production and effects.
- Save/load persistence.

Run the project's existing check commands and report results.

### IMPLEMENTATION WORKFLOW

**Phase 1 — Repository audit**
Identify the authoritative campaign architecture and existing integration points.

**Phase 2 — Building data**
Create settlement tiers, building catalog, upgrade definitions, costs and benefits.

**Phase 3 — Building simulation**
Implement construction, upgrades, prerequisites, building effects and turn progression.

**Phase 4 — Integration**
Connect the building system to the authoritative campaign, resources and save/load systems.

**Phase 5 — UI**
Implement settlement selection and building management.

**Phase 6 — Verification**
Run typecheck, lint, tests, data validation and production build.

### FINAL RESTRICTIONS

- Do not rewrite the campaign overworld.
- Do not build on an obsolete campaign prototype.
- Do not duplicate existing systems.
- Do not add unapproved gameplay mechanics.
- Do not invent arbitrary numerical balancing values.
- Do not implement unrelated settlement systems.
- Do not use nonfunctional placeholder interactions.
- Preserve existing game functionality.

The deliverable is a working settlement building system integrated into the actual Gates of Biringan project.