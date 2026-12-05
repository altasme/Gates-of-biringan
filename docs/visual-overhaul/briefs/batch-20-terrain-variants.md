# Batch 20 (P13): terrain variants and edge pieces

Every terrain has one ground texture and one decoration set today, so large areas repeat visibly. This batch adds variants and the coast
and riverbank pieces. Twenty images in two groups: send ground textures (group A) as one zip and objects (group B) as another.

**Rules:** one image per ChatGPT chat. Attach both style keys and **the delivered image of the same terrain** (for example
`terrain_forest_ground.png` when making a forest variant) so the colour and density match exactly.

**Style line:**
> Match the painting style, light and colour palette of the attached reference images exactly; the new image must sit seamlessly next to the attached one.

## Group A: ground textures (opaque, seamless, flat top-down, 1024 x 1024)

**Closing line:**
> Painted flat from directly above, as a ground texture. Must tile seamlessly in both directions. No objects taller than tufts and pebbles, no shadows of objects, no text.

| # | id | The texture's line |
|---|---|---|
| 1 | `terrain_plains_ground_b` | Green grassland of a tropical island with a few dry yellow patches and small wildflowers, a different pattern from the attached. |
| 2 | `terrain_plains_ground_c` | Green grassland with faint worn foot paths and scattered pebbles. |
| 3 | `terrain_forest_ground_b` | Shaded forest floor: dark leaf litter, ferns and roots. |
| 4 | `terrain_forest_ground_c` | Forest floor with moss patches and fallen palm fronds. |
| 5 | `terrain_hills_ground_b` | Grassy hill ground with patches of bare red earth. |
| 6 | `terrain_hills_ground_c` | Hill grass with low shrubs and scattered stones. |
| 7 | `terrain_mountains_ground_b` | Rocky mountain ground: grey stone, scree and thin grass. |
| 8 | `terrain_mountains_ground_c` | Mountain ground with dark volcanic rock and lichen. |
| 9 | `terrain_coast_ground_b` | Pale sand beach with shells and driftwood bits. |
| 10 | `terrain_swamp_ground_b` | Swamp ground: dark mud, pools of still water and reeds seen from above. |
| 11 | `terrain_swamp_ground_c` | Mangrove swamp ground with tangled roots in shallow water. |
| 12 | `terrain_river_water_b` | Clear tropical river water with gentle current lines and a few lily pads. |

## Group B: objects (transparent, 1024 x 1024, elevated three-quarter view at about 55 degrees, light from the upper left)

**Closing line:**
> Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left, matching the attached object in scale. Isolated, centred with wide empty margin, fully transparent background, no ground patch, no shadow, no text.

| # | id | Attach | The object's line |
|---|---|---|---|
| 13 | `deco_mountain_b` | `deco_mountain_a.png` | A different mountain: a steep twin-peaked mountain with forested lower slopes and bare rock above. |
| 14 | `deco_mountain_c` | `deco_mountain_a.png` | A broad volcano-like mountain with a wide base and a gentle smoking summit. |
| 15 | `deco_forest_trees_b` | `deco_forest_trees_a.png` | A cluster of three tropical hardwood trees with broad dark canopies, different shapes from the attached. |
| 16 | `deco_palms_b` | `deco_palms_a.png` | A cluster of two leaning coconut palms and a banana plant. |
| 17 | `deco_rocks_b` | `deco_rocks_a.png` | A cluster of mossy boulders with a fern. |
| 18 | `deco_hill_mound_b` | `deco_hill_mound_a.png` | A rounded grassy hill with a small rock outcrop on top. |
| 19 | `edge_coast` | `terrain_coast_ground.png` | A short straight strip of shoreline seen from above at the same angle: sand meeting shallow turquoise water with a soft line of foam, tileable left to right, transparent above the sand and below the water's fade. |
| 20 | `edge_riverbank` | `terrain_river_water.png` | A short straight strip of riverbank: grass meeting river water with reeds and a few stones along the bank, tileable left to right, transparent beyond both sides' fades. |

**Acceptance:** ground textures tile without seams and sit next to the originals without a visible change of colour; objects match the
originals' size and view; no text.
