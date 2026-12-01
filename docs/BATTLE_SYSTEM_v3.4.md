<!-- Source: director's upload GOB - BS correction.html (Battle System v3.4), converted to text unchanged. v3.4 corrects the orientation of v3.1 and restricts invented mechanics. -->

GATES OF BIRINGAN

Battle System Specification v3.4 — Corrected Battlefield Orientation

Status: Updated
Engine: Phaser 4
Platform: Mobile-first Android
Technology: TypeScript + Phaser 4 + Vite + Capacitor
Reference: Trench Warfare 1917 Remake — battlefield presentation and combat reference only

---

1. Battlefield Orientation — CORRECTED

The battlefield uses a horizontal left-to-right combat axis.

- Player army spawns on the LEFT side.
- Enemy army spawns on the RIGHT side.
- Player forces advance toward the RIGHT.
- Enemy forces advance toward the LEFT.
- Opposing forces meet and form a frontline in the middle or wherever their advance is stopped by combat, terrain, or other established mechanics.

Battlefield Layout

"PLAYER SIDE → → → FRONTLINE ← ← ← ENEMY SIDE"

Player| Battlefield| Enemy
Spawn LEFT| Engagement area| Spawn RIGHT
Advance →| Clash| ← Advance
Player territory| Dynamic frontline| Enemy territory

The battlefield is NOT oriented top-versus-bottom.

---

2. Visual Reference Direction

The reference game establishes the following visual direction:

- Side-oriented battlefield presentation with opposing armies on opposite sides.
- Player units visibly spawn from the left.
- Enemy units occupy the right.
- Soldiers are individually visible on the battlefield.
- Units physically advance toward opposing forces.
- Combat occurs when opposing units encounter each other.
- Multiple soldiers and unit types can coexist on the battlefield.
- Terrain, structures, obstacles, and battlefield objects are visible.
- Combat should remain readable on mobile screens.
- The battlefield should communicate the current frontline visually.

The reference is for presentation and gameplay inspiration only. Do not copy its assets, artwork, interface, or branding.

---

3. Battle Gameplay Presentation

Battles should show the player's deployed regiments physically participating in combat rather than presenting combat solely through abstract numerical calculations.

Player Army

- Player regiments enter from the LEFT side.
- Deployed units visually appear on the battlefield.
- Units advance toward enemy forces.
- Units engage enemies when combat conditions are met.
- Unit types should be visually distinguishable.

Enemy Army

- Enemy forces occupy the RIGHT side.
- Enemy units advance toward player forces.
- Enemy units engage opposing player forces.
- Enemy composition and strength are determined by the battle encounter.

Frontline

The frontline is the area where the two armies engage.

It is not required to remain at a fixed center position. Its position may change as combat and unit movement occur.

---

4. Regiment-Based Army System

Battles use regiments rather than individual soldier recruitment as the primary deployment and command abstraction.

The campaign army consists of persistent regiments. Battle deployment places these regiments onto the battlefield.

Campaign army persistence is intended to connect:

- Recruitment
- Army composition
- Regiment availability
- Battle deployment
- Casualties
- Experience
- Campaign progression

Casualties sustained during battles affect the player's persistent campaign army.

---

5. Unit Archetypes

The core unit archetypes are:

- Infantry
- Archer
- Spearman
- Heavy
- Support
- Faction-specific Special Unit — TBD

Each faction uses its own names, visual identity, and thematic interpretation of these shared archetypes.

---

6. Deployment

Deployment is regiment-based.

The player deploys available campaign regiments into the battle. Deployed regiments spawn on the player's battlefield side — the LEFT.

The enemy army occupies the opposing battlefield side — the RIGHT.

The precise deployment interface, formation controls, spacing, and deployment restrictions remain subject to further design decisions.

---

7. Combat Direction

Combat is presented as opposing forces advancing toward each other across the battlefield.

Player movement direction: Left → Right
Enemy movement direction: Right → Left

Combat should visibly communicate:

- Unit movement
- Engagement
- Attacks
- Damage
- Casualties
- Morale
- Unit state
- Frontline movement

The exact movement, targeting, lane, formation, and tactical control rules must not be assumed from the visual reference alone.

