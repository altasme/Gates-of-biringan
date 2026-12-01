<!-- Source: director's upload GOB - Battle system.html, converted to text unchanged. Phase mapping and decisions: docs/DEVLOG.md Session 4. -->

GATES OF BIRINGAN

Battle System Specification — Version 3.1

Regiment-Based Angled Battlefield

Status: Updated battle-system design
Supersedes: Previous single-lane / horizontal line battle system
Engine: Phaser 3 + TypeScript
Platform: Android-first mobile game
Art Direction: Stick War-inspired stylized 2D soldiers
Battle Type: Real-time regiment-level tactical combat
Core Perspective: Angled top-down / near-isometric 2D battlefield

---

1. DESIGN OBJECTIVE

Redesign the battle system of Gates of Biringan.

The previous design used a traditional horizontal, single-lane battlefield where armies advanced directly toward each other.

The new design uses an angled 2D tactical battlefield. Armies occupy battlefield space, deploy into formations, advance, maneuver, engage opposing formations, and establish an evolving frontline.

The battlefield must feel like armies clashing rather than individual characters running down a lane.

Core design principle

> One deployed unit represents one regiment. A regiment contains multiple individual soldiers arranged in a formation, but the player selects and commands the regiment as a single tactical entity.

The player commands regiments, not individual soldiers.

The system prioritizes tactical positioning and formation warfare while remaining readable and accessible on mobile devices.

---

2. ART DIRECTION

2.1 Soldier art style

Stick War is the inspiration for character readability and production simplicity.

The game must not use realistic character artwork as its primary battle art direction.

Soldiers should be:

- Stylized
- Simple
- Recognizable at small sizes
- Distinct silhouettes
- Easy to animate
- Modular
- Visually readable during large battles

2.2 Character construction

Use modular character sprites or part-based rigs where practical.

Potential components:

- Head
- Body
- Arms
- Legs
- Weapon
- Shield
- Armor
- Headgear
- Faction markings

Characters should be constructed in a manner that allows faction-specific equipment and palette variations without requiring entirely separate animation systems for every unit.

2.3 Faction identity

Faction identity must be communicated through:

- Color palettes
- Silhouette
- Weapons
- Shields
- Armor
- Tattoos
- Headgear
- Formation appearance
- Animation style
- Special effects

2.4 Environmental art

Battlefield environments may use more detail than the soldiers.

Environments may feature:

- Philippine-inspired landscapes
- Tropical vegetation
- Mountain terrain
- Rivers
- Settlements
- Ruins
- Corrupted landscapes
- Night environments
- Atmospheric effects

The soldiers remain simple and readable. The environment provides atmosphere.

---

3. BATTLE CAMERA & VISUAL PERSPECTIVE

3.1 Camera

Use a fixed angled camera looking down at the battlefield.

The visual perspective should resemble a simplified 3/4 top-down or near-isometric battlefield.

This is not true 3D.

Implement using:

- 2D sprites
- 2D terrain artwork
- Angled battlefield projection
- Depth sorting
- Layered scenery
- Shadows
- Particle effects
- Combat effects
- Sprite scaling based on battlefield depth where appropriate

3.2 Perspective requirements

The battlefield must provide:

- Horizontal width for formations and maneuvering
- Depth from foreground to background
- Clear player and enemy deployment areas
- Distinct frontline and rear areas
- Space for flanking
- Obstacles and terrain
- Visual depth without sacrificing readability

The camera does not rotate freely.

The initial version uses a fixed battlefield perspective.

3.3 Viewing requirements

The player must be able to understand most of the battle without constantly panning or zooming.

Optional camera movement or zoom may be implemented if testing demonstrates a need.

The default battlefield must be designed around mobile visibility.

---

4. BATTLEFIELD STRUCTURE

4.1 Battlefield space

Battles take place in a two-dimensional simulation space.

The battlefield contains:

- Width
- Depth
- Player deployment area
- Enemy deployment area
- Engagement space
- Flanking corridors
- Terrain
- Obstacles

The battlefield is not constrained to one horizontal movement lane.

Regiments may move across both horizontal and depth axes, subject to battlefield boundaries, terrain, orders, engagement restrictions, and AI behavior.

4.2 Logical battlefield zones

The battlefield logically supports:

- Player deployment zone
- Player rear area
- Player frontline
- Central engagement area
- Enemy frontline
- Enemy rear area
- Enemy deployment zone

These zones do not need visible boundaries.

