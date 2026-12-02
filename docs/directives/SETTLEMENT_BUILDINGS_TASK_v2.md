# CLAUDE CODE IMPLEMENTATION TASK
## Gates of Biringan — Settlement Building System

### Objective

Implement the Settlement Building System for **Gates of Biringan**.

The goal is a polished, strategically meaningful settlement management system suitable for a commercially competitive strategy game targeting Google Play and Steam.

This is not just a collection of buildings with buttons. It must have coherent progression, meaningful building choices, understandable resource management, reliable persistence, and a polished player experience.

However, follow the approved scope strictly. Do not invent additional gameplay systems.

---

# 1. FIRST: AUDIT THE EXISTING PROJECT

Before modifying anything, inspect:

- `docs/SPEC.md`
- `docs/DECISIONS.md`
- `docs/CAMPAIGN_REDESIGN_PLAN.md`
- `docs/BACKLOG.md`
- `docs/ART_BIBLE.md`
- `src/sim/campaign/`
- `src/scenes/CampaignScene.ts`
- `src/scenes/WorldScene.ts`
- `src/data/`
- `src/platform/SaveManager.ts`

Inspect the existing campaign implementation and determine which architecture is authoritative.

In particular, distinguish the older campaign prototype from the newer overworld implementation. Do not build the settlement system on obsolete code.

Identify:
1. Existing settlement representation.
2. Existing settlement ownership and faction data.
3. Existing campaign turn progression.
4. Existing resource and population data, if any.
5. Existing save/load architecture.
6. Existing campaign UI components.
7. Existing tests and data validation patterns.

Do not duplicate existing functionality.

### Required first deliverable

Before coding, provide:
- Architecture assessment.
- Existing systems that can be reused.
- Proposed implementation architecture.
- Files to create or modify.
- Data model.
- UI implementation plan.
- Migration and save compatibility considerations.
- Testing plan.
- Any conflicts between existing project documentation and these instructions.

Wait for approval before making architectural changes or implementing the system.

---

# 2. APPROVED SCOPE

Implement only:

1. Settlement tiers.
2. Building categories.
3. Building catalog.
4. Building slots.
5. Building construction.
6. Building upgrades.
7. Building prerequisites.
8. Building effects and benefits.
9. Resource storage and spending.
10. Settlement tier progression.
11. Construction and upgrade queues.
12. Settlement building management UI.
13. Save/load persistence.

Do not implement:
- Settlement governance.
- Diplomacy.
- Loyalty.
- Rebellion.
- Population happiness.
- Food shortage or army attrition.
- Trade route simulation.
- Resource transportation simulation.
- Occupation or settlement resistance simulation.
- Any other unapproved settlement simulation.

---

# 3. SETTLEMENT TIERS

The approved progression is:

1. Small Village
2. Large Village
3. Town
4. City
5. Capitol

Settlement tier upgrades require three types of prerequisites:

- Population requirements.
- Resource requirements.
- Specific completed infrastructure buildings at required upgrade levels.

Infrastructure requirements must reference actual building IDs and required levels.

Do not treat simply owning any Infrastructure-category building as satisfying an infrastructure requirement.

Example of the prerequisite structure:

- Required building: Granary
- Required level: 2
- Required building: Barracks
- Required level: 1

This is illustrative. Do not treat these example requirements as final balance values.

All requirements must be configurable through data.

Higher settlement tiers unlock additional fixed building slots.

Building slots must be visible in the settlement management interface.

---

# 4. BUILDING CATEGORIES

Implement six categories:

1. Military
2. Training
3. Economy
4. Agriculture
5. Infrastructure
6. Defense

Buildings are shared functionally across the four human factions.

Each faction may have different:
- Building names.
- Architecture.
- Artwork.
- Visual identity.

Do not create separate mechanical building systems for every faction.

**Aswang settlements are excluded.** They do not use this human settlement building system.

---

# 5. BUILDING CATALOG

