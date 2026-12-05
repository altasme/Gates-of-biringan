# Batch 8 (P4): Aswang Chess Pieces

> **Gates of Biringan, visual overhaul** · Decisions BV-37, BV-98, BV-99 · 4 images · Generated in ChatGPT ImageGen

## Overview

The remaining four Aswang armies as **custom army chess pieces**, made to sit beside the approved **Kapre piece** (`army_kapre_piece`).
- **What they are:** sculpted, hand-painted monster figurines on the **same black cracked-stone base with glowing violet veins**.
- **Mood:** terrifying, like the Kapre. These are monsters, and they should look ruthless.
- **Size:** every piece is drawn the same size in the game, **about 40 px tall**, base included.

| # | File name (id) | Creature | Key look (from the approved roster reference, BV-37) |
|---|---|---|---|
| 1 | `army_corrupted_soul_piece` | Corrupted Soul | lean, starved ghoul crouched on its knuckles, glowing magenta eyes |
| 2 | `army_manananggal_piece` | Manananggal | severed upper body on huge purple bat wings, long hair, long tongue |
| 3 | `army_tikbalang_piece` | Tikbalang | wiry, long-limbed runner with an antique-gold horse head and a spiked mane, with a spear |
| 4 | `army_mangkukulam_piece` | Mangkukulam | hooded witch in a tattered cloak with a staff crowned by violet flame |

---

## How to generate

1. **Use one ChatGPT chat per image**, in the order above.
2. **Attach to every chat:**
   - `army_kapre_piece.png`: **the key**, for the base, paint finish, mood and light
   - `army_lusong_piece.png`: so the base is the same size as every other piece
   - `docs/art/aswang-reference.webp`: the director's Aswang roster, for each creature's shape
3. **Paste the style line first**, then the image's prompt, as one message.
4. **If the background comes back white,** reply: *"Make the background transparent and give me the PNG file."*
5. **Save each image** with its file name (for example `army_tikbalang_piece.png`) and send all four in **one zip**.

### Style line (first line of every prompt)

```text
Match the base, painting style, paint finish, light direction and dark horror mood of the attached Kapre chess piece exactly. Render it as a hand-painted collectible game miniature: a sculpted monster figure with crisp carved detail and a soft satin varnish sheen.
```

---

## Design rules

### The piece
- **Base:** identical to the Kapre's. A round plinth of **black cracked stone with a bevelled edge and faint violet glowing veins**, a few gnarled roots clawing over the rim. The top reads as an oval, seen slightly from above. It is the same width as the human pieces' base.
- **Figure:** one strong, menacing pose on the base, turned **three-quarters toward the lower right**, seen slightly from above.
- **Shared Aswang look:**
  - **Bodies:** near-black flesh with charcoal and deep violet shading, sculpted and painted, not a flat silhouette.
  - **Eyes:** small, **burning magenta**.
  - **Colours:** purple only where the roster reference uses it (wings, flame, tongue). The Tikbalang's horse head is antique gold.
- **Finish:** the same sculpted, hand-painted look and satin varnish as the Kapre.
- **Light:** cold light from the upper left; the magenta eyes and violet glows are the only bright accents.

### Readability
- Each piece is only **about 40 px tall** in the game. Its silhouette must be readable on its own: knuckle-walker, winged torso, horse head, hooded staff.
- **Glow:** the eyes and the violet glows must still show at that size.

### Always
- Fully **transparent background** (PNG with alpha channel).
- No ground, no cast shadow, no text, no numbers.
- **Nothing cut off**, with clear empty space all around: **wings and staffs included**.
- **Horror without gore:** frightening shapes, faces and light, but **no blood and no exposed organs**.
- **Original designs** from Philippine folklore: no copied characters, and not generic Western demons or goblins.

---

## Image 1 · `army_corrupted_soul_piece`: Corrupted Soul

| Canvas | Attach | Base |
|---|---|---|
| 1024 x 1024 | Kapre piece, Lusong piece, Aswang reference | same black-violet stone as the Kapre |

```text
A single custom army chess piece for a dark fantasy strategy game's world map: a hand-painted sculpted miniature of a Corrupted Soul, the basic Aswang creature from Philippine folklore, an original design, standing on a round carved base. A lean, starved ghoul with near-black skin stretched over sharp ribs and a jutting spine ridge, crouched forward on its knuckles like a hunting animal, long thin arms ending in hooked claws, lank black hair hanging over a gaunt face with a wide jaw full of needle teeth, and two small burning magenta eyes. Menacing, predatory crouch, ready to spring, turned three-quarters toward the lower right, seen slightly from above. Charcoal and deep violet shading, the magenta eyes as the brightest point. The base: identical to the attached Kapre piece, a round plinth of black cracked stone with a bevelled edge, faint violet glowing veins in the cracks and gnarled roots over the rim, the same width as the attached Lusong piece's base. Horror mood without gore, no blood. Crisp sculpted detail, soft satin varnish sheen, cold light from the upper left. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.
```

## Image 2 · `army_manananggal_piece`: Manananggal

| Canvas | Attach | Base |
|---|---|---|
| 1024 x 1024 | Kapre piece, Lusong piece, Aswang reference | same stone base, with a **twisted root stand** rising from it |

