# Batch 13 (P7): Lusong shared buildings B and exclusives

> **Status:** building batches are on hold until the building system is settled (BV-100). This brief is ready to generate as soon as the director lifts the hold.

The last five shared buildings of The Kingdom of Lusong and its five exclusive buildings, level 1. The Royal Palace is the grandest building in the game: let it fill more of the canvas than the others.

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
| 1 | `building_warrior_academy_l1` | Warrior Academy (training) | A two-level hall of instruction with a wide veranda, weapon displays on the posts and a large carved drum by the entrance. |
| 2 | `building_marketplace_l1` | Marketplace (economy) | A small market: three open-sided stalls under thatched roofs with baskets of rice, pottery, cloth and fish. |
| 3 | `building_treasury_l1` | Treasury (infrastructure) | A small strong storehouse with heavy carved doors, gold-bound chests visible through the open door, two guard posts with spears. |
| 4 | `building_transport_hub_l1` | Transport Hub (infrastructure) | A riverside landing: a timber jetty with two moored outrigger boats, cargo bundles and a porters' shed. |
| 5 | `building_administrative_hall_l1` | Administrative Hall (infrastructure) | A meeting hall with a raised floor, carved posts, a low council platform with mats and wooden record chests. |
| 6 | `building_barangay_hall_l1` | Barangay Hall (infrastructure) | The local headman's hall: a raised timber hall with a wide ladder, a carved chieftain's seat on the veranda and a bronze gong. |
| 7 | `building_royal_guardhouse_l1` | Royal Guardhouse (defense) | An elite guards' gatehouse at a palace entrance: carved posts, kampilan swords and red-and-gold shields displayed on its front. |
| 8 | `building_royal_military_council_l1` | Royal Military Council (military) | A war council hall: a long raised hall with an open front showing a low table with a carved map board, royal banners on tall poles. |
| 9 | `building_royal_mint_l1` | Royal Mint (economy) | A guarded goldsmiths' workshop: a sturdy raised building with a small furnace chimney, gold rings and plates laid out on mats, heavy carved doors. |
| 10 | `building_royal_palace_l1` | Royal Palace (infrastructure) | The royal residence and the grandest building of the kingdom: a large raised timber palace on many carved posts with a tall multi-tiered thatched roof, wide verandas, red and gold hangings and royal banners. |

**Acceptance:** one complete building per image, nothing cut off, transparent background, light from the upper left, the same view and scale as `building_barracks_l1`; the architecture is clearly this faction's and never mixes in another culture; no text.

**After this batch:** intake, then each building appears in the settlement screen's slot view (Lusong ids are looked up today; faction-suffixed ids need a one-line lookup change in `src/render/gameArt.ts`, made when the first faction set arrives).
