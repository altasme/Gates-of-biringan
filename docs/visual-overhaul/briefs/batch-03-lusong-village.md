# Batch 3: Small Village of The Kingdom of Lusong (prototype 2)

Four related images (BV-93: 2 to 4 per batch). **One image per ChatGPT chat. Attach both style keys every time** (`concept_style_world.png`, `concept_style_miniatures.png`). Start every prompt with the style line. Save each as a PNG named with its id and send them back together, either as a zip like last time or one by one.

**Style line (first line of every prompt):**
> Match the painting style, light direction, colour palette and level of detail of the attached reference images exactly.

**What these make:** the game assembles the village from these parts. The ground clearing goes under the houses, and the houses and the hall are placed on it according to the settlement's tier. So each building is a separate image, and none of them includes ground or other buildings.

**Shared rules for all four:**
- **View:** the same elevated three-quarter view as the world key, looking down at about 55 degrees, orthographic (no vanishing point).
- **Light:** warm, from the upper left; the shaded sides face lower right.
- **Background:** transparent PNG. If ChatGPT cannot do transparent, use a perfectly flat plain white background. White worked well in batch 2; the tool removes it cleanly.
- **Composition:** one object only, centred, the whole object visible, with clear empty space around it on every side. In batch 2 some objects nearly touched the edges; a wider margin is safer.
- **Detail:** bigger, simpler shapes than the world key. These are drawn only 22 to 36 pixels wide in the game, so prefer strong roof shapes over tiny details.
- **Never:** text, borders, people, animals, or a cast shadow on the ground (the game adds the shadow).
- **Architecture** (precolonial Tagalog-inspired lowland village): timber and bamboo houses raised on stilts, woven bamboo or nipa-palm walls, steep thatched roofs of nipa or cogon grass, ladders up to the door. **No stone buildings, no Spanish colonial houses, no European castles, no Chinese pagodas.**

---

## 1. `settle_lusong_hall`: the Barangay Hall (the village centrepiece)
| Field | Value |
|---|---|
| Type | Building (map object), the faction's built-in Small Village structure |
| Shown at | about 36 px wide on the map; also larger on the settlement screen later |
| Canvas | 1024 x 1024 |

**Prompt (after the style line):**
> A precolonial Tagalog barangay hall from the Kingdom of Lusong, an original design: a large raised timber hall on thick carved wooden posts, a tall steep thatched roof of nipa palm with flared ends and a carved wooden ridge ornament, woven bamboo walls, an open front veranda with a wide wooden ladder, warm brown timber with red and gold painted trim, and a small red banner with a gold sun on a short pole at one corner. Seen from an elevated three-quarter view looking down at about 55 degrees, orthographic, lit from the upper left. Isolated building on a plain flat white background, no ground, no shadow on the ground, centred with wide empty margin around it, no text.

## 2. `settle_lusong_house_a`: family house, larger
| Field | Value |
|---|---|
| Type | Building (map object) |
| Shown at | about 24 px wide |
| Canvas | 1024 x 1024 |

**Prompt (after the style line):**
> A precolonial Tagalog family house from the Kingdom of Lusong, an original design: a square bamboo and timber house raised on wooden stilts about a person's height, a steep pyramid-shaped thatched nipa roof with a little overhang, woven bamboo walls, one window, a short bamboo ladder to the door. Simple, strong shapes. Seen from an elevated three-quarter view looking down at about 55 degrees, orthographic, lit from the upper left. Isolated building on a plain flat white background, no ground, no shadow on the ground, centred with wide empty margin around it, no text.

## 3. `settle_lusong_house_b`: family house, smaller and different
| Field | Value |
|---|---|
| Type | Building (map object) |
| Shown at | about 22 px wide |
| Canvas | 1024 x 1024 |
| Consistency | Same materials and roofing as house A, but clearly a different shape, so a village does not repeat one house |

**Prompt (after the style line):**
> A small precolonial Tagalog hut from the Kingdom of Lusong, an original design: a narrow rectangular bamboo hut on low wooden stilts, a steep gabled thatched nipa roof (ridge running left to right), woven bamboo walls, a small side platform with a woven basket. Same materials as a larger Tagalog stilt house but a clearly different, smaller shape. Seen from an elevated three-quarter view looking down at about 55 degrees, orthographic, lit from the upper left. Isolated building on a plain flat white background, no ground, no shadow on the ground, centred with wide empty margin around it, no text.

## 4. `settle_ground_small`: village clearing (goes under the buildings)
| Field | Value |
|---|---|
| Type | Ground plate (map object, flat) |
| Shown at | about 84 px wide, sitting on one hex |
| Canvas | 1024 x 1024 |
| Consistency | Must sit on the plains grass texture from batch 2 without a hard edge |

**Prompt (after the style line):**
> A small precolonial village clearing seen from directly above, flat on the ground: an oval patch of packed light-brown earth with a few worn footpaths leading outward, small vegetable plots with green rows, a low woven bamboo fence segment along one side, a wooden drying rack, a few scattered stones and straw. No houses, no people, no tall objects. The patch fades softly into grass at its edges. Flat top-down view, even soft light from the upper left. Isolated on a plain flat white background, centred with wide empty margin, no text.

---

**Acceptance (checked by the intake tool and by eye):**
- Each image is 1024 x 1024 with a flat white or transparent background.
- The object does not touch an image edge.
- The light comes from the upper left.
- The architecture matches the description: stilts and thatch, nothing colonial, castle-like or pagoda-like.
- The hall is clearly the most important building, and the two houses clearly differ from each other.

**After this batch:** I build the Small Village on the map from these parts (the hall in the centre, houses around it, the clearing under them) and screenshot it on the terrain from batch 2. Next comes batch 4: the Lusong army miniature.
