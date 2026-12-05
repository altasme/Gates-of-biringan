# Batch 7: Army Chess Pieces

> **Gates of Biringan, visual overhaul** · Decision BV-99 · 5 images · Generated in ChatGPT ImageGen

## Overview

Each army on the overworld map is now a **custom army chess piece**: the faction's soldier as a **sculpted, hand-painted figurine standing on a round carved base**, like a premium board-game miniature.

- The piece moves hex by hex like a chess piece (BV-98): it lifts, glides to the next hex and is set down.
- **Only one image per army** is needed. There are no walk strips.
- The soldier/squad count plate stays as it is; the engine draws it.

| # | File name (id) | Army | Base band and emblem | Shown in game |
|---|---|---|---|---|
| 1 | `army_lusong_piece` | The Kingdom of Lusong | red band, gold sun | about 40 px tall |
| 2 | `army_pintado_piece` | The Pintado Confederacy | orange band, gold zigzag | about 40 px tall |
| 3 | `army_sultanates_piece` | The Sultanates of the South | green band, gold crescent and star | about 40 px tall |
| 4 | `army_highland_piece` | The Highland Clans | red band, gold and black woven stripes | about 40 px tall |
| 5 | `army_kapre_piece` | Aswang: the Kapre | dark cracked stone with violet veins (larger base) | about 70 px tall |

---

## How to generate

1. **Use one ChatGPT chat per image**, in the order above.
2. **Attach to every chat:**
   - `concept_style_world.png` (style key)
   - `concept_style_miniatures.png` (style key)
   - that army's current figure, for its clothing and equipment (for example `army_lusong_base.png`)
3. **For images 2 to 5, also attach your finished image 1** (`army_lusong_piece.png`), so all pieces share the same base, scale, paint finish and light.
4. **Paste the style line first**, then the image's prompt, as one message.
5. **If the background comes back white,** reply: *"Make the background transparent and give me the PNG file."*
6. **Save each image** with its file name (for example `army_lusong_piece.png`) and send all five in **one zip**.

### Style line (first line of every prompt)

```text
Match the painting style, light direction and colour palette of the attached reference images. Render it as a hand-painted collectible game miniature: a sculpted figure with crisp carved detail and a soft satin varnish sheen.
```

---

## Design rules

### The piece
- **Base:**
  - A **round, carved plinth**, seen slightly from above so its top reads as an oval.
  - About **one fifth** of the piece's total height, with a **bevelled edge**.
  - The human factions share **one identical base of dark polished narra wood**; only the painted **colour band and small emblem** on the front change.
- **Figure:**
  - The faction's soldier in one strong, calm pose, standing firmly on the base.
  - Turned **three-quarters toward the lower right**, seen slightly from above.
  - **Realistic proportions**, about seven and a half heads tall.
- **Finish:** it should look **sculpted and painted, not alive**: clean painted edges, slightly simplified folds, a little varnish highlight on the raised parts.
- **Light:** warm light from the **upper left**.

### Readability
- The piece is only **about 40 px tall** in the game, base included. Strong silhouette, a clear banner, and no small detail that matters.
- Factions are told apart by **clothing, weapons, banner and the base's colour band**. **No outline colours.**

### Always
- Fully **transparent background** (PNG with alpha channel).
- No ground, no cast shadow, no text, no numbers.
- **Nothing cut off**, with clear empty space all around the piece.
- **Humans look human:** no horns, tails or monster features.
- **Original designs:** no copied characters or logos, and no mixing of unrelated cultures.

---

## Image 1 · `army_lusong_piece`: The Kingdom of Lusong (the key piece)

| Canvas | Attach | Base |
|---|---|---|
| 1024 x 1024 | both style keys, `army_lusong_base.png` | dark polished narra wood, red band with a small gold sun |

```text
A single custom army chess piece for a historical strategy game's world map: a hand-painted sculpted miniature of a warrior of the Kingdom of Lusong, precolonial Tagalog-inspired, an original design, standing on a round carved base. Red headband with two short trailing tails, maroon sleeveless vest with simple gold trim, a gold-and-red sash, a red and gold patterned apron over dark knee-length trousers, sandals, a curved kampilan sword at his left hip, a round wooden shield with a gold rim on his left arm, and in his right hand a tall pole with a small red banner bearing a gold sun. Realistic human proportions, about seven and a half heads tall, standing firmly, turned three-quarters toward the lower right, seen slightly from above. The base: a round plinth of dark polished narra wood with a bevelled edge, its top seen as an oval, with a painted red band and a small gold sun emblem on the front. Crisp sculpted detail, soft satin varnish sheen, painted edges with light linework, warm light from the upper left. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.
```

## Image 2 · `army_pintado_piece`: The Pintado Confederacy

| Canvas | Attach | Base |
|---|---|---|
| 1024 x 1024 | both style keys, **image 1**, `docs/art/reference-pintado.webp` | same narra plinth, orange band with a gold zigzag |

