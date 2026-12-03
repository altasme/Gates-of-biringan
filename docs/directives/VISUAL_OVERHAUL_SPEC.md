# GATES OF BIRINGAN
# COMPLETE VISUAL, ART, ANIMATION & UI/UX OVERHAUL
## Full Production and Implementation Specification for Claude Code

---

# 1. PROJECT DIRECTIVE

We are undertaking a complete visual and presentation overhaul of Gates of Biringan.

This is not a minor UI redesign, a simple reskin, or a replacement of existing icons.

The objective is to transform the game into a premium-quality 2D grand strategy game with the visual ambition, environmental detail, presentation quality, and interface sophistication associated with:

- Civilization
- Total War
- Crusader Kings

However, Gates of Biringan must establish its own distinctive visual identity.

The game should present a detailed, living, Philippine-inspired dark fantasy world viewed from a top-down perspective with a slight angle that exposes terrain elevation, building depth, architecture, environmental details and military formations.

The intended experience:

The player should feel as though they are looking down upon an actual miniature world, commanding armies, governing settlements, developing civilizations, controlling territory and fighting against rival kingdoms and supernatural forces.

Everything important should have appropriate visual representation.

Examples:

- An army should be represented by an actual faction-specific character or formation, not merely a number.
- An Aswang army should be represented by monsters, not generic military icons.
- Army movement should be animated.
- Settlements should be visible miniature environments.
- Buildings should be illustrated structures.
- Construction should happen through visual building slots.
- Terrain should have depth, texture and elevation.
- Resources should have dedicated artwork.
- Events should have illustrations, messenger characters and visual identity.
- The HUD should look like a professionally designed grand strategy game.
- Battle presentation and campaign presentation should share the same artistic identity.

The result must be detailed, cohesive, readable, atmospheric and technically optimized.

This project must be approached as a production-grade visual overhaul, not a collection of disconnected illustrations.

---

# 2. NON-NEGOTIABLE PROJECT RULES

Before implementation, understand and follow these requirements.

## 2.1 Preserve existing gameplay

This is a visual and presentation overhaul.

Do not redesign or silently modify:

- Army composition rules.
- Squad composition rules.
- Army movement allowances.
- Movement costs.
- Terrain movement restrictions.
- Army merge rules.
- Recruitment rules.
- Settlement tiers.
- Settlement building slots.
- Construction capacity.
- Building costs.
- Building effects.
- Resource production.
- Resource storage.
- Population growth.
- Territory ownership.
- Fog of War.
- Vision radius.
- Occupation rules.
- Siege objectives.
- Battle victory conditions.
- Battle defeat conditions.
- Faction bonuses.
- Terrain bonuses.
- Aswang mechanics.
- Turn order.
- Economy balance.
- AI decision rules.

Visual elements must represent existing authoritative gameplay data.

If a visual feature requires a gameplay change, identify it separately and request approval.

## 2.2 Do not replace working systems unnecessarily

Inspect the existing Phaser 4 and TypeScript architecture.

Reuse working systems wherever possible.

Do not rewrite the campaign engine, battle engine, pathfinding, turn manager, save system or economy simply to accommodate new artwork.

Make targeted architectural improvements only when necessary for the visual overhaul.

## 2.3 No fake completion

Do not claim that a system is visually complete because it has:

- A colored rectangle.
- A generic emoji.
- A text label.
- A number.
- A primitive geometric shape.
- A generic icon.
- A placeholder sprite.

Temporary development placeholders may be used during implementation, but they must be explicitly tracked and must not be presented as finished art.

## 2.4 Maintain a single visual identity

Every asset must belong to the same art direction.

Do not mix:
- Pixel art.
- Photorealistic artwork.
- Cartoon illustrations.
- Flat corporate icons.
- Unrelated fantasy art styles.
- Different character proportions.
- Inconsistent camera perspectives.

The game must look like one professionally art-directed product.

---

# 3. MASTER ART DIRECTION

## 3.1 Visual reference direction

The target is a detailed 2D grand strategy game inspired by the world presentation of Civilization, the military presentation of Total War, and the information hierarchy of Crusader Kings.

These are references for quality and design principles, not assets or styles to copy directly.

Gates of Biringan must have its own Philippine-inspired dark fantasy identity.

## 3.2 Camera perspective

The campaign map must use:

- A primarily top-down camera.
- A slightly angled/isometric visual presentation.
- Visible terrain surfaces.
- Visible elevation changes.
- Layered buildings and environmental objects.
- Natural-looking shadows.
- Consistent object scale and perspective.

The camera must not become a conventional flat 2D board.

The player should be able to visually understand the physical shape of the terrain.

The hexagonal strategic system remains authoritative.

The visual world may use overlapping terrain artwork and environmental transitions, but all actual movement, ownership, pathfinding, combat and vision rules must continue to use the existing hex data.

Do not distort hex coordinates or movement logic to accommodate artistic presentation.

## 3.3 Visual quality

The target quality should include:

- Carefully designed silhouettes.
- Consistent perspective.
- Detailed textures.
- Natural environmental variation.
- Clear foreground and background separation.
- Cohesive lighting.
- Consistent shadows.
- Rich but controlled color.
- Recognizable cultural details.
- Strong visual hierarchy.
- High-quality animation.

