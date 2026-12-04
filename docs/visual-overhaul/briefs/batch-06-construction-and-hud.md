# Batch 6: construction screen and HUD (prototypes 5 and 6)

Eight images in two groups of four. Do **group A** first and send it as one zip, then **group B** as a second zip (or both together if you prefer). **One image per ChatGPT chat. Attach both style keys every time.** For group A, also attach `settle_lusong_hall.png` so the buildings match the village. Start every prompt with the style line. Ask for a **fully transparent background (PNG with alpha channel)**; if ChatGPT gives white, reply "Make the background transparent and give me the PNG file".

**Style line (first line of every prompt):**
> Match the painting style, light direction and colour palette of the attached reference images exactly.

---

## Group A: buildings for the construction screen (prototype 5)

These are drawn **larger than the map buildings**, because the settlement screen shows them at about 130 px, so more detail is welcome here. All are buildings of **The Kingdom of Lusong** (precolonial Tagalog-inspired): timber and bamboo, raised on stilts where it makes sense, thatched nipa or cogon roofs, carved wooden details, red and gold accents. No stone castles, no Spanish colonial buildings, no pagodas.

Shared rules:
- 1024 x 1024 canvas;
- the same elevated three-quarter view as the village, looking down at about 55 degrees, light from the upper left;
- one building, centred, whole, with wide empty margin;
- no ground patch, no shadow, no people, no text.

| # | id | Prompt (after the style line) |
|---|---|---|
| 1 | `building_barracks_l1` | A precolonial Tagalog warriors' barracks for the Kingdom of Lusong, an original design: a long raised timber longhouse on stout wooden posts with a steep thatched nipa roof, an open front with a wide ladder, racks of spears and round gold-rimmed shields along the side, and a small red banner with a gold sun at one corner. Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. One isolated building, centred with wide empty margin, fully transparent background, no ground, no shadow, no people, no text. |
| 2 | `building_granary_l1` | A precolonial Tagalog rice granary for the Kingdom of Lusong, an original design: a small square storehouse raised high on four thick posts with round wooden rat-guard discs, a steep pyramid thatched roof, woven bamboo walls, a ladder, and a few woven baskets and rice bundles at its base. Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. One isolated building, centred with wide empty margin, fully transparent background, no ground, no shadow, no people, no text. |
| 3 | `building_palisade_l1` | A precolonial Tagalog defensive palisade section for the Kingdom of Lusong, an original design: a short straight run of sharpened vertical timber stakes lashed together with rope, with a small raised bamboo lookout platform behind it and a red banner with a gold sun on a pole. Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. One isolated structure, centred with wide empty margin, fully transparent background, no ground, no shadow, no people, no text. |
| 4 | `building_scaffold` | Construction scaffolding for a building under construction in a precolonial Philippine village: a lashed bamboo framework of poles and cross-beams roughly the size of a small house, a half-finished roof frame without thatch, a ladder, stacked timber and bundles of nipa thatch on the ground beside it. Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. One isolated object, centred with wide empty margin, fully transparent background, no ground patch, no shadow, no people, no text. |

---

## Group B: HUD kit (prototype 6)

| # | id | What it is | Prompt (after the style line) |
|---|---|---|---|
| 5 | `ui_panel_frame` | Interface panel frame. The game stretches the middle and keeps the corners, so the centre must be plain. | A game user interface panel frame for a premium historical strategy game, an original design: a square frame of dark carved wood with antique gold metal corner ornaments in a precolonial Philippine motif (sun rays and woven patterns), a thin gold inner border, and a perfectly plain dark navy-charcoal centre with no texture, no pattern and no text. The corners are the decorated parts; the four edges between the corners are simple and uniform so they can be stretched. Front view, flat, straight-on, symmetrical. Fully transparent background outside the frame, no text, no icons. |
| 6 | `ui_button` | Button plaque, stretched the same way. | A game user interface button for a premium historical strategy game, an original design: a wide horizontal plaque of dark carved wood with an antique gold rim and small gold sun-ray ornaments at the left and right ends, a perfectly plain dark centre with no text. Front view, flat, straight-on, symmetrical. Fully transparent background, no text, no icons. |
| 7 | `icon_resources` | The five resource icons on ONE image, so they match each other. | Five game resource icons for a precolonial Philippine strategy game, painted in the same style as each other, in one horizontal row with wide empty space between them, none touching, each about the same size: 1) GOLD: a small pile of gold nuggets and rings; 2) FOOD: a woven basket of rice with a few ears of rice grain; 3) LUMBER: a bundle of cut timber logs tied with rope; 4) IRON: a few dark iron ore chunks with a rough iron ingot; 5) POPULATION: a simple group of three villager heads with headbands, front view. Bold, simple, readable shapes that work when shown very small. Slightly from above, light from the upper left. Fully transparent background, no text, no labels, no frames around the icons. |
| 8 | `portrait_messenger_lusong` | Portrait for event messages from The Kingdom of Lusong. | A painted portrait of a royal messenger of the Kingdom of Lusong, precolonial Tagalog-inspired, an original design: a young man with a red headband, a maroon vest with gold embroidery, a gold armlet, holding a rolled message tied with a red cord, a calm, alert expression. Head and shoulders, three-quarter view, realistic proportions, soft painted background of warm dusk light with a hint of thatched roofs, the portrait filling a square. Painted edges with light linework, warm light from the upper left. No text, no frame, no border. (Square, 1024 x 1024; this one keeps its painted background.) |

---

**Acceptance (checked by intake and by eye before anything is shown):**
- Each building is one complete object, nothing cut off, with a transparent background and light from the upper left. The architecture matches the village (stilts, thatch, timber; nothing colonial or castle-like).
- The frame and button have plain centres and symmetrical decoration.
- The icon sheet has exactly five separate icons in a row, none touching.
- The portrait is a human messenger, clearly Lusong, square.

**After this batch:**
- **Prototype 5:** the Lusong village's settlement screen, with its slots, one built building, one under construction, and a building picker showing the art with cost, time and effects from the game data.
- **Prototype 6:** a full landscape HUD on the map: resource bar with these icons, turn and day/night, army panel, settlement panel, terrain panel, and an event message with the messenger.
