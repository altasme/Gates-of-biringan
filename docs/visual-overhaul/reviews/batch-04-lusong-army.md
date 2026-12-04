# Review: batch 4, Lusong army miniature (2026-12-04)

Both images delivered with real transparency (RGBA). Standing figure 1024 x 1024; part sheet 1536 x 1024 with exactly 9 separate pieces (head, torso, two arms, two legs, shield, pole, banner cloth), matching the standing figure's face, colours and scale.

## Integration
- **Intake** now handles part sheets: it finds the separate pieces (connected areas over 200 px), names them from the manifest's `parts` list (left to right; the count must match), stores one scaled sheet texture, and records each piece's rectangle.
- **`src/render/campaign/ArmyPuppet.ts`** reassembles the pieces into a cut-out puppet with a rig (pivot and attachment point per piece; hip -> legs and torso; torso -> head and arms; banner arm -> pole -> cloth; shield arm -> shield). The engine animates:
  - **idle:** breathing and a stirring banner;
  - **walk:** legs swing in opposition, the body bobs twice per stride, the shield arm swings, the banner flies back;
  - **turn:** mirror to face the travel direction;
  - **stop:** eases back to idle.
- **Prototype 3:** the puppet stands next to the village on the real map, beside the delivered standing art for comparison, with the count plate (sample values, BV-90 format).
- **Prototype 7:** the puppet walks a hex route away from the village, stops, idles, turns and walks back; the camera follows. The route is a prototype path over land, not the campaign movement rule (that comes from request R1).
- Screenshots: `prototype3-miniature.png`, `prototype7-walk-frames.png`.

## Notes
- At normal campaign zoom the figure is about 48 px tall and reads by banner and colours; the walk is visible from zoom 1.5 up.
- The rig was tuned by eye (pole grip, shield position). Small seams can show at the shoulders during big swings; acceptable for review.
- **Walking direction:** only side-on walking exists. Diagonal and up/down movement reuse the side view with a mirror; true three-facing art would need more part sheets (later, if wanted).

## Correction (director: "the walking is weird; the anatomy is whacked up")
The director was right, and the first review above was wrong to call the puppet working.
- **What went wrong:**
  - Reassembled from the generated part sheet, the puppet's anatomy was broken. The torso piece includes the apron down to the knees, so the legs hid behind it and only the feet showed. Arms and shield were placed by guesswork.
  - The side-to-side leg swing on a figure painted three-quarters toward the viewer read as a crab walk.
  - Lesson: generated part sheets are not drawn with matching joints, so cut-out rebuilding is not reliable for these figures.
- **Fix:** the campaign miniature now uses the approved standing art whole (`ArmyMiniature` in `ArmyPuppet.ts`), so the anatomy is exactly as painted.
  - **Movement:** the march is whole-figure only: a small hop per step, a side-to-side sway, a slight squash on landing and a lean into the direction of travel. Standing is a slow breath; turning is a quick flip.
  - **Legs do not step.** Real walking legs need drawn walk frames; see the open question in the session report.
  - The puppet class stays in the file for reference but is unused.

## Update: painted walk cycle (batch 4b, director chose drawn frames)
- **Delivered:** one transparent image with 6 walking poses in a row (`army_lusong_walk`). Checked large, pose by pose: the same man, colours, banner and shield in every pose; the legs alternate with natural knees and feet; nothing cut off.
- **Intake:** new frame-strip handling. It finds the 6 poses, aligns each on its planted foot (lowest pixel) and its body centre (torso band), and packs them into equal 80 x 176 cells at 3x density. Sheet with guides: `prototype7-walk-cycle.png` (feet on one baseline, body on one centre line, so no jitter).
- **Game:** `ArmyMiniature` plays the poses at about 9 a second while moving, with a slight bob; standing switches back to the standing figure; turning is a quick flip. Frames from the running prototype: `prototype7-walk-frames.png`.
- **Limit:** walking is drawn side-on only. Moving up or down the map uses the same side view, mirrored for left; true up/down views would need two more strips.

## Update: Warband-style figure (batch 4d, BV-94)
- **Delivered:** four transparent images: a standing figure with realistic proportions, plus three 8-pose strips (side, away, toward).
- **Checked pose by pose:** the same man in all 25 images; natural steps; the away strip shows his back and the toward strip his front. All passed intake (strips aligned on foot and body centre, 4x density, about 34 px on the map).
- **Game:** the strip is chosen from the movement direction (mirrored for the left-hand directions) and each pose cross-fades into the next. Prototype 7 now walks a loop that uses every direction.