Avoid unnecessary visual noise.

The map must remain readable when zoomed out and visually rich when zoomed in.

## 3.4 Color direction

The core UI palette should be based on:

- Deep navy.
- Charcoal.
- Muted gold.
- Warm parchment.
- Cream.
- Dark brown.
- Restrained faction colors.

The world itself should use natural and atmospheric colors.

The Aswang should have a distinct supernatural color language, particularly around corruption, portals and supernatural effects.

Colors must communicate information consistently.

Examples:
- Gold: authority, selection, important highlights.
- Red: hostile or dangerous actions.
- Green: friendly ownership or valid actions.
- Grey: inactive, unavailable or neutral.
- Purple or supernatural tones: Aswang influence, where appropriate.

Do not use color as the only indicator of state. Include symbols, labels or other readable distinctions.

---

# 4. CAMPAIGN WORLD RENDERING OVERHAUL

The campaign map is the most frequently viewed environment and must receive the highest visual priority.

## 4.1 Terrain artwork

Create a dedicated visual representation for every approved terrain category.

### Plains

Visual characteristics:
- Detailed grass.
- Ground variation.
- Small vegetation.
- Natural color variation.
- Subtle paths or environmental details.
- Appropriate shadows.

### Forest

Visual characteristics:
- Layered tree canopies.
- Different tree sizes.
- Dense vegetation.
- Undergrowth.
- Forest floor.
- Natural shadows.
- Clear visual boundaries without making hexes look disconnected.

### Hills

Visual characteristics:
- Elevated terrain.
- Visible slopes.
- Varied grass and vegetation.
- Rock formations.
- Shadows showing elevation.
- Natural transitions into plains and mountains.

### Mountains

Visual characteristics:
- Rocky surfaces.
- Peaks.
- Cliffs.
- Exposed rock.
- Elevation shadows.
- Mountain vegetation where appropriate.
- Clearly distinguishable height.

### Rivers and shallow water

Visual characteristics:
- Animated water surfaces.
- Riverbanks.
- Natural shoreline transitions.
- Appropriate reflections or highlights.
- Visible water direction or movement where appropriate.

Water must remain consistent with existing impassable campaign rules.

### Coast

Visual characteristics:
- Shoreline.
- Sand or natural coastal ground.
- Shallow water.
- Coastal vegetation.
- Smooth transitions between land and water.

### Swamp

Visual characteristics:
- Dark water.
- Mud.
- Marsh vegetation.
- Dead trees.
- Atmospheric effects.
- Subtle environmental animation.

### Corrupted terrain

Corrupted and Blighted hexes must have dedicated visual states.

Corruption should visibly affect:
- Ground texture.
- Vegetation.
- Environmental color.
- Nearby objects where appropriate.
- Portal surroundings.
- Atmospheric particles.

Corruption must reflect actual campaign corruption state.

Do not display corruption where no corruption exists.

## 4.2 Terrain transitions

Terrain must blend naturally.

Avoid visible disconnected square or hex-shaped image boundaries unless they are intentionally part of the art direction.

Use appropriate:
- Edge overlays.
- Terrain transition sprites.
- Blending masks.
- Layered decoration.
- Natural environmental objects.

The strategic hex grid should remain readable when the player selects an army, moves, inspects territory or enters an appropriate interaction mode.

The hex grid should not permanently dominate the artwork.

## 4.3 Elevation

The visual renderer must communicate terrain elevation.

Hills and mountains must look elevated compared with plains.

Use:
- Ground layers.
- Slope artwork.
- Cliffs.
- Rock faces.
- Shadows.
- Height transitions.

Do not invent additional gameplay height differences.

The existing terrain and elevation data remains authoritative.

## 4.4 Environmental variation

Do not make every hex of the same terrain visually identical.

Introduce controlled variation through:
- Multiple tile variations.
- Decorative vegetation.
- Rock clusters.
- Small environmental details.
- Natural ground variation.
- Different tree arrangements.

Use deterministic variation based on map seed and hex coordinates wherever appropriate.

The same saved campaign must not randomly change its visual terrain arrangement every time it loads.

---

# 5. SETTLEMENT VISUAL SYSTEM

Settlements must become actual illustrated miniature environments.

They must not remain generic map markers.

## 5.1 Settlement tier visuals

All five approved settlement tiers must have distinct visual representations.

### Small Village

Should visibly contain:
- Small homes.
- Basic paths.
- A central faction-specific structure.
- Small agricultural or environmental details.
- A limited number of buildings.

### Large Village

Should visibly contain:
- More residential buildings.
- More developed paths.
- Agricultural structures.
- Additional settlement buildings.
- Greater density than Small Village.

### Town

Should visibly contain:
- Denser architecture.
- Organized roads.
- More substantial structures.
- Defensive structures where built.
- More developed settlement surroundings.

### City

Should visibly contain:
- Large building clusters.
- Distinct districts.
- More developed roads.
- Larger public structures.
- Stronger defensive and administrative identity.

### Capitol

