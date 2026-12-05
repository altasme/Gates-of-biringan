# Batch 11: the ancient-map edge of the overworld (BV-107)

Director: "The whole external edge of the overworld map must look like an ancient map." The game already draws this edge procedurally
(`src/render/campaign/MapBorder.ts`): a torn parchment sheet, engraved coast lines, inked waves, a graduated border, a compass rose and a
title cartouche. This batch paints those pieces so the edge reaches the same quality as the terrain. Everything is an original design:
no copying of any game's map art.

Seven images. **One image per ChatGPT chat. Attach both style keys and a screenshot of the current map edge**
(`docs/visual-overhaul/reviews/bv107-sheet-all.png`). Start every prompt with the style line.

**Style line (first line of every prompt):**
> An antique hand-drawn sea chart from an imagined age of Philippine island kingdoms: aged warm parchment, sepia and faded umber ink, fine engraved linework, subtle watercolour washes. Original design.

| # | id | Size | Background | Prompt (after the style line) |
|---|---|---|---|---|
| 1 | `map_parchment` | 1024 x 1024 | opaque | A seamless tileable texture of aged parchment paper: warm cream and tan with soft darker stains, faint fibres and gentle mottling, no lines, no drawings, no text. Must tile seamlessly in both directions. |
| 2 | `map_sea_pattern` | 1024 x 1024 | transparent | A seamless tileable pattern of small hand-inked stylised sea waves in sepia ink, sparse and evenly scattered, for the open sea of an old chart; nothing else. Fully transparent background, no text. |
| 3 | `map_edge_strip` | 2048 x 256 | transparent | A horizontal strip of the torn, slightly scorched outer edge of an old parchment sheet: the bottom part is parchment, the top edge is torn and singed brown, tileable left to right. Fully transparent above the torn edge, no text. |
| 4 | `map_border_band` | 2048 x 128 | transparent | A horizontal decorative border band for the frame of an old chart: a double sepia rule with a graduated band of alternating dark and light segments between, small woven-pattern accents, tileable left to right. Fully transparent background, no text. |
| 5 | `map_border_corner` | 512 x 512 | transparent | The corner ornament where two border bands meet on an old chart: an engraved rosette of sun rays and woven patterns in sepia ink with a faint gold wash, in the top-left corner of the image, with the two band directions continuing right and down. Fully transparent background, no text. |
| 6 | `map_compass` | 1024 x 1024 | transparent | An ornate compass rose for an old island chart, an original design: a sixteen-point star in sepia ink with alternating dark and light halves, rings with fine degree ticks, a sun-ray motif at the centre, a small decorative arrowhead marking north (no letters). Fully transparent background, no text. |
| 7 | `map_cartouche` | 1536 x 512 | transparent | An empty title cartouche for an old chart, an original design: an unrolled parchment banner with curled ends, framed by engraved bamboo and woven ornaments, a small sea creature curling around one end, a plain empty centre where the engine writes the title. Fully transparent background, no text. |

**Acceptance:** tileable pieces tile without seams; nothing contains text or letters; the ink colour matches across all seven; the
cartouche centre and the band middles are plain.

**After this batch:** `MapBorder.ts` draws the sheet from these pieces instead of procedurally (same layout), and keeps the drawn version
as the fallback.
