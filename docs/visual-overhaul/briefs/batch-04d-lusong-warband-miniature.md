# Batch 4d: Warband-style army figure for The Kingdom of Lusong (replaces 4c)

**Director's redesign:** the campaign army should look like a Mount & Blade: Warband overworld party: a **small, realistically proportioned soldier on foot** travelling across a big map. No horses (precolonial accuracy). The soldier/squad count plate and hex movement stay as they are.

**Four images, one per ChatGPT chat, in this order.** Attach both style keys to each. For images 2 to 4, **also attach image 1** so he stays the same man. Start every prompt with the style line. Save each with its id and send them together.

**Style line (first line of every prompt):**
> Match the painting style, light direction and colour palette of the attached reference images, but with realistic human proportions instead of heroic miniature proportions.

**The character (all four images):** a warrior of The Kingdom of Lusong (precolonial Tagalog-inspired), an original design:
- red headband with two short trailing tails;
- maroon sleeveless vest with simple gold trim and a gold-and-red sash;
- a red and gold patterned apron over dark knee-length trousers, sandals;
- a curved kampilan sword at his left hip and a round wooden shield with a gold rim on his left arm;
- in his right hand, a tall wooden pole with a **small red banner with a gold sun**.

**What makes it Warband-like (please keep):**
- **Realistic proportions:** about 7½ heads tall; a normal-sized head, hands, shield and sword; a natural build. No heroic exaggeration, no chibi, no oversized weapons.
- **Grounded, slightly muted colours,** like a historical strategy game. The red and gold still read clearly, but are less saturated than the lineup key.
- **Simple, clear shapes:** he is shown only about 34 pixels tall in the game, so fine embroidery will not show. Strong silhouette, readable banner.
- **Painted edges with light linework,** warm light from the upper left.

**Shared rules:** fully transparent background (PNG with alpha channel), no ground, no shadow, no text, no numbers, nothing cut off, clear empty space around everything.

---

## 1. `army_lusong_base`: standing
| Canvas | 1024 x 1024 |
|---|---|
| Pose | standing at ease, feet slightly apart, turned three-quarters toward the lower right, seen slightly from above; banner pole upright in his right hand, shield on his left arm |

**Prompt (after the style line):**
> A single small army figure for a historical strategy game's world map: a warrior of the Kingdom of Lusong, precolonial Tagalog-inspired, an original design, with realistic human proportions about seven and a half heads tall. Red headband with two short trailing tails, maroon sleeveless vest with simple gold trim, a gold-and-red sash, a red and gold patterned apron over dark knee-length trousers, sandals, a curved kampilan sword at his left hip, a round wooden shield with a gold rim on his left arm, and in his right hand a tall wooden pole with a small red banner bearing a gold sun. Standing at ease, turned three-quarters toward the lower right, seen slightly from above. Grounded, slightly muted colours, simple clear shapes, painted edges with light linework, warm light from the upper left. Centred with wide empty margin. Fully transparent background, no ground, no shadow, no text.

## 2. `army_lusong_walk`: walking right, 8 poses
| Canvas | 1536 x 1024 |
|---|---|
| Layout | 8 poses in ONE horizontal row, evenly spaced, same size, same ground line, none touching |

**Prompt (after the style line):**
> A walk cycle sprite strip of the exact same warrior as in the attached standing figure, with the same realistic proportions, walking to the RIGHT, seen from the side at three-quarters and slightly from above. Eight poses of one smooth, calm marching walk in a single horizontal row from left to right, evenly spaced, same size, same ground line: right foot contact, right foot down, passing, up; left foot contact, left foot down, passing, up. Natural even steps, the banner pole held upright, the small banner flowing back. Clear empty space between poses. Fully transparent background, no ground, no shadow, no text.

## 3. `army_lusong_walk_up`: walking away toward the upper right, 8 poses
**Prompt (after the style line):**
> A walk cycle sprite strip of the exact same warrior as in the attached standing figure, with the same realistic proportions, walking AWAY from the viewer toward the UPPER RIGHT, seen from behind at three-quarters and from above: his back, the back of his head with the headband knot, the shield on his left arm from behind, the banner held upright in his right hand. Eight poses of one smooth, calm marching walk in a single horizontal row, evenly spaced, same size, same ground line: right leg contact, down, passing, up; left leg contact, down, passing, up. Clear empty space between poses. Fully transparent background, no ground, no shadow, no text.

## 4. `army_lusong_walk_down`: walking toward the viewer, lower right, 8 poses
**Prompt (after the style line):**
> A walk cycle sprite strip of the exact same warrior as in the attached standing figure, with the same realistic proportions, walking TOWARD the viewer and to the LOWER RIGHT, seen from the front at three-quarters and from above: face, vest and apron visible, the shield on his left arm, the banner held upright in his right hand. Eight poses of one smooth, calm marching walk in a single horizontal row, evenly spaced, same size, same ground line: right leg contact, down, passing, up; left leg contact, down, passing, up. Clear empty space between poses. Fully transparent background, no ground, no shadow, no text.

---

**Acceptance (checked large, pose by pose, before anything is shown):**
- Realistic proportions and natural anatomy in every pose; the same man in all four images.
- 8 separate poses per strip, nothing cut off, transparent background.
- The up strip shows his back; the down strip shows his front.
- If a strip fails, send it anyway: I'll say which and why, and that direction falls back to the side walk.
