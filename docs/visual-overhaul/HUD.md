# Campaign HUD: inventory, architecture and design system (BV-106)

Director's brief: "Complete HUD architecture and information design". References for quality only (Endless Legend, Crusader Kings III,
Age of Wonders); nothing is copied. Presentation only: no rule, data, save or action logic changes.

## 1. Inventory of the HUD before the redesign (audit)

Everything the campaign screen (`WorldScene`) and its panels drew before BV-106:

| # | Component | Where it was | What it showed / did | Problems found |
|---|---|---|---|---|
| 1 | Resource line | top-left, plain text, then icons (BV-105) | Gold, Food, Lumber, Iron, Pop a/b | fine; no faction identity next to it |
| 2 | Turn line | top-right text | `Round N | Faction (you/AI) | Day/Night`, GAME OVER result | text only; no visual weight for "your turn" |
| 3 | Top bar backdrop | full-width strip | dark band | no rim, not part of a system |
| 4 | Hex inspection panel | bottom-left text block, always on | coords, terrain, elevation, corruption, owner, settlement id, armies, resource, objective, exploration, territory, improvement, deposits, build reasons | everything at once; raw ids; overlapped the toast and the build buttons |
| 5 | Territory BUILD/UPGRADE buttons | stacked above the hex panel (y = h-226, upward) | build or upgrade the hex's improvement | floated over the map, overlapped the hex panel when several options |
| 6 | Recovered-improvement PLACE buttons | stacked higher (y = h-276) | place a migrated improvement | same; could overlap the BUILD buttons |
| 7 | Army card | top-left text block (y 64) | army name, hex, movement, composition, summary, notes | a second, separate info panel; covered the map's top-left |
| 8 | Army actions | bottom-left row | MERGE, TRANSFER, SETTLEMENT, NEXT ARMY, DESELECT | shared the bottom-left with the hex panel (hidden by toggling) |
| 9 | Merge / Transfer dialogs | full-screen modal | choose army / squad, confirm | no frame; otherwise fine |
| 10 | Settlement panel | full-screen modal | slots, build, upgrade, tier, projects, recruit, rename, close | painted frame since BV-105; reachable only by tapping the village on the map |
| 11 | Recruitment | inside the settlement panel (RECRUIT) | recruit, assign squads, form armies | only reachable through a village tap |
| 12 | Rename prompt | HTML overlay | rename a settlement | fine |
| 13 | Zoom + / − | right edge, y 130 / 238 | zoom | far from the other controls |
| 14 | END TURN | bottom-right | ends the turn | same size and style as MENU |
| 15 | SAVE | bottom-right row | manual save | fine |
| 16 | MENU | bottom-right | back to the main menu | fine |
| 17 | Toast | bottom-centre (y h-150) | one message for 2.5 s, messenger portrait | lost after 2.5 s; overlapped the hex panel |
| 18 | Turn banner | centre | each faction's turn, messenger portrait | fine |
| 19 | Night overlay / fog tint | full screen | day and night look | fine |
| 20 | Game-over screen | full-screen modal | result, MAIN MENU, NEW CONQUER GAME | fine |
| 21 | Hex cursor | on the map | selected hex | fine |
| 22 | Reach overlay | on the map | the selected army's reachable hexes | fine |
| 23 | Pinch / drag / wheel | map | pan and zoom | fine |
| — | Diplomacy | — | does not exist in the game (`armies.ts`: "no diplomacy exists yet") | not added (no invented systems) |
| — | Tooltips, context menus | — | none exist | not added; the context panel's DETAILS covers "more information" |
| — | Notifications / alerts | — | only the toast | no history, no priorities |

## 2. Architecture (where every component now lives)

