# Batch 19 (P12): settlement tiers, Large Village to Capitol

The map shows every settlement as a Small Village today. Larger tiers (Large Village, Town, City, Capitol) are composed by the engine
from more houses, a wall ring and, for the Capitol, a landmark. Four images per faction, sixteen in total. Send each faction as its own zip.

**Rules for every image:** one image per ChatGPT chat. Attach both style keys, the faction sheet (`docs/art/reference-*.webp`) and the
faction's delivered hall and two houses (`settle_<faction>_hall.png`, `settle_<faction>_house_a.png`, `_house_b.png`) so the new pieces
match them in size, view and detail. Prompt = **style line + faction line + the piece's line + closing line**. Transparent background.

**Style line:**
> Match the painting style, light direction and colour palette of the attached reference images exactly.

**Closing line:**
> Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left, matching the scale of the attached village pieces. One isolated object, whole and centred with wide empty margin, on a 1024 x 1024 canvas, fully transparent background, no ground patch, no shadow, no people, no text. Bold, simple shapes: houses are shown about 22 px wide on the map.

**Faction lines:**

| Faction | Faction line |
|---|---|
| Lusong | A piece of a village of The Kingdom of Lusong: precolonial Tagalog-inspired, timber and bamboo on stilts, steep thatched nipa roofs, woven bamboo walls, red and gold accents. An original design. |
| Pintado | A piece of a village of The Pintado Confederacy: precolonial coastal Visayan-inspired, tall stilts, high-peaked thatched roofs with carved upswept ridge ends, palm-leaf walls, black-and-orange painted posts. An original design. |
| Sultanates | A piece of a village of The Sultanates of the South: precolonial southern Philippine-inspired, raised timber on many posts, upswept flared roof ends, carved okir beam ends in green, gold and red; no domes, no minarets. An original design. |
| Highland | A piece of a village of The Highland Clans: precolonial Cordillera-inspired, square houses on four posts with rat-guard discs, tall pyramid thatched roofs, dry-stone walls and foundations. An original design. |

**Pieces (make all four for each faction; id `settle_<faction>_<piece>`, faction = lusong, pintado, sultanates, highland):**

| # | piece | The piece's line |
|---|---|---|
| 1 | `house_c` | A larger family house for a growing town, clearly bigger than the attached houses, with a side porch and a small storage hut attached. |
| 2 | `house_d` | A craftsman's house with a workshop under the raised floor: tools, a loom or a potter's wheel, stacked materials. |
| 3 | `wall` | A short straight section of the settlement's defensive wall, the culture's own kind (Lusong and Pintado: sharpened timber palisade; Sultanates: carved timber stockade; Highland: dry-stone wall with a timber top), about two houses long, seen at the same angle, so the engine can repeat it around a town. |
| 4 | `capitol` | The faction's capital landmark, the grandest structure on the map, about twice the attached hall: Lusong a royal compound with a multi-tiered roof and royal banners; Pintado a great carved war hall with prow-shaped ridges and drums; Sultanates a grand torogan-inspired palace with a huge flared roof; Highland a great stone-terraced chief's compound with carved guardians. With the faction's banner. |

**Acceptance:** pieces match the delivered village in size and view; the wall reads as one repeatable straight section; the capitol is
clearly the grandest; no text.

**After this batch:** the engine composes Large Village to Capitol from these parts (layouts already planned in the production plan).