Should visibly contain:
- Monumental faction architecture.
- A recognizable central landmark.
- A large settlement footprint.
- Distinctive faction identity.
- Strong visual prominence.

Settlement appearance must reflect actual tier.

Do not display buildings that do not exist in campaign state unless they are purely decorative and clearly not functional.

## 5.2 Faction-specific architecture

The four human factions must have distinct architectural identities.

### Kingdom of Lusong

Visual direction:
- Philippine precolonial Tagalog-inspired architecture.
- Timber structures.
- Elevated wooden homes.
- Appropriate roof shapes and building materials.
- Royal and administrative architecture.
- Organized settlement appearance.

### The Pintado Confederacy

Visual direction:
- Visayan-inspired settlement architecture.
- Warrior traditions.
- Coastal and island influences.
- Distinctive communal and military structures.
- Appropriate regional materials and decorative details.

### The Sultanates of the South

Visual direction:
- Southern Philippine architectural influences.
- Distinctive roof forms.
- Royal and administrative structures.
- Coastal and river-oriented settlement presentation.
- Appropriate cultural materials and decoration.

### The Highland Clans

Visual direction:
- Cordillera and highland architectural influences.
- Stone and timber construction.
- Mountain settlement layouts.
- Traditional highland housing references.
- Rice terraces and mountainous surroundings.

These are research directions, not permission to combine unrelated cultural motifs.

Conduct visual research before finalizing architectural assets.

Avoid generic European medieval castles as the default architecture for all factions.

## 5.3 Settlement rendering

Create a settlement renderer that receives authoritative settlement data.

It must determine:
- Faction.
- Tier.
- Settlement identity.
- Owned buildings.
- Building levels.
- Construction status.
- Damage or inactive status, where supported.
- Territory context.

The renderer should display the correct assets and positions based on this data.

Settlement appearance must remain consistent after:
- Save/load.
- Ownership transfer.
- Tier upgrade.
- Building construction.
- Building upgrade.
- Building damage or other supported state changes.

---

# 6. BUILDING VISUAL AND CONSTRUCTION SYSTEM

Every approved building must have proper artwork.

A building must no longer be represented only by a name, number or generic category icon.

## 6.1 Building asset requirements

Every building type must have:
- A primary building illustration.
- A consistent camera perspective.
- Appropriate scale.
- Faction-appropriate architecture.
- A visible silhouette.
- A distinct visual identity.

For each building, provide visual states where applicable:

- Normal.
- Under construction.
- Completed.
- Upgraded.
- Damaged.
- Inactive.

Three building levels must be visually distinguishable where practical.

Level differences can be represented through:
- Larger structures.
- Additional architectural details.
- New extensions.
- Improved materials.
- Additional decorations.

Do not make every building level look identical if its upgrade is important to the player.

## 6.2 Existing building catalog

Audit the current building catalog and produce an asset inventory.

At minimum, cover the approved shared building types:

Military:
- Barracks.
- Archery Range.
- Armory.

Training:
- Training Grounds.
- Warrior Academy.

Economy:
- Marketplace.

Agriculture:
- Granary.
- Housing.

Infrastructure:
- Warehouse.
- Treasury.
- Transport Hub.
- Administrative Hall.

Defense:
- Palisade.
- Fortifications.
- Watchtower.
- Garrison.

Also cover all currently approved faction-exclusive buildings.

Do not invent additional building types.

Do not remove existing building types.

Do not change existing faction replacement rules.

## 6.3 Settlement construction interface

Replace number-driven construction presentation with an illustrated building-slot experience.

When a player selects a settlement, the player should be able to open a visual settlement management environment.

The environment should show:
- Settlement artwork.
- Existing buildings.
- Empty construction slots.
- Under-construction buildings.
- Building levels.
- Available upgrades.
- Locked or unavailable construction options.

The player should be able to select an available slot and browse eligible buildings.

## 6.4 Building selection panel

When selecting an empty slot, show available buildings with:

- Building artwork.
- Building name.
- Category.
- Construction cost.
- Construction duration.
- Prerequisites.
- Effects.
- Current availability.
- Faction restrictions.
- Relevant building level.

Do not display a construction option as available if the campaign rules prohibit it.

## 6.5 Building preview

Before construction, show a visual preview of the selected building.

The preview should communicate:
- What the building looks like.
- Where it will appear.
- What it costs.
- What it provides.
- Whether its effects are currently active or pending.

Only confirm construction after the authoritative campaign system validates the action.

## 6.6 Construction animation

When construction begins:
- Show an appropriate construction state.
- Display scaffolding or a suitable construction visual.
- Show construction progress.
- Transition to the completed building when construction finishes.

The animation must reflect actual construction progress.

Do not let visual construction complete before the campaign system records completion.

## 6.7 Preserve existing slot rules

The visual slot layout must reflect the current approved settlement building system.

Do not change:
- Building slot counts.
- Construction capacity.
- Building placement tiers.
- Upgrade rules.
- Building replacement rules.
- Faction-specific replacement behavior.
- Built-in structure behavior.
- Building capture behavior.

The visual layout is a presentation of the existing rules, not a new building economy.

---

# 7. CAMPAIGN ARMY VISUAL SYSTEM

