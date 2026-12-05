# Review: silhouette battlers on the world map (BV-102)

![The six review views](bv102-map-battlers.png)

**Director's decision:** every unit keeps the silhouette style, both in battle and on the world map.

## What changed
- **World map:** each army is drawn as its unit's battle silhouette, the same figure and animations as in battle:
  - **Human factions:** Lusong = Tagalog Warrior, Pintado = Pintado Warrior, Sultanates = Moro Infantry, Highland = Bontoc Warrior.
  - **Aswang:** each army is its creature (the Kapre, the Tikbalang and the others).
- **Motion:** the battle idle plays when the army stands, and the battle walk plays while it moves from hex to hex. It turns by mirroring.
- **Size:** human figures are 40 px tall. The big creatures (the Kapre, the Tikbalang) stand taller, as they do in battle. The count plate sits above each figure's head.
- **Battle:** nothing changed. The painted-parts pilot (batch 9) was assembled, judged wrong and dropped, and none of it was kept.
- **Chess pieces:** batches 7 and 8 stay in the manifest, unused.

## Views (prototype)
| View | Army | Figure |
|---|---|---|
| Tab 3, `faction=tagalog` | Lusong | tagalog_warrior |
| Tab 3, `faction=pintado` | Pintado | pintado_warrior |
| Tab 3, `faction=moro` | Sultanates | moro_infantry |
| Tab 3, `faction=cordillera` | Highland | bontoc_warrior |
| Tab 4 | Kapre, beside the Lusong figure for scale | kapre |
| Tab 7, `army=tikbalang` | Tikbalang, walking the route | tikbalang |

None of the views logged a console error.

## Live campaign map
- **Where:** the game's own map (`WorldScene`), not only the prototype. Each army is its silhouette on a ring: gold for yours, red for others, brighter when selected. The soldiers and squads counts sit beside it.
- **Which figure:** the army's lead unit (its first squad that is not a commander).

![The live campaign map, the Lusong army selected](bv102-live-map.png)