Implement the following catalog as data-driven definitions.

## Military

| Building | Approved function |
|---|---|
| Barracks | Unlocks Infantry recruitment |
| Archery Range | Unlocks Archer recruitment |
| Armory | Unlocks Spearman and Heavy recruitment at different levels; equipment effects are pending |

### Unit unlock requirements

| Building | Level | Unit class |
|---|---:|---|
| Barracks | 1 | Infantry |
| Archery Range | 1 | Archer |
| Armory | 1 | Spearman |
| Armory | 2 | Heavy |
| Warrior Academy | 1 | Support |

Building unlocks must resolve to the appropriate faction-specific unit.

For example, Barracks unlocks the Infantry unit of the settlement's faction.

Do not invent additional unit classes or recruitment unlocks.

## Training

| Building | Approved function |
|---|---|
| Training Grounds | Basic squad upgrades and training capability |
| Warrior Academy | Support recruitment unlock and advanced squad upgrade capability |

The exact squad upgrade catalog must reuse existing approved unit and upgrade systems where available.

Do not invent upgrade statistics or bonuses.

## Economy

| Building | Approved function |
|---|---|
| Gold Mine | Produces Gold |
| Iron Mine | Produces Iron |
| Lumber Mill | Produces Lumber |
| Marketplace | Resource trading — pending system implementation |

Production must be configurable.

## Agriculture

| Building | Approved function |
|---|---|
| Farm | Produces Food |
| Granary | Increases local Food storage capacity |
| Housing | Population capacity and growth — population growth is pending system implementation |

Do not invent a population growth mechanic.

## Infrastructure

| Building | Approved function |
|---|---|
| Warehouse | Increases local Gold, Lumber and Iron storage capacity |
| Treasury | Provides faction-wide storage capacity; Capitol-only |
| Transport Hub | Transport speed and trade-route capacity — pending system implementation |
| Administrative Hall | Population administration and settlement development — pending system implementation |

## Defense

| Building | Approved function |
|---|---|
| Palisade | Basic settlement defense |
| Fortifications | Stronger settlement defense |
| Watchtower | Early warning of approaching armies — pending system implementation |
| Garrison | Stationed-unit support and settlement security — pending system implementation |

---

# 6. BUILDING EFFECT STATUS

Some intended building effects do not yet have an implemented gameplay system.

Do not invent those systems.

Every building effect must have an implementation status, such as:

- Active
- Pending System Implementation

Pending effects must appear honestly in the building interface.

Suggested player-facing wording:

"This effect will become available when the corresponding game system is implemented."

Examples:

- Transport Hub: Pending.
- Watchtower: Pending.
- Garrison: Pending.
- Marketplace trading: Pending.
- Armory equipment benefits: Pending.
- Administrative Hall benefits: Pending.
- Housing population growth: Pending.

A pending effect must not:
- Modify gameplay.
- Generate resources.
- Apply hidden bonuses.
- Unlock nonexistent functionality.
- Be presented as an active benefit.

Important: Armory's approved Spearman and Heavy unlocks must work even though its separate equipment effects are pending.

Similarly, Warrior Academy's Support unlock must work.

---

# 7. RESOURCE STORAGE AND FACTION STOCK

The campaign uses five resources:

- Gold
- Food
- Lumber
- Iron
- Population

Population is tracked separately and is not stored like the four economic resources.

## Local settlement inventories

Each settlement maintains its own inventory.

| Resource | Storage building |
|---|---|
| Gold | Warehouse |
| Lumber | Warehouse |
| Iron | Warehouse |
| Food | Granary |

Local inventories must respect their respective storage capacities.

Production is credited to the settlement that produces the resource.

Resources cannot exceed local storage capacity.

## Faction stock

Faction stock is calculated as the aggregate of the faction's settlement inventories.

The faction must be able to spend resources from multiple settlements through a centralized spending system.

