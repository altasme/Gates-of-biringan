# Batch 4c: smoother walk in three directions (prototype 7)

**Three images, one per ChatGPT chat.** Attach to each: both style keys, **`army_lusong_base.png`** (the standing warrior) and **`army_lusong_walk.png`** (the 6-pose walk you made), so he stays the same man. Start every prompt with the style line. Save each with its id and send them together.

**Style line (first line of every prompt):**
> Match the painting style, light direction, colour palette and level of detail of the attached reference images exactly.

**Why three:** the campaign map has six move directions. The game mirrors each strip for the left-hand directions:
- **side:** walking right; mirrored for walking left.
- **up:** walking away, toward the upper right; mirrored for the upper left.
- **down:** walking toward the viewer, toward the lower right; mirrored for the lower left.

**Why 8 poses:** more in-between poses make a smoother walk. The game also fades each pose into the next.

**Shared rules for all three:**
- 1536 x 1024 canvas, fully transparent background (PNG with alpha channel).
- **8 poses in ONE horizontal row**, evenly spaced, all the same size, all standing on the same invisible ground line.
- No banner, foot or weapon touching the next pose, and nothing cut off at the edges.
- The same warrior as the attached images: red headband with two trailing tails, maroon vest with gold embroidery, gold-and-red sash, red and gold apron over dark knee-length trousers, sandals, the kampilan at his hip, the round gold-rimmed shield on his left arm, the tall red banner with a gold sun held upright in his right hand.
- One even walking pace across the 8 poses: contact, down, passing, up, then the same for the other leg. Knees bend forward, feet land under the body.
- Natural human anatomy and identical proportions in every pose.
- Painted edges with light linework, warm light from the upper left. No ground, no shadow, no text, no numbers.

---

## 1. `army_lusong_walk`: side walk, 8 poses (replaces the 6-pose strip)
**Prompt (after the style line):**
> A walk cycle sprite strip of the exact same Kingdom of Lusong warrior as in the attached images, walking to the RIGHT, seen from the side at three-quarters and slightly from above. Eight poses of one smooth walk cycle in a single horizontal row from left to right, evenly spaced, same size, same ground line: 1) right foot forward contact; 2) right foot down, weight on it; 3) passing, left leg swinging through; 4) up, rising on the right foot; 5) left foot forward contact; 6) left foot down; 7) passing, right leg swinging through; 8) up, rising on the left foot. Small, even steps; the body bobs slightly; the banner held upright, flowing back. Clear empty space between poses. Fully transparent background, no ground, no shadow, no text.

## 2. `army_lusong_walk_up`: walking away (toward the upper right), 8 poses
**Prompt (after the style line):**
> A walk cycle sprite strip of the exact same Kingdom of Lusong warrior as in the attached images, walking AWAY from the viewer toward the UPPER RIGHT, seen from behind at three-quarters and from above, so we see his back, the back of his head with the headband knot and its trailing tails, the shield on his left arm from behind, and the banner held upright in his right hand. Eight poses of one smooth walk cycle in a single horizontal row from left to right, evenly spaced, same size, same ground line: contact, down, passing, up for the right leg, then contact, down, passing, up for the left leg. Small, even steps, feet and calves visible stepping away. Clear empty space between poses. Fully transparent background, no ground, no shadow, no text.

## 3. `army_lusong_walk_down`: walking toward the viewer (toward the lower right), 8 poses
**Prompt (after the style line):**
> A walk cycle sprite strip of the exact same Kingdom of Lusong warrior as in the attached images, walking TOWARD the viewer and to the LOWER RIGHT, seen from the front at three-quarters and from above, face, vest and apron visible, the shield on his left arm and the banner held upright in his right hand. Eight poses of one smooth walk cycle in a single horizontal row from left to right, evenly spaced, same size, same ground line: contact, down, passing, up for the right leg, then contact, down, passing, up for the left leg. Small, even steps, legs and sandals visible stepping forward. Clear empty space between poses. Fully transparent background, no ground, no shadow, no text.

---

**Acceptance (checked large, pose by pose, before anything is shown):**
- 8 separate poses per image, nothing cut off, transparent background.
- The same man, clothes, banner, shield and size as the standing figure in all 24 poses.
- The legs alternate naturally. The up strip shows his back; the down strip shows his front.
- If one strip fails (most likely the up strip, since back views are harder for generators), send it anyway. I'll check it and tell you, and that direction falls back to the side walk.