They may be dynamically determined based on unit positions and battlefield conditions.

4.3 Battlefield dimensions

The previous fixed single-lane battlefield dimensions are no longer authoritative.

Battlefield dimensions must accommodate:

- Multiple regiments
- Formation width
- Depth positioning
- Flanking movement
- Rear-line ranged units
- Mobile device visibility
- Simultaneous unit limits

The simulation coordinate system must be independent of screen resolution.

Use a virtual battlefield coordinate system mapped to the rendered scene.

---

5. REGIMENT SYSTEM

5.1 Unit definition

Every campaign unit deployed into battle represents one regiment.

Examples:

- Kawal Regiment
- Arkero Regiment
- Tagasibat Regiment
- Bagani Regiment
- Salamangkero Regiment

A regiment consists of multiple individual soldiers.

The regiment is the primary entity for:

- Selection
- Orders
- Deployment
- Targeting
- Morale
- Cohesion
- Movement
- Retreat
- Casualty tracking

Individual soldiers are visual and combat agents within the regiment.

5.2 Regiment data

Every regiment must have:

- Maximum soldier count
- Current soldier count
- Formation layout
- Unit class
- Health
- Damage characteristics
- Defense
- Movement speed
- Attack range
- Attack interval
- Morale
- Cohesion
- Special traits
- Experience
- Status effects

Soldier count affects:

- Visual formation size
- Combat effectiveness
- Damage output where applicable
- Formation integrity

A regiment suffering casualties must visibly become smaller.

5.3 Individual soldiers

Soldiers must be represented visually as separate sprites.

They should support:

- Walking
- Running
- Idle
- Attacking
- Blocking
- Damage reactions
- Death
- Retreating
- Turning toward enemies
- Maintaining formation positions

The player must never need to select individual soldiers.

Individual soldier AI must be simplified and optimized.

---

6. FORMATION SYSTEM

6.1 Default formation

The default formation is a horizontal regiment line.

Soldiers are arranged across the regiment's frontage, with additional ranks behind the first row when necessary.

The regiment moves as a formation across the angled battlefield.

A regiment is not represented by one sprite or a rigid rectangular block. It consists of individual soldiers maintaining relative positions around a regiment anchor.

6.2 Formation positioning

Each regiment has:

- Formation center
- Facing direction
- Frontage
- Depth
- Rank count
- Soldier spacing
- Formation shape
- Formation cohesion

Individual soldier positions are generated relative to the regiment's formation anchor.

6.3 Formation integrity

Soldiers attempt to maintain formation while moving.

Formation integrity may be affected by:

- Regiment movement
- Terrain
- Combat
- Casualties
- Morale
- Enemy pressure
- Special abilities

Formations should visibly become less orderly under heavy pressure or when broken.

Avoid complex individual pathfinding unless necessary.

---

7. CAMPAIGN RECRUITMENT VS. BATTLE DEPLOYMENT

7.1 These are separate systems

Recruitment and battle deployment must never be conflated.

Gold is used to recruit and maintain the campaign army. Command is used exclusively during battles to control deployment tempo.

Command is not used to purchase, recruit, unlock, or permanently acquire soldiers.

7.2 Campaign recruitment

Recruitment takes place through settlements during the campaign.

When a player recruits a unit:

1. The player selects a settlement.
2. The player selects a unit to recruit.
3. The campaign recruitment cost is paid using Gold.
4. The unit enters the recruitment queue, if applicable.
5. Recruitment progresses according to campaign rules.
6. The completed unit joins the appropriate campaign army or settlement garrison.

Recruitment costs, recruitment duration, available units, settlement requirements, and recruitment capacity are campaign data.

Food may be required for army upkeep and sustaining armies, but it is not automatically a recruitment currency unless a specific rule defines otherwise.

7.3 Campaign army persistence

Recruited units become persistent campaign assets.

They:

- Remain in the campaign army after battles
- Can be deployed in subsequent battles
- Gain experience
- Suffer permanent casualties
- May recover through campaign systems
- Consume campaign upkeep where applicable
- Are subject to army capacity and campaign restrictions

Recruitment is permanent acquisition subject to campaign rules.

7.4 Battle deployment

Battle deployment uses Command.

Command controls when and how quickly existing campaign regiments can be deployed onto the battlefield.

It does not purchase the regiment.

The player brings an existing campaign army into battle and deploys its available regiments using Command.

7.5 Command resource

Initial Command defaults:

