<!-- Source: director's upload final_bs.html (Battle System v4.0, FINAL BASELINE), converted to text unchanged. Supersedes v3.1, v3.4 and v3.5. -->

GATES OF BIRINGAN

FINAL BATTLE SYSTEM BUILD SPECIFICATION

Version 4.0 — Stick War-Style Battle System

Status: FINAL BASELINE
Supersedes: All previous Battle Prototype specifications
Engine: Phaser 4
Language: TypeScript
Bundler: Vite
Platform: Mobile-first Android via Capacitor
Development: GitHub + Claude Code
Battle Concept: Stick War-style army combat
View: 2D side-view horizontal battlefield

---

1. OBJECTIVE

Implement the final battle-system direction for Gates of Biringan using the classic Stick War-style battle concept.

The system must retain the simplicity of deploying an army, commanding its movement, and fighting an opposing army across a side-view battlefield.

The existing battle test screenshot is the foundation for the interface.

The goal is to refine and implement the test—not replace it with a different battle system.

---

2. FINAL BATTLE VIEW

2.1 Camera Perspective

The battle uses a 2D side-view battlefield.

The player views the battlefield from the side, with both armies positioned along the horizontal ground plane.

This is not:

- Top-down.
- Isometric.
- Vertical top-versus-bottom combat.
- A free-roaming two-axis RTS.

2.2 Battlefield Orientation

- Player army spawns on the LEFT.
- Enemy army spawns on the RIGHT.
- Player units advance toward the RIGHT.
- Enemy units advance toward the LEFT.
- Both armies face their opposing side.

PLAYER SIDE                                      ENEMY SIDE

🛡️ 🛡️ 🛡️ 🛡️  → → → → ⚔️ ← ← ← ← 👹 👹 👹 👹

LEFT                                                RIGHT

The horizontal battlefield orientation is locked.

---

3. BATTLE SYSTEM CONCEPT

Use the classic Stick War-style battle system and gameplay concept.

The player:

1. Maintains an army.
2. Deploys available units onto the battlefield.
3. Manages the deployment Command resource.
4. Manages the soldier field limit.
5. Issues army orders.
6. Advances toward the enemy.
7. Engages in battle.
8. Wins or loses through the battle's established combat objectives.

Units must operate using the original Stick War-style combat concept rather than the previously proposed crowd-simulation combat redesign.

---

4. UNIT MOVEMENT AND COMBAT

4.1 Core Behavior

Units follow the classic Stick War-style battlefield combat concept.

- Units spawn on their respective sides.
- Units move toward their opposing side when ordered to advance.
- Units engage enemy units when they reach combat.
- Soldiers participate in combat according to their unit type.
- Combat can involve multiple soldiers engaging simultaneously.
- The battlefield visually represents the progression of the battle.

4.2 Combat Formation Behavior

Retain the original Stick War-style combat behavior and concept.

Do not introduce the previously proposed fluid crowd-combat redesign.

Do not add new combat movement behaviors that change the underlying concept.

The implementation should follow the classic Stick War-style approach, including its army progression and engagement concept, rather than creating a new battle model.

4.3 Explicitly Discarded Combat Experiments

The following previous proposals are discarded:

- Crowd-based frontline simulation.
- Soldiers deliberately surrounding targets.
- Gap-seeking crowd behavior.
- Crowd pushing mechanics.
- New overlapping melee simulation as a defining system.
- Loose formation combat redesign.
- Custom frontline physics.
- Free-roaming RTS maneuvering.
- Unapproved flanking mechanics.

These must not be implemented.

---

5. BATTLE SCREEN STRUCTURE

The battle screen is composed of three main areas:

1. Top battle HUD.
2. Central battlefield.
3. Bottom deployment and tactical controls.

Retain the layout established in the existing test screenshot.

┌───────────────────────────────────────────────────────────┐
│ BACK │ Soldiers on field 47/60     COMMAND 10/10       │
├───────────────────────────────────────────────────────────┤
│                                                           │
│                                                           │
│                   BATTLEFIELD                              │
│                                                           │
│ PLAYER UNITS                                ENEMY UNITS   │
│                                                           │
│  🟢 🟢 🟢 🟢  → → →      ← ← ←  🔴 🔴 🔴 🔴         │
│                                                           │
│                                                           │
├───────────────────────────────────────────────────────────┤
│ BATAK │ TIGBANG │ TIGPANA │ TAMINGAN │ BABAYLAN          │
│  x1   │   x0    │   x1    │    x1    │   x1             │
│   1   │    1    │    1    │    3    │    2              │
├───────────────────────────────────────────────────────────┤
│ [DEBUG]                         [HOLD] [ADVANCE] [RETREAT] │
└───────────────────────────────────────────────────────────┘

