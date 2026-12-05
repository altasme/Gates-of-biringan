# Review: production batches P1 to P3, faction sets (2026-12-05)

Twenty-three of the 24 briefed images were delivered: 6 zips and 2 single images. Every one passed intake and is now in the game files (status prototype).

| Faction | Village (hall, house A, house B) | Army (standing, side, up, down) | Messenger |
|---|---|---|---|
| The Pintado Confederacy | delivered | **standing figure missing**; 3 walks delivered | delivered |
| The Sultanates of the South | delivered | delivered | delivered |
| The Highland Clans | delivered | delivered | delivered |

## Intake
- **Backgrounds:** the Pintado and Sultanates walk strips and the Sultanates village came on flat white (RGB). Intake removed the white; checked on green.
- **Edge padding:** Sultanates hall and house A sat within a pixel or two of the canvas edge, with nothing cut off. They were padded by 32 px.
- **Sultanates walk-down:** the shield rim of the last pose touches the right edge, losing 1 to 2 px. That can't be seen at 34 px, so the strip was padded and accepted.
- **File names mapped to manifest ids:** `army_sultanate_*` became `army_sultanates_*`, and the misspelled `army_highlan_walk_down` became `army_highland_walk_down`.
- **Walk strips:** all nine strips show 8 consistent poses of the same man, with correct facings (side, away to the upper right, toward the lower right).

## In the prototype (`?faction=tagalog|pintado|moro|cordillera` on tabs 2, 3 and 7)
- **`prod-faction-villages.png`:** the Small Village of each faction on plains (left, no clearing) and forest (right, clearing; BV-96), drawn at 1.5x (BV-97).
  - The four architectures read apart at a glance:
    - Lusong: carved gables.
    - Pintado: horned ridge ends and red zigzag posts, with a war hall racked with spears and shields.
    - Sultanates: curled okir gables in green and gold, a river market hall with a jetty and the crescent banner.
    - Highland: steep pyramid roofs on dry-stone bases.
- **`prod-faction-walks.png`:** one row per faction (Lusong, Pintado, Sultanates, Highland). The columns are idle, then walking side, up and down, then mirrored side, down, up and idle.
  - All four stand at the same height and are told apart by clothing, banner and weapons, with no outline colour.
- **No console errors.**

## Notes for the director
- **Pintado standing figure (`army_pintado_base`):** still missing. Until it arrives, a walk-toward pose stands in, and the review view says so. The brief is `briefs/prod-pintado-faction-set.md`, image 4.
- **Highland axe:** it reads as a hatchet. The brief asked for the hooked spur of a head-axe. It isn't visible at map scale, so this is a note for the battle units, not a redo.

## Update: chess-piece movement (BV-98)
The director chose to stop using walk cycles, to avoid inconsistencies between them. Each army figure now moves like a chess piece: its standing image lifts a little, glides to the next hex and is set down. The walk strips above remain in the files but are not used. This makes the Pintado standing figure more important, because until it arrives the Pintado army is drawn with a frozen walk pose.
