# Batch 14 (P8): exclusive buildings of the other factions

> **Status:** building batches are on hold until the building system is settled (BV-100). This brief is ready to generate as soon as the director lifts the hold.

Eight exclusive buildings, level 1: four Pintado, two Sultanates, two Highland. Send each faction's images as its own zip. Prompt = **style line + that faction's line + the building's line + closing line**.

**Style line:**
> Match the painting style, light direction and colour palette of the attached reference images exactly.

**Closing line:**
> Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. One isolated building, whole and centred with wide empty margin, on a 1024 x 1024 canvas, fully transparent background, no ground patch, no shadow, no people, no text. Bold, readable shapes: it is shown at about 130 px on the settlement screen.

Attach every time: both style keys, the faction sheet, the faction hall and `building_barracks_l1.png`.

## The Pintado Confederacy (attach `docs/art/reference-pintado.webp` and `settle_pintado_hall.png`)

**Faction line:**
> A building of The Pintado Confederacy, precolonial coastal Visayan-inspired architecture: timber and bamboo on tall stilts, steep high-peaked thatched nipa roofs, palm-leaf walls, carved upswept ridge ends, posts painted with bold black-and-orange tattoo-like patterns. An original design. Somewhere on it, a small ORANGE banner with gold zigzag bands.

| # | id | Building | The building's line |
|---|---|---|---|
| 1 | `building_warrior_lodge_l1` | Warrior Lodge (military) | A long warriors' lodge on thick posts with carved upswept ridge ends and open sides showing racks of spears and shields. |
| 2 | `building_war_tattoo_hall_l1` | War Tattoo Hall (military) | An open-sided hall where warriors receive their tattoos: woven mats, bowls of soot ink and bamboo tattooing tools on a low bench. |
| 3 | `building_war_council_l1` | War Council (military) | A war council house on a headland: a raised hall with a carved prow-shaped ridge, a ring of seats around a fire pit, war banners. |
| 4 | `building_great_war_hall_l1` | Great War Hall (military) | The grandest Pintado building: a huge war hall on tall posts with a towering high-peaked roof, ridge ends carved like boat prows, giant war drums and rows of shields. |

## The Sultanates of the South (attach `docs/art/reference-moro.webp` and `settle_sultanates_hall.png`)

**Faction line:**
> A building of The Sultanates of the South, precolonial southern Philippine (Maranao, Maguindanao, Tausug)-inspired architecture: raised timber halls on many posts, dramatic upswept flared roof ends, carved protruding beam ends with flowing okir scroll and leaf carving in green, gold and red; NO domes, NO minarets, NO Middle Eastern or Indian architecture. An original design. Somewhere on it, a small GREEN banner with a gold crescent and star.

| # | id | Building | The building's line |
|---|---|---|---|
| 1 | `building_river_market_l1` | River Market (economy) | A river market: stalls on stilt platforms and rafts along a riverbank, two moored vinta boats with striped sails, baskets and brassware. |
| 2 | `building_sultanate_court_l1` | Sultanate Court (infrastructure) | The court of a sultan, the grandest building of the faction: a large raised timber palace (torogan-inspired) on many posts with a huge flared roof and richly carved okir beam ends, green, gold and red hangings. |

## The Highland Clans (attach `docs/art/reference-cordillera.webp` and `settle_highland_hall.png`)

**Faction line:**
> A building of The Highland Clans, precolonial Cordillera (Ifugao, Bontoc, Kalinga)-inspired architecture: square houses on four sturdy posts with wooden rat-guard discs, tall pyramid thatched roofs reaching almost to the ground, dry-stone walls and foundations, carved wooden guardian figures. An original design. Somewhere on it, a small RED banner with woven bands of gold and black.

| # | id | Building | The building's line |
|---|---|---|---|
| 1 | `building_clan_assembly_hall_l1` | Clan Assembly Hall (infrastructure) | A communal clan gathering place: a stone-paved circular terrace with a low stone-and-timber hall, carved wooden guardian figures and a central hearth. |
| 2 | `building_mountain_forge_l1` | Mountain Forge (military) | A mountain smithy built into a slope with dry-stone walls, a bellows of upright bamboo tubes, a glowing furnace, axes and spearheads on racks. |

Grand buildings (Great War Hall, Sultanate Court) may fill more of the canvas than the others.

**Acceptance:** one complete building per image, nothing cut off, transparent background, light from the upper left, the same view and scale as `building_barracks_l1`; the architecture is clearly this faction's and never mixes in another culture; no text.

**After this batch:** intake, then each building appears in the settlement screen's slot view (Lusong ids are looked up today; faction-suffixed ids need a one-line lookup change in `src/render/gameArt.ts`, made when the first faction set arrives).