| Region | Contents |
|---|---|
| **A. Top bar** (0–56 px) | Resource icons and amounts; faction crest colour and name; Round; Day/Night symbol; turn status pill (YOUR TURN / AI TURN / GAME OVER). |
| **B. Left navigation** (rail, 96 px icons) | SETTLEMENTS, ARMIES, RECRUIT (population and recruitment), TERRITORY, REPORTS. Each opens one drawer (a list); a row opens the existing panel or selects on the map. Diplomacy is absent because the game has none. |
| **C. Notification center** (right) | Bell with a count badge (red when something critical); the drawer lists alerts by priority: military threats, settlement threats, campaign events, routine messages. Only what the player can see (fog respected). A row centres the map on its hex. |
| **D. Context panel** (bottom-left, one panel) | Adapts to the selection: hex (terrain, region name, owner, improvement, portal), own settlement, other settlement (last seen), own army, enemy army. Short by default; DETAILS expands. |
| **E. Action area** (the context panel's bottom row) | Only valid actions for the selection: MERGE, TRANSFER, SETTLEMENT, NEXT ARMY, DESELECT; MANAGE, RECRUIT; BUILD / UPGRADE improvement; PLACE recovered improvement; DETAILS. |
| **F. Campaign controls** (bottom-right) | END TURN (largest, painted plaque, glows on your turn); zoom − / +, SAVE, MENU as one row of square icon buttons. |
| Modals | Settlement panel, Merge/Transfer dialogs, game over, rename: full screen, painted frame, CLOSE always top-right, Esc closes. |

Behaviour rules: one drawer at a time (opening one closes the other); a drawer hides the context panel while open and restores it on close
(the selection is kept); opening a modal closes any drawer; selecting something on the map closes the drawer; Esc closes the top-most
drawer or modal. Drawers and the context panel fade and slide in (160 ms).

## 3. Design system (`src/ui/hud/hudStyle.ts`)

- **Surfaces:** deep navy-charcoal (`#0e1120`, 94 %), 1.5 px antique-gold rim, 1 px inner highlight; large modals use the painted frame.
- **Type:** titles Georgia bold 22 px (parchment `#efe2c4`), body Trebuchet 18 px (`#f2e9d0`), captions 14 px (`#b9ae94`), numbers 20 px bold.
- **Spacing:** 8 px grid; panel padding 14 px; gap between buttons 8 px.
- **Touch:** every control at least 96 × 96 logical px (48 dp on the target phone); END TURN 240 × 96.
- **Icons:** gold line icons in a 40 px box on 96 px lacquer squares, caption under the icon; resource icons 30 px.
- **Buttons:** primary = painted plaque (END TURN, wide actions); secondary = lacquer square with icon; selected = green-gold; disabled = 45 % alpha.
- **Notifications:** colour stripe per priority (critical red `#d0544a`, threat amber `#e08a3c`, event gold `#e9cf8a`, info grey `#9aa0b0`).
- **Motion:** 160 ms fade + 16 px slide for drawers and panels; banners as before.

## 4. Mobile adaptation

The game always runs at 720 logical px high and 1280–1640 wide (landscape only), so the same layout serves the phone and the desktop
window: navigation is a rail of large icons whose lists open as drawers, details are behind DETAILS, alerts are behind the bell (with a
count always visible), and nothing is smaller than the 96 px touch minimum or 14 px text. The layout is rebuilt on resize.

## 5. Component inventory after the redesign

| # | Component (from §1) | Now | Function preserved |
|---|---|---|---|
| 1 | Resource line | A. Top bar, painted icons + amounts (plain line kept hidden as the test hook) | Yes |
| 2 | Turn line | A. Top bar: faction colour + name, Round, sun/moon, YOUR TURN / AI TURN / VICTORY / DEFEAT pill; follows each faction during turn playback (hidden turn line kept as the test hook) | Yes |
| 3 | Top bar backdrop | A. Navy surface with a gold rim | Yes |
| 4 | Hex inspection | D. Context panel: terrain and region name, territory, improvement, corruption, Portal, iron deposit, build reasons; coordinates, elevation, armies, resource, objective, exploration, ring behind DETAILS. Fog rules unchanged (unexplored: nothing; explored: last seen only) | Yes, all facts kept |
| 5 | Territory BUILD / UPGRADE | E. Action row of the context panel (name and cost on two lines; disabled with the reason shown) | Yes, same checks and calls |
| 6 | Recovered PLACE | E. Action row; the unplaced list behind DETAILS | Yes |
| 7 | Army card | D. Context panel: name, faction, movement, squads, soldiers, messages; composition and hex behind DETAILS | Yes |
| 8 | Army actions | E. Action row: MERGE and TRANSFER (shown only when another of your armies shares the hex; DETAILS says so otherwise), SETTLEMENT, NEXT ARMY, DESELECT | Yes (unusable buttons are hidden instead of greyed) |
| 9 | Merge / Transfer dialogs | Modal, painted frame; Esc closes | Yes |
| 10 | Settlement panel | Modal (painted frame); also reachable from TOWNS and from MANAGE in the context panel; Esc closes | Yes, plus new routes |
| 11 | Recruitment | Inside the settlement panel; also RECRUIT in the rail and in the context panel open it directly in the recruitment view | Yes, plus new routes |
| 12 | Rename prompt | Unchanged | Yes |
| 13 | Zoom + / − | F. Campaign controls row (ZOOM OUT, ZOOM IN); pinch and wheel unchanged | Yes |
| 14 | END TURN | F. Widest control, painted plaque, highlighted on your turn, disabled during AI turns | Yes |
| 15 | SAVE | F. Controls row | Yes |
| 16 | MENU | F. Controls row | Yes |
| 17 | Toast | A slip under the top bar centred in the free map space (with your messenger); also kept in REPORTS and in this round's ALERTS | Yes, and no longer lost |
| 18 | Turn banner | Unchanged (centre, messenger portrait) | Yes |
| 19 | Night overlay / fog tint | Unchanged; resized with the screen | Yes |
| 20 | Game-over screen | Unchanged (closes any drawer first) | Yes |
| 21 | Hex cursor | Unchanged | Yes |
| 22 | Reach overlay | Unchanged | Yes |
| 23 | Pinch / drag / wheel | Unchanged; taps on HUD surfaces never reach the map | Yes |
| new | Navigation rail | B. TOWNS, ARMIES, RECRUIT, LANDS, REPORTS: lists built from existing state; a row opens the existing panel or selects on the map | Organises existing functions only |
| new | Notification center | C. ALERTS bell with badge; prioritised alerts derived from visible state (`src/ui/hud/alerts.ts`, unit-tested, fog respected) | Read-only |
| — | Diplomacy | Not shown: the game has no diplomacy | — |

## 6. Painted kit (BV-115, brief `briefs/batch-10-hud-kit.md`)
Every surface, tile and icon is now painted art. `hudStyle.ts` is the one place that chooses it; each piece falls back to the drawn version if its art is missing.

| Piece | Asset | How the engine fits it |
|---|---|---|
| Top bar | `hud_topbar` | three-slice: sun ends kept, plain middle stretched to the screen width |
| Context panel, drawers | `hud_panel` | nine-slice: woven corners kept |
| Icon button tile | `hud_tile` | nine-slice; selected = gold glaze, pressed = darker and sunk 2 px |
| END TURN | `hud_end_turn` | `Button` option `art`: the whole plaque (it is almost exactly 408 x 96) |
| Drawer list row | `hud_row` | three-slice; its wooden slot holds the alert medallion, else the faction crest, else the priority colour |
| Notice (toast) | `hud_message_scroll` | three-slice between the rollers; ink-coloured text |
| Icons | `hud_icons_nav`, `hud_icons_controls`, `hud_icons_actions`, `hud_icons_status` | named frames of one sheet each; `iconKey()` maps every `IconId` (only `center` stays drawn) |
| Alert marks | `hud_alert_marks` | medallion per priority in the alerts drawer |
| Faction crests | `hud_crests` | top bar, context panel and list rows, in place of the colour dot |

The status icon in the top bar now also tells the turn state: sun or moon on your turn, the hourglass while the other factions move, the wreath or broken spear when the game is over.

Intake (`tools/art/intake.mjs`) gained three part-sheet options for these sheets: `mergePieces` (an icon in several pieces, like the broken circle), `pieceAlpha` and `piecePad` (crests whose shadows touch), and `allowEdge` for stretched strips that reach the image edge.

Not covered: the End-of-Turn Report and battle briefing pop-ups (`src/ui/overlay/`, BV-111) are web-page overlays, so they keep their own styling for now.

## 7. Fit and finish (BV-116)
- **Text fits its piece.** `fitText(text, maxW, maxH, minSize)` in `hudStyle.ts` shrinks a text a pixel at a time down to its minimum, then cuts whole words and ends with an ellipsis. Drawer rows: a title with a detail is one line (15 px minimum) and the detail takes the rest of the row (11 px minimum); a title alone may take two lines. Drawer headings and subtitles fit beside MORE and CLOSE; the context-panel title fits beside its crest.
- **Tiles.** Captions sit inside the rim and shrink to the tile's width; the icon moves up when there is a caption. Shadows are rounded. Count badges are a dark disc with a gold rim.
- **Status.** The top-bar status sits on a painted plate; the words are coloured by state (your turn gold, other factions grey, Aswang violet, victory green, defeat red).
- **Message slip.** It stays in the free strip between an open drawer and the right-hand controls, and slides over when a drawer opens or closes.
- **Context panel.** 8 px more room above the bottom rim; long text shrinks to fit when the panel reaches its height limit.
- **Settlement screen.** A header of icon tiles from the right (CLOSE, TIER or SLOTS, PROJECTS with a count badge, RENAME, RECRUIT), the title and stats, then two painted resource rows (this settlement, and the faction's stores with the Treasury). Below a gold rule, two columns in a flow layout: each block starts under the one before, so lists and buttons never overlap. Building art sits at the top right of the right column.
- **Merge and transfer dialogs** use the same stage: navy vignette, painted frame, gold rule under the header and between the columns, serif title.

## 8. Premium layer (BV-120)
Pieces in `src/ui/hud/premium.ts` (drawn; each takes its painted art from batch 26 once delivered) and `src/ui/hud/Minimap.ts`.

| Piece | Where | Asset (batch 26) | Notes |
|---|---|---|---|
| Faction medallion | top left, 104 px, hangs from the bar | `hud_medallion_ring`, `portrait_ruler_<faction>` (1:1) | the faction crest sits on its rim; the rail starts under it |
| Resource sockets | top bar | (drawn) | icon, stock, gain per turn after storage limits: green, amber when capped, FULL |
| Faction ribbon | under the bar's centre | `hud_ribbon` (6:1, three-sliced) | the message scroll now sits below it |
| Navigation spine | behind the rail | (drawn) | lacquer column with gold edges and a finial |
| Minimap | right, above the controls, 232 x 194 | `hud_minimap_frame` (6:5) | unexplored hexes dark, explored dimmed, territory tinted, squares = settlements, dots = armies, magenta = Portals; tap or drag to move the camera |
| Turn medallion | left end of END TURN | `hud_turn_medallion` (1:1) | round number, sun or moon on its crown; not a button (taps reach END TURN) |
| END TURN pulse | behind END TURN | (drawn glow) | slow gold pulse while it is the player's move |
| Selection card picture | left of the context panel, 116 x 145, breaks out above its top | `hud_portrait_frame`, `portrait_general_*`, `card_settlement_*`, `card_portal`, `card_terrain_*` (4:5) | gold rule under the heading |
| Vignette | over the map, under the HUD | (drawn) | darkens the screen edges |
| Hover | every Button and IconButton | | lifts 3 % / 6 % on hover |
| Pop-ups | End-of-Turn Report, battle briefing and result | (CSS) | crimson header, double gold frame, serif titles, metal buttons |

**Placeholders:** `slotKey()` shows a delivered painting cover-fitted into its slot; until then it draws a hatched slot with "IMAGE NEEDED", the asset id and the aspect ratio, so the slot itself is the brief.

## 9. Motion (BV-122)
| Motion | Where | How |
|---|---|---|
| Gleam | faction medallion (every 9 s), turn medallion (offset) | `addGleam()`: 16 baked frames of a diagonal light streak cut to the ring's own pixels, played additively |
| Embers | END TURN, while it is the player's move | particle emitter, gold sparks rising, about 7 alive |
| Sway | faction ribbon | angle ±0.7°, 2.8 s |
| Breathing | hex selection | alpha 1 to 0.55, 0.85 s |
| Motes | live Portals on the map | magenta particles rising from the arch |
| Unroll | message scroll | the scroll opens from 20 % width, the writing fades in, all fade out at the end |
| Count-up | resource sockets | the number counts to its new value (0.65 s), the icon bounces, the number flashes gold (gain) or red (loss) |
| Pop | alert badges | a higher count pops in from 170 % |
