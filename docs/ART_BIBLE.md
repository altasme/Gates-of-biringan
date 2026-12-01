# Art Bible (stub)

Headings follow SPEC v1 §4 (art direction). Content is filled in Phase 9a.

## Art direction
_TBD (Phase 9a)._
## Visual style
Stick War–readable part-based soldier rigs (SPEC §6.6), swappable parts and palettes per faction.
## Palettes (day / night)
_TBD._
## Faction visual language
_TBD; validated with each community (SPEC §3.6)._
## Monsters and folklore sources
Each creature is "inspired by"; record its source tradition here (SPEC §3.4).
## Asset rules
Assets are replaceable and referenced by key only.

### Asset pipeline (adopted from altasme/codixel, MIT; use when art work starts)
- Claude writes code, it is not a painter. Complex subjects (characters, creatures, Aswang, costumes) start from a **reference image supplied by the director or a cultural reviewer**, whose licence allows use. Claude does not pick references from the web for people or creatures, and does not invent a design from imagination.
- Work step by step and look at every step (reference → pixels → bones/rig → frames → in the scene next to everything else). Each step is approved before the next; every sheet shows the reference beside the result.
- Simple props, materials, backgrounds and effects (fire, smoke, beams, water, sky, parallax) can be drawn in code with no photos. Palettes use hue-shifted ramps, flat bands with dither only where two bands meet, and outlines coloured from the sprite's own palette.
- Sprite sheets for the game are packed grids (`P.pack`); review sheets are separate.
- **Sound is not AI-made.** Find licensed real sounds; log each source and licence here.
- Folklore and cultural references follow SPEC §3.4 and §3.6: "inspired by", with the source tradition recorded in the glossary and community review before public release.
- Open art-direction question for the director: the sim and rigs follow the approved part-based "Stick War" look (D12). Codixel is a pixel-art toolkit, so use it for backgrounds, effects, portraits and any pixel-art style the director chooses, not to redo the rig approach.
## Glossary
Every name with meaning and source tradition; flag names needing cultural review.

| Term | Meaning | Source tradition | Review status |
| --- | --- | --- | --- |
