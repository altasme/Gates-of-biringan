# Review: batch 8 (P4), Aswang chess pieces (2026-12-05)

Four images delivered in one zip, all with real transparency. Every one passed intake and is now in the game files (status prototype). With the Kapre from batch 7, all nine armies now have their chess piece.

## Intake
- **File names mapped to ids:** `corrupted soul.png` became `army_corrupted_soul_piece`, and the misspelled `mananaggal.png` became `army_manananggal_piece`.
- **Edge padding:** the Tikbalang's and Mangkukulam's bases reach the bottom edge, losing a few pixels at the centre of the rim, which can't be seen at 40 px. The Corrupted Soul grazes an edge with faint pixels only. All three were padded with 32 px of transparent space.
- **Size:** every piece is 40 px tall, like all other pieces.

## The pieces (`batch-08-all-army-pieces.png`: all nine at twice the game size; `batch-08-on-map.png`: the five Aswang on the map)
- **Corrupted Soul:** a starved ghoul crouched on its claws, with a spine ridge, an open fanged mouth, lank hair and magenta eyes.
- **Manananggal:** a severed upper body on purple bat wings, held up on a root flight stand, with a long tongue curling out. No gore: the waist ends in dark tatters.
- **Tikbalang:** a gaunt runner with an antique-gold horse head, a streaming mane, hooves, and the barbed spear with a skull fetish.
- **Mangkukulam:** hooded and cloaked, with magenta eyes, the violet-flame staff, a curse doll and bone charms.
- **All four:** on the Kapre's black cracked-stone base with violet veins, roots and a skull. They match the roster reference (BV-37) and are clearly monsters next to the human pieces.
- **No console errors.**

## Notes for the director
- **Base width:** pieces are matched by height. The wider Aswang figures (spread wings, crouch, spear) therefore come out with bases about 1.3 times as wide as the human bases. If you want every base the same width instead, the engine can scale each piece by its base width.
- **Body colour:** bodies are a dusky violet-grey rather than near-black, as briefed. That keeps their detail readable at map size, and the magenta eyes and violet glows still stand out.
- **Prototype:** `prototype.html?mode=3&army=<unit>` shows any piece on the map (for example `army=tikbalang`).
