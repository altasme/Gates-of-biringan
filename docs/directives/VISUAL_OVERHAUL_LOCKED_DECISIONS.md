Lock the following decisions before Phase 1.

### 1. Canonical faction names

The official player-facing faction names are:

- Kingdom of Lusong
- The Pintado Confederacy
- The Sultanates of the South
- The Highland Clans
- Aswang

These names supersede Tagalog Rajahnate, Visayan Pintado, Moro Sultanate and Cordillera Highland Alliance as displayed faction names.

Preserve existing internal faction IDs, enums, database keys, serialized identifiers and save compatibility. This is a presentation and naming change only. Do not migrate or redesign faction systems.

### 2. Art production route

Use a hybrid production approach, with actual externally produced or AI-generated artwork as the final visual assets.

External artwork should cover terrain, settlements, buildings, characters, army miniatures, Aswang creatures, banners, portraits, environmental objects and other major game assets.

Use Phaser 4 and TypeScript for rendering, layering, animation, lighting, shadows, particle effects, camera behavior, visual transitions and UI.

Code-drawn geometric artwork is acceptable for temporary placeholders, simple interface elements and functional overlays. It is not acceptable as the final art for major game objects.

Establish consistent asset dimensions, perspective, scale, lighting, export formats and visual standards before mass-producing assets.

### 3. Screen orientation

The game is landscape-only.

Portrait-mode support is NOT required. Remove portrait-mode testing from the acceptance criteria.

Focus on responsive landscape layouts for Android and PC. Retain 1280x720 and 1640x720 as required desktop test resolutions, alongside representative Android landscape resolutions.

Do not redesign the game around portrait orientation.

### 4. Campaign scene ownership and parallel development

We will develop campaign mechanics and the visual overhaul in parallel, but ownership must be clearly separated.

**Campaign development session owns:**
- Authoritative campaign scenes and scene orchestration.
- Campaign state.
- Turn management.
- Army movement and pathfinding.
- Combat and encounter triggers.
- Settlements and ownership.
- Economy and resources.
- Building and recruitment rules.
- Fog of War and vision.
- Save/load.
- Gameplay events and validation.

**Visual overhaul session owns:**
- Art direction and asset specifications.
- Artwork and asset production.
- Asset manifests and registries.
- Terrain visual rendering.
- Settlement and building visual rendering.
- Army miniature rendering.
- Army animation controllers.
- Visual effects.
- HUD components and presentation.
- Visual transitions and presentation logic.

The visual overhaul must consume authoritative campaign state and events. It must never become a second source of gameplay truth.

The campaign development session retains ownership of existing shared campaign scene files. Do not have both sessions edit the same scene files simultaneously.

Implement visual features through separate modules, renderers and clearly defined interfaces wherever possible. If an existing scene requires modification for integration, coordinate a narrowly scoped change with its owner.

Before editing, inspect the repository and identify the exact files each session owns. Do not assume file ownership based on filenames.

### 5. Phase 1 authorization

Proceed with Phase 0 audit and Phase 1 art direction/prototypes using these decisions.

Do not mass-produce assets before the visual prototypes are reviewed.

The first approval milestone remains:
1. Campaign terrain scene.
2. Human faction army miniatures.
3. Aswang army miniature.
4. Settlement visual.
5. Building construction interface.
6. Complete landscape HUD.
7. Army walking animation.

Preserve all approved gameplay rules. Any proposed gameplay change must be documented separately and submitted for approval.

Report the architecture, file ownership, asset requirements and implementation plan before making broad changes.