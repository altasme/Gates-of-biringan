# Review: batch 2 terrain prototype (2026-12-04)

All 14 images delivered (7 ground textures and 7 map objects, 1024 x 1024, RGB with flat white backgrounds for the objects), processed by `tools/art/intake.mjs`, sources kept in `art-source/`, status `prototype`. Screenshots on the real generated map: `prototype1-terrain.png` (whole region) and `prototype1-terrain-zoom.png` (zoom 1.9).

## Intake results
- **Ground:**
  - 5 of 7 passed the seam check as delivered.
  - `terrain_river_water` (seam 3.5x) and `terrain_forest_ground` (2.6x) did not tile. New `--seamless` intake option: the border is cross-faded with a half-offset copy of the image itself, so no new content is invented. Both now tile (about 1.0x).
- **Objects:**
  - All 7 passed, but the first pass left white pockets enclosed by the object (between palm trunks, inside the Portal's roots) and pale rims.
  - Intake now also removes large enclosed near-white regions (at least 140 px; smaller light areas are kept as highlights, such as the Portal's bone skulls) and takes the white mix out of edge pixels. Checked on a dark background: clean.
  - The margins were small (0 to 5 %) but nothing is cut off. The batch 3 brief asks for wider margins.

## In the game
- **Style:** consistent with both style keys.
- **Blending:** terrain blends with soft, irregular edges (a feathered and rotated hex stamp per hex), and objects get engine contact shadows with light from the upper left.
- **Variation:** every object has a repeatable size (seed + hex index). Objects are never mirrored, because that would reverse the light.
- **Performance:** an 18 x 12-hex region bakes in about 0.8 s in the software-rendered test browser.

## Known limits (honest; for the production batches, not blockers for review)
1. **Mountains:** there is one mountain image, so mountain ranges read as a carpet of the same peak. Needs 2 to 3 variants plus a ridge piece.
2. **Coast and river:** long runs still follow the hex zigzag. Needs the planned shoreline and riverbank edge pieces.
3. **Coast hexes:** these are sand only. The sea or deep-water look depends on how the campaign map treats water beyond the coast.
4. **Portal:** placed on a fixed hex for review only. The real map draws Portals from campaign state once request R6 is agreed.
