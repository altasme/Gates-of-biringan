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
