# Batch 21 (P14): the Aswang world

Corruption today is a flat purple hex overlay, and a Portal has one picture. This batch paints corrupted land and the Portal's states.
Eight images. **One per chat. Attach both style keys and the delivered `portal_active.png`** every time, plus the image named in
"Attach". Aswang palette (art bible): void black #101319, corruption purple #4B2A5A and #6B3D7A, magenta glow #C04FB5, sickly violet #B070C8.

**Style line:**
> Match the painting style, light direction and colour palette of the attached reference images exactly. The land is being corrupted by the Aswang, creatures of Philippine folklore: vegetation withers, the ground stains violet-black, faint magenta light seeps from cracks. Original design.

| # | id | Canvas and background | Attach | Prompt (after the style line) |
|---|---|---|---|---|
| 1 | `terrain_corrupted_ground` | 1024 x 1024, opaque, seamless, flat top-down | `terrain_plains_ground.png` | Ground texture of corrupted grassland seen from directly above: grass turning grey and violet, patches of dark stained soil, thin cracks with a faint magenta glow. Must tile seamlessly in both directions. No objects, no text. |
| 2 | `terrain_blighted_ground` | 1024 x 1024, opaque, seamless, flat top-down | `terrain_plains_ground.png` | Ground texture of fully blighted land seen from directly above: cracked violet-black earth, ash, dead roots, glowing magenta fissures. Must tile seamlessly in both directions. No objects, no text. |
| 3 | `deco_dead_trees` | 1024 x 1024, transparent | `deco_forest_trees_a.png` | A cluster of three dead, twisted trees with bare grey branches and violet-black bark, the same size and view as the attached trees. |
| 4 | `deco_withered_palms` | 1024 x 1024, transparent | `deco_palms_a.png` | Two withered coconut palms with drooping grey-brown fronds and dark stained trunks, the same size and view as the attached palms. |
| 5 | `deco_corrupted_rocks` | 1024 x 1024, transparent | `deco_rocks_a.png` | A cluster of dark rocks wrapped in creeping black balete roots, small magenta glowing cracks. |
| 6 | `deco_balete_roots` | 1024 x 1024, transparent | — | A spreading tangle of black balete tree roots creeping over the ground, flat and low, as if invading the land, faint magenta glow where roots meet. Seen from above at about 55 degrees. |
| 7 | `portal_damaged` | 1024 x 1024, transparent | `portal_active.png` | The exact same Portal as the attached image, damaged in battle: cracked dark stone, some balete roots torn and burning, its magenta glow flickering and weaker. Same size, view and light. |
| 8 | `portal_destroyed` | 1024 x 1024, transparent | `portal_active.png` | The exact same Portal as the attached image, destroyed: a collapsed ring of broken dark stone and dead roots, no glow, a wisp of grey smoke. Same size, view and light. |

Objects (3 to 8): elevated three-quarter view looking down at about 55 degrees, light from the upper left, isolated and centred with wide
empty margin, fully transparent background, no ground patch, no shadow, no text.

**Acceptance:** textures tile without seams; the corruption reads clearly at map size but does not overpower the land; the Portal states
are recognisably the same structure; no text.

**After this batch:** corrupted and blighted hexes are painted with these textures and dead decorations instead of the purple overlay;
Portals show their state.