Armies must become visible characters or miniature formations.

Remove the generic number-only army marker as the primary visual representation.

## 7.1 Human army representation

Each human faction must have a distinct campaign-map army representative.

The representative must:
- Be a visible soldier.
- Hold a faction banner.
- Wear faction-appropriate equipment.
- Have recognizable faction colors.
- Use the campaign map's camera perspective.
- Be correctly scaled to the terrain.
- Have an appropriate idle animation.

### Kingdom of Lusong

Create a Tagalog-inspired royal warrior carrying a Kingdom of Lusong banner.

### The Pintado Confederacy

Create a tattooed Pintado warrior carrying a distinctive Pintado war banner.

### The Sultanates of the South

Create a Moro/Sultanate-inspired warrior carrying a Sultanate banner.

### The Highland Clans

Create a highland warrior carrying a clan banner.

All four designs must be recognizable even at normal campaign zoom.

## 7.2 Aswang army representation

Aswang armies must be visually distinct from human armies.

They must be represented by monsters.

Create campaign-map visual representatives for:
- Corrupted Soul.
- Manananggal.
- Tikbalang.
- Kapre.
- Mangkukulam.

Use the approved creature identities and existing unit designs.

The Aswang army should visually communicate supernatural danger.

Do not simply recolor human soldiers.

## 7.3 Army composition and visual scaling

The campaign army's actual composition must determine its visual representation.

Requirements:
- Show the correct faction.
- Show the correct army banner.
- Reflect the actual unit composition where feasible.
- Reflect army size through a scalable visual representation.
- Display exact soldier and squad counts in the selected army panel.
- Avoid misleading visual estimates.

Do not create one animated sprite per soldier for every large army.

Use a representative soldier or miniature formation with controlled additional visual elements.

The representation must remain performant with many armies on the map.

## 7.4 Army selection

When selected:
- Show a clear selection indicator.
- Highlight its legal movement range where appropriate.
- Display movement points.
- Display remaining movement.
- Display army composition.
- Display squad count.
- Display total soldiers.
- Display faction identity.
- Display available commands.

The army must remain clearly identifiable against the terrain.

## 7.5 Army idle animations

Create appropriate idle animation:
- Subtle breathing or body movement.
- Banner waving.
- Equipment movement.
- Creature-specific movement for Aswang.
- No excessive animation that distracts from the map.

---

# 8. ARMY MOVEMENT ANIMATION

Army movement must be animated.

A player should never see an army teleport across the campaign map during ordinary movement.

## 8.1 Movement sequence

When a player selects a legal destination:

1. Validate the action.
2. Calculate the legal path.
3. Display the proposed route.
4. Present any necessary action confirmation.
5. Commit the campaign movement through the authoritative movement system.
6. Animate the army following the committed route.
7. Update its displayed position as it travels.
8. Complete the animation at the correct destination.
9. Trigger appropriate encounter or destination presentation.

The authoritative campaign state must remain the source of truth.

## 8.2 Walking animation

Create appropriate walking animations:
- Walking forward.
- Walking diagonally where needed by the visual projection.
- Turning.
- Idle.
- Stopping.

The banner must react naturally to movement.

Aswang units require creature-specific movement animations rather than human walking cycles.

## 8.3 Route movement

The army should follow the actual legal hex path.

Movement must:
- Respect existing movement allowances.
- Respect terrain movement costs.
- Respect impassable water.
- Respect mountain restrictions.
- Respect faction exceptions.
- Respect existing one-movement-action-per-turn rules.

Do not let animation bypass campaign movement validation.

## 8.4 Interaction during movement

Handle:
- Camera panning.
- Camera zoom.
- Selecting another entity.
- Encounter triggers.
- Invalid destinations.
- Interrupted animation.
- Save/load.
- Animation skipping.
- Game pause.
- Game speed settings if supported.

After interruption or reload, the rendered army must reconcile with its authoritative campaign position.

## 8.5 Performance

Use animation pooling, reusable sprites and efficient updates.

Do not create expensive animation instances every frame.

---

# 9. FOG OF WAR AND MAP VISUALIZATION

The visual overhaul must preserve the existing Fog of War rules.

Three states:

- Unexplored.
- Explored.
- Visible.

## Unexplored

- Terrain is hidden.
- Settlements are hidden.
- Armies are hidden.
- Resource deposits are hidden.
- Enemy positions are hidden.

## Explored but not visible

- Previously discovered geography remains visible.
- Current enemy positions are hidden.
- Current enemy army compositions are hidden.
- Known historical map information may remain.
- Known resource markers follow existing visibility rules.

## Visible

- Current terrain and entities are rendered.
- Friendly and enemy units are shown according to existing rules.
- Current discoveries are visible.
- Relevant resource and improvement markers are shown.

Use visual treatments such as:
- Dark overlays.
- Desaturated explored terrain.
- Clear visibility transitions.
- Appropriate discovery animations.

Do not reveal hidden information through decorative art, army shadows, markers or building renderers.

The renderer must receive visibility state and apply it consistently.

---

# 10. CAMPAIGN HUD AND COMPLETE UI/UX OVERHAUL

The HUD must look and feel like a premium grand strategy game.