The exact layout must adapt to the device screen while preserving this hierarchy.

---

6. TOP HUD

6.1 Back Button

Display:

BACK

Requirements:

- Return to the previous screen or designated battle test screen.
- Touch-friendly.
- Compact.
- Must not unnecessarily reduce battlefield space.

---

6.2 Soldier Counter

Display:

Soldiers on field CURRENT/MAX

Example:

Soldiers on field 47/60

Behavior:

- CURRENT tracks living soldiers currently on the battlefield.
- MAX tracks the configured field limit.
- Successful deployment increases CURRENT.
- Soldier deaths reduce CURRENT.
- Soldier removal reduces CURRENT.
- CURRENT cannot exceed MAX.

The field limit must be configurable.

Prototype test value:

60 soldiers

This is a configurable prototype value, not final game balance.

---

6.3 Command Resource

Display:

COMMAND CURRENT/MAX

Prototype screenshot value:

10/10

Requirements:

- Display current Command.
- Display maximum Command.
- Include a visual resource bar.
- Update when Command is spent.
- Prevent spending more than available.
- Resource values must be configurable.

Command regeneration must follow the established project decision if one exists.

Do not invent or silently introduce a regeneration rate.

---

7. BATTLEFIELD

7.1 Battlefield Area

The battlefield occupies the central majority of the screen.

Prioritize visible gameplay over excessive HUD space.

Requirements:

- Side-view perspective.
- Horizontal battlefield.
- Player side on the left.
- Enemy side on the right.
- Ground plane.
- Visible soldiers.
- Visible regiment identity.
- Clear distinction between friendly and enemy units.
- Battlefield movement remains within bounds.

7.2 Environment

The battlefield may contain:

- Ground details.
- Terrain visuals.
- Environmental objects.
- Structures.
- Background elements.

For the initial battle prototype, environmental art must remain simple and must not interfere with unit readability.

Terrain gameplay effects are not part of this build unless already implemented and approved.

7.3 Battlefield Camera

The battlefield camera must maintain the side-view presentation.

Do not rotate the camera.

Do not change the orientation to vertical progression.

Do not implement an isometric camera.

Any camera scaling or scrolling must preserve the left-versus-right battlefield orientation.

---

8. REGIMENTS AND UNITS

The player's campaign army consists of regiments.

Regiments are deployed onto the battlefield through the deployment controls.

The battle system must support:

- Multiple unit types.
- Multiple regiments.
- Regiment availability.
- Soldier counts.
- Unit identity.
- Faction identity.
- Deployment cost.
- Regiment state.
- Casualties.

The exact regiment composition must be data-driven.

---

9. UNIT DEPLOYMENT PANEL

The deployment panel remains at the BOTTOM of the battle screen.

Each available unit has its own deployment button.

The existing test uses the following unit examples:

Unit| Quantity| Command Cost
Batukan| 1| 1
Tigbangkaw| 0| 1
Tigpana| 1| 1
Tamingan| 1| 3
Babaylan| 1| 2

These are test values and must remain configurable.

---

9.1 Deployment Button Contents

Each button should display:

- Unit name.
- Available quantity.
- Command cost.

Example:

┌──────────────────┐
│     BATAKAN     │
│                 │
│       ×1        │
│                 │
│   COMMAND 1     │
└──────────────────┘

The exact visual styling may be refined without changing the functionality.

---

9.2 Deployment Interaction

When the player taps a deployment button:

1. Check that the battle is in a deployable state.
2. Check unit availability.
3. Check available Command.
4. Check field capacity.
5. Deduct the appropriate Command cost.
6. Consume the available deployment quantity.
7. Spawn the regiment on the player side.
8. Update soldier count.
9. Update Command.
10. Update the deployment button.

If the deployment is invalid, do not deploy the unit.

---

9.3 Deployment Validation

Deployment is blocked when:

- The unit quantity is exhausted.
- Command is insufficient.
- Field capacity would be exceeded.
- Battle state does not permit deployment.

