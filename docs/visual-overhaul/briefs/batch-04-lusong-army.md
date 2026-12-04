# Batch 4: army miniature of The Kingdom of Lusong (prototypes 3 and 7)

Two images, **one per ChatGPT chat, in this order**. Attach both style keys to each (`concept_style_world.png`, `concept_style_miniatures.png`). **For image 2, also attach image 1** (the finished figure), so the parts are of the same warrior. Start every prompt with the style line. Save them as PNGs named with their ids and send them back together.

**Style line (first line of every prompt):**
> Match the painting style, light direction, colour palette and level of detail of the attached reference images exactly.

**Transparent backgrounds (director's choice):** ask for a transparent background and make sure the file really has one:
- Each prompt already says "fully transparent background (PNG with alpha channel)". If ChatGPT returns a white or checkerboard background, reply: *"Make the background transparent and give me the PNG file."*
- **A checkerboard you can see in the image is NOT transparency.** It is painted grey and white squares; regenerate.
- Download with ChatGPT's download button, which gives the PNG. Do not screenshot or save as JPEG, because both lose transparency.
- If transparency still fails after a couple of tries, plain flat white is the fallback; the intake tool removes it.

**What these make:**
- On the campaign map, an army is shown by one standard-bearer miniature (spec 7.1), with the exact soldier and squad counts beside it.
- **Image 1** is that miniature, standing.
- **Image 2** is the same warrior split into separate pieces. The game moves the pieces to animate idle, walking, turning and stopping, with the banner cloth waving. An image generator cannot keep a character identical across many animation frames, so the parts approach keeps him the same in every frame.

**Character (both images):** a warrior of The Kingdom of Lusong (precolonial Tagalog-inspired). The approved Lusong warrior from the style key:
- red headband with two long trailing tails;
- maroon sleeveless vest with gold embroidery and a gold-and-red sash across the chest;
- a red and gold patterned apron over dark knee-length trousers, sandals;
- a curved single-edged kampilan sword with a forked tip, worn at the left hip;
- a round wooden shield with a gold rim carried on the left arm;
- in his right hand, a tall wooden banner pole with a **red banner bearing a gold sun**.

Human, no horns, tails or monster features. No coloured outline.

**Corrections from the style-key review (please keep):**
- seen **slightly from above** (about 30 degrees);
- **painted edges with light linework** (softer than the black-ink outlines in the lineup);
- **bigger, simpler shapes**: he is shown about 58 px tall in the game, so strong silhouettes matter more than small ornament;
- the banner is **held in his hand**, not standing behind him.

---

## 1. `army_lusong_base`: the standing miniature
| Field | Value |
|---|---|
| Type | Character sprite (campaign army miniature) |
| Shown at | about 58 px tall including the banner (figure about 40 px) |
| Canvas | 1024 x 1024 |
| Pose | Standing, ready, feet apart, turned three-quarters toward the **lower right**; right hand holding the banner pole upright beside him, left arm carrying the shield in front of the body; head up |

**Prompt (after the style line):**
> A single painted campaign-map army miniature: a warrior of the Kingdom of Lusong, precolonial Tagalog-inspired, an original design. Red headband with two long trailing tails, maroon sleeveless vest with gold embroidery, a gold-and-red sash across the chest, a red and gold patterned apron over dark knee-length trousers, sandals, a curved forked-tip kampilan sword at his left hip, a round wooden shield with a gold rim on his left arm, and in his right hand a tall wooden banner pole with a red banner bearing a gold sun. Standing ready with feet apart, turned three-quarters toward the lower right, seen slightly from above. Heroic miniature proportions about six heads tall, slightly enlarged head, hands and weapons, bold simple shapes, painted edges with light linework, warm light from the upper left. The whole figure and the whole banner fully visible, centred, with wide empty margin on every side. Isolated on a fully transparent background (PNG with alpha channel), no ground, no shadow, no text.

## 2. `army_lusong_parts`: the same warrior as separate pieces
| Field | Value |
|---|---|
| Type | Character part sheet (cut-out animation parts) |
| Use | The game reassembles and animates these pieces |
| Canvas | 1536 x 1024 (landscape) |
| Attach | both style keys **and image 1** |

**Prompt (after the style line):**
> A character part sheet for 2D cut-out animation of the exact same Kingdom of Lusong warrior as in the attached figure: same face, clothing, colours, proportions and painting style, facing the same direction (three-quarters toward the lower right, seen slightly from above). Lay out each body part as a SEPARATE piece, well apart from the others with clear empty space between all pieces, none touching or overlapping, all at the same scale as each other, on a fully transparent background (PNG with alpha channel):
> 1. the head with the red headband and its two trailing tails, including the neck;
> 2. the torso with the vest, sash and apron, with the kampilan at the hip, no arms, no legs;
> 3. the right arm (shoulder to hand), the hand closed as if gripping a pole;
> 4. the left arm (shoulder to hand);
> 5. the round shield on its own, front view;
> 6. the right leg with its sandal (hip to foot);
> 7. the left leg with its sandal (hip to foot);
> 8. the wooden banner pole on its own, straight and vertical;
> 9. the red banner cloth with the gold sun on its own, flat, slightly waving.
> Each piece painted complete, including the parts that would be hidden behind other parts, with joints rounded so they can rotate. No labels, no numbers, no text, no guide lines.

---

**Acceptance:**
- Image 1: one figure, nothing cut off, transparent background (or flat white as the fallback), light from the upper left, banner held in the hand, clearly human and clearly Lusong.
- Image 2: nine separate pieces, none touching, the same character and scale as image 1, no text or numbers.
- **If image 2 does not match image 1** (a different face, colours or proportions), send it anyway. If it cannot be used, I'll cut image 1 into parts myself, which keeps the character identical but needs more repair at the joints.

**After this batch:** prototype 3 shows the miniature on the map next to the village, with its count plate. Prototype 7 animates it walking along a real hex path (idle, walk, turn, stop) and waves the banner. Then batch 5, the Kapre, works the same way.