- Starting Command: 4
- Generation: +1 every 3 seconds
- Maximum: 10

Command values must be data-driven and tunable.

7.6 Deployment costs

Initial deployment costs:

Regiment archetype| Command cost
Infantry| 1
Spearman| 1
Archer| 1
Heavy| 3
Support| 2

Commander deployment is free unless a specific battle rule changes this.

Command costs represent the tactical commitment and deployment tempo of bringing regiments onto the battlefield.

They are not recruitment costs.

7.7 Deployment limitations

Regiments can only be deployed when:

- They exist in the campaign army
- They are eligible for the battle
- Deployment Command is available
- A valid deployment position exists
- Deployment restrictions are satisfied

The regiment cannot be deployed twice.

The player cannot deploy a regiment that does not exist in the campaign army unless a battle-specific mechanic explicitly creates temporary forces.

7.8 Emergency Levy

Emergency Levy remains a special temporary campaign/battle mechanic.

Default proposal retained from the previous specification:

- Available only while defending an owned settlement
- Cost: 40 Gold per militia
- Maximum: 6 militia
- Militia are temporary
- Militia disband after battle

Emergency Levy is distinct from regular recruitment and must not create permanent campaign units.

---

8. BATTLE DEPLOYMENT PHASE

8.1 Deployment phase

Before combat begins, the player deploys eligible regiments within the designated player deployment area.

The enemy deploys within its own deployment area.

Deployment allows tactical decisions regarding:

- Frontline positioning
- Ranged positioning
- Support positioning
- Regiment spacing
- Flank protection
- Terrain advantages

8.2 Deployment restrictions

Regiments may only be deployed in valid positions.

Valid positions must:

- Be within the player's deployment area
- Avoid invalid terrain
- Avoid overlapping other regiments beyond permitted spacing
- Respect battlefield boundaries
- Respect deployment limits

8.3 Deployment interface

Mobile-first deployment:

1. Tap a regiment from the deployment roster.
2. Select a valid battlefield position.
3. Confirm deployment.
4. Repeat for remaining regiments.

Dragging may be supported, but tapping must remain an accessible alternative.

8.4 Command resource

The player begins with the configured starting Command resource.

Command regenerates during battle.

The player must decide which regiments to deploy first and how to build the army's frontline over time.

The battle deployment system must create tactical choices without making players feel that their campaign army has been arbitrarily restricted from fighting.

---

9. BATTLE START & FRONTLINE FORMATION

9.1 Battle start

When battle begins:

1. Both armies enter the battlefield.
2. Regiments are placed into their deployment positions.
3. The player receives initial Command.
4. Combat orders are established.
5. Both sides begin acting according to their orders and AI.
6. Regiments begin maneuvering.
7. The frontline emerges from actual movement and engagements.

The frontline is not a predetermined single horizontal line.

It is an evolving boundary formed by regiment positions and engagements.

9.2 Frontline behavior

When opposing regiments meet:

- They identify appropriate enemy targets.
- They maneuver toward engagement range.
- They engage.
- Nearby regiments may reinforce.
- The frontline may advance or retreat.
- Gaps may appear when regiments are destroyed, routed, or displaced.

9.3 Frontline visualization

The frontline does not need to be explicitly drawn.

It should be understandable through:

- Regiment positions
- Combat animations
- Engagement clusters
- Health and morale states
- Tactical overlays where necessary

---

10. REGIMENT MOVEMENT

10.1 Movement model

Regiments move across the battlefield using two-dimensional positioning.

Movement must account for:

- Horizontal position
- Depth position
- Movement speed
- Formation size
- Terrain
- Obstacles
- Battlefield boundaries
- Enemy positions
- Regiment orders

Movement should look natural within the angled battlefield perspective.

10.2 HOLD

The regiment maintains its assigned position.

It may:

- Defend itself
- Attack enemies within engagement or attack range
- Maintain formation
- Resist being pulled too far from its position

It should not aggressively pursue enemies outside its holding area unless required by class behavior or self-defense.

10.3 ADVANCE

The regiment moves toward the enemy.

It should:

- Move toward opposing forces
- Seek suitable targets
- Engage enemies
- Push the frontline
- Avoid unreasonable movement into obstacles

10.4 RETREAT

The regiment attempts to withdraw toward its designated retreat direction or safe area.

It should:

- Break engagement where possible
- Move toward the retreat zone
- Avoid re-engaging unless unavoidable
- Remain subject to casualties and pursuit

10.5 Position orders

