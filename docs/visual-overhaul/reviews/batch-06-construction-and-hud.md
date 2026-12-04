# Review: batch 6, construction screen and HUD (2026-12-04)

Nine images delivered (two of them were the same button at two sizes; the first was used), all with real transparency except the portrait, which keeps its painted background as briefed.

## Intake
- **Buildings and scaffold:** Barracks, Granary, Palisade and the scaffold passed. The palisade sat within 2 px of the canvas edge with nothing cut off, so it was padded by 20 px. The red fringes visible in the chat preview are colour data hidden under fully transparent pixels: invisible in the game (checked on light and dark backgrounds).
- **Icon sheet:** split automatically into its five icons (gold, food, lumber, iron, population). New helper `partFrame`.
- **Portrait:** intake now accepts opaque portraits and scales them whole.
- **Frame and button:** drawn as stretchable nine-slice and three-slice, so the carved corners and sun ends keep their size.

## Prototype 5: construction interface (`prototype5-construction.png`)
- **Settlement:** Small Village of The Kingdom of Lusong over the dimmed map.
- **Slots:** the built-in Barangay Hall (no slot), slot 1 with the Barracks under construction (scaffold and progress 1/2 turns, sample state), and slots 2 and 3 locked, labelled with the tier that unlocks them (tier data).
- **Picker:** the six buildings this faction may build at Small Village (from `buildings.json`), plus a preview of the next tier's, locked. Tapping a card selects it.
- **Preview:** art, category, level, description, cost with icons, turns and effects, all read from the data; pending effects are marked. BUILD is shown inactive: the prototype is not connected to the rules (request R4).
- **Missing art:** buildings without art yet show labelled category placeholders.

## Prototype 6: landscape HUD (`prototype6-hud.png`)
- **Top bar:** faction name and banner, the five resources with the new icons and tabular numbers, round and day.
- **Army panel:** the Warband-style soldier, soldiers and squads, composition, movement and location; MOVE, and MERGE shown inactive.
- **Terrain panel:** texture thumbnail, name and elevation from `map.json`.
- **Messenger:** an event message with the Lusong portrait; END TURN.
- **Sample values:** all numbers are labelled samples. Checked at 1640 x 720 and 1280 x 720.

## Notes
- The button ends are large; the buttons are drawn 36 px tall to give the labels room.
- The message text is placeholder wording; real events come from the campaign session (request R7).