Do not use generic dashboard styling.

## 10.1 Global visual language

Establish:
- Consistent typography.
- Consistent iconography.
- Consistent spacing.
- Consistent panel borders.
- Consistent button styles.
- Consistent colors.
- Consistent selection states.
- Consistent animations.
- Consistent visual hierarchy.

Use deep navy, charcoal, muted gold, parchment and cream as the foundation.

## 10.2 Top information bar

Display:
- Gold.
- Food.
- Lumber.
- Iron.
- Population where relevant.
- Current faction.
- Current turn.
- Day/night state.
- Turn progression controls.

Every resource must have dedicated artwork.

Show quantities clearly.

Use tooltips to explain storage capacity, resource production or relevant information without cluttering the main interface.

Do not display information that is not available in the current campaign state.

## 10.3 Main campaign map

The map must remain the main visual focus.

Panels should not unnecessarily cover the world.

Provide:
- Camera controls.
- Selection feedback.
- Movement routes.
- Territory information.
- Settlement selection.
- Army selection.
- Resource markers.
- Fog of War.
- Contextual interaction.

## 10.4 Selected army panel

Display:
- Faction.
- Army identity.
- Army banner.
- Campaign-map character.
- Total soldiers.
- Squad count.
- Squad composition.
- Movement allowance.
- Remaining movement.
- Current location.
- Available actions.

Use unit portraits or artwork rather than relying entirely on text.

## 10.5 Selected settlement panel

Display:
- Settlement name.
- Faction owner.
- Settlement tier.
- Population.
- Resources.
- Building summary.
- Construction progress.
- Occupation status.
- Relevant defenses.
- Settlement artwork.

Provide direct access to settlement management.

## 10.6 Terrain inspection panel

When selecting a hex, display:
- Terrain artwork.
- Terrain type.
- Elevation.
- Movement cost.
- Applicable faction or terrain modifiers.
- Resource deposits if discovered.
- Improvements.
- Ownership.
- Visibility state.

Only display information supported by current campaign data.

## 10.7 Notifications

Use distinct visual treatments for:
- Critical alerts.
- Important events.
- Informational reports.
- Military reports.
- Settlement reports.
- Aswang activity.

Notifications must be readable, dismissible and accessible through the persistent event history.

## 10.8 Buttons and interactions

All controls must have:
- Normal state.
- Hover state where supported.
- Pressed state.
- Selected state.
- Disabled state.
- Loading or processing state where necessary.

Buttons must clearly communicate what will happen.

Destructive or consequential actions require confirmation.

## 10.9 Tooltips

Add contextual tooltips to important elements:
- Resources.
- Buildings.
- Army units.
- Movement actions.
- Terrain.
- Faction bonuses.
- Construction requirements.
- Battle objectives.

Tooltips must explain the actual current rules and values.

Do not duplicate or invent gameplay information.

---

# 11. WORLD EVENTS, MESSENGERS AND NOTIFICATION ART

The campaign event system must receive dedicated visual presentation.

Create a visual style for:
- Messenger portraits.
- Messenger reports.
- War announcements.
- Settlement capture.
- Settlement destruction.
- Army destruction.
- Portal discovery.
- Corruption spread.
- Major Aswang activity.
- Settlement development.
- Faction elimination.

A report should feel like a message arriving from the world, not a generic browser notification.

Use:
- Parchment.
- Seals.
- Faction insignias.
- Appropriate character portraits.
- Event-specific illustrations.
- Distinct severity indicators.

Faction-specific message presentation must reflect their visual identity.

The Aswang should have a separate supernatural visual presentation.

Do not invent events or reveal information not supported by campaign state.

---

# 12. BATTLE VISUAL CONSISTENCY

The existing side-view battle system may remain side-view.

Do not force the battle camera into the campaign map's top-down perspective without separate approval.

However, campaign and battle artwork must clearly belong to the same game.

Preserve consistency in:
- Character appearance.
- Equipment.
- Faction colors.
- Unit silhouettes.
- Banners.
- Creature designs.
- Terrain identity.
- Visual effects.
- Typography.
- UI components.

Where possible, reuse the same character design references and asset families across campaign and battle representations.

Campaign miniatures may be simplified versions of their battle counterparts, but they must remain recognizable.

Do not compromise the existing battle rendering or combat logic.

---

# 13. RESOURCE AND IMPROVEMENT ART

All resources must have distinctive artwork.

Create visual identities for:
- Gold.
- Food.
- Lumber.
- Iron.
- Population.

Create map and settlement artwork for approved improvements:

- Faction-specific agricultural improvements.
- Lumber Yard.
- Gold Mine.
- Iron Diggings.
- Existing retained improvement types.

Each improvement must show:
- Appropriate physical structure.
- Correct terrain compatibility.
- Construction state.
- Completed state.
- Faction identity where applicable.
- Corrupted or inactive state where relevant.

Do not display a functional improvement on an invalid hex.

The visual renderer must reflect the actual improvement record and its active status.

---

# 14. ASWANG PORTALS AND SUPERNATURAL VISUAL SYSTEM

Aswang influence needs a distinct environmental presentation.

