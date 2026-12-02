# TASK: Gates of Biringan — Civilization-Style Campaign Overworld

We are redesigning the campaign map of Gates of Biringan.

The current campaign map is not the intended direction. We want to replace the small, disconnected hex-location map with a proper **Civilization-style hex-based strategic overworld**.

The game must have two distinct gameplay layers:

1. **Campaign Overworld:** Turn-based strategic gameplay where players explore, move armies, manage settlements, develop their economy and conquer territories.
2. **Battle System:** Our existing Stick War-inspired side-view real-time combat system, triggered when opposing armies engage.

The campaign overworld must integrate with the existing battle system, not replace it.

Repository:
https://github.com/altasme/Gates-of-biringan

Technology:
- Phaser 4
- TypeScript
- Vite
- Capacitor for Android

## PHASE 1 — INSPECT BEFORE IMPLEMENTING

Before modifying anything:

1. Inspect the entire existing project structure.
2. Identify the current campaign map implementation.
3. Identify existing hex/grid logic, if any.
4. Inspect army, squad, faction, settlement, terrain, economy and campaign-turn data structures.
5. Inspect how campaign battles are currently initialized.
6. Identify how battle results and casualties are returned to the campaign.
7. Identify existing UI components that can be reused.
8. Identify existing save/load functionality.

Then provide:

- Current architecture assessment.
- Existing systems that can be reused.
- Systems that need modification.
- Systems that need to be created.
- Potential compatibility issues.
- Proposed implementation plan.

**Do not start a major implementation or rewrite before presenting this assessment and plan.**

Do not replace existing working systems unnecessarily.

## PHASE 2 — CAMPAIGN OVERWORLD DESIGN

### A. Hex-based world

Create a continuous, explorable Civilization-style hex world.

Requirements:

- Large world extending beyond the visible screen.
- Individual hex cells with six adjacent neighbors.
- Terrain rendered as a connected landscape.
- Camera panning and zooming.
- Mouse and touchscreen support.
- Hex selection and inspection.
- World map should not be limited to a small collection of predefined locations.
- The hex grid defines movement and adjacency but should not necessarily appear as thick outlines around every tile.
- Support large maps without rendering every visual element unnecessarily.

Each hex must support:

- Hex coordinates.
- Terrain type.
- Elevation.
- Faction ownership.
- Settlement reference.
- Army references.
- Resource deposits.
- Exploration status.
- Visibility status.
- Campaign objective reference, when applicable.

Use a consistent coordinate system and centralized hex-grid calculations.

### B. Terrain categories

Use the existing finalized terrain categories:

1. Plains
2. Forest
3. Mountains / Highlands
4. Hills
5. River / Shallow Water
6. Coast / Shoreline
7. Swamp / Marsh
8. Settlement / Fort

Settlement / Fort is an objective and settlement layer placed on top of underlying terrain, not an ordinary replacement terrain category.

Preserve the existing terrain modifiers already defined in the game.

Do not invent additional campaign movement modifiers yet.

Campaign terrain must be passed into the battle system when an encounter occurs.

### C. Campaign army system

An army consists of squads.

A squad is a group of individual soldiers. The number of soldiers inside a squad does not change how many army slots it occupies.

Maximum army size: 10 squads.

Army movement allowance:

| Number of squads | Movement allowance per turn |
|---|---:|
| 1–3 | 4 hexes |
| 4–6 | 3 hexes |
| 7–10 | 2 hexes |

Rules:

- Movement is between adjacent hexes.
- Army movement allowance is determined by its current squad count.
- Movement refreshes at the beginning of its faction's turn.
- An army cannot exceed 10 squads.
- Armies can merge if their combined squad count does not exceed 10.
- Squads can transfer between armies if the receiving army does not exceed 10 squads.
- Two friendly armies can reinforce each other when a battle occurs in the same or adjacent hex.

Do not treat individual soldiers as army slots.

Do not silently add terrain movement costs, supply penalties or other movement modifiers.

### D. Army presentation

Armies must be visible on the overworld.

Display:

- Faction identity.
- Faction banner or marker.
- Squad count.
- Selection state.
- Current position.
- Movement range when selected.

Selecting an army should open an information panel displaying its squad composition and individual soldier counts.

Army markers should be distinguishable by faction.

### E. Settlement system

Settlements exist physically on the overworld.

Settlement progression:

1. Small Village
2. Large Village
3. Town
4. City
5. Capitol

Each settlement requires its own management interface.

Settlement buildings can:

- Unlock recruitable unit types.
- Unlock squad upgrades.
- Provide other settlement improvements.

Squads are recruited from settlements.

Create a separate settlement building system. Do not put settlement construction logic inside the army system.

Settlement ownership and development must persist across campaign turns.

### F. Settlement capture

Settlement capture follows these rules:

1. An army initiates a siege against an enemy settlement.
2. The existing battle system launches the appropriate Siege Attack or Siege Defense.
3. Winning the siege begins the occupation phase.
4. The attacker must maintain control for three consecutive campaign turns.
5. After the third turn, ownership transfers to the attacker.

Winning the siege does not immediately transfer settlement ownership.

The occupation countdown begins AFTER the siege, never during it.

Do not invent additional capture mechanics.

### G. Campaign turn manager

Human factions always take their turns during daytime.

The Aswang faction always takes its turn last.

When the Aswang faction's turn begins:

- Transition the overworld to nighttime.
- Execute Aswang campaign AI actions.
- Resolve its turn.
- Return to daytime when the next human faction's turn begins.

