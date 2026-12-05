# Batch 22 (P15): tile improvements, level 1

The eight tile improvements built on territory hexes are drawn with placeholder art today. Eight images, level 1 (levels 2 and 3 follow
the same method as `batch-18-building-levels.md` once these are in). **One per chat. Attach both style keys, the ground texture of the
improvement's terrain and the faction hall named in the table.**

Unlike buildings, an improvement covers most of its hex, so it is painted **on its own small patch of ground** with soft irregular edges
that fade to transparent.

**Style line:**
> Match the painting style, light direction and colour palette of the attached reference images exactly.

**Closing line:**
> Painted as a small diorama piece on its own patch of the attached ground, about as wide as one hex, with soft irregular edges that fade to full transparency so it sits on the terrain. Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. Centred with wide empty margin, 1024 x 1024, no people, no text. Bold, readable shapes: it is shown about 70 px wide on the map.

| # | id | Faction (attach) | Terrain (attach) | The improvement's line |
|---|---|---|---|---|
| 1 | `improvement_rice_paddies_l1` | Lusong (`settle_lusong_hall.png`) | plains | Lowland rice paddies of the Kingdom of Lusong: flooded rectangular fields with bright green rice shoots, low earthen dikes and a small bamboo field hut with a red pennant. |
| 2 | `improvement_island_gardens_l1` | Pintado (`settle_pintado_hall.png`) | plains | Pintado island gardens: mixed plots of taro, yams and banana plants fenced with bamboo near a coconut palm, a small drying rack. |
| 3 | `improvement_irrigated_fields_l1` | Sultanates (`settle_sultanates_hall.png`) | plains | Irrigated fields of the Sultanates: rice and corn plots fed by a small canal with a wooden sluice gate, a green pennant on a post. |
| 4 | `improvement_rice_terraces_l1` | Highland (`settle_highland_hall.png`) | hills | Highland rice terraces: curved stepped terraces with dry-stone retaining walls on a slope, flooded with water and rice shoots. |
| 5 | `improvement_root_gardens_l1` | Highland (`settle_highland_hall.png`) | plains | Highland root gardens: mounded beds of sweet potato and taro with stone borders and a small thatched tool hut. |
| 6 | `improvement_gold_mine_l1` | any (`settle_lusong_hall.png`) | mountains | A small precolonial gold mine on a rocky slope: a timber-framed tunnel mouth, a sluice of split bamboo washing gravel, baskets of ore. No modern machinery. |
| 7 | `improvement_lumber_yard_l1` | any (`settle_lusong_hall.png`) | forest | A lumber yard in a forest clearing: stacked logs, a saw pit with a log across it, tree stumps and a small thatched shelter. |
| 8 | `improvement_iron_diggings_l1` | any (`settle_highland_hall.png`) | hills | Iron diggings: shallow open pits in reddish earth, piles of dark ore, a small clay smelting furnace with bamboo bellows. |

**Acceptance:** each piece fills most of a hex footprint, its edges fade cleanly with no hard rectangle, the faction pieces show their
culture, the shared ones (6 to 8) are culturally neutral; no text.