Create:
- Portal artwork.
- Portal animation.
- Corruption effects.
- Blighted terrain.
- Supernatural particles.
- Creature visual effects.
- Appropriate event illustrations.

Portal artwork must reflect actual Portal state and health where applicable.

Corruption visuals must update when the underlying campaign state changes.

Avoid excessive particles and effects that harm mobile performance.

The supernatural presentation should feel threatening and culturally grounded rather than generic purple magic.

---

# 15. ART ASSET PIPELINE

Create a formal asset production and management pipeline.

## 15.1 Asset inventory

Audit every existing visual asset.

Classify each as:
- Final.
- Usable with modification.
- Temporary placeholder.
- Missing.
- Obsolete.

Create a centralized asset inventory.

## 15.2 Naming conventions

Use predictable naming conventions.

Suggested organization:

assets/
  campaign/
    terrain/
    transitions/
    elevation/
    decorations/
    settlements/
    armies/
    banners/
    resources/
    improvements/
    corruption/
    portals/
  factions/
    lusong/
    pintado/
    sultanates/
    highland/
    aswang/
  buildings/
    shared/
    faction-specific/
    construction/
    damage/
  characters/
    human/
    aswang/
    portraits/
  animations/
    armies/
    creatures/
    buildings/
    environment/
    interface/
  ui/
    icons/
    panels/
    buttons/
    borders/
    backgrounds/
    notifications/
    events/
  battle/
    characters/
    terrain/
    effects/
    interface/

Adapt this to the existing project structure if necessary.

Do not duplicate existing assets unnecessarily.

## 15.3 Asset manifest

Implement or improve a centralized asset manifest.

Every asset reference should be configurable.

The manifest should define:
- Asset ID.
- File path.
- Asset category.
- Faction.
- Entity or building type.
- Resolution.
- Animation references.
- Related visual states.
- Optional variants.

Do not scatter hardcoded asset paths throughout game logic.

## 15.4 Asset validation

Implement validation for:
- Missing assets.
- Invalid paths.
- Duplicate IDs.
- Missing animation frames.
- Incorrect manifest references.
- Missing required building artwork.
- Missing faction artwork.
- Incorrect asset dimensions where constrained.

Missing art should produce a clear development error or controlled fallback, not an invisible entity.

---

# 16. ART PRODUCTION AND IMAGE GENERATION

The project requires actual visual assets, not just descriptions of desired assets.

If image generation or an external art-production workflow is available, use it to create production assets.

However, do not generate the entire asset library in one uncontrolled batch.

Establish the art direction first.

## First prototype batch

Create these seven prototypes:

1. One complete campaign terrain scene.
2. One Small Village for each human faction.
3. One human army representative for each faction.
4. One Aswang monster army representative.
5. One complete settlement construction interface.
6. One complete campaign HUD screen.
7. One army walking animation.

These prototypes must share:
- Perspective.
- Scale.
- Lighting.
- Material treatment.
- Color language.
- Character proportions.
- Level of detail.

Review the prototypes before mass-producing assets.

## Art production requirements

For generated assets:
- Avoid text embedded in artwork unless explicitly required.
- Avoid watermarks.
- Avoid inconsistent proportions.
- Avoid random changes to character design.
- Avoid backgrounds when transparent sprites are needed.
- Avoid placing multiple unrelated assets in one image when separate sprites are required.
- Preserve consistent silhouettes and equipment.
- Prepare appropriate sprite sheets or animation frames.
- Keep asset dimensions and pivots consistent.

Use sprite sheets, atlases or individual assets according to the rendering architecture.

If Claude cannot create a genuinely suitable asset, it must identify the missing asset and provide a precise production specification.

Do not substitute primitive shapes and claim that the art requirement is complete.

---

# 17. ANIMATION PRODUCTION

Every major animated entity needs an animation inventory.

## Human army animations
- Idle.
- Walk.
- Turn.
- Stop.
- Optional attack-ready or battle-transition presentation.

## Aswang animations
- Creature-specific idle.
- Creature-specific movement.
- Flying for applicable creatures.
- Monster-specific motion.

## Environment
- Water movement.
- Subtle vegetation movement.
- Atmospheric particles.
- Portal animation.
- Corruption animation where appropriate.

## Buildings
- Construction.
- Completion transition.
- Upgrade transition where appropriate.
- Optional environmental animation.

## Interface
- Panel opening.
- Panel closing.
- Selection.
- Button feedback.
- Notifications.
- Event transitions.

Animations should improve the experience without slowing the player down.

Allow appropriate fast-forward or skipping for repetitive animations.

Do not add unnecessary animation to every static object.

---

# 18. RESPONSIVE DESIGN: ANDROID FIRST, PC READY

The game must remain usable on mobile.

Do not design a PC-only HUD and simply shrink it for Android.

## Android requirements

- Readable typography.
- Touch-friendly controls.
- Appropriate hit areas.
- Responsive panels.
- Clear contextual actions.
- No dependence on hover.
- Camera controls that work with touch.
- Proper safe-area handling.
- Manageable panel density.
- Appropriate animation performance.

## PC requirements

