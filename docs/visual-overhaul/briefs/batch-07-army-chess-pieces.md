# Batch 7: army chess pieces (the four human factions and the Kapre)

**Director's redesign (BV-99):** each army on the overworld map is a **custom army chess piece**: the faction's soldier as a **sculpted, hand-painted figurine standing on a round carved base**, like a premium board-game miniature. It moves hex by hex like a chess piece (BV-98), so only one image per army is needed, with no walk strips. The soldier/squad count plate stays as it is.

**Five images, one per ChatGPT chat, in this order.**
- **Attachments:** both style keys (`concept_style_world.png`, `concept_style_miniatures.png`), plus that army's current figure (`army_lusong_base.png` and the others) for clothing and equipment.
- **For images 2 to 5:** also attach your finished **image 1**, so all pieces share the same base, scale, paint finish and light.
- **Saving:** save each image with its id and send all five in one zip.

**Style line (first line of every prompt):**
> Match the painting style, light direction and colour palette of the attached reference images. Render it as a hand-painted collectible game miniature: a sculpted figure with crisp carved detail and a soft satin varnish sheen.

## What makes it a chess piece (please keep)
- **The base:**
  - A **round, carved plinth** about as wide as the figure's shoulders are high, seen slightly from above, so its top reads as an oval.
  - About one fifth of the piece's height.
  - It has a bevelled edge and a **painted band in the faction colour** with a small faction emblem facing the viewer.
- **The figure:** the faction's soldier in a single strong pose, realistic proportions (about seven and a half heads tall), standing firmly on the base, turned three-quarters toward the lower right. He looks sculpted and painted, not alive: clean painted edges, slightly simplified folds, a little varnish highlight on the raised parts.
- **Identity:** factions are told apart by clothing, weapons, banner and the base's colour band. **No outline colours.**
- **Readable small:** the piece is shown about 40 px tall in the game (base included), so strong silhouette, clear banner, no tiny detail that matters.
- **Shared rules:**
  - Fully transparent background (PNG with alpha channel).
  - No ground, no cast shadow, no text, no numbers.
  - Nothing cut off, with clear empty space around the piece.
  - Humans look human: no horns, tails or monster features.
  - Original designs.

---

## 1. `army_lusong_piece`: The Kingdom of Lusong (the key piece)
| Canvas | 1024 x 1024 |
|---|---|
| Base | dark polished narra wood, a **red band with a small gold sun** on the front |

**Prompt (after the style line):**
> A single custom army chess piece for a historical strategy game's world map: a hand-painted sculpted miniature of a warrior of the Kingdom of Lusong, precolonial Tagalog-inspired, an original design, standing on a round carved base. Red headband with two short trailing tails, maroon sleeveless vest with simple gold trim, a gold-and-red sash, a red and gold patterned apron over dark knee-length trousers, sandals, a curved kampilan sword at his left hip, a round wooden shield with a gold rim on his left arm, and in his right hand a tall pole with a small red banner bearing a gold sun. Realistic human proportions, about seven and a half heads tall, standing firmly, turned three-quarters toward the lower right, seen slightly from above. The base: a round plinth of dark polished narra wood with a bevelled edge, its top seen as an oval, with a painted red band and a small gold sun emblem on the front. Crisp sculpted detail, soft satin varnish sheen, painted edges with light linework, warm light from the upper left. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.

## 2. `army_pintado_piece`: The Pintado Confederacy
| Base | the same dark narra plinth, an **orange band with a gold zigzag** |
|---|---|