Spending must:
- Verify sufficient faction-wide available resources.
- Deduct from actual settlement inventories.
- Never create negative inventories.
- Update faction stock immediately.
- Work consistently for construction, upgrades and other approved spending.

Use a deterministic resource deduction rule. Propose the rule during the architecture review and make it consistent throughout the game.

## Treasury

Treasury rules:

1. Treasury can only be constructed in a Capitol.
2. A faction can have only one active Treasury.
3. Without an active Treasury, faction storage capacity is the sum of local storage capacities.
4. With an active Treasury, the Treasury establishes the faction-wide storage ceiling.
5. Treasury does not create a separate resource inventory.
6. Local storage limits remain applicable.

Do not add Treasury capacity on top of local capacity.

Implement a clear capacity calculation so the faction cannot exceed its applicable storage ceiling.

Do not silently discard existing resources if storage capacity decreases. Define a safe, explicit overflow policy and present it for approval before implementation.

---

# 8. BUILDING CONSTRUCTION AND UPGRADES

Buildings occupy settlement slots.

Rules:

- Each building consumes one building slot.
- Building upgrades do not consume additional slots.
- Buildings have three upgrade levels.
- Players can demolish and replace buildings.
- Buildings can have settlement-tier prerequisites.
- Buildings can require other buildings.
- Buildings can require other buildings at specific upgrade levels.
- Buildings can require resources.

Construction and upgrades take campaign turns.

Construction and upgrade projects share tier-based construction capacity.

Support:
- Active projects.
- Construction queues.
- Automatic queue progression when capacity becomes available.
- Queue reordering.
- Project cancellation.
- Construction pause and resume.

Paused projects retain progress and continue occupying their construction slot.

Enemy proximity does not interrupt construction.

Construction is interrupted only when the settlement is under siege or captured.

When interrupted:
- Preserve project progress.
- Do not automatically restart.
- Allow resumption after the siege is resolved or the settlement is recaptured.

Do not invent construction durations, project limits, refunds or resource costs. Use configurable data and identify missing balancing values.

### Demolition and prerequisites

Demolition is allowed even when another building depends on the building being demolished.

If a prerequisite building is demolished:
- Dependent buildings remain.
- Their dependent effects become inactive.
- Production and unlock functions requiring the missing prerequisite are suspended.
- Restoring the required building and level reactivates them when all requirements are satisfied.

Do not automatically demolish dependent buildings.

---

# 9. CAPTURED SETTLEMENTS

Respect the existing campaign capture and siege architecture.

Approved capture-related behavior:

- Completed buildings may suffer partial damage.
- Building upgrade levels may be damaged or downgraded.
- Active construction loses some progress.
- Queued projects remain queued, subject to ownership.
- Building slots remain.
- Settlement tier does not automatically downgrade.

Exact damage, progress loss, repair costs and other numerical effects are not approved.

Do not invent these values. Identify them as configuration decisions requiring approval.

Do not implement a new occupation, resistance or loyalty system.

---

# 10. BUILDING MANAGEMENT UI

Create a polished settlement management interface consistent with the Gates of Biringan art direction.

The interface should show:

### Settlement overview
- Settlement name.
- Faction ownership.
- Settlement tier.
- Population, if available.
- Available building slots.
- Resource stock and storage capacity.

### Building catalog
- Building name.
- Category.
- Description.
- Current level.
- Intended benefits.
- Active or pending effect status.
- Construction cost.
- Prerequisites.
- Whether construction is currently available.

### Building details
- Current building level.
- Next upgrade level.
- Upgrade benefits.
- Upgrade cost.
- Required prerequisites.
- Construction progress.
- Pause/resume controls.
- Demolition option.

### Construction management
- Active construction projects.
- Upgrade projects.
- Available construction capacity.
- Queued projects.
- Queue reordering.
- Cancellation.

### Tier progression
Display:
- Next settlement tier.
- Population requirements.
- Resource requirements.
- Required buildings and levels.
- Clear indication of fulfilled and missing requirements.