Unavailable buttons must have a clear disabled state.

Do not silently deploy partial regiments unless that behavior already exists and has been approved.

---

10. FIELD LIMIT

Prototype field limit:

60 soldiers

The soldier field limit tracks the living soldiers on the battlefield.

Requirements:

- Deployed soldiers count toward the field limit.
- Dead soldiers no longer count as living field soldiers.
- Deployment cannot exceed the configured limit.
- Field capacity is configurable.
- UI updates immediately.

The initial prototype should block deployment when the full regiment cannot fit.

Partial deployment is not required.

---

11. TACTICAL COMMANDS

Retain the existing tactical command system.

The player has three primary orders:

- HOLD
- ADVANCE
- RETREAT

These buttons remain grouped together and separate from the unit deployment buttons.

---

11.1 HOLD

Sets the player's army order to HOLD.

The army holds its position and follows the established Stick War-style HOLD behavior.

The button must display a selected state when active.

---

11.2 ADVANCE

Sets the player's army order to ADVANCE.

Player units advance toward the enemy.

Movement direction:

LEFT → RIGHT

The button must display a selected state when active.

---

11.3 RETREAT

Sets the player's army order to RETREAT.

Player units follow the established retreat behavior toward the player's side.

Movement direction:

Toward LEFT

The button must display a selected state when active.

Retreat consequences and battle outcome handling should follow established project rules rather than new invented rules.

---

11.4 Order State

type BattleOrder =
  | "hold"
  | "advance"
  | "retreat";

Only one primary army order is selected at a time.

The selected order must be visually clear.

---

12. ENEMY ARMY

Enemy units spawn on the RIGHT side.

Enemy units must:

- Be visually distinguishable from player units.
- Face toward the player side.
- Follow the established enemy battle behavior.
- Use configurable unit definitions.
- Support different supernatural enemy types.

The current prototype enemy example:

Kapre

Do not build a completely new AI or tactical system for this prototype.

Enemy behavior must follow the established Stick War-style battle concept.

---

13. DEBUG CONTROLS

Debug controls from the existing test may be retained during development.

They must not be part of the production player-facing battle UI.

13.1 LOSE 3

Purpose:

Testing casualty updates.

Behavior:

- Remove three living player soldiers when available.
- If fewer than three remain, remove the remaining soldiers.
- Update field counter.
- Update regiment counts.
- Update unit visuals.

This control is debug-only.

---

13.2 RESET

Purpose:

Restore the initial test state.

Reset must restore:

- Soldier count.
- Command.
- Unit availability.
- Player regiment state.
- Enemy state.
- Tactical order.
- Battle state.
- Deployment state.

Reset must reliably return the battle to the same initial test configuration.

---

14. UNIT DATA ARCHITECTURE

Unit definitions must be data-driven.

Each unit definition should support:

- ID.
- Display name.
- Faction.
- Archetype.
- Regiment size.
- Available quantity.
- Command cost.
- Unit visual/sprite reference.
- Color identity.
- Deployment availability.
- Combat attributes required by the established battle implementation.

Do not hardcode unit-specific functionality into deployment buttons.

Example conceptual interface:

interface BattleUnitDefinition {
  id: string;
  name: string;
  faction: string;
  archetype: string;
  regimentSize: number;
  availableQuantity: number;
  commandCost: number;
  visualId: string;
  enabled: boolean;
}

Adapt to the existing project architecture where appropriate.

---

15. BATTLE SIMULATION AND RENDERING

Keep simulation and rendering separated.

Simulation

Responsible for:

- Battle state.
- Regiment state.
- Soldier state.
- Unit movement.
- Battle orders.
- Combat.
- Damage.
- Casualties.
- Enemy state.
- Battle outcome.

Rendering

Responsible for:

- Battlefield.
- Ground and environment.
- Soldiers.
- Regiment visuals.
- Animations.
- Unit labels.
- UI.
- Visual effects.

Rendering must not determine combat outcomes.

Use pure TypeScript simulation logic wherever possible.

The simulation should be testable independently of Phaser rendering.

Use seeded random behavior when random outcomes are required and deterministic testing is needed.

Use the established project timestep and simulation architecture if already implemented.

---

16. BATTLE STATES

The system must support battle states sufficient for the prototype:

- Ready.
- Active.
- Victory.
- Defeat.
- Retreating.
- Resetting.