The campaign turn manager must support multiple human factions, with the Aswang faction always last.

The intended sequence:

1. Human faction turn.
2. Other human faction turns.
3. Aswang faction turn.
4. New campaign turn begins.

Do not add gameplay bonuses to nighttime without approval.

### H. Economy system

The campaign has five resources:

- Gold
- Food
- Lumber
- Iron
- Population

Resource uses:

| Resource | Usage |
|---|---|
| Gold | Squad upgrades, recruitment and buildings |
| Food | Army upkeep |
| Lumber | Buildings |
| Iron | Squad upgrades |
| Population | Recruitment |

Create a separate economy system.

Do not invent production rates, recruitment prices, upkeep amounts or resource generation rules.

### I. Diplomacy system

Human factions can access diplomacy.

Create a separate diplomacy system.

Do not invent the available diplomatic actions, costs or faction relationship rules.

Aswang diplomacy behavior is not yet defined.

### J. Fog of war

Implement a foundation supporting:

- Unexplored territory.
- Previously explored territory.
- Currently visible territory.

The architecture should allow army vision and exploration to be added.

Do not invent exact vision ranges or enemy information-retention rules.

## PHASE 3 — OVERWORLD AND BATTLE INTEGRATION

The campaign system must integrate with the existing battle system.

When opposing armies engage:

1. Detect the encounter.
2. Identify participating armies.
3. Capture their actual squad compositions.
4. Identify the encounter hex.
5. Transfer the encounter terrain.
6. Launch the appropriate battle type.
7. Allow eligible friendly reinforcement armies from the same or adjacent hex.
8. Resolve the battle using the existing combat engine.
9. Return battle results to the campaign.
10. Update surviving troops and casualties.
11. Update army positions and campaign state.

Important:

- The campaign is the source of truth for army composition.
- Battle deployment cannot exceed the committed army composition.
- Reinforcement armies must not duplicate soldiers or squads.
- Casualties must be reconciled correctly.
- Do not create a separate battle combat engine.

Preserve existing Field Battle, Siege Attack and Siege Defense rules.

## PHASE 4 — VISUAL DESIGN

The visual direction should be inspired by Civilization-style strategic maps.

The overworld should feature:

- Rich terrain artwork.
- Connected forests, mountains, plains and rivers.
- Distinct settlements and cities.
- Visible faction banners and army markers.
- Natural terrain transitions.
- A continuous world rather than disconnected hex cards.
- Camera panning and zooming.
- Daytime and nighttime lighting.
- Readable interface at desktop and mobile resolutions.

The world should feel like a real Philippine-inspired fantasy continent.

Avoid:
- Small disconnected hex maps.
- Flat colored hex cards as the primary world presentation.
- Excessive text labels covering the terrain.
- Generic placeholder UI as the final presentation.
- Unnecessary interface redesigns unrelated to the overworld.

## PHASE 5 — INTERFACE

The main campaign screen should prioritize the overworld.

Suggested layout:

TOP BAR:
- Campaign turn.
- Active faction.
- Gold.
- Food.
- Lumber.
- Iron.
- Population.

MAIN AREA:
- Large interactive hex world.
- Army markers.
- Settlements.
- Faction territories.
- Fog of war.

SELECTED OBJECT PANEL:
- Selected army or settlement information.
- Relevant actions.

CAMPAIGN CONTROLS:
- Army management.
- Settlement management.
- Recruitment.
- Diplomacy.
- End Turn.

Keep the interface responsive for Android.

Do not force every management panel to remain visible simultaneously.

## PHASE 6 — IMPLEMENTATION AND TESTING

Implement incrementally.

Recommended order:

1. Hex grid and world generation.
2. Terrain rendering.
3. Camera pan and zoom.
4. Hex selection and inspection.
5. Army markers and army selection.
6. Army movement and movement range.
7. Army merge and squad transfer.
8. Settlement markers and settlement information.
9. Campaign turn manager.
10. Day/night transition.
11. Battle integration.
12. Settlement occupation.
13. Settlement buildings and recruitment.
14. Economy.
15. Fog of war.
16. Diplomacy and AI.

Do not attempt to build every system simultaneously.

### Testing requirements

Test:

- Hex adjacency and coordinate conversion.
- Movement allowance at 3, 4, 6, 7 and 10 squads.
- Army capacity enforcement.
- Army merge and transfer.
- Reinforcement from adjacent hexes.
- Turn sequence and Aswang last.
- Day/night transitions.
- Settlement occupation countdown.
- Settlement ownership transfer.
- Battle initialization from the campaign.
- Campaign casualty reconciliation.
- Save/load compatibility.
- Desktop and Android responsiveness.

Run the existing test suite, TypeScript checks and production build.

## FINAL INSTRUCTIONS

- Inspect the repository before making architectural decisions.
- Reuse existing systems wherever possible.
- Keep campaign systems modular.
- Keep Phaser presentation separate from core campaign rules where practical.
- Use centralized, data-driven configurations.
- Avoid hardcoding faction-specific logic throughout the codebase.
- Do not invent unapproved gameplay mechanics or balancing values.
- Do not break the existing battle system.
- Do not silently change previously approved game rules.

After each implementation phase, report:

1. What was implemented.
2. Files created.
3. Files modified.
4. Tests performed and results.
5. Build status.
6. Known issues.
7. Remaining work.

**Start with repository inspection and an implementation plan. Do not begin the full implementation until I review the plan.**