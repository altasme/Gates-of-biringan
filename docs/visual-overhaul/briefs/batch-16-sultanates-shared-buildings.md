# Batch 16 (P10): Sultanates shared buildings

> **Status:** building batches are on hold until the building system is settled (BV-100). This brief is ready to generate as soon as the director lifts the hold.

The sixteen shared buildings in the architecture of The Sultanates of the South, level 1 (BV-100: every faction gets its own version). Two groups of eight: send rows 1 to 8 as one zip, rows 9 to 16 as a second.

**Rules for every image:**
- One image per ChatGPT chat. Attach both style keys (`concept_style_world.png`, `concept_style_miniatures.png`), the faction sheet `docs/art/reference-moro.webp`, the faction hall `settle_sultanates_hall.png` and the delivered `building_barracks_l1.png` (the Lusong version, for size, view and detail level).
- Prompt = **style line + faction line + the building's line + closing line** (copy them in that order).
- Ask for a **fully transparent background (PNG with alpha channel)**. If you get white, reply "Make the background transparent and give me the PNG file".
- Save each image with its id and send the batch as one zip.

**Style line:**
> Match the painting style, light direction and colour palette of the attached reference images exactly.

**Faction line (The Sultanates of the South):**
> A building of The Sultanates of the South, precolonial southern Philippine (Maranao, Maguindanao, Tausug)-inspired architecture: raised timber halls on many posts, dramatic upswept flared roof ends, carved protruding beam ends with flowing okir scroll and leaf carving in green, gold and red; NO domes, NO minarets, NO Middle Eastern or Indian architecture. An original design. Somewhere on it, a small GREEN banner with a gold crescent and star.

**Closing line:**
> Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. One isolated building, whole and centred with wide empty margin, on a 1024 x 1024 canvas, fully transparent background, no ground patch, no shadow, no people, no text. Bold, readable shapes: it is shown at about 130 px on the settlement screen.

| # | id | Building | The building's line |
|---|---|---|---|
| 1 | `building_barracks_sultanates_l1` | Barracks (military) | A long raised warriors' barracks with an open front, racks of spears and round shields along its side. |
| 2 | `building_archery_range_sultanates_l1` | Archery Range (military) | An archery yard: a covered shooting shed facing three woven rattan targets on posts, bundles of arrows in baskets. |
| 3 | `building_armory_sultanates_l1` | Armory (military) | A sturdy closed weapons storehouse with blades, spears and shields hung on its outer walls and a whetstone bench beside the door. |
| 4 | `building_training_grounds_sultanates_l1` | Training Grounds (training) | A fenced practice ground: wooden training posts, a sparring circle of packed earth and a small shaded rest shelter. |
| 5 | `building_warrior_academy_sultanates_l1` | Warrior Academy (training) | A two-level hall of instruction with a wide veranda, weapon displays on the posts and a large carved drum by the entrance. |
| 6 | `building_marketplace_sultanates_l1` | Marketplace (economy) | A small market: three open-sided stalls under thatched roofs with baskets of rice, pottery, cloth and fish. |
| 7 | `building_granary_sultanates_l1` | Granary (agriculture) | A rice granary raised high on posts with round wooden rat-guard discs, a ladder and rice bundles in baskets at its base. |
| 8 | `building_housing_sultanates_l1` | Housing (agriculture) | A housing cluster: three small family houses joined by a raised bamboo walkway. |
| 9 | `building_warehouse_sultanates_l1` | Warehouse (infrastructure) | A long closed storehouse with stacked crates, sacks and large clay jars under its deep eaves. |
| 10 | `building_treasury_sultanates_l1` | Treasury (infrastructure) | A small strong storehouse with heavy carved doors, gold-bound chests visible through the open door, two guard posts with spears. |
| 11 | `building_transport_hub_sultanates_l1` | Transport Hub (infrastructure) | A riverside landing: a timber jetty with two moored outrigger boats, cargo bundles and a porters' shed. |
| 12 | `building_administrative_hall_sultanates_l1` | Administrative Hall (infrastructure) | A meeting hall with a raised floor, carved posts, a low council platform with mats and wooden record chests. |
| 13 | `building_palisade_sultanates_l1` | Palisade (defense) | A short straight run of sharpened vertical timber stakes lashed with rope, a small raised lookout platform behind it. |
| 14 | `building_fortifications_sultanates_l1` | Fortifications (defense) | A strong gate section: a double palisade on an earthen bank with a timber gatehouse tower and shields hung along the top. |
| 15 | `building_watchtower_sultanates_l1` | Watchtower (defense) | A tall slender lookout tower of lashed timber with a small thatched cap and a bronze signal gong at the top. |
| 16 | `building_garrison_sultanates_l1` | Garrison (defense) | A guard post: a raised timber barrack beside a covered gate, with spear racks and a stationed soldiers' sleeping platform. |

The id carries the faction (`building_<id>_sultanates_l1`); the Lusong versions keep their plain ids.

**Acceptance:** one complete building per image, nothing cut off, transparent background, light from the upper left, the same view and scale as `building_barracks_l1`; the architecture is clearly this faction's and never mixes in another culture; no text.

**After this batch:** intake, then each building appears in the settlement screen's slot view (Lusong ids are looked up today; faction-suffixed ids need a one-line lookup change in `src/render/gameArt.ts`, made when the first faction set arrives).