The battle state must prevent invalid actions.

Examples:

- No deployment after battle termination.
- No tactical order changes after battle termination unless explicitly allowed.
- Reset must restore a valid Ready state.
- Victory and defeat must be testable.

Do not build unnecessary battle menus or result screens during this prototype.

---

17. FACTION UNIT ROSTER

Use the existing faction roster and names.

TAGALOG RAJAHNATE

Archetype| Unit
Infantry| Kawal
Archer| Arkero
Spearman| Tagasibat
Heavy| Bagani
Support| Salamangkero
Special| TBD

Trait: Royal Command

VISAYAN PINTADOS

Archetype| Unit
Infantry| Batukan
Archer| Tigpana
Spearman| Tigbangkaw
Heavy| Tamingan
Support| Babaylan
Special| TBD

Trait: Blood Momentum

MORO SULTANATE

Archetype| Unit
Infantry| Maisug
Archer| Matudla
Spearman| Magbubudjak
Heavy| Pakil
Support| Awliya
Special| TBD

Trait: Veteran Corps

CORDILLERA HIGHLAND ALLIANCE

Archetype| Unit
Infantry| Bumakal
Archer| Manganup
Spearman| Manubay
Heavy| Maingel
Support| Mumbaki
Special| TBD

Trait: Homeland Advantage

SUPERNATURAL FORCES

Archetype| Unit
Infantry| Balbal
Archer| Pasatsat
Spearman| Tikbalang
Heavy| Kumao
Support| Mambabarang
Special| TBD

Trait/system: Corruption / Frenzy / Monster System

Faction roster names must remain data-driven.

---

18. MOBILE REQUIREMENTS

Target:

- Landscape mobile gameplay.
- Android via Capacitor.
- Touch-based interaction.

Requirements:

- Touch targets approximately 48dp or larger where practical.
- Readable unit buttons.
- Readable counters.
- No overlapping controls.
- No clipped text.
- Battlefield remains visible.
- UI scales appropriately.
- Controls remain usable on different mobile screen dimensions.

The Redmi 14C is a test device, not the minimum device specification.

---

19. VISUAL DESIGN

Preserve the current prototype's visual identity.

Interface

- Dark/navy UI.
- Gold/yellow accents and borders.
- Clear selected states.
- High-contrast text.
- Consistent button sizing.
- Consistent spacing.

Battlefield

- Side-view 2D.
- Horizontal ground.
- Player left.
- Enemy right.
- Units remain visually prominent.
- Environment remains secondary to combat.

Do not redesign the entire interface.

Refinement is allowed for:

- Spacing.
- Readability.
- Contrast.
- Button states.
- HUD height.
- Responsive sizing.
- Regiment visual clarity.

---

20. PERFORMANCE REQUIREMENTS

Target:

- 60 FPS where possible.
- 30 FPS minimum acceptable under heavy prototype conditions, subject to device testing.
- Efficient rendering.
- Avoid unnecessary object allocation during battle updates.
- Avoid expensive repeated layout calculations.
- Maintain separation of simulation and rendering.

Test on actual Android hardware.

---

21. IMPLEMENTATION ORDER

Claude Code must follow this sequence.

STEP 1 — INSPECT THE EXISTING PROJECT

- Inspect the current repository.
- Identify Phaser 4 configuration.
- Identify existing battle scene.
- Identify existing unit systems.
- Identify existing simulation code.
- Identify existing UI components.
- Preserve useful existing code.
- Do not rewrite the entire project unnecessarily.

STEP 2 — RESTORE THE STICK WAR BATTLE FOUNDATION

Confirm and implement:

- 2D side-view.
- Player LEFT.
- Enemy RIGHT.
- Horizontal battlefield.
- Classic Stick War-style battle concept.
- Existing regiment/army deployment concept.

Do not implement experimental combat redesigns.

STEP 3 — BATTLEFIELD VIEW

Implement:

- Ground.
- Battlefield boundaries.
- Player side.
- Enemy side.
- Side-view camera.
- Responsive battlefield area.

STEP 4 — SOLDIER AND REGIMENT RENDERING

Implement the existing combat presentation concept.

Maintain visible soldiers and unit identity.

STEP 5 — TOP HUD

Implement:

- Back.
- Soldier field count.
- Command resource and bar.

STEP 6 — DEPLOYMENT PANEL