The player should immediately understand why a building cannot be constructed, upgraded or unlocked.

Do not overcrowd the campaign overworld. Integrate the management interface into the existing settlement selection flow.

---

# 11. TECHNICAL REQUIREMENTS

Follow the existing project's architecture and coding conventions.

Requirements:

- Phaser 4 and TypeScript compatibility.
- Data-driven building definitions.
- Centralized building-effect calculations.
- Centralized prerequisite validation.
- Centralized resource spending.
- Campaign-turn-based construction progression.
- Persistent settlement building state.
- Save/load compatibility.
- Deterministic calculations.
- No duplicated faction-specific building mechanics.
- No unnecessary campaign architecture rewrites.

Keep simulation logic separate from Phaser presentation wherever the existing architecture allows.

Use the existing SaveManager and data validation patterns.

Do not create a second independent settlement or economy implementation.

---

# 12. TESTING REQUIREMENTS

Add tests covering:

### Building rules
- Construction requirements.
- Slot availability.
- Building upgrades.
- Maximum building level.
- Prerequisite validation.
- Missing prerequisite behavior.
- Reactivation after restoring prerequisites.
- Demolition.

### Recruitment
- Barracks unlocks Infantry.
- Archery Range unlocks Archer.
- Armory Level 1 unlocks Spearman.
- Armory Level 2 unlocks Heavy.
- Warrior Academy unlocks Support.
- Faction-specific unit mapping.
- Pending effects do not interfere with active recruitment unlocks.

### Resources
- Local production.
- Warehouse capacity.
- Granary capacity.
- Faction stock aggregation.
- Cross-settlement spending.
- Treasury restrictions.
- Faction-wide storage ceiling.
- No negative inventory.
- No accidental resource duplication.
- Capacity reduction and overflow handling.

### Construction
- Turn progression.
- Construction capacity.
- Queues.
- Automatic queue progression.
- Pause and resume.
- Cancellation.
- Siege interruption.
- Capture interruption.
- Save/load during active construction.

### Settlement progression
- Tier prerequisites.
- Population requirements.
- Resource requirements.
- Required building levels.
- Slot unlocks.

### Persistence
- Save and reload settlements.
- Save and reload building levels.
- Save and reload inventories.
- Save and reload construction progress and queues.
- Handle existing saves safely.

---

# 13. QUALITY STANDARD

Gates of Biringan is intended to compete at the highest level on Google Play and Steam.

Do not optimize only for getting the feature working.

Prioritize:
- Clear player experience.
- Consistent rules.
- Reliable simulation.
- Readable and polished UI.
- Good performance.
- Maintainable architecture.
- Test coverage.
- Mobile-friendly interaction.
- Expandability without unnecessary complexity.

Do not add features simply to make the system look bigger.

Do not sacrifice correctness for speed.

---

# 14. IMPLEMENTATION WORKFLOW

After the initial architecture review and approval:

Implement in controlled phases:

1. Settlement data model and persistence.
2. Building definitions and catalog.
3. Building slots and prerequisites.
4. Resource inventories, storage and faction spending.
5. Construction and upgrades.
6. Settlement tier progression.
7. Recruitment unlock integration.
8. Building management UI.
9. Tests, validation and balancing configuration.

After each phase:
- Run relevant tests.
- Run TypeScript checks.
- Fix regressions.
- Report files changed.
- Report completed behavior.
- Report remaining issues.

At completion, run the project's full validation workflow, including its available typecheck, lint, data validation, tests and production build.

Also verify the interface at mobile-sized viewports.

### Final report

Provide:
1. What was implemented.
2. Architecture decisions.
3. Files created or modified.
4. Tests executed and results.
5. Build results.
6. Save compatibility status.
7. Features intentionally marked pending.
8. Unresolved decisions requiring my approval.
9. Any known bugs or limitations.

**Do not silently make design or balance decisions that have not been approved.**