The Manananggal flies, so the piece shows it **in flight above the base**. It is held up by a twisted black root rising from the stone, like the flight stand of a collectible miniature. Keep the wings inside the image: spread, but angled back.

```text
A single custom army chess piece for a dark fantasy strategy game's world map: a hand-painted sculpted miniature of a Manananggal from Philippine folklore, an original design, flying above a round carved base. The severed upper half of a gaunt woman, ending at the waist in ragged dark tatters and trailing sinew-like tendrils (no blood, no organs), held aloft on huge leathery purple bat wings with bony fingers and hooked thumbs, long black hair streaming behind her, near-black skin, two burning magenta eyes, a wide mouth with a long, thin, purple barbed tongue curling out in a whip-like loop, and long clawed hands reaching forward. She hovers on a twisted black root rising from the base like a miniature's flight stand. Menacing, swooping pose, turned three-quarters toward the lower right, seen slightly from above, wings spread but angled back so they fit inside the image. The base: identical to the attached Kapre piece, a round plinth of black cracked stone with a bevelled edge and faint violet glowing veins, the same width as the attached Lusong piece's base. Horror mood without gore. Crisp sculpted detail, soft satin varnish sheen, cold light from the upper left. Centred with wide empty margin around the wing tips. Fully transparent background, no ground, no cast shadow, no text.
```

## Image 3 · `army_tikbalang_piece`: Tikbalang

| Canvas | Attach | Base |
|---|---|---|
| 1024 x 1024 | Kapre piece, Lusong piece, Aswang reference | same black-violet stone as the Kapre |

```text
A single custom army chess piece for a dark fantasy strategy game's world map: a hand-painted sculpted miniature of a Tikbalang from Philippine folklore, an original design, standing on a round carved base. A tall, wiry, long-limbed humanoid with near-black sinewy skin, backward-bending legs ending in cracked hooves, and the head of a horse in antique tarnished gold, its long skull-like face with flared nostrils and two burning magenta eyes, a wild black mane of spiked, streaming hair running down its back. It grips a long, crude spear with a barbed iron head and a small bone fetish tied below it. Menacing, poised stance as if about to sprint, leaning forward, turned three-quarters toward the lower right, seen slightly from above. The base: identical to the attached Kapre piece, a round plinth of black cracked stone with a bevelled edge, faint violet glowing veins in the cracks and gnarled roots over the rim, the same width as the attached Lusong piece's base. Horror mood without gore. Crisp sculpted detail, soft satin varnish sheen, cold light from the upper left. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.
```

## Image 4 · `army_mangkukulam_piece`: Mangkukulam

| Canvas | Attach | Base |
|---|---|---|
| 1024 x 1024 | Kapre piece, Lusong piece, Aswang reference | same black-violet stone as the Kapre |

```text
A single custom army chess piece for a dark fantasy strategy game's world map: a hand-painted sculpted miniature of a Mangkukulam, a sorceress from Philippine folklore, an original design, standing on a round carved base. A tall, thin hooded figure in a long tattered black cloak with ragged hems, her face hidden in the shadow of the hood except for two burning magenta eyes and a thin cruel smile, one bony clawed hand raised, the other gripping a tall gnarled wooden staff crowned with a twisting violet flame. A small cloth curse doll pierced with a thorn and a string of tiny bones hang from her belt. Menacing, still stance, turned three-quarters toward the lower right, seen slightly from above. The base: identical to the attached Kapre piece, a round plinth of black cracked stone with a bevelled edge, faint violet glowing veins in the cracks and gnarled roots over the rim, the same width as the attached Lusong piece's base. Horror mood without gore. Crisp sculpted detail, soft satin varnish sheen, cold light from the upper left; the violet flame casts a faint glow on her hood. Centred with wide empty margin above the flame. Fully transparent background, no ground, no cast shadow, no text.
```

**If any comes back too tame:** reply in the same chat: *"Make it far more frightening: a more predatory pose, sharper claws, deeper shadows and brighter glowing magenta eyes. Keep the base, the size and the transparent background."*

---

## Acceptance checklist

I check every image large before anything is shown. Send it even if one looks off: I'll say which and why.

- [ ] **Matches the Kapre piece:** the same stone base, the same base width as the human pieces, the same paint finish.
- [ ] **Frightening:** a predatory pose, burning magenta eyes, near-black bodies; horror without blood or organs.
- [ ] **Matches the roster reference:**
  - the Corrupted Soul on its knuckles;
  - the Manananggal as a winged upper body with the tongue;
  - the Tikbalang with a gold horse head and its spear;
  - the Mangkukulam hooded, with the violet-flame staff.
- [ ] **Readable at 40 px:** each silhouette is clear on its own.
- [ ] **Clean files:** a transparent background, nothing cut off (wing tips and the flame included), no cast shadow, no text.

## After delivery
1. **Intake:** I run every image through intake. Each piece is drawn the same size as the others (40 px).
2. **Review:** I screenshot them on the map beside the Kapre and a human piece, and write the review.
3. **Next batch, P6:** the Lusong shared buildings (Housing, Warehouse, Watchtower and others). That batch needs your answer on two open questions first: per-faction versions of shared buildings, and how building levels 2 and 3 are shown.