Prepare for:
- Mouse selection.
- Hover tooltips.
- Keyboard shortcuts where supported.
- Higher-resolution UI.
- More visible information panels.
- Larger campaign viewport.

The same design system should adapt to both environments.

## Required screen tests

At minimum:
- 1280x720.
- 1640x720.
- Common Android portrait resolution.
- Common Android landscape resolution.

The campaign should remain readable and functional at each supported aspect ratio.

Do not assume every user will play in landscape without verifying the current product requirements.

---

# 19. PERFORMANCE AND RENDERING ARCHITECTURE

Visual quality must not destroy mobile performance.

Inspect the existing Phaser 4 rendering pipeline before deciding on implementation.

Use appropriate techniques:
- Texture atlases.
- Sprite pooling.
- Animation reuse.
- Camera culling.
- Efficient terrain batching.
- Controlled draw calls.
- Asset loading by scene or region.
- Appropriate texture resolution.
- Reduced effects on lower-end devices.
- Limited particle counts.
- Efficient update loops.
- Avoiding unnecessary per-frame allocations.

Do not render every off-screen entity at full animation complexity.

Do not create a separate expensive object for every soldier in every campaign army.

Use representative miniatures and scalable formations.

The system must support the actual campaign map size and expected number of armies and settlements.

Measure performance instead of assuming that an implementation is optimized.

---

# 20. ACCESSIBILITY AND READABILITY

The game must remain understandable.

Do not sacrifice clarity for decoration.

Requirements:
- Strong contrast.
- Readable typography.
- Distinct selection indicators.
- Clear disabled states.
- Consistent status symbols.
- Tooltips for unfamiliar mechanics.
- Text scaling where supported.
- No reliance on color alone.
- Clear separation between interactive and decorative objects.

The map must communicate important strategic information even when zoomed out.

When zoomed in, the world should reveal additional visual detail.

---

# 21. IMPLEMENTATION ARCHITECTURE

Before implementing, inspect the existing codebase.

Identify:
- Phaser scene structure.
- Campaign renderer.
- Battle renderer.
- Terrain rendering.
- Hex coordinate system.
- Camera implementation.
- Army marker implementation.
- Army movement implementation.
- Settlement renderer.
- Building management interface.
- HUD architecture.
- Asset loading.
- Animation system.
- Save/load integration.
- Mobile rendering constraints.

Prepare a technical architecture for the visual overhaul.

Recommended conceptual systems:

### CampaignVisualRenderer
Responsible for the visual presentation of campaign entities and terrain.

### TerrainVisualManager
Maps authoritative terrain and elevation data to visual assets.

### SettlementVisualManager
Maps settlement ownership, tier and building state to settlement artwork.

### BuildingVisualManager
Maps building types, levels and states to building artwork.

### ArmyVisualManager
Maps faction and army composition to campaign miniatures.

### ArmyAnimationController
Controls idle, walking, turning and stopping animations.

### FogVisualController
Applies authoritative visibility state to campaign rendering.

### CampaignHUD
Owns the campaign interface and visual hierarchy.

### AssetRegistry
Centralizes asset references and metadata.

These are proposed responsibilities, not mandatory class names. Follow existing project conventions.

Do not create duplicate systems if the existing architecture already performs these responsibilities.

---

# 22. IMPLEMENTATION PHASES

Do not attempt to implement the entire overhaul in one unreviewed change.

Use the following sequence.

## PHASE 0 — FULL VISUAL AUDIT

Inspect the entire project.

Deliver:
- Existing visual asset inventory.
- Placeholder inventory.
- Missing asset inventory.
- Rendering architecture report.
- Current UI/UX audit.
- Animation audit.
- Mobile performance risks.
- Proposed asset structure.
- Implementation dependencies.
- Visual overhaul roadmap.

Do not change gameplay.

Do not mass-generate artwork.

## PHASE 1 — MASTER ART BIBLE AND VISUAL PROTOTYPES

Create the visual design system.

Produce:
- Campaign perspective standard.
- Terrain art standard.
- Character art standard.
- Building art standard.
- Settlement art standard.
- HUD design system.
- Animation standard.
- Color palette.
- Typography.
- Asset sizing and export specifications.

Create the seven prototype deliverables described in Section 16.

Ensure all prototypes belong to one consistent art direction.

Do not mass-produce assets before the art direction is established.

## PHASE 2 — TERRAIN AND CAMPAIGN MAP RENDERER

Implement:
- Terrain assets.
- Terrain transitions.
- Elevation visuals.
- Environmental decorations.
- Water.
- Corruption.
- Fog of War presentation.
- Zoom-aware rendering.

The campaign map should visibly transform into a detailed miniature world.

## PHASE 3 — SETTLEMENTS AND BUILDINGS

Implement:
- Faction-specific settlement visuals.
- Five settlement tier appearances.
- Building asset integration.
- Visual building slots.
- Building selection.
- Building previews.
- Construction visuals.
- Upgrade visuals.
- Existing building states.

Preserve all current settlement and building rules.

## PHASE 4 — ARMY CHARACTERS AND ANIMATED MOVEMENT

Implement:
- Four human faction army representatives.
- Aswang creature representatives.
- Faction banners.
- Army selection visuals.
- Army composition panels.
- Idle animations.
- Walking animations.
- Turning and stopping.
- Path-following movement presentation.