A regiment may be repositioned through player input, subject to battle rules.

Mobile controls:

- Select regiment
- Tap battlefield destination
- Confirm movement order

Movement orders must be intuitive and accessible.

---

11. REGIMENT ENGAGEMENT & CLASHING

11.1 Engagement initiation

Combat occurs when opposing regiments come within appropriate engagement or attack distance.

Different unit classes have different engagement requirements.

- Melee regiments maneuver into close combat.
- Ranged regiments seek firing positions.
- Support regiments seek positions where their abilities can affect allies.

11.2 Melee engagement

When melee regiments engage:

- Regiments become combat-engaged.
- Soldiers move toward appropriate combat positions.
- Soldiers attack enemy soldiers or targets within their combat area.
- Regiment damage is calculated based on combatants.
- Casualties occur.
- Regiment strength updates.
- Formation integrity changes as appropriate.

Combat must not simply be calculated as two invisible health bars reducing while the soldiers are decorative.

Soldiers must visibly participate in combat.

11.3 Regiment clash

The desired visual is a clash of formations.

Soldiers from opposing regiments:

- Move into contact
- Face opposing soldiers
- Attack
- Defend
- React to damage
- Fall or die
- Fill gaps as formation changes

11.4 Frontline pressure

A regiment may push an opposing regiment when it has a battlefield advantage.

Potential factors:

- Relative soldier count
- Health
- Damage
- Morale
- Cohesion
- Unit class
- Terrain
- Commander buffs
- Flanking pressure

A push may cause:

- Enemy displacement
- Formation disruption
- Frontline movement
- Gaps
- Retreat
- Routing

Avoid excessive displacement that makes formations look like they slide unnaturally.

---

12. FLANKING & POSITIONAL COMBAT

12.1 Flanking

The angled battlefield introduces tactical positioning.

A regiment may gain an advantage by attacking an opposing regiment from its side or rear.

Flanking is determined by relative positions and facing.

12.2 Flanking effects

Flanking may affect:

- Damage
- Morale
- Cohesion
- Formation integrity
- Target reacquisition
- Defensive effectiveness

Exact numerical modifiers are balance data, not hard-coded logic.

12.3 Rear attacks

Attacking a regiment's rear should be particularly dangerous.

Rear attacks may:

- Increase damage
- Reduce morale
- Disrupt formation
- Increase likelihood of routing

Effects should be clearly communicated visually and through combat UI.

12.4 Scope control

Do not create a full military simulation.

Positioning should matter without requiring players to manage dozens of individual tactical variables.

---

13. UNIT CLASS BEHAVIOR

All factions use the same five shared combat archetypes.

Faction-specific names, visuals, stats, abilities, and traits are defined through data.

13.1 Infantry

Infantry:

- Forms the main frontline
- Advances toward enemies
- Engages in melee
- Holds territory
- Reinforces frontline gaps
- Protects vulnerable units

13.2 Archer

Archers:

- Prefer positions behind frontline regiments
- Attack at range
- Seek valid targets
- Avoid unnecessary melee engagement
- Reposition when threatened
- Require protection

Archer targeting considers:

- Range
- Target availability
- Line of sight where supported
- Threat priority
- Distance
- Whether the target is engaged by friendly melee

13.3 Spearman

Spearmen:

- Maintain defensive formations
- Hold frontline positions
- Engage melee enemies
- Receive class-specific bonuses against designated enemy types
- Resist pushes where appropriate

13.4 Heavy

Heavy regiments:

- Have higher survivability
- Deal significant frontline pressure
- Move slower
- Require greater deployment Command
- Can break weaker formations
- Are tactically valuable but not invincible

13.5 Support

Support regiments:

- Remain behind frontline
- Buff nearby allied regiments
- Heal, support, or provide faction-specific utility
- Avoid direct melee where possible
- Reposition when threatened

Support abilities must be data-driven and faction-specific.

---

14. TARGET SELECTION

14.1 Target selection

Regiments and individual soldiers use simplified target selection.

Target priority may include:

- Closest valid enemy
- Enemy currently engaging the regiment
- Threatening nearby allies
- Vulnerable targets
- Class-specific priorities
- Commander targets
- Special monsters

14.2 Target persistence

Soldiers must not constantly switch targets every frame.

Use target persistence and cooldowns.

Regiments should behave coherently rather than every soldier choosing unrelated directions.

---

15. BATTLEFIELD TERRAIN

15.1 Terrain

Battlefields may contain:

- Plains
- Forests
- Hills
- Mountains
- Rivers
- Marshes
- Roads
- Settlements
- Ruins
- Corrupted terrain

Terrain must influence battlefield positioning and gameplay.

15.2 Terrain behavior

Terrain may:

- Restrict movement
- Slow regiments
- Provide defensive bonuses
- Block movement
- Block or affect ranged attacks
- Provide strategic advantages
- Affect visibility if implemented

15.3 Initial terrain scope

For the first prototype, limit terrain to a small number of functional types.

Do not implement complex terrain simulation initially.

Terrain visuals and mechanics must remain data-driven.

---

16. RANGED COMBAT

16.1 Projectile system

Ranged regiments may attack using:

- Arrows
- Bolts
- Thrown weapons
- Magic projectiles
- Faction-specific attacks

Projectiles should be visually readable.

16.2 Ranged targeting

Ranged units should:

- Maintain preferred distance
- Target valid enemies
- Avoid impossible targets
- Reposition if compromised
- Avoid excessive target switching

16.3 Performance

Projectile simulation must be optimized.

Where appropriate, use lightweight projectile objects and pooling.

Do not create excessive objects every frame.

---

17. MORALE & COHESION

The existing morale and cohesion systems remain, adapted to regiment-based combat.

17.1 Morale

Morale applies at regiment level.

Morale can be affected by:

- Casualties
- Commander death
- Nearby allied routs
- Terror
- Enemy flank attacks
- Rear attacks
- Victory momentum
- Support abilities
- Rally effects

17.2 Morale thresholds

Preserve the existing defaults:

- Steady: 50 or higher
- Shaken: 20–49
- Broken: below 20

17.3 Morale effects

Shaken:

- −15% damage
- −10% speed

Broken:

- May cause soldiers to flee
- Regiment may ignore Advance orders
- Regiment may lose formation cohesion
- Regiment may retreat or route

Regiments must not behave as perfectly disciplined formations when morale is broken.

17.4 Cohesion

Cohesion represents regiment organization and ability to maintain formation.

Cohesion may be affected by:

- Combat
- Movement
- Terrain
- Casualties
- Flanking
- Retreat
- Rally
- Commander effects

Cohesion must be distinct from individual soldier health.

---

18. COMMANDER SYSTEM

Commanders remain important battlefield entities.

18.1 Commander behavior

The commander:

- Is deployed as a special battlefield entity
- Can move
- Can influence nearby regiments
- Provides faction bonuses
- Has abilities
- Can be targeted
- Can be wounded, captured, or killed according to campaign rules

18.2 Commander aura

Commander effects apply within a defined radius.

The aura must be visually communicated through:

- UI indicators
- Selection feedback
- Optional aura effects

Avoid permanent large visual circles that clutter the battlefield.

18.3 Commander abilities

Preserve the existing ability cooldown system.

Initial cooldown default:

- 45 seconds

Abilities should be faction-specific and data-driven.

---

19. ASWANG BATTLE SYSTEM

The Aswang faction continues to use the supernatural combat framework.

Aswang forces are not conventional human regiments.

19.1 Brood deployment

The Aswang deploys using its Brood resource system.

Brood availability is influenced by:

- Battle progression
- Frenzy
- Night
- Enemy casualties
- Faction rules

19.2 Frenzy

Preserve existing defaults:

- Starting Frenzy: 20 during normal conditions
- Starting Frenzy: 50 at night
- +5 Frenzy per kill
- −1 Frenzy per second decay
- Every 25 Frenzy: +10% attack and movement
- At 100 Frenzy: knockback immunity
- Aswang do not flee from morale

19.3 Monster behavior

Monsters should:

- Move through battlefield space
- Seek targets
- Engage regiments
- Exploit vulnerable positions
- Swarm
- Accumulate Frenzy
- Take advantage of night
- Break formations

Monsters must not simply be reskinned human soldiers.

---

20. BATTLE AI

20.1 Regiment AI

Each regiment uses class-appropriate behavior.

AI decisions may include:

- Advance
- Hold
- Reposition
- Attack
- Protect
- Retreat
- Pursue
- Rally

AI should operate at regiment level whenever possible.

20.2 Enemy AI

Enemy AI should:

- Deploy formations logically
- Protect ranged units
- Use frontline regiments
- Advance toward the player
- React to engagement
- Exploit gaps
- Avoid unnecessary movement
- Retreat or regroup when appropriate

20.3 Aswang AI