Implement:

- Unit buttons.
- Quantity.
- Command cost.
- Disabled state.
- Deployment validation.
- Field limit.

STEP 7 — TACTICAL ORDERS

Implement:

- HOLD.
- ADVANCE.
- RETREAT.

Implement active button states.

STEP 8 — ENEMY

Implement enemy spawning and the current Kapre test enemy.

Use the existing Stick War-style enemy combat foundation.

STEP 9 — DEBUG CONTROLS

Implement:

- Lose 3.
- Reset.

Keep debug controls development-only.

STEP 10 — CONNECT BATTLE SYSTEM

Connect deployment, movement, orders, combat, casualties, and battle states using the existing battle architecture.

Do not replace the combat concept.

STEP 11 — TEST AND VALIDATE

Test all acceptance criteria.

STEP 12 — ANDROID VALIDATION

Verify:

- Landscape layout.
- UI scaling.
- Touch interaction.
- Battlefield visibility.
- Performance.
- Build stability.

---

22. ACCEPTANCE CRITERIA

The final prototype is accepted when:

- [ ] Phaser 4 is used.
- [ ] Landscape battle view.
- [ ] 2D side-view camera.
- [ ] Player LEFT.
- [ ] Enemy RIGHT.
- [ ] Player advances RIGHT.
- [ ] Enemy advances LEFT.
- [ ] Stick War-style battle concept is restored.
- [ ] No experimental crowd-combat redesign.
- [ ] No top-down or isometric view.
- [ ] Battlefield occupies the central screen.
- [ ] Visible soldier units.
- [ ] Regiment/unit identities.
- [ ] Unit deployment works.
- [ ] Command resource works.
- [ ] Soldier field limit works.
- [ ] Deployment quantity works.
- [ ] Deployment costs work.
- [ ] HOLD works.
- [ ] ADVANCE works.
- [ ] RETREAT works.
- [ ] Active command is visible.
- [ ] Enemy units spawn on the right.
- [ ] Kapre test enemy is supported.
- [ ] Debug Lose 3 works.
- [ ] Reset works.
- [ ] UI does not overlap.
- [ ] Mobile touch controls are functional.
- [ ] Simulation/rendering separation is maintained.
- [ ] No critical console errors.
- [ ] Android build runs.

---

23. SCOPE LOCK — DO NOT DEVIATE

Do not introduce:

- Alternative battlefield orientations.
- Top-versus-bottom combat.
- Top-down gameplay.
- Isometric battlefield.
- Free-roaming RTS mechanics.
- Crowd simulation as the core combat model.
- Gap-seeking melee behavior.
- Surrounding/encircling behavior.
- Frontline physics.
- Unapproved flanking mechanics.
- New tactical controls.
- New resource types.
- New monetization systems.
- Unrelated campaign changes.
- Unrequested redesign of the test interface.

When a mechanic is not defined, inspect the existing implementation or ask for clarification.

Do not assume that a new idea is an approved feature.

---

FINAL DESIGN LOCK

VIEW

2D SIDE VIEW — LANDSCAPE

ORIENTATION

PLAYER LEFT — ENEMY RIGHT

BATTLE CONCEPT

CLASSIC STICK WAR-STYLE ARMY BATTLE SYSTEM

GAMEPLAY

DEPLOY UNITS → COMMAND ARMY → ADVANCE → ENGAGE → WIN OR LOSE

CONTROLS

HOLD · ADVANCE · RETREAT

UI

EXISTING TEST LAYOUT — REFINE, DON'T REPLACE

COMBAT DIRECTION

REVERT TO THE ORIGINAL STICK WAR CONCEPT. NO EXPERIMENTAL CROWD-COMBAT REDESIGN.

This specification supersedes all previous battle prototype build specs.

END — FINAL BATTLE SYSTEM SPECIFICATION v4.0

---
**Note (siege battles, BV-62):** Siege Attack (destroy the Portal or breach the Walls), Siege Defense against the Aswang (survive the timer) and against a human army (destroy the committed troops) are built on this field engine. Approved rules: remaining committed troops keep deploying after the Commander dies; an empty attacking army is refused; Portal or Wall health zero wins immediately; defeat wins every simultaneous or boundary case; writing survivors and losses back to the campaign army is NOT implemented. Details and numbers (placeholders) are in docs/DECISIONS.md BV-62.

