# Gates of Biringan: master art bible (visual overhaul)

Status: **Phase 1 draft, for approval with the seven prototypes** (BV-93). It supersedes the art standards of the code-drawn generation (`docs/ART_BIBLE.md`, `docs/ART_HANDOFF.md` lower sections) once the director approves the prototypes. Production route (BV-92/93): the director generates images with ChatGPT ImageGen from the briefs in `docs/visual-overhaul/briefs/`; this session processes, validates, integrates and reviews them.

---

## 1. The look in one paragraph
A **hand-painted miniature world** at dusk, seen from above at a slight angle: the Philippine archipelago as a tabletop diorama. Soft, painterly rendering with **crisp, readable silhouettes**; rich, warm natural colour as in the approved world key (`art-source/concept_style_world.png`), with the strongest saturation kept for faction cloth, banners, gold trim and Aswang corruption. Light is warm and low from the upper left, shadows are cool. It should feel like premium 2D strategy art (Civilization, Total War, Crusader Kings in *quality*), but its own: Philippine precolonial cultures and folklore, not European medieval fantasy, and no copied designs.

**Words to use in every brief:** hand-painted 2D game art, painterly, soft brush texture, clean readable silhouette, warm low key light from the upper left, cool shadows, muted natural palette, premium strategy game.
**Words to avoid:** photorealistic, 3D render, pixel art, cartoon, anime, cel-shaded, vector flat icon, chibi, glossy, neon (except the Aswang glow), text, logo, watermark, border, frame (unless it is a UI frame).

## 2. Camera and perspective (one rule for every campaign asset)
- **Campaign view:** an elevated three-quarter view, the camera looking down at about **55 degrees** from the horizon. It is orthographic: no vanishing point and no fisheye, so objects at the edge look like objects in the centre.
- **Ground** (terrain textures) is painted flat top-down, because it fills the hex footprint. The *angle* is sold by standing objects: trees, rocks, mountains, houses, buildings, armies and Portals are painted in the 55-degree three-quarter view, with their height visible. They stand on the ground and may overlap the hex behind them.
- **The campaign hex geometry is untouched** (BV-92/93): pointy-top hexes, `hexSize` 44 (`src/data/map.json`, `src/sim/campaign/hex.ts`). Art fits the hexes; the hexes never bend for art.
- **Battle view** stays side-on (spec 12) and is redone after the campaign prototypes in this same style.