---

8. Battlefield Environment

Battlefields may contain visible environmental elements such as:

- Terrain
- Structures
- Obstacles
- Defensive positions
- Battlefield objects

Their exact gameplay effects are not established by the visual reference and must be separately defined before implementation.

---

9. Faction Units

Tagalog Rajahnate

Archetype| Unit
Infantry| Kawal
Archer| Arkero
Spearman| Tagasibat
Heavy| Bagani
Support| Salamangkero
Special| TBD

Faction trait: Royal Command

Visayan Pintados

Archetype| Unit
Infantry| Batukan
Archer| Tigpana
Spearman| Tigbangkaw
Heavy| Tamingan
Support| Babaylan
Special| TBD

Faction trait: Blood Momentum

Moro Sultanate

Archetype| Unit
Infantry| Maisug
Archer| Matudla
Spearman| Magbubudjak
Heavy| Pakil
Support| Awliya
Special| TBD

Faction trait: Veteran Corps

Cordillera Highland Alliance

Archetype| Unit
Infantry| Bumakal
Archer| Manganup
Spearman| Manubay
Heavy| Maingel
Support| Mumbaki
Special| TBD

Faction trait: Homeland Advantage

Supernatural Forces

Archetype| Unit
Infantry| Balbal
Archer| Pasatsat
Spearman| Tikbalang
Heavy| Kumao
Support| Mambabarang
Special| TBD

Faction mechanics: Corruption / Frenzy / Monster System

---

10. Battle ↔ Campaign Persistence

Battle results feed back into the campaign.

Persistent battle results include:

- Regiment casualties
- Regiment experience
- Commander experience
- Commander wounds or death outcomes
- Army cohesion
- Territory outcome
- Rewards and loot, where applicable

Battles must not exist as isolated encounters disconnected from campaign army persistence.

---

11. Battle Simulation Architecture

Battle simulation logic must remain independent of rendering.

Simulation

- Written in pure TypeScript.
- No Phaser imports inside simulation logic.
- Deterministic simulation supported through seeded RNG.
- Rendering consumes simulation state.
- Simulation remains testable without launching Phaser.

Rendering

- Phaser 4 handles battlefield rendering.
- Rendering must not be responsible for determining battle outcomes.
- Unit visuals reflect simulation state.
- Battle simulation must support mobile performance constraints.

---

12. Mobile Requirements

- Mobile-first battlefield readability.
- Touch-friendly controls.
- Clear unit distinction at phone screen sizes.
- Readable battlefield without requiring excessive zoom.
- Responsive battlefield scaling.
- Performance target of 60 FPS, with 30 FPS minimum acceptable target during heavy combat, subject to testing.

---

13. Confirmed vs. Unconfirmed Design

Confirmed by the reference

- Horizontal battlefield axis.
- Player spawning on the LEFT.
- Enemy spawning on the RIGHT.
- Player advances LEFT → RIGHT.
- Enemy advances RIGHT → LEFT.
- Visible soldiers.
- Physical advance and engagement.
- Terrain and battlefield objects.
- Mobile-readable battlefield presentation.

Not yet established

- Exact regiment size.
- Soldier count per regiment.
- Formation geometry.
- Multiple lanes or unrestricted movement.
- Exact deployment controls.
- Movement speed and distance.
- Target selection rules.
- Melee engagement behavior.
- Archer range and firing behavior.
- Tactical commands.
- Terrain modifiers.
- Flanking mechanics.
- Camera movement and zoom.
- Reinforcement mechanics.
- Detailed victory and defeat conditions.

These items must not be treated as approved merely because they are plausible.

---

14. Implementation Directive

Implement the battlefield foundation with the correct orientation from the beginning:

PLAYER SPAWN LEFT → ENEMY SPAWN RIGHT

Do not build a top-versus-bottom battlefield.

Do not reinterpret the reference into a free-roaming two-axis RTS without explicit approval.

Do not invent tactical mechanics beyond this specification.

Build the battlefield rendering and simulation architecture so additional combat mechanics can be added after the core battlefield orientation and unit presentation are validated.

---

Version 3.4 — Battlefield orientation corrected against the provided reference screenshot.