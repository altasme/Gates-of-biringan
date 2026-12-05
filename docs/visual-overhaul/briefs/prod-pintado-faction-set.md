# Production batch: The Pintado Confederacy faction set

Eight images: the Small Village parts, the army figure with its three walks, and the messenger portrait. Everything is drawn the way the approved Lusong set was (BV-95); only the culture changes.

**Rules for every image:**
- One image per ChatGPT chat. Attach both style keys (`concept_style_world.png`, `concept_style_miniatures.png`) plus the attachments listed below.
- Start each prompt with its style line.
- Ask for a **fully transparent background** (except the portrait). If you get white, reply "Make the background transparent and give me the PNG file".
- Save each image with its id and send all eight in one zip.

**Culture:** precolonial Visayan-inspired. Architecture: coastal and island Visayan architecture: timber and bamboo houses on tall stilts with steep, high-peaked thatched nipa roofs, palm-leaf walls, carved wooden ridge ends, boat-builders' sheds and drying racks; warrior traditions. Reference for clothing and colours: `docs/art/reference-pintado.webp`, the director's faction sheet; attach it too.
**Never:** horns, tails or monster features on humans; copied designs; text; mixing in other regions' styles.

---

## Village (attach `settle_lusong_hall.png` as well, for scale and view)
Style line: Match the painting style, light direction and colour palette of the attached reference images exactly.
Shared rules:
- 1024 x 1024 canvas;
- the same elevated three-quarter view as the Lusong village (about 55 degrees down), light from the upper left;
- one object, centred, whole, with wide empty margin;
- no ground patch, no shadow, no people;
- bold simple shapes (houses are shown about 22 px wide on the map).

| id | Prompt (after the style line) |
|---|---|
| `settle_pintado_hall` | a large Visayan warriors' lodge, an original design: a long timber hall raised on thick posts, a tall high-peaked thatched roof with carved, upswept ridge ends, open sides showing racks of spears and shields, carved posts painted with bold geometric tattoo-like patterns in black and orange, and a small orange banner with gold zigzag bands at one corner. Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. One isolated building, centred with wide empty margin, fully transparent background, no ground, no shadow, no people, no text. |
| `settle_pintado_house_a` | a Visayan family house on tall bamboo stilts, an original design: a square house with a steep high-peaked thatched nipa roof, palm-leaf walls, a bamboo ladder, a small porch. Simple, strong shapes. Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. One isolated building, centred with wide empty margin, fully transparent background, no ground, no shadow, no text. |
| `settle_pintado_house_b` | a small Visayan fisherman's hut on low stilts, an original design: a narrow gabled hut with a thatched roof, a side platform with a drying rack of fish and a rolled fishing net; same materials as the larger house but a clearly different, smaller shape. Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. One isolated building, centred with wide empty margin, fully transparent background, no ground, no shadow, no text. |

## Army figure (attach `army_lusong_base.png` as well, for proportions and scale; for the three walks, also attach your `army_pintado_base.png`)
Style line: Match the painting style, light direction and colour palette of the attached reference images, with realistic human proportions like the attached Lusong soldier.

| id | Canvas | Prompt (after the style line) |
|---|---|---|
| `army_pintado_base` | 1024 x 1024 | A single small army figure for a historical strategy game's world map: a warrior of the Pintado Confederacy, precolonial Visayan-inspired, an original design: long black hair tied with a red headband, bold dark geometric tattoos covering his arms, chest and legs (the Pintado, 'the painted ones'), a red sleeveless vest with crossed gold straps, a gold-patterned loincloth apron over bare tattooed legs, bare feet or simple sandals, a long spear, a narrow wooden shield on his left arm, and in his right hand a tall pole with a small ORANGE banner with gold zigzag bands. Realistic human proportions about seven and a half heads tall. Standing at ease, turned three-quarters toward the lower right, seen slightly from above. Grounded, slightly muted colours, simple clear shapes, painted edges with light linework, warm light from the upper left. Centred with wide empty margin. Fully transparent background, no ground, no shadow, no text. |
| `army_pintado_walk` | 1536 x 1024 | A walk cycle sprite strip of the exact same warrior as in the attached standing figure, with the same realistic proportions, walking to the RIGHT, seen from the side at three-quarters and slightly from above. Eight poses of one smooth, calm marching walk in a single horizontal row from left to right, evenly spaced, same size, same ground line: right foot contact, right foot down, passing, up; left foot contact, left foot down, passing, up. The banner pole held upright, the small banner flowing back. Clear empty space between poses, nothing touching. Fully transparent background, no ground, no shadow, no text. |
| `army_pintado_walk_up` | 1536 x 1024 | A walk cycle sprite strip of the exact same warrior as in the attached standing figure, with the same realistic proportions, walking AWAY from the viewer toward the UPPER RIGHT, seen from behind at three-quarters and from above, so his back, the back of his head and the banner from behind are visible. Eight poses of one smooth, calm marching walk in a single horizontal row from left to right, evenly spaced, same size, same ground line: right foot contact, right foot down, passing, up; left foot contact, left foot down, passing, up. The banner pole held upright, the small banner flowing back. Clear empty space between poses, nothing touching. Fully transparent background, no ground, no shadow, no text. |
| `army_pintado_walk_down` | 1536 x 1024 | A walk cycle sprite strip of the exact same warrior as in the attached standing figure, with the same realistic proportions, walking TOWARD the viewer and to the LOWER RIGHT, seen from the front at three-quarters and from above, face and chest visible. Eight poses of one smooth, calm marching walk in a single horizontal row from left to right, evenly spaced, same size, same ground line: right foot contact, right foot down, passing, up; left foot contact, left foot down, passing, up. The banner pole held upright, the small banner flowing back. Clear empty space between poses, nothing touching. Fully transparent background, no ground, no shadow, no text. |

## Messenger (attach `portrait_messenger_lusong.png` as well, for framing and style)
| id | Canvas | Prompt (after the style line) |
|---|---|---|
| `portrait_messenger_pintado` | 1024 x 1024 | A painted portrait of a messenger of the Pintado Confederacy, precolonial Visayan-inspired, an original design: a young man with long black hair and a red headband, bold dark geometric tattoos on his shoulders, chest and arms, a red vest with gold straps, a shell and bead necklace, holding a rolled message tied with an orange cord; soft painted background of a dusk seashore with outrigger boats and stilt houses. Head and shoulders, three-quarter view, realistic proportions, a calm, alert expression, the portrait filling a square, framed like the attached Lusong messenger. Painted edges with light linework, warm light from the upper left. No text, no frame, no border. (Keeps its painted background.) |

**Acceptance (checked large before anything is shown):**
- Clearly Pintado, and different from Lusong in architecture and dress.
- The same man in all four army images, with natural anatomy; 8 separate poses per strip.
- Nothing cut off; transparent backgrounds.
