# Batch 26 (P20): premium HUD pictures and ornaments (BV-117)

The HUD now has places for pictures that make the campaign screen feel like a commercial strategy game: a ruler portrait in the faction
medallion, a picture on the selection card (a general for an army, the settlement for a settlement, the land for a hex), and five
ornaments. **Until each image arrives, the game shows a placeholder in its place** with the text "IMAGE NEEDED", the asset id and the
aspect ratio, so you can see exactly where it goes and what shape it must be. The drawn ornaments already work; the painted ones replace them.

27 images. **One per chat.** Attach both style keys (`art-source/concept_style_world.png`, `art-source/concept_style_miniatures.png`).
For faction pictures also attach the faction sheet (`docs/art/reference-*.webp`) and that faction's messenger portrait
(`art-source/portrait_messenger_<faction>.png`) so the people match. For Aswang pictures attach `art-source/portal_active.png`.

**Style line (every prompt starts with it):**
> Match the painting style, light and colour palette of the attached reference images exactly. Original design, inspired by the precolonial Philippines.

**Faction lines:**

| Faction | id part | Faction line |
|---|---|---|
| tagalog | `lusong` | Of The Kingdom of Lusong: precolonial Tagalog-inspired, red and gold, gold jewellery, finely woven cloth. |
| pintado | `pintado` | Of The Pintado Confederacy: precolonial coastal Visayan-inspired, full-body tattoos, black and orange. |
| moro | `sultanates` | Of The Sultanates of the South: precolonial southern Philippine-inspired, okir carving, green, gold and red; no Middle-Eastern costume. |
| cordillera | `highland` | Of The Highland Clans: precolonial Cordillera-inspired, woven red-and-black cloth, beads, carved wood. |
| aswang | `aswang` | A creature of Philippine folklore, an original design: void black #101319, corruption purple #4B2A5A and #6B3D7A, magenta glow #C04FB5. Menacing, not gory. |

## Portraits (10)

**Closing line (portraits):**
> A painted portrait, head and shoulders, three-quarter view, soft painted background of warm light and mist, the face clearly lit. Humans look like real people. No text, no frame, no border.

| # | id | Shape | The portrait's line (after the style and faction lines) |
|---|---|---|---|
| 1 to 5 | `portrait_ruler_<id part>` | **1:1**, 1024 x 1024 | The faction's ruler: a dignified leader in rich ceremonial dress and gold regalia, calm and commanding. (Aswang: the Queen of Biringan, a beautiful but uncanny figure with glowing magenta eyes and a crown of black balete roots.) The face is centred: the game shows it in a round medallion. |
| 6 to 10 | `portrait_general_<id part>` | **4:5**, 1024 x 1280 | The faction's war leader in battle dress: armour of the culture, a weapon on the shoulder, a war banner behind. (Aswang: a hulking Aswang warlord with a hood of black leaves and glowing eyes.) |

## Selection cards (12)

**Closing line (cards):**
> A painted scene in a tall card, **4:5**, 1024 x 1280, the subject in the middle third, warm late-afternoon light from the upper left, no people in close-up, no text, no frame, no border.

| # | id | The card's line (after the style line, and the faction line for faction cards) |
|---|---|---|
| 11 to 14 | `card_settlement_<id part>` | A stilt village of the culture seen from the ground at the edge of the fields: houses of the faction's kind, smoke from cooking fires, banners. |
| 15 | `card_portal` | The Aswang Portal of the attached `portal_active.png` seen from the ground at night, a magenta void glowing in its arch of black balete roots. |
| 16 | `card_terrain_plains` | Open grassland with scattered trees and a distant line of hills. |
| 17 | `card_terrain_forest` | Deep tropical forest: tall trees, ferns and vines, light falling through the canopy. |
| 18 | `card_terrain_mountains` | Steep green mountains with mist in the valleys and a rocky peak. |
| 19 | `card_terrain_hills` | Rolling green hills with a footpath and a lone tree. |
| 20 | `card_terrain_river` | A broad slow river with reeds and a bamboo raft tied to the bank. |
| 21 | `card_terrain_coast` | A sandy shore with outrigger boats pulled up under coconut palms. |
| 22 | `card_terrain_swamp` | A mangrove swamp: still dark water, roots and low mist. |

## Ornaments (5)

Transparent background, antique gold with a dark outline like the delivered HUD kit (`art-source/hud_*.png`, attach `hud_tile.png` and
`hud_end_turn.png` as the style for these), lit from the upper left, no text.

| # | id | Shape | The ornament's line (after the style line) |
|---|---|---|---|
| 23 | `hud_medallion_ring` | **1:1**, 1024 x 1024 | A round gold medallion ring: a thick turned-gold rim with a beaded inner edge and four small square bosses at the top, bottom, left and right. The inside of the ring is EMPTY and fully transparent (a portrait shows through it); the ring is about 12 % of the diameter. |
| 24 | `hud_turn_medallion` | **1:1**, 1024 x 1024 | A round gold sun-dial medallion for the turn counter: an outer ring of small sun rays, a gold rim, and a flat dark lacquer centre (navy-black) left PLAIN (the game writes the round number on it). |
| 25 | `hud_minimap_frame` | **6:5**, 1440 x 1200 | A rectangular map frame: carved gold bevel with diamond bosses at the four corners and a small sun crest at the top centre. The window inside is EMPTY and fully transparent; the frame is about 4 % of the width. |
| 26 | `hud_portrait_frame` | **4:5**, 1024 x 1280 | A tall picture frame: carved gold bevel, a small arch-shaped crest at the top centre, corner bosses. The window inside is EMPTY and fully transparent; the frame is about 6 % of the width. |
| 27 | `hud_ribbon` | **6:1**, 1536 x 256 | A horizontal cloth banner ribbon in deep crimson with gold-embroidered borders and swallow-tail (notched) ends on both sides, slight folds. The middle is plain (the game writes on it) and can be stretched sideways. |

**Acceptance:** portraits and cards match the messengers' painting style; humans look human; the medallion, minimap and portrait frames
have empty transparent windows; the ribbon's middle is plain; no text anywhere.

## Checklist (every id in this batch)
- [ ] `portrait_ruler_lusong`
- [ ] `portrait_ruler_pintado`
- [ ] `portrait_ruler_sultanates`
- [ ] `portrait_ruler_highland`
- [ ] `portrait_ruler_aswang`
- [ ] `portrait_general_lusong`
- [ ] `portrait_general_pintado`
- [ ] `portrait_general_sultanates`
- [ ] `portrait_general_highland`
- [ ] `portrait_general_aswang`
- [ ] `card_settlement_lusong`
- [ ] `card_settlement_pintado`
- [ ] `card_settlement_sultanates`
- [ ] `card_settlement_highland`
- [ ] `card_portal`
- [ ] `card_terrain_plains`
- [ ] `card_terrain_forest`
- [ ] `card_terrain_mountains`
- [ ] `card_terrain_hills`
- [ ] `card_terrain_river`
- [ ] `card_terrain_coast`
- [ ] `card_terrain_swamp`
- [ ] `hud_medallion_ring`
- [ ] `hud_turn_medallion`
- [ ] `hud_minimap_frame`
- [ ] `hud_portrait_frame`
- [ ] `hud_ribbon`
