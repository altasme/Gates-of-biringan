# Review: batch 5, Kapre army figure (2026-12-04)

**Delivered:** three of four images. The three 8-pose walk strips (side, away, toward) arrived; the **standing figure `army_kapre_base` is missing**.

## Checks
- **Identity:** a bearded, muscular, humanoid forest giant with bark-brown skin, leaf mantle, rope bindings, a glowing cigar with smoke, and the knotted club on his shoulder. No horns or tusks; not a troll. The same Kapre in all 24 poses, and the steps read as heavy.
- **Backgrounds:** white, not transparent (RGB files). The intake tool removed the white cleanly (checked on dark ground; small enclosed pockets removed).
- **Toward strip:** the last pose touched the right image edge. Only background pixels at the edge, with nothing of the Kapre cut off (checked at 3x), so the image was padded by 24 px and accepted.
- **Scale:** about twice the soldier's height on the map, as briefed.

## Integration
- **Prototype 4:** the Kapre walks the all-direction loop, with the Lusong soldier standing at the start for scale. Frames: `prototype4-kapre-walk.png`.
- **Stand-in:** until `army_kapre_base` arrives, a walk pose (front view) stands in for the standing figure. `ArmyMiniature.standIn` flags it, and the prototype says so on screen.

## Update: standing figure delivered
`army_kapre_base` arrived with real transparency; nothing touches the image edges. It matches the walk strips (beard, cigar, leaf mantle, rope bindings, knotted club) and replaces the stand-in, so the Kapre now has all four images.
