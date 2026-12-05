# Batch 25 (B2): battle set pieces at the ends of the battlefield

Each end of the battlefield shows a base. Today it is one flat drawing per faction (`public/art/battlefield/base-*.svg`), the same in every
battle. The director (BV-113) wants the base to tell what kind of battle it is:

| Battle (already in the game) | Left end: the player | Right end: the enemy |
|---|---|---|
| Field battle vs humans | the player's **camp** | the enemy faction's **camp** |
| Siege attack vs humans | the player's **camp** | the enemy faction's **fortress** (the siege objective with its health bar) |
| Siege defence vs humans | the player's **fortress** | the enemy faction's **camp** |
| Field battle vs Aswang | the player's **camp** | the **summoning circle** |
| Siege attack vs Aswang | the player's **camp** | the **Gate to Biringan** (the Portal: the siege objective) |
| Siege defence vs Aswang | the player's **fortress** | the **summoning circle** |

Ten images: a fortress and a camp for each of the four factions, the Gate to Biringan and the summoning circle. The pieces stand at the
ends of the lane, so they do not depend on the battlefield's length. **The painted battlefield backdrop itself waits** until the longer
battlefield is settled.

**Rules:** one image per ChatGPT chat. Attach both style keys (`art-source/concept_style_world.png`, `art-source/concept_style_miniatures.png`),
a battle screenshot (`docs/art/battle/battle-46s.png`) for scale and view, the faction sheet (`docs/art/reference-*.webp`) for faction
pieces, and `art-source/portal_active.png` for the two Aswang pieces. Send the eight faction pieces as one zip and the two Aswang pieces as another.

**The view is different from the map.** The battle is seen **from the side**, like a stage: the camera looks straight at the piece with
only a slight look down (about 10 degrees), not the 55-degree map view.

**Style line:**
> Match the painting style, light and colour palette of the attached reference images exactly. Original design, inspired by the precolonial Philippines.

**Closing line:**
> Seen from the side, almost straight on, with only a slight look down, like scenery on a stage; the piece faces RIGHT (its gate, entrance or open side toward the right edge). Standing on a flat ground line along the bottom of the image, nothing below that line. Warm late-afternoon light from the upper left. One isolated piece on a 1536 x 1024 canvas, fully transparent background, no sky, no ground patch beyond the base of the piece, no cast shadow, no people, no text. Bold, readable shapes: the piece is shown about 300 px tall next to soldiers about 60 px tall.

## Faction pieces (8)

**Faction lines:**

| Faction | Faction line |
|---|---|
| `lusong` | Of The Kingdom of Lusong: precolonial Tagalog-inspired, timber and bamboo, steep thatched nipa roofs, red and gold banners. |
| `pintado` | Of The Pintado Confederacy: precolonial coastal Visayan-inspired, high-peaked thatch with carved upswept ridge ends, black-and-orange painted posts and banners. |
| `sultanates` | Of The Sultanates of the South: precolonial southern Philippine-inspired, carved okir timber in green, gold and red, flared roof ends; no domes, no minarets. |
| `highland` | Of The Highland Clans: precolonial Cordillera-inspired, dry-stone walls, tall pyramid thatched roofs, carved wooden guardian figures. |

Prompt = **style line + faction line + the piece's line + closing line**.

| # | id | The piece's line |
|---|---|---|
| 1 to 4 | `battle_fortress_<faction>` | A fortified settlement gate seen from the side: a tall wall of the culture's kind (Lusong and Pintado: sharpened timber palisade; Sultanates: carved timber stockade; Highland: dry-stone wall topped with timber) with a strong gate and a raised watchtower, the faction's banners on top, a roof of the town rising behind the wall. It must read as the thing to defend or break: solid, tall, the strongest object on the field. |
| 5 to 8 | `battle_camp_<faction>` | A war camp seen from the side: two or three open-sided thatched shelters on poles, a rack of spears and shields, a cooking fire with a pot, supply baskets and bundles, a tall banner pole with the faction's banner. Lower and lighter than the fortress: clearly temporary, no wall. |

## Aswang pieces (2)

Prompt = **style line + the piece's line + closing line**. Aswang palette: void black #101319, corruption purple #4B2A5A and #6B3D7A,
magenta glow #C04FB5, sickly violet #B070C8.

| # | id | The piece's line |
|---|---|---|
| 9 | `battle_gate_biringan` | The Gate to Biringan seen from the side: the same Portal as the attached `portal_active.png`, now stage-sized, a tall arch of dark stone wrapped in black balete roots, a swirling magenta-violet void inside it, faint mist pouring out at its foot. Menacing and grand: the Aswang's siege objective. Not gory. |
| 10 | `battle_summoning_circle` | An Aswang summoning circle seen from the side: a low ring of standing black stones and twisted balete roots around a glowing magenta circle on the ground, violet smoke rising, small hanging charms and bones on the stones. Lower than the Gate: an open ritual place, not a building. Not gory. |

**Acceptance:** every piece is seen from the side and faces right; it stands on a flat bottom line; fortresses are clearly stronger
and taller than camps; each faction is recognisable; the two Aswang pieces belong with the attached Portal; transparent background,
no text, no people.

**After this batch:** the battle screen chooses the piece by battle type as in the table above (presentation only; the siege
objectives, their health and the battle rules stay as they are). The enemy's piece is mirrored to face left. The current SVG bases stay
as fallbacks.
