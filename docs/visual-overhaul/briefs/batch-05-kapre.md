# Batch 5: Kapre army figure (prototype 4)

The Kapre represents an Aswang army on the campaign map. It is made the same Warband way as the Lusong soldier: a standing figure plus three 8-pose walk strips. Director's identity (BV-93): **a bearded forest giant with a muscular humanoid body, a glowing cigar and a huge wooden club. Never a generic fantasy troll.** It follows the giant in the approved miniatures style key: dark bark-brown skin, shaggy hair and beard, a mantle of leaves.

**Four images, one per ChatGPT chat, in this order.** Attach both style keys **and `army_lusong_base.png`** (the Warband-style soldier, for scale and painting style) to each. For images 2 to 4, **also attach image 1** so it stays the same Kapre. Start every prompt with the style line. Save each with its id and send them together.

**Style line (first line of every prompt):**
> Match the painting style, light direction and colour palette of the attached reference images, with the same grounded, realistic rendering as the attached small soldier figure.

**The Kapre (all four images):**
- a giant from Philippine folklore, about **twice the height of the human soldier**; a heavy, muscular humanoid body, slightly hunched, with long arms;
- dark bark-brown skin with a subtle wood-grain texture;
- long shaggy dark hair and a thick beard with a few leaves and twigs caught in it;
- a mantle of large tropical leaves over the shoulders and a leaf-and-vine loincloth;
- a **large cigar glowing orange** at the tip, with a thin wisp of smoke;
- a **huge knotted wooden club** carried in his right hand, resting on his shoulder when walking;
- deep-set eyes with a faint warm ember glow.

He is clearly humanoid: no horns, no tusks, no troll nose, no green skin. Grounded, slightly muted colours; simple, strong shapes, because he is shown only about 62 pixels tall in the game.

**Shared rules:** fully transparent background (PNG with alpha channel), no ground, no shadow, no text, no numbers, nothing cut off, clear empty space around everything.

---

## 1. `army_kapre_base`: standing
| Canvas | 1024 x 1024 |
|---|---|
| Pose | standing heavily, feet apart, turned three-quarters toward the lower right, seen slightly from above; club resting on his right shoulder; cigar in his mouth |

**Prompt (after the style line):**
> A single army figure for a historical strategy game's world map: a Kapre, a giant from Philippine folklore, an original design. A heavy, muscular humanoid forest giant, slightly hunched, with long arms, dark bark-brown skin with a subtle wood-grain texture, long shaggy dark hair and a thick beard with leaves and twigs caught in it, a mantle of large tropical leaves over his shoulders, a leaf-and-vine loincloth, a large cigar glowing orange at the tip with a thin wisp of smoke, and a huge knotted wooden club resting on his right shoulder. Standing heavily, feet apart, turned three-quarters toward the lower right, seen slightly from above. Clearly humanoid, not a troll: no horns, no tusks, no green skin. Grounded, slightly muted colours, simple strong shapes, painted edges with light linework, warm light from the upper left. Centred with wide empty margin. Fully transparent background, no ground, no shadow, no text.

## 2. `army_kapre_walk`: walking right, 8 poses
| Canvas | 1536 x 1024 |
|---|---|
| Layout | 8 poses in ONE horizontal row, evenly spaced, same size, same ground line, none touching |

**Prompt (after the style line):**
> A walk cycle sprite strip of the exact same Kapre as in the attached standing figure, walking to the RIGHT, seen from the side at three-quarters and slightly from above, the huge club resting on his right shoulder and the cigar glowing. Eight poses of one slow, heavy, lumbering walk cycle in a single horizontal row from left to right, evenly spaced, same size, same ground line: right foot contact, right foot down with the body sinking under its weight, passing, up; left foot contact, left foot down, passing, up. Long arms swinging slightly, shaggy hair and leaf mantle swaying. Clear empty space between poses. Fully transparent background, no ground, no shadow, no text.

## 3. `army_kapre_walk_up`: walking away toward the upper right, 8 poses
**Prompt (after the style line):**
> A walk cycle sprite strip of the exact same Kapre as in the attached standing figure, walking AWAY from the viewer toward the UPPER RIGHT, seen from behind at three-quarters and from above: his broad bark-skinned back under the leaf mantle, the shaggy hair, the club resting on his right shoulder, a wisp of cigar smoke rising past his head. Eight poses of one slow, heavy, lumbering walk cycle in a single horizontal row, evenly spaced, same size, same ground line: right leg contact, down, passing, up; left leg contact, down, passing, up. Clear empty space between poses. Fully transparent background, no ground, no shadow, no text.

## 4. `army_kapre_walk_down`: walking toward the viewer, lower right, 8 poses
**Prompt (after the style line):**
> A walk cycle sprite strip of the exact same Kapre as in the attached standing figure, walking TOWARD the viewer and to the LOWER RIGHT, seen from the front at three-quarters and from above: bearded face with the glowing cigar, ember-lit eyes, the leaf mantle, the club resting on his right shoulder. Eight poses of one slow, heavy, lumbering walk cycle in a single horizontal row, evenly spaced, same size, same ground line: right leg contact, down, passing, up; left leg contact, down, passing, up. Clear empty space between poses. Fully transparent background, no ground, no shadow, no text.

---

**Acceptance (checked large, pose by pose, before anything is shown):**
- The same Kapre in all four images: bearded, humanoid, leaf mantle, glowing cigar, knotted club; clearly not a troll.
- About twice the soldier's height in proportion, with natural heavy anatomy.
- 8 separate poses per strip, nothing cut off, transparent background. The away strip shows his back; the toward strip shows his front.
- If a strip fails, send it anyway: I'll say which and why, and that direction falls back to the side walk.