Preserve all campaign movement rules.

## PHASE 5 — COMPLETE HUD AND UI/UX

Implement:
- Resource bar.
- Turn and day/night indicators.
- Army panel.
- Settlement panel.
- Terrain panel.
- Building interface.
- Event feed.
- Notifications.
- Encounter presentation.
- Contextual action panels.
- Tooltips.
- Responsive controls.

## PHASE 6 — EVENTS, IMPROVEMENTS AND SUPERNATURAL ART

Implement:
- Messenger portraits.
- Event illustrations.
- Resource icons.
- Improvement visuals.
- Portal visuals.
- Corruption visuals.
- Aswang effects.

## PHASE 7 — BATTLE AND CAMPAIGN VISUAL CONSISTENCY

Review both rendering modes.

Ensure that campaign characters and battle characters belong to the same faction designs and visual identity.

Preserve existing battle behavior.

## PHASE 8 — PERFORMANCE, POLISH AND QUALITY ASSURANCE

Test:
- Android performance.
- Campaign map rendering.
- Camera movement.
- Zoom.
- Large army counts.
- Multiple settlements.
- Fog of War.
- Save/load.
- Movement animation.
- Building construction.
- HUD responsiveness.
- All required screen sizes.

Resolve visual and performance defects before declaring completion.

---

# 23. TESTING AND ACCEPTANCE CRITERIA

The overhaul is not complete simply because new artwork has been added.

It must meet the following standards.

## Campaign map
- Terrain types are visually distinguishable.
- Terrain transitions look natural.
- Elevation is visible.
- Hex gameplay remains accurate.
- Fog of War works correctly.
- The map remains readable at different zoom levels.
- The world does not look like disconnected colored hexes.

## Settlements
- All five tiers have distinguishable visuals.
- All four human factions have recognizable architecture.
- Settlement visuals reflect actual campaign state.
- Buildings appear only when appropriate.
- Ownership transfer updates visual identity correctly.

## Buildings
- All approved building types have artwork.
- Building slots are visually represented.
- Construction and completion states are visible.
- Building levels are distinguishable where designed.
- Costs and requirements match authoritative data.
- No visual change modifies building gameplay.

## Armies
- Every human faction has a distinct campaign character.
- Aswang armies are represented by monsters.
- Banners are visible.
- Soldier counts remain accurate.
- Army composition is preserved.
- Movement is animated.
- Movement follows legal campaign paths.
- Save/load does not create visual/state mismatches.

## HUD
- Consistent design language.
- Readable typography.
- Appropriate responsive layouts.
- Functional controls.
- Clear selection and disabled states.
- No overlapping or inaccessible panels.
- All important information is accessible.

## Performance
- No unnecessary sprite creation.
- No unbounded particle effects.
- No excessive off-screen animation.
- No major rendering regressions.
- Smooth camera and movement presentation on target devices.

## Regression
Run:
- npm run check.
- Existing unit tests.
- Existing integration tests.
- Existing campaign tests.
- Existing battle tests.
- Existing save/load tests.
- Existing AI tests.
- 1280x720 smoke test.
- 1640x720 smoke test.
- Android build and device testing when available.

Do not report a test as passed unless it was actually executed.

Do not report deployment success until the required CI and deployment checks pass.

---

# 24. REQUIRED DELIVERABLES

At completion, provide:

1. Visual audit report.
2. Master art bible.
3. Asset inventory.
4. Missing asset list.
5. Centralized asset manifest.
6. Terrain rendering implementation.
7. Settlement rendering implementation.
8. Building visual and construction interface.
9. Campaign army visual system.
10. Army animation system.
11. HUD and UI/UX overhaul.
12. Event and notification artwork.
13. Resource and improvement artwork.
14. Aswang and corruption visual system.
15. Responsive layouts.
16. Performance report.
17. Test results.
18. Remaining placeholder list.

Maintain a clear distinction between:
- Fully implemented.
- Partially implemented.
- Using temporary placeholder artwork.
- Awaiting final art assets.
- Blocked by technical limitations.

Never label a placeholder as completed production art.

---

# 25. FINAL QUALITY BAR

Gates of Biringan must not look like a basic indie strategy prototype.

The desired visual experience is:

A detailed miniature world, inspired by the geography, cultures, architecture and folklore of the Philippines, presented through a sophisticated grand-strategy interface.

The world should feel alive.

The armies should feel like actual forces moving across the landscape.

The settlements should feel like growing civilizations.

The buildings should feel like physical places.

The terrain should communicate geography and strategic opportunity.

The Aswang should feel genuinely supernatural and threatening.

The interface should feel professionally designed and carefully crafted.

The entire game must share one coherent visual identity.

Do not prioritize quantity over quality.

Do not generate hundreds of inconsistent assets.

Establish the art direction, approve the prototypes, build the asset pipeline, and then scale production.

**The ultimate goal: When a player opens Gates of Biringan, they should immediately feel that they are looking at a premium, living, Philippine-inspired dark fantasy grand strategy world—not a prototype with a map and some icons.**

This is the visual standard we are building toward.