## 3. Light and shadow
- **Key light:** warm (pale gold, about #F3D9A4), from the **upper left**, about 45 degrees high. Every object's lit side faces upper left.
- **Shadows:** cool, desaturated blue-violet (about #2B2A40 at 35 to 55 % opacity).
- **No cast shadows painted into objects.** The engine draws one consistent soft contact shadow under every standing object, offset down and right in proportion to its height. Painting shadows in would make them disagree with each other. *Exception:* self-shadowing on the object itself (the shaded side of a roof) is painted as normal.
- **Night** is an engine treatment (tint, lit windows, glows), not a separate set of paintings.

## 4. Palette
| Role | Colours | Use |
|---|---|---|
| UI foundation | deep navy #121A2B, charcoal #1E1F26, muted gold #B79A5B / bright gold #D9A848, parchment #E8DCC0, cream #F4ECD8, dark brown #3A2A1E | panels, frames, text |
| Land | grass #7E9A4E, rich jungle #3F6B45, earth #8A6A44, highland stone #8D877B, sand #D8C690, river #4F86A8, swamp #4E6450 | terrain, muted, never neon |
| Faction accents (approved, BV-23/40) | Lusong blood red #A83A32 + gold; Pintado red/orange #A83A32 #B8602E + gold; Sultanates green #526B51 + gold; Highland rust/red #8F3B36, orange #D9803F, indigo #3F5F86 | cloth, banners, trims, roofs details |
| Aswang | void black #101319, corruption purple #4B2A5A / #6B3D7A, magenta glow #C04FB5, sickly violet #B070C8 | creatures, corruption, Portals |
| State | gold = selected or important; red = hostile; green = friendly or valid; grey = inactive; purple = Aswang | always paired with a symbol or label |

## 5. Scale (world pixels at campaign zoom 1)
Textures are made at **2x** for HIGH quality and **1x** for LOW (the intake tool makes both). The hex is 76 px wide and 88 px tall at zoom 1.
| Asset | On-screen size at zoom 1 | Notes |
|---|---|---|
| Ground texture | tiles; texel density about 2 texels per world px at HIGH | seamless, 512 x 512 at HIGH |
| Tree cluster, rock cluster, reeds | 18 to 40 px tall | scattered per hex, deterministic (seed + hex index) |
| Hill mound | about 60 px wide | rounded, grassy |
| Mountain set piece | about 84 px wide, up to 96 px tall | overlaps the hex above |
| House (village) | 18 to 26 px wide | 3 to 4 variants per faction |
| Faction hall (built-in Small Village structure) | about 34 px wide | the village's centrepiece |
| Settlement footprint | Small Village one hex; Capitol about 1.6 hexes | composed from parts by the renderer |
| Building (settlement screen) | 96 to 160 px on the settlement screen | 3 levels |
| Human army figure | about 34 px tall including the banner (Warband-style, realistic proportions, BV-94) | count plate beside it |
| Kapre miniature | about 62 px tall | the largest standard miniature |
| Portal | about 70 px tall | state by health |

## 6. Character design rules (BV-93, mandatory)
Human faction characters look human: no horns, no tails, no monster anatomy. All designs are original; no copied characters, logos or proprietary art. No faction-coloured outline around characters. Faction identity comes from **equipment, clothing, weapons, banners and architecture**, grounded in each culture; unrelated cultural elements are never mixed just to make factions look different.

### 6.1 Campaign army figures (Warband-style, director, BV-94)
- **Proportions:** realistic, about 7.5 heads tall, a small figure travelling across a big map, like a Mount & Blade: Warband overworld party; on foot (no horses: precolonial accuracy). Grounded, slightly muted colours; simple, strong shapes. Walking is painted (8-pose strips: side, up/away, down/toward), never rebuilt from cut-out parts.
- **Rendering:** painted figure (not the black battle silhouette) with readable faces under headgear.
- **Faction readouts** (continuing the director's battle references, `docs/art/reference-*.webp`):
  - **The Kingdom of Lusong:** red headband with tails, maroon vest, gold-and-red baldric, kampilan, round shield, red banner with a gold sun.
  - **The Pintado Confederacy:** wild long hair, red headband, tattooed arms and legs, red vest with crossed gold straps, gold apron, spear, orange banner with gold zigzag bands.
  - **The Sultanates of the South:** green or gold turban, long green tunic, gold sash, kris or barong, green banner with a gold crescent and star.
  - **The Highland Clans:** orange or red headband, woven red garments with gold and black bands, head-axe or spear, red woven banner.
- **Aswang:** as approved (BV-37): solid dark bodies, glowing magenta eyes, purple supernatural accents. The **Kapre** (prototype 4) is a bearded forest giant with a muscular humanoid body, a glowing cigar and a huge knotted wooden club. Never a generic fantasy troll.

## 7. Architecture direction (research directions, refined per brief)
- **The Kingdom of Lusong:** timber houses raised on stilts with steep thatched (nipa or cogon) roofs; woven bamboo walls; a raised royal hall with carved posts.
- **The Pintado Confederacy:** coastal stilt houses, boat-builders' sheds, warrior longhouses with carved ridge ends; palm and coconut groves; outriggers on the shore.
- **The Sultanates of the South:** raised timber halls with flared, upswept roof ends and carved *okir*-style scroll ornament; river and coastal settlements; no domes copied from other regions.
- **The Highland Clans:** pyramidal thatched houses on posts (Ifugao-style) with rat guards; stone-walled rice terraces stepping down slopes; communal halls in stone and timber.
- **Aswang:** the Gates of Biringan (dark stone, balete roots, magenta glow); corruption withers vegetation and stains the ground violet-black.
No generic European castles, stone keeps or domes as defaults.

## 8. How each asset type is made with ImageGen
ImageGen does not keep a style between separate generations by itself. Two rules make it work:

1. **Style anchors.** The two style keys (`art-source/concept_style_world.png`, `art-source/concept_style_miniatures.png`; review in `docs/visual-overhaul/reviews/batch-01-style-keys.md`) are attached to every later prompt, with the line "Match the painting style, light and colour of the attached reference exactly."
2. **One asset per image, isolated.** One object per image, centred, with about 12 % empty margin on every side, never cropped, no ground, no shadow, no text, on a **real transparent background** (PNG with alpha channel; the director's choice, from batch 4). A painted checkerboard is not transparency. If transparency fails, a **plain flat white** background is the fallback (the intake tool removes it, with a small risk of leftovers at the edges).

| Type | Canvas | Background | What the intake tool does |
|---|---|---|---|
| Style key (concept, not a game asset) | 1536 x 1024 | full scene | stored under `art-source/concept/`; never in the game |
| Ground texture (seamless) | 1024 x 1024 | full, opaque, seamless | checks the seams, scales to 512 (HIGH) and 256 (LOW) |
| Map object, house, building, Portal | 1024 x 1024 | transparent | checks alpha and margins, trims, sets the bottom-centre anchor, scales to the target height |
| Character or creature miniature (base pose) | 1024 x 1024 (portrait objects 1024 x 1536) | transparent | same as a map object |
| Animation | **no frame sheets from ImageGen.** It cannot keep a character identical across frames. Instead: one **part sheet** per character (head, torso, each arm, each leg, weapon, banner as separate pieces on one transparent image, laid out apart), which the engine animates as a cut-out puppet. | transparent | splits the parts, records pivots, builds the atlas |
| UI frame, button, panel | 1024 x 1024 | transparent | 9-slice margins recorded in the manifest |
| Icon (resource, category) | 1024 x 1024 | transparent | scaled to 64 and 32 px |
| Portrait | 1024 x 1024 | painted vignette background | scaled to 256 |

Every generated image is validated before it counts (BV-93): transparency, dimensions, margins (not cropped), anchor, consistency with its anchors, and how it renders in game. A concept image is never proof of integration.

## 9. Pipeline and files
- **Briefs:** `docs/visual-overhaul/briefs/` (one file per batch). Each asset has an id, its type, intended use, canvas, background, view, light, subject and proportions, consistency notes, the prompt, and acceptance checks.
- **Raw images:** `art-source/<asset-id>.png`, kept as delivered, for traceability and re-processing.
- **Intake:** `node tools/art/intake.mjs <asset-id> <image>` validates and processes one image into `public/art/campaign/<category>/<id>.webp` (HIGH) and `public/art/campaign-low/...` (LOW), and updates the manifest.
- **Manifest:** `src/assets/manifest.json` lists every planned asset: id, category, kind, faction, entity, state, level, variant, target size, anchor, status, brief and files. Statuses are `missing`, `placeholder`, `prototype`, `approved` and `final`. Nothing is called final until the director approves it.
- **Registry:** `src/render/campaign/assetRegistry.ts` resolves ids for renderers. A missing asset shows a visible, labelled placeholder and is listed on screen, never an invisible entity (spec 15.4).
- **Validation:** `src/render/campaign/assetRegistry.test.ts`, run by `npm run check`.
- **Prototype scene:** `prototype.html` with `src/prototype/` and `vite.prototype.config.ts`, separate from the game. It renders the real generated campaign map data. Nothing in `WorldScene` changes.

## 10. Typography (BV-93)
| Use | Font | Weight | Notes |
|---|---|---|---|
| Titles, panel headings, settlement and faction names | **Cinzel** | 600 / 700 | uppercase or title case; at least 18 px at 720 p |
| Body text, descriptions, tooltips | **Inter** | 400 | at least 15 px at 720 p |
| Labels, buttons, tabs | **Inter** | 600 | uppercase with +0.04 em tracking |
| HUD numbers (resources, counts, costs) | **Inter** | 700 | tabular figures (`font-feature-settings: "tnum"`), so numbers do not jitter |

Both are bundled offline in `public/fonts/` (SIL Open Font Licence 1.1; licences beside the files; `public/fonts/fonts.css`). Nothing loads fonts from the internet.

## 11. Readability gates
- **Zoomed out (0.35):** terrain types tell apart by colour and texture; settlements read by footprint size and a banner; armies read by banner and count plate.
- **Zoomed in (2.2):** textures stay sharp (2x), and the faction cloth, weapons and building details read.
- **Every interactive object has a non-colour cue** (shape, symbol or label).
- **Hidden information never leaks through art:** renderers receive the visible set and last-seen records only.
