# Batch 10: the full HUD and UI kit (BV-108)

Director: "Let's fully customize the HUD, UI/UX using ChatGPT image generation." This batch paints every piece of the campaign HUD system
built in BV-106 (`docs/visual-overhaul/HUD.md`), so nothing on screen is engine-drawn any more. The engine keeps the layout, sizes,
behaviour and text; the art replaces the surfaces, tiles and icons.

Twelve images in three groups. Send each group as one zip. **One image per ChatGPT chat. Attach both style keys and the
delivered `ui_panel_frame.png` and `ui_button.png` every time**, so the kit matches what is already in the game. Start every prompt
with the style line. Ask for a **fully transparent background (PNG with alpha channel)**; if ChatGPT gives white, reply "Make the
background transparent and give me the PNG file".

**Style line (first line of every prompt):**
> Match the painting style, materials and colour palette of the attached reference images exactly: dark carved wood, antique gold metal, deep navy-charcoal surfaces, restrained parchment tones, precolonial Philippine ornament (sun rays, woven patterns). Premium dark-fantasy strategy game interface, original design.

Shared rules:
- front view, flat, straight-on, symmetrical, light from the upper left;
- no text, no letters, no numbers anywhere;
- stretchable pieces have decorated ends or corners and **plain, uniform** middles and edges, so the engine can stretch them.

---

## Group A: surfaces (stretched by the engine)

| # | id | Size | Prompt (after the style line) |
|---|---|---|---|
| 1 | `hud_topbar` | 2048 x 160 | A long horizontal top bar for a strategy game interface: a thin band of dark carved wood with an antique gold rim along its bottom edge and small gold sun-ray ornaments at the far left and far right ends; the whole middle is a plain, uniform deep navy-charcoal surface with no pattern, so it can be stretched. Front view, flat. Fully transparent background, no text. |
| 2 | `hud_panel` | 1024 x 1024 | A lighter interface panel for information panels and side drawers: deep navy-charcoal plain centre, a slim antique gold border with a fine inner line, small gold corner brackets with a woven motif (smaller and simpler than the attached panel frame). Corners decorated, the four edges between them plain and uniform. Front view, flat, symmetrical. Fully transparent background outside the frame, no text. |
| 3 | `hud_tile` | 512 x 512 | A square interface button tile: a rounded square of dark lacquered wood with a soft upper sheen, an antique gold rim and a fine inner highlight, a perfectly plain centre (an icon is placed on it). Front view, flat, symmetrical. Fully transparent background, no text, no icon. |
| 4 | `hud_end_turn` | 1536 x 384 | The most important button of the interface, "end turn": a wide, richly carved plaque of dark wood and antique gold, larger and more ornate than the attached button, with a sunburst medallion at each end and a slightly glowing gold inner rim; a plain dark centre for the label. Front view, flat, symmetrical. Fully transparent background, no text. |
| 5 | `hud_row` | 1536 x 256 | A list row plate for menus: a long low rounded strip of dark navy lacquer with a thin antique gold outline, a narrow vertical slot at the far left for a coloured marker, and a plain uniform centre. Front view, flat. Fully transparent background, no text. |

## Group B: icons (each sheet one image; the engine cuts them apart)

Every icon: antique gold line-and-fill style with a dark outline, bold simple shapes that read at 40 px, all the same size and
weight, in **one horizontal row with wide empty space between them, none touching**.

| # | id | Icons in order | Prompt (after the style line) |
|---|---|---|---|
| 6 | `hud_icons_nav` | towns, armies, recruit, lands, reports, alerts | Six interface icons for a precolonial Philippine strategy game, in one row, painted alike: 1) TOWNS: a raised thatched stilt house; 2) ARMIES: two crossed spears over a round shield; 3) RECRUIT: a warrior's head in a headband with a small plus sign; 4) LANDS: a hexagon with a small mountain and a tree inside; 5) REPORTS: a rolled bamboo-strip scroll; 6) ALERTS: a small bronze gong. Antique gold with dark outlines, bold and simple, readable very small. Fully transparent background, no text, no frames. |
| 7 | `hud_icons_controls` | zoom in, zoom out, save, menu, close, details, page | Seven interface icons in one row, painted alike in antique gold with dark outlines: 1) a magnifying glass with a plus; 2) a magnifying glass with a minus; 3) a carved wooden chest, closed (save); 4) three horizontal bars (menu); 5) an X of two crossed bars (close); 6) a circle with a lowercase i shape made of a dot and a bar (details); 7) a right-pointing arrowhead (next page). Bold and simple. Fully transparent background, no text. |
| 8 | `hud_icons_actions` | manage, merge, transfer, next army, deselect, build | Six interface icons in one row, painted alike in antique gold with dark outlines: 1) MANAGE: a carpenter's mallet; 2) MERGE: two arrows joining into one; 3) TRANSFER: two opposite arrows; 4) NEXT ARMY: a spearhead pointing right with a bar; 5) DESELECT: a broken circle; 6) BUILD: a bundle of bamboo poles with a rope. Bold and simple. Fully transparent background, no text. |
| 9 | `hud_icons_status` | sun, moon, hourglass, victory, defeat | Five interface icons in one row, painted alike: 1) a gold sun with straight rays (day); 2) a pale silver crescent moon (night); 3) a wooden hourglass (waiting for other turns); 4) a gold laurel-like wreath of leaves (victory); 5) a broken spear (defeat). Bold and simple. Fully transparent background, no text. |
| 10 | `hud_alert_marks` | critical, threat, event, info | Four small round medallions in one row for notification priorities, painted alike with antique gold rims: 1) deep red with crossed spears (critical military threat); 2) amber with a flame (threat to a settlement); 3) gold with a sunburst (campaign event); 4) slate grey with a small scroll (routine message). Fully transparent background, no text. |

## Group C: identity and messages

| # | id | Size | Prompt (after the style line) |
|---|---|---|---|
| 11 | `hud_crests` | 2048 x 512 | Five small heraldic crests in one row for factions of a precolonial Philippine fantasy strategy game, painted alike as round carved medallions with antique gold rims, all original designs: 1) Kingdom of Lusong: a gold sun on deep red; 2) Pintado Confederacy: a blue tattoo-pattern wave on cream; 3) Sultanates of the South: a gold crescent and star on green; 4) Highland Clans: a terraced mountain on earth brown; 5) Aswang: a violet eye on black. Fully transparent background, no text. |
| 12 | `hud_message_scroll` | 1536 x 256 | A horizontal unrolled message scroll for short notices: aged parchment with rolled wooden ends at left and right, a plain uniform middle so it can be stretched, a faint gold edge. Front view, flat. Fully transparent background, no text. |

---

**Acceptance (checked by intake and by eye before anything is shown):**
- Stretchable pieces have plain, uniform middles and edges; decoration only at the ends and corners; symmetrical.
- Every icon sheet has exactly the listed number of separate icons in a row, none touching, the same size and weight.
- Nothing contains text or numbers. Everything matches the delivered panel frame and button.

**After this batch:** the engine swaps each HUD surface, tile and icon for its painted version (`src/ui/hud/hudStyle.ts` is the single
place where they are chosen), screenshots every HUD state at 1280 and 1640 wide, and keeps the drawn versions as the fallback.
