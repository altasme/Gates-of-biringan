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


---

## Art reference hierarchy (director correction, BV-21)
The sheet "Gates of Biringan: Stick War Reference Art Bible" (`docs/art/stick-war-reference-art-bible.webp`) is the PRIMARY MASTER ART REFERENCE and the visual source of truth. It governs visual identity, art style, proportions, silhouette principles, faction identities, roster structure, class matchup direction, animation direction, colour palette, battlefield presentation, UI direction and the production workflow. Order of authority: 1 master art bible; 2 individual faction silhouette sheets (`docs/art/faction-*.png`); 3 class comparison (`docs/art/class-comparison.png`); 4 battlefield-scale reference (`docs/art/silhouette-battlefield-scale.png`). On a conflict, the latest explicit director decision wins for gameplay and roster; otherwise the master's visual identity holds. Nothing approved is silently discarded or reinterpreted. The supporting sheets are not the art bible.

**Unit art (BV-22):** the Unit Roster Reference sheet is the source of the in-game unit art; figures are cut from it unchanged (`npm run art:roster`). The code-drawn silhouettes in `public/art/silhouettes/` remain as the silhouette reference and fallback.

## Master art direction (director, adopted as BV-17)
Full text: `docs/directives/MASTER_ART_DIRECTION.md`. Reference sheet: `docs/art/stick-war-reference-art-bible.webp`.

**Identity:** Stick War-inspired readability x Filipino mythological identity x original dark fantasy world. Original designs only: nothing copied from Stick War or any reference.

**Priorities for every character, in order:** 1 silhouette, 2 weapon identity, 3 class recognition, 4 faction identity, 5 colour, 6 detail. Readable at small size; no texture or ornament over readability.

**Faction identity:** Tagalog: disciplined, royal, balanced. Visayan Pintado: aggressive, tattooed, fierce. Moro Sultanate: refined martial, distinctive weapons, disciplined. Cordillera Highland Alliance: rugged highland, practical equipment. Aswang: unnatural, corrupted, monstrous, supernatural silhouettes.

**Proportion tiers (reference sheet):** Standard (Infantry, Archer, Spearman), Elite (Heavy, Support), Signature (Tikbalang, Kapre).

**Combat visuals:** clear, fast to read, readable in groups, distinct by class, consistent timing; attacks show impact; movement shows direction and intent; death clear but brief. Animation set: idle, walk, run, attack, hit, death.

**Environment:** subdued, atmospheric, simple terrain silhouettes, depth without clutter. **Effects:** restrained; no excessive particles, glow or persistent effects; magic feels mythological.

**Palette direction (from the reference sheet):** Battlefield #20242C, Antique Gold #B79A5B, Blood Red #773E3B, Forest Green #526B51, Weathered Steel #7C898C, Bone #C5BBA7.

**Production rule:** silhouette -> approve -> faction identity -> colour -> animation -> test on the actual battlefield on a phone. No detailed art before a unit works at gameplay scale. A unit that only looks good zoomed in is not approved.

**Roster notes for art (from the roster brief):** Corrupted Soul: zombie-like corrupted creature. Manananggal: aerial skirmisher in the upper lane, thread-like tongue striking diagonally downward. Tikbalang: tall, muscular, horse head and hooves, massive wooden spear. Kapre: towering bearded forest giant, glowing cigar (tabako), sharpened ironwood trunk as a spear. Mangkukulam: Support caster, abilities undefined. Cultural review (SPEC §3.6) applies to all faction designs.

**Status:** the rigs in the game are generic placeholders (class weapon + faction colour). **Silhouette step 1, refinement 2 (awaiting director approval):** 25 unit silhouettes + 5 faction commanders (refined to the faction visual-identity brief) in `public/art/silhouettes/`, generated by `npm run art:silhouettes` (`tools/art/`). Approval sheets: `docs/art/silhouette-sheet.png` and `docs/art/silhouette-battlefield-scale.png`; also viewable in game via the main-menu SILHOUETTES button (zoom x1/x2/x3, CROWD). Colour, faction identity and animation wait for approval.