Aswang AI is a separate faction behavior.

It prioritizes:

- Aggressive engagement
- Vulnerable targets
- Swarming
- Frenzy accumulation
- Night advantages
- Breaking formations

20.4 AI scope

Avoid machine learning or elaborate decision trees.

Use deterministic, rule-based AI with tunable parameters.

---

21. PLAYER COMMANDS

Preserve the three primary battlefield commands.

HOLD

- Maintain assigned position
- Defend
- Engage enemies within tactical range
- Avoid unnecessary pursuit

ADVANCE

- Move toward enemy forces
- Seek engagement
- Push frontline
- Attack appropriate targets

RETREAT

- Disengage
- Move toward designated retreat area
- Minimize further engagement
- Attempt to preserve surviving regiment members

Future commands

Additional commands may be considered later:

- Flank
- Charge
- Protect
- Formation change

They are not required for the first playable prototype.

---

22. MOBILE CONTROL DESIGN

22.1 Selection

Tap a regiment to select it.

The selected regiment must have clear visual feedback.

22.2 Movement

Tap a valid location to issue a movement order.

Provide:

- Destination marker
- Path or movement indicator
- Invalid destination feedback
- Selected regiment feedback

22.3 Command panel

Show:

- Selected regiment
- Soldier count
- Health
- Morale
- Cohesion
- Current order
- Unit ability, if applicable

22.4 Touch requirements

- Minimum touch targets: 48dp
- Avoid tiny buttons
- Avoid requiring precision dragging
- Avoid excessive screen clutter
- Keep critical controls accessible during battle
- Ensure battlefield remains visible behind UI

---

23. BATTLE UI

The battlefield HUD must be redesigned for the angled regiment system.

Required interface elements:

- Player army strength
- Enemy army strength
- Battle timer
- Command resource
- Regiment deployment roster
- Regiment selection panel
- HOLD / ADVANCE / RETREAT
- Commander ability
- Pause button
- Battle objective
- Victory/defeat state

UI principles:

- Prioritize battlefield visibility
- Use mobile-friendly controls
- Avoid obscuring regiment clashes
- Show critical information clearly
- Use faction visual identity
- Scale across supported Android screen sizes

---

24. BATTLE VICTORY CONDITIONS

Preserve campaign integration.

Victory may be achieved by:

- Defeating the opposing army
- Breaking the enemy army's morale
- Completing a battle objective
- Defending a settlement or location for the required duration

Defeat may occur through:

- Player army destruction
- Player army routing
- Commander or objective conditions
- Failure to defend an objective

Specific victory conditions must be configurable per battle.

---

25. RETREAT

Retreat remains available.

When a regiment receives Retreat:

- It disengages where possible
- It moves toward a retreat direction or safe zone
- It avoids re-entering combat
- It may still take damage while withdrawing
- It may be pursued
- It may suffer casualties

Campaign-level retreat writeback rules remain unchanged unless specifically revised.

---

26. CAMPAIGN INTEGRATION

The battle system remains connected to the campaign simulation.

26.1 Campaign army

Campaign armies provide the regiments available for deployment.

26.2 Recruitment

Units are recruited in settlements using campaign resources, primarily Gold.

Recruitment is handled by the campaign system.

Battle Command does not affect campaign recruitment.

26.3 Battle casualties

Casualties persist.

Soldiers lost during battles are permanently removed from the campaign army unless a specific story or mechanic restores them.

26.4 Battle outcome

The battle returns:

- Victory or defeat
- Regiment casualties
- Remaining soldiers
- Regiment experience
- Commander XP
- Commander wounds
- Commander capture/death results
- Cohesion changes
- Territory outcome
- Loot or rewards
- Objective results

26.5 Cohesion writeback

Preserve previous defaults:

- Victory: +10 Cohesion
- Defeat: −20 Cohesion
- Withdrawal: −10 Cohesion

26.6 Autoresolve

Autoreolve must use the same core battle simulation as manual battles.

It must account for:

- Regiment classes
- Unit count
- Stats
- Morale
- Cohesion
- Terrain
- Commander
- Faction traits
- Enemy traits
- Special effects
- Seeded randomness

Autoreolve must not use an entirely unrelated simplified formula that produces results inconsistent with manual combat.

---

27. DETERMINISTIC SIMULATION

27.1 Simulation separation

Battle simulation must be separate from Phaser rendering.

The simulation must not import:

- Phaser
- DOM APIs
- Browser rendering APIs

27.2 Simulation tick

