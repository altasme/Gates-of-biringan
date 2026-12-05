# Batch 12 (P6): Lusong shared buildings A

> **Status:** building batches are on hold until the building system is settled (BV-100). This brief is ready to generate as soon as the director lifts the hold.

Eight shared buildings of The Kingdom of Lusong, level 1, completing the set started by the delivered Barracks, Granary and Palisade.

**Rules for every image:**
- One image per ChatGPT chat. Attach both style keys (`concept_style_world.png`, `concept_style_miniatures.png`), the faction sheet `docs/art/reference-tagalog.webp`, the faction hall `settle_lusong_hall.png` and the delivered `building_barracks_l1.png` (for size, view and detail level).
- Prompt = **style line + faction line + the building's line + closing line** (copy them in that order).
- Ask for a **fully transparent background (PNG with alpha channel)**. If you get white, reply "Make the background transparent and give me the PNG file".
- Save each image with its id and send the batch as one zip.

**Style line:**
> Match the painting style, light direction and colour palette of the attached reference images exactly.

**Faction line (The Kingdom of Lusong):**
> A building of The Kingdom of Lusong, precolonial Tagalog-inspired architecture: timber and bamboo raised on stilts, steep thatched nipa or cogon roofs, woven bamboo walls, carved wooden posts, red and gold accents. An original design. Somewhere on it, a small RED banner with a gold sun.

**Closing line:**
> Seen from an elevated three-quarter view looking down at about 55 degrees, lit from the upper left. One isolated building, whole and centred with wide empty margin, on a 1024 x 1024 canvas, fully transparent background, no ground patch, no shadow, no people, no text. Bold, readable shapes: it is shown at about 130 px on the settlement screen.

| # | id | Building | The building's line |
|---|---|---|---|
| 1 | `building_archery_range_l1` | Archery Range (military) | An archery yard: a covered shooting shed facing three woven rattan targets on posts, bundles of arrows in baskets. |
| 2 | `building_armory_l1` | Armory (military) | A sturdy closed weapons storehouse with blades, spears and shields hung on its outer walls and a whetstone bench beside the door. |
| 3 | `building_training_grounds_l1` | Training Grounds (training) | A fenced practice ground: wooden training posts, a sparring circle of packed earth and a small shaded rest shelter. |
| 4 | `building_housing_l1` | Housing (agriculture) | A housing cluster: three small family houses joined by a raised bamboo walkway. |
| 5 | `building_warehouse_l1` | Warehouse (infrastructure) | A long closed storehouse with stacked crates, sacks and large clay jars under its deep eaves. |
| 6 | `building_fortifications_l1` | Fortifications (defense) | A strong gate section: a double palisade on an earthen bank with a timber gatehouse tower and shields hung along the top. |
| 7 | `building_watchtower_l1` | Watchtower (defense) | A tall slender lookout tower of lashed timber with a small thatched cap and a bronze signal gong at the top. |
| 8 | `building_garrison_l1` | Garrison (defense) | A guard post: a raised timber barrack beside a covered gate, with spear racks and a stationed soldiers' sleeping platform. |

**Acceptance:** one complete building per image, nothing cut off, transparent background, light from the upper left, the same view and scale as `building_barracks_l1`; the architecture is clearly this faction's and never mixes in another culture; no text.

**After this batch:** intake, then each building appears in the settlement screen's slot view (Lusong ids are looked up today; faction-suffixed ids need a one-line lookup change in `src/render/gameArt.ts`, made when the first faction set arrives).
