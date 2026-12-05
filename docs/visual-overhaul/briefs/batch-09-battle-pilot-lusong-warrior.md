# Batch 9: Battle Pilot, the Painted Lusong Warrior

> **Dropped (BV-102).** The pilot was delivered and assembled; the director chose to keep the silhouette battlers everywhere. Kept for the record.

> **Gates of Biringan, visual overhaul** · Decision BV-101 · 2 images, in one chat · Generated in ChatGPT ImageGen

## Overview

This batch tests one unit before the battle art goes ahead: **turning the code-drawn silhouette soldiers into painted human soldiers while keeping today's smooth animation.**

**How it works:**
- **The skeleton stays:** every battle unit moves on a skeleton (hips, knees, shoulders). Its poses for idle, walk, attack, hit and death stay exactly as they are; only the drawing laid over the skeleton changes.
- **Image 1, the reference:** the warrior, painted and whole, standing in his battle pose, seen from the side.
- **Image 2, the parts sheet:** the **same warrior taken apart into separate body parts**, like a paper doll.
- **Assembly:** I fit each part onto its bone and render the existing animation with the painted parts. You then get a video of the painted warrior beside today's silhouette, in all five actions.

| # | File name | What it is | Canvas |
|---|---|---|---|
| 1 | `battle_tagalog_warrior_ref.png` | the whole warrior, side view, battle pose | 1024 x 1024 |
| 2 | `battle_tagalog_warrior_parts.png` | the same warrior as separate body parts | 1536 x 1024 |

---

## How to generate

1. **Use ONE ChatGPT chat for both images:** make image 1, then ask for image 2 **in the same chat**, so it stays the same man.
2. **Attach to the chat:**
   - `concept_style_world.png` and `concept_style_miniatures.png` (style keys)
   - `army_lusong_piece.png` (his clothing, colours and painting style)
   - `battle-pose-tagalog-warrior.png` (the pose and proportions the skeleton expects; it is in `docs/visual-overhaul/briefs/ref/`)
3. **Paste the style line first**, then the prompt.
4. **If the background comes back white,** reply: *"Make the background transparent and give me the PNG file."*
5. **Send both images** in one zip.

### Style line (first line of both prompts)

```text
Match the painting style, colour palette and level of detail of the attached Lusong chess piece, but paint a living human soldier, not a figurine: realistic anatomy and proportions, natural skin, real cloth and metal, painted edges with light linework.
```

---

## Design rules

- **The soldier:** the Lusong warrior from the chess piece, painted as a real man.
  - Red headband with two trailing tails.
  - Maroon sleeveless vest with gold trim, a red-and-gold sash across the chest, a red-and-gold belt.
  - A red and gold patterned apron front and back, dark knee-length trousers, sandals.
  - **A curved kampilan sword** in his front hand. **No shield:** in battle the shield belongs to the Champion.
- **Pure side view, facing RIGHT:** a true profile, like the attached pose guide. The camera is level with him, not from above.
- **The pose:** the guide's battle-ready stance. Legs apart in a wide stance (front leg forward, back leg back), body leaning slightly forward, front arm reaching forward with the sword angled up, back arm bent at his side.
- **Light:** soft, even light from the upper left, **with no strong shadows falling across the body**. The parts are rotated by the animation, so a hard shadow would end up in the wrong place.
- **Readable small:** in battle he is about 75 px tall. Strong shapes, a clear sword, clear red and gold.
- **Always:**
  - A fully transparent background.
  - No ground, no cast shadow, no text.
  - Nothing cut off.
  - Humans look human.
  - Original design.

---

## Image 1 · `battle_tagalog_warrior_ref`: the whole warrior

```text
A single battle unit for a side-view strategy battle game: a warrior of the Kingdom of Lusong, precolonial Tagalog-inspired, an original design, painted as a living man with realistic anatomy, about seven and a half heads tall, seen in pure side view (profile) facing RIGHT, the camera level with him. Red headband with two trailing tails flowing back, maroon sleeveless vest with gold trim, a red-and-gold sash across his chest, a red-and-gold belt, a red and gold patterned apron front and back, dark knee-length trousers, sandals. In his front hand a curved kampilan sword angled forward and up; no shield. Battle-ready stance exactly like the attached pose guide: legs apart in a wide stance with the front leg forward and the back leg back, body leaning slightly forward, front arm reaching forward with the sword, back arm bent at his side. Soft even light from the upper left with no strong shadows across the body. Painted edges with light linework, strong clear shapes that stay readable when small. Centred with wide empty margin. Fully transparent background, no ground, no cast shadow, no text.
```

## Image 2 · `battle_tagalog_warrior_parts`: the parts sheet (same chat, after image 1)

**The parts (all separate, in this layout if possible):**

| Row | Parts |
|---|---|
| Top | **head** (with the headband, both tails and the neck), **torso** (from the base of the neck to the hips: vest, sash and belt, **no arms, no legs**), **kampilan** sword on its own (laid flat, hilt to tip) |
| Middle | **front arm** (shoulder to closed fist, slightly bent), **back arm** (shoulder to closed fist, bent), **front apron flap**, **back apron flap** |
| Bottom | **front thigh**, **front lower leg with its foot and sandal**, **back thigh**, **back lower leg with its foot and sandal** |

**Rules for the parts:**
- **The same man** as image 1, at the **same scale**, in the same colours and painting style.
- **Every part complete,** including what was hidden in image 1: the whole back arm, the whole torso under the arms, the tops of the thighs under the apron.
- **Joint ends rounded and slightly extended** (shoulders, hips and knees), so they overlap when assembled and no gap shows when a limb bends.
- **Space between all parts:** no part touches another.
- **Each part shown flat** in plain side view, unrotated, as it would hang on a standing man.

```text
Now show the exact same Lusong warrior from the previous image taken apart into separate body parts for a 2D cut-out animation rig, like a paper-doll parts sheet, at the same scale and in the same painting style and colours. Lay the parts out in a grid with clear empty space between every part, none touching: top row the head with the headband, both tails and the neck, then the torso from the base of the neck to the hips with the vest, sash and belt but no arms and no legs, then the curved kampilan sword on its own laid flat; middle row the front arm from shoulder to closed fist slightly bent, the back arm from shoulder to closed fist bent, the front apron flap, the back apron flap; bottom row the front thigh, the front lower leg with its foot and sandal, the back thigh, the back lower leg with its foot and sandal. Every part complete, including the areas hidden in the standing pose; shoulder, hip and knee ends rounded and slightly extended so the parts overlap when assembled. All parts in plain side view, unrotated. Soft even light from the upper left, no cast shadows. Fully transparent background, no text, no labels.
```

---

## Acceptance checklist

I check both images large before anything is shown. Send them even if one looks off: I'll say which and why.

- [ ] **Image 1:** a real, painted man in true profile facing right, in the guide's stance, matching the Lusong piece's clothing and colours.
- [ ] **Image 2:** the same man at the same scale, every part separate and complete, joint ends rounded, nothing touching.
- [ ] **Clean files:** transparent background, nothing cut off, no text.

## After delivery
1. **Assembly:** I cut out each part, set its pivot (shoulder, hip, knee) and fit it to the warrior's existing skeleton.
2. **Rendering:** the existing idle, walk (charge), attack, hit and death are rendered with the painted parts, into the same frame format the battle already uses, so no game-code change is needed.
3. **Video:** the painted warrior beside today's silhouette, in battle, in all five actions.
4. **Decision:** if you like it, the other 24 units and 5 commanders follow the same recipe (one parts sheet each), and the Aswang get it on their own skeletons. A painted battle background comes with that.