Preserve the previous target:

- 20 Hz battle simulation

27.3 Randomness

Use seeded random number generation.

Battles must be reproducible given:

- Initial state
- Battle seed
- Player orders
- AI decisions

27.4 Rendering

Phaser renders the simulation state.

Rendering must not determine combat outcomes.

---

28. PERFORMANCE

The battlefield must be designed for Android performance.

Target performance

- Target: 60 FPS
- Minimum acceptable battle performance: 30 FPS
- Test device: Redmi 14C
- Maximum simultaneous soldiers and monsters: initial target 60 total, subject to testing
- Simulation: 20 Hz

Optimization

Use:

- Sprite pooling
- Projectile pooling
- Simplified soldier AI
- Regiment-level decision-making
- Reduced update frequency for distant entities
- Efficient collision checks
- Spatial partitioning if required
- Simplified pathfinding
- Cached formation calculations
- Depth sorting that avoids unnecessary work

Do not implement expensive individual-soldier decision systems if regiment-level behavior can achieve the same result.

Performance must be measured on the physical phone.

---

29. PHASER IMPLEMENTATION

29.1 Engine

Use Phaser 3 with TypeScript.

Do not switch game engines for this redesign.

29.2 Coordinate system

Use a simulation coordinate system independent from rendering projection.

Battle simulation operates in logical 2D coordinates.

Phaser transforms logical coordinates into the angled battlefield visual presentation.

29.3 Rendering pipeline

Implement:

1. Simulation coordinates
2. Battlefield projection
3. Regiment formation positions
4. Soldier sprite positions
5. Depth sorting
6. Animation
7. Combat effects
8. UI overlays

29.4 Depth sorting

Soldiers and objects must be rendered in the correct visual order.

Depth must be determined from battlefield position, with additional rules for:

- Large terrain objects
- Buildings
- Trees
- Effects
- UI elements

29.5 Pathfinding

Use simplified pathfinding appropriate to a small battlefield.

Regiments should avoid:

- Terrain obstacles
- Battlefield boundaries
- Friendly regiment congestion where possible

Do not implement unnecessarily complex pathfinding before the core battle prototype is playable.

---

30. DATA-DRIVEN DESIGN

Regiment data must be defined separately from rendering code.

Unit data should include:

- ID
- Faction
- Class
- Name
- Maximum soldiers
- Health
- Damage
- Defense
- Movement speed
- Attack speed
- Range
- Formation
- Formation width
- Formation depth
- Campaign recruitment cost
- Campaign recruitment duration
- Battle deployment Command cost
- Morale parameters
- Cohesion parameters
- Special abilities
- AI behavior profile
- Sprite/animation references

The distinction between campaign recruitment cost and battle deployment Command cost must be maintained throughout the codebase and UI.

Faction-specific units should reuse shared archetypes while using their own names, stats, visuals, traits, and abilities.

---

31. TESTING

31.1 Unit tests

Test:

- Regiment formation generation
- Movement
- Pathfinding
- Engagement detection
- Target selection
- Combat damage
- Morale
- Cohesion
- Flanking
- Retreat
- Casualty calculation
- Command resource
- Deployment costs
- Victory conditions
- Campaign recruitment
- Campaign writeback

31.2 Battle simulations

Run automated battles across multiple seeds.

Validate:

- Different unit compositions remain viable
- No regiment becomes invincible
- Ranged units are useful but vulnerable
- Heavy units are powerful but appropriately costly
- Flanking provides value
- Morale matters
- Battle outcomes are not excessively random
- Deployment Command produces meaningful tactical choices
- Recruitment remains governed by campaign economy

31.3 Visual testing

Test at:

- Desktop preview
- 1280×720
- 800×360
- Android device viewport
- Redmi 14C physical device

31.4 Gate A

Before expanding the battle system:

- Complete at least 10 battles on the test phone
- At least 3 viable army compositions
- Median battle duration: 3–6 minutes
- Minimum 30 FPS during full battles
- Regiments visibly clash and behave coherently
- Player can understand frontline positioning without assistance

If Gate A fails, prioritize battle iteration rather than adding campaign content.

---

32. IMPLEMENTATION PHASES

Phase B1 — Battlefield Foundation

- Establish simulation coordinate system
- Implement angled battlefield projection
- Create battlefield boundaries
- Implement camera
- Render terrain
- Implement depth sorting
- Render deployment zones

Phase B2 — Regiment Foundation