**Prompt (after the style line):**
> A single custom army chess piece, exactly matching the base shape, size, paint finish and light of the attached Lusong piece: a hand-painted sculpted miniature of a warrior of the Pintado Confederacy, precolonial Visayan-inspired, an original design, standing on the same round carved base. Long black hair tied with a red headband, bold dark geometric tattoos covering his arms, chest and legs, a red sleeveless vest with crossed gold straps, a gold-patterned loincloth apron over bare tattooed legs, simple sandals, a long spear with a clear pointed head, a narrow wooden shield on his left arm, and in his right hand a tall pole with a small orange banner with gold zigzag bands. Realistic human proportions, standing firmly, turned three-quarters toward the lower right, seen slightly from above. The base: dark polished narra wood with a bevelled edge, a painted orange band with a small gold zigzag emblem on the front. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.

## 3. `army_sultanates_piece`: The Sultanates of the South
| Base | the same plinth, a **green band with a gold crescent and star** |
|---|---|

**Prompt (after the style line):**
> A single custom army chess piece, exactly matching the base shape, size, paint finish and light of the attached Lusong piece: a hand-painted sculpted miniature of a warrior of the Sultanates of the South, precolonial southern Philippine-inspired, an original design, standing on the same round carved base. A green turban with a trailing cloth end, a long green tunic to the knee with a gold sash and gold trim, loose dark trousers, sandals, a wavy-bladed kris sword at his hip, a small round brass-studded shield on his left arm, and in his right hand a tall pole with a small green banner with a gold crescent and star. Realistic human proportions, standing firmly, turned three-quarters toward the lower right, seen slightly from above. The base: dark polished narra wood with a bevelled edge, a painted green band with a small gold crescent and star emblem on the front. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.

## 4. `army_highland_piece`: The Highland Clans
| Base | the same plinth, a **red band with gold and black woven stripes** |
|---|---|

**Prompt (after the style line):**
> A single custom army chess piece, exactly matching the base shape, size, paint finish and light of the attached Lusong piece: a hand-painted sculpted miniature of a warrior of the Highland Clans, precolonial Cordillera-inspired, an original design, standing on the same round carved base. A stocky, sturdy man with an orange headband, a woven red loincloth and blanket with gold and black horizontal bands, bead and shell necklaces, brass armlets, bare legs and feet, a head-axe at his belt with a slim blade and a long hooked spur on the back, a long spear with a clear pointed head, and in his right hand a tall pole with a small red banner with woven bands of gold and black. Realistic human proportions, standing firmly, turned three-quarters toward the lower right, seen slightly from above. The base: dark polished narra wood with a bevelled edge, a painted red band with gold and black woven stripes on the front. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.

## 5. `army_kapre_piece`: the Kapre (Aswang)
| Base | a **larger** plinth (the Kapre is about twice a soldier's height) of **dark cracked stone with faint violet glowing veins** |
|---|---|

**Prompt (after the style line):**
> A single custom army chess piece, matching the paint finish and light of the attached Lusong piece: a hand-painted sculpted miniature of a Kapre, a giant from Philippine folklore, an original design, standing on a round carved base. A heavy, muscular humanoid forest giant, slightly hunched, with long arms, dark bark-brown skin with a subtle wood-grain texture, long shaggy dark hair and a thick beard with leaves and twigs caught in it, a mantle of large tropical leaves over his shoulders, a leaf-and-vine loincloth, a large cigar glowing orange at the tip, and a huge knotted wooden club resting on his right shoulder. Clearly humanoid, not a troll: no horns, no tusks, no green skin. Standing heavily, turned three-quarters toward the lower right, seen slightly from above. The base: a larger round plinth of dark cracked stone with a bevelled edge and faint violet glowing veins in the cracks. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.

---

**Acceptance (checked large before anything is shown):**
- **Reads as a chess piece:** a painted figurine on a round carved base, not a living soldier standing on the ground.
- **One set:** all four human pieces share the same base shape, size and finish; only the colour band and emblem change.
- **Natural anatomy:** realistic proportions; the faction readable from clothing, weapons and banner alone.
- **Clean files:** nothing cut off; transparent background.
- **Remaining Aswang pieces:** Corrupted Soul, Tikbalang, Mangkukulam and Manananggal follow in batch P4, on the same stone base.
