# Batch 2: terrain prototype assets (prototype 1)

**Only after Batch 1 is approved.** Generate **one image per chat message**, and attach **both approved style keys** (`concept_style_world.png`, `concept_style_miniatures.png`) every time. Start every prompt with the style line below. Name each PNG with its asset id and upload it here. I run each through the intake tool (transparency, seams, margins, size) and show it on the real map before asking for the next.

**Style line (first line of every prompt):**
> Match the painting style, light direction, colour palette and level of detail of the attached reference images exactly.

**Order:** 1 to 7 are ground textures (seamless, opaque). 8 to 14 are map objects (transparent, isolated). Send them back in groups of 2 to 4 (BV-93).

---

## Ground textures (seamless, 1024 x 1024, opaque)
Shared rules for 1 to 7:
- **Type:** seamless tileable ground texture (map terrain).
- **View:** straight down, top-down, flat. No horizon, no perspective, no objects taller than low grass or pebbles.
- **Light:** soft and even, a faint warm tint from the upper left, no strong directional shadows (the engine adds relief).
- **Tiling:** the texture must tile without visible seams on all four edges.
- **Detail size:** small, so it reads at about 2 texels per screen pixel. Avoid big unique features that would repeat noticeably.
- **Never:** text, borders, vignettes, light falloff at the edges.

| # | id | Prompt after the style line |
|---|---|---|
| 1 | `terrain_plains_ground` | A seamless tileable top-down texture of lush tropical grassland: short green grass with gentle colour variation, small patches of lighter dry grass, a few tiny wildflowers and pebbles, soft hand-painted brush texture, muted natural greens. Flat top-down view, even soft light, tiles seamlessly on all edges. |
| 2 | `terrain_forest_ground` | A seamless tileable top-down texture of a jungle forest floor seen from above through the canopy: dense dark green leaf canopy clusters with small gaps showing shaded undergrowth, varied leaf greens, soft hand-painted brush texture. Flat top-down view, tiles seamlessly on all edges. |
| 3 | `terrain_hills_ground` | A seamless tileable top-down texture of grassy highland hills: olive and yellow-green grass with exposed brown earth patches and scattered small stones, soft hand-painted brush texture. Flat top-down view, tiles seamlessly on all edges. |
| 4 | `terrain_mountains_ground` | A seamless tileable top-down texture of rocky mountain ground: grey-brown weathered stone, cracked rock plates, gravel and sparse tufts of hardy grass, soft hand-painted brush texture, muted greys and browns. Flat top-down view, tiles seamlessly on all edges. |
| 5 | `terrain_river_water` | A seamless tileable top-down texture of clear shallow river water: calm blue-green water with soft light ripples and faint reflections, slightly darker deeper streaks, soft hand-painted brush texture. Flat top-down view, tiles seamlessly on all edges. |
| 6 | `terrain_coast_ground` | A seamless tileable top-down texture of a tropical sandy shoreline: warm pale sand with small shells, pebbles and darker damp sand streaks, soft hand-painted brush texture. Flat top-down view, tiles seamlessly on all edges. |
| 7 | `terrain_swamp_ground` | A seamless tileable top-down texture of a dark marsh: murky green-brown standing water patches between mud and mossy clumps, floating leaves, soft hand-painted brush texture, muted dark greens and browns. Flat top-down view, tiles seamlessly on all edges. |

**Acceptance (intake checks):** 1024 x 1024; opaque; edge seam difference below the threshold; no single feature larger than about one eighth of the image.

---

## Map objects (transparent, isolated, 1024 x 1024)
Shared rules for 8 to 14:
- **Type:** map object sprite, standing on the campaign map.
- **View:** elevated three-quarter view, looking down at about 55 degrees, orthographic.
- **Light:** warm key light from the upper left; the shaded side faces lower right.
- **Composition:** one object only, centred, the whole object visible with about 12 % empty margin on every side, base near the lower third of the image.
- **Background:** transparent PNG. If transparency is not possible: a perfectly flat plain white background.
- **No ground, no grass patch, no cast shadow on the ground** (the engine adds the contact shadow). Self-shading on the object is fine.
- **Never:** text, borders, multiple separate objects (unless the brief asks for a cluster).

| # | id | Target size on map (zoom 1) | Prompt after the style line |
|---|---|---|---|
| 8 | `deco_forest_trees_a` | about 40 px tall | A single cluster of three tropical jungle trees of different heights with full rounded leafy canopies and visible trunks, seen from an elevated three-quarter view looking down at about 55 degrees. Isolated object on a transparent background, no ground, no shadow on the ground, centred with empty margin around it. |
| 9 | `deco_palms_a` | about 38 px tall | A single cluster of two coconut palm trees with curved trunks and drooping fronds, one taller than the other, seen from an elevated three-quarter view looking down at about 55 degrees. Isolated object on a transparent background, no ground, no shadow on the ground, centred with empty margin around it. |
| 10 | `deco_rocks_a` | about 18 px tall | A small cluster of three weathered grey-brown boulders with a few tufts of grass between them, seen from an elevated three-quarter view looking down at about 55 degrees. Isolated object on a transparent background, no ground, no shadow on the ground, centred with empty margin around it. |
| 11 | `deco_hill_mound_a` | about 60 px wide | A single rounded grassy hill mound with gentle slopes, olive-green grass, a few exposed earth patches and small stones, its lit slope facing upper left and its shaded slope lower right, seen from an elevated three-quarter view looking down at about 55 degrees. Isolated landform on a transparent background, no surrounding ground, centred with empty margin around it. |
| 12 | `deco_mountain_a` | about 84 px wide, 96 px tall | A single rocky mountain peak with steep cliffs, exposed grey stone, a few patches of green vegetation low on its slopes and small stone rice terraces on its lower side, lit from the upper left with the shaded faces to the lower right, seen from an elevated three-quarter view looking down at about 55 degrees. Isolated landform on a transparent background, no surrounding ground, centred with empty margin around it. |
| 13 | `deco_swamp_reeds_a` | about 30 px tall | A single swamp cluster: tall reeds, a small dead twisted tree and a lily pad patch, muted dark greens and browns, seen from an elevated three-quarter view looking down at about 55 degrees. Isolated object on a transparent background, no water surface, no shadow on the ground, centred with empty margin around it. |
| 14 | `portal_active` | about 70 px tall | An Aswang portal from Philippine folklore: a dark stone arch carved with skull motifs, wrapped and cracked by twisted balete tree roots, with a swirling magenta-violet glow inside the arch, seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. Threatening and culturally grounded, not generic purple magic. Isolated object on a transparent background, no ground, no shadow on the ground, centred with empty margin around it. |

**Acceptance (intake checks):** 1024 x 1024; transparent background, or a flat white one the tool can remove; the object's bounding box at least 8 % away from every edge; a single connected object (or the requested cluster); light from the upper left (reviewed by eye).

---

## Later batches (written after this one is approved)
- **Batch 3:** Small Village prototype (prototype 2). Per faction: a stilt house, a hall (barangay hall, warrior lodge, river market, clan assembly hall); first the Kingdom of Lusong alone.
- **Batch 4:** human army miniature (prototype 3), one faction first, as a base figure plus a **part sheet** for the cut-out animation (prototype 7).
- **Batch 5:** Kapre miniature (prototype 4), base figure plus part sheet.
- **Batch 6:** construction interface and HUD kit (prototypes 5 and 6): panel frame, buttons, 5 resource icons, 3 building illustrations (Barracks, Granary, Palisade), a scaffolding overlay, one messenger portrait.