- Create regiment data model
- Generate formations
- Generate individual soldier positions
- Implement regiment movement
- Implement formation maintenance
- Implement selection

Phase B3 — Deployment

- Implement deployment interface
- Implement Command resource
- Implement deployment restrictions
- Implement placement feedback
- Ensure deployment only uses existing campaign army regiments

Phase B4 — Basic Clash

- Implement enemy regiment movement
- Implement engagement detection
- Implement melee combat
- Implement soldier attacks and reactions
- Implement casualties
- Implement regiment strength

Phase B5 — Tactical Movement

- HOLD
- ADVANCE
- RETREAT
- Repositioning
- Frontline behavior
- Basic flank detection

Phase B6 — Unit Archetypes

- Infantry
- Archer
- Spearman
- Heavy
- Support

Phase B7 — Morale & Cohesion

- Morale thresholds
- Shaken
- Broken
- Routing
- Formation disruption
- Cohesion

Phase B8 — Commander

- Commander movement
- Commander aura
- Ability
- Commander casualties

Phase B9 — Supernatural Forces

- Aswang behavior
- Brood deployment
- Frenzy
- Night modifiers
- Monster-specific behavior

Phase B10 — Campaign Writeback

- Casualties
- XP
- Cohesion
- Commander state
- Territory
- Rewards
- Save state

Phase B11 — Autoresolve

- Use shared simulation
- Deterministic battle seed
- Automated battle testing
- Manual/autoresolve consistency

Phase B12 — Mobile Optimization

- HUD
- Touch controls
- Performance
- Device testing
- Battle readability

---

33. OUT OF SCOPE FOR INITIAL IMPLEMENTATION

Do not implement these unless approved:

- Individual soldier micromanagement
- Full 3D rendering
- Free camera rotation
- Complex physics simulation
- Advanced formation editor
- Dozens of formation types
- Deep terrain destruction
- Building construction during battle
- Multiplayer battles
- Online PvP
- Large-scale siege engines
- Complex individual soldier pathfinding
- Procedural animation system that delays the prototype
- New campaign systems unrelated to battle

---

34. ACCEPTANCE CRITERIA

The new battle system is successful when:

1. Battles take place on an angled 2D battlefield rather than a flat single lane.
2. Player regiments can deploy in different positions.
3. Each regiment contains multiple visible soldiers.
4. Soldiers maintain a recognizable horizontal formation.
5. Regiments move across battlefield width and depth.
6. Enemy regiments do the same.
7. Opposing formations visibly clash at the frontline.
8. The frontline changes dynamically.
9. Regiment positioning creates flanking opportunities.
10. Archers operate behind frontline regiments.
11. Support regiments operate from protected positions.
12. Regiments can Hold, Advance, and Retreat.
13. Morale and cohesion affect behavior.
14. Casualties visibly reduce regiment size.
15. Battle results correctly update campaign armies.
16. Autoresolve uses the same core simulation.
17. The battle remains playable on Android touchscreen.
18. Performance remains at least 30 FPS on the Redmi 14C during prototype testing.
19. The battle remains visually readable without controlling individual soldiers.
20. Campaign recruitment uses campaign resources, not Command.
21. Command is exclusively a battle deployment resource.
22. The player cannot deploy nonexistent campaign regiments through ordinary deployment.

---

35. FINAL DESIGN STATEMENT

Gates of Biringan battles are real-time tactical engagements fought on an angled 2D battlefield.

The player commands regiments composed of individual soldiers arranged into horizontal formations.

Regiments deploy across battlefield space, advance toward opposing forces, maneuver around terrain, clash at the frontline, support one another, exploit exposed flanks, and break under pressure.

Soldiers are individually animated for visual life and combat readability, but tactical control remains at regiment level.

Campaign recruitment and battle deployment are separate systems:

- Gold recruits permanent campaign regiments at settlements.
- Recruitment queues and campaign rules determine when recruited regiments become available.
- Command is used exclusively during battles to deploy existing regiments.
- Command does not recruit, purchase, or permanently acquire soldiers.
- Casualties persist and affect the campaign army.

The system prioritizes:

- Formation warfare
- Positioning
- Frontline pressure
- Unit composition
- Flanking
- Morale
- Cohesion
- Commander abilities
- Readable mobile controls

The visual style remains simple and stylized, inspired by Stick War's readability, while the tactical battlefield is more spatial and dynamic.

The objective is not to simulate every soldier's intelligence. The objective is to create the feeling of commanding an army.