```text
A single custom army chess piece, exactly matching the base shape, size, paint finish and light of the attached Lusong piece: a hand-painted sculpted miniature of a warrior of the Pintado Confederacy, precolonial Visayan-inspired, an original design, standing on the same round carved base. Long black hair tied with a red headband, bold dark geometric tattoos covering his arms, chest and legs, a red sleeveless vest with crossed gold straps, a gold-patterned loincloth apron over bare tattooed legs, simple sandals, a long spear with a clear pointed head, a narrow wooden shield on his left arm, and in his right hand a tall pole with a small orange banner with gold zigzag bands. Realistic human proportions, standing firmly, turned three-quarters toward the lower right, seen slightly from above. The base: dark polished narra wood with a bevelled edge, a painted orange band with a small gold zigzag emblem on the front. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.
```

## Image 3 · `army_sultanates_piece`: The Sultanates of the South

| Canvas | Attach | Base |
|---|---|---|
| 1024 x 1024 | both style keys, **image 1**, `army_sultanates_base.png` | same narra plinth, green band with a gold crescent and star |

```text
A single custom army chess piece, exactly matching the base shape, size, paint finish and light of the attached Lusong piece: a hand-painted sculpted miniature of a warrior of the Sultanates of the South, precolonial southern Philippine-inspired, an original design, standing on the same round carved base. A green turban with a trailing cloth end, a long green tunic to the knee with a gold sash and gold trim, loose dark trousers, sandals, a wavy-bladed kris sword at his hip, a small round brass-studded shield on his left arm, and in his right hand a tall pole with a small green banner with a gold crescent and star. Realistic human proportions, standing firmly, turned three-quarters toward the lower right, seen slightly from above. The base: dark polished narra wood with a bevelled edge, a painted green band with a small gold crescent and star emblem on the front. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.
```

## Image 4 · `army_highland_piece`: The Highland Clans

| Canvas | Attach | Base |
|---|---|---|
| 1024 x 1024 | both style keys, **image 1**, `army_highland_base.png` | same narra plinth, red band with gold and black woven stripes |

```text
A single custom army chess piece, exactly matching the base shape, size, paint finish and light of the attached Lusong piece: a hand-painted sculpted miniature of a warrior of the Highland Clans, precolonial Cordillera-inspired, an original design, standing on the same round carved base. A stocky, sturdy man with an orange headband, a woven red loincloth and blanket with gold and black horizontal bands, bead and shell necklaces, brass armlets, bare legs and feet, a head-axe at his belt with a slim blade and a long hooked spur on the back, a long spear with a clear pointed head, and in his right hand a tall pole with a small red banner with woven bands of gold and black. Realistic human proportions, standing firmly, turned three-quarters toward the lower right, seen slightly from above. The base: dark polished narra wood with a bevelled edge, a painted red band with gold and black woven stripes on the front. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.
```

> Note: the head-axe needs its **hooked spur** on the back of the blade. The last Highland figure came out as a plain hatchet.

## Image 5 · `army_kapre_piece`: the Kapre (Aswang)

| Canvas | Attach | Base |
|---|---|---|
| 1024 x 1024 | both style keys, **image 1**, `army_kapre_base.png` | **larger** plinth of dark cracked stone with faint violet glowing veins |

```text
A single custom army chess piece, matching the paint finish and light of the attached Lusong piece: a hand-painted sculpted miniature of a Kapre, a giant from Philippine folklore, an original design, standing on a round carved base. A heavy, muscular humanoid forest giant, slightly hunched, with long arms, dark bark-brown skin with a subtle wood-grain texture, long shaggy dark hair and a thick beard with leaves and twigs caught in it, a mantle of large tropical leaves over his shoulders, a leaf-and-vine loincloth, a large cigar glowing orange at the tip, and a huge knotted wooden club resting on his right shoulder. Clearly humanoid, not a troll: no horns, no tusks, no green skin. Standing heavily, turned three-quarters toward the lower right, seen slightly from above. The base: a larger round plinth of dark cracked stone with a bevelled edge and faint violet glowing veins in the cracks. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.
```

---

## Acceptance checklist

I check every image large before anything is shown. Send it even if one looks off: I'll say which and why.

- [ ] **Reads as a chess piece:** a painted figurine on a round carved base, not a living soldier standing on the ground.
- [ ] **One matching set:** the four human pieces share the same base shape, size and finish; only the colour band and emblem change.
- [ ] **Natural anatomy** and realistic proportions; each faction readable from clothing, weapons and banner alone.
- [ ] **Transparent background**, nothing cut off, no cast shadow, no text.
- [ ] **Highland head-axe** shows its hooked spur.
- [ ] **Kapre:** clearly humanoid (no horns, tusks or green skin), on the larger stone base.

## After delivery
1. **Intake:** I run every image through intake and add it to the manifest. Each piece then replaces that army's current figure on the map automatically.
2. **Review:** I screenshot all five armies moving in the prototype (`prototype.html?mode=7&faction=…`) and write the review.
3. **Next batch, P4:** the remaining Aswang pieces (Corrupted Soul, Tikbalang, Mangkukulam, Manananggal), on the same stone base as the Kapre.
