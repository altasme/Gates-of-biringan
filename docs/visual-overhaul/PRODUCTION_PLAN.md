# Visual overhaul: production plan (after the approval gate)

The director approved the visual direction on 2026-12-05 (BV-95). The seven prototypes are the standard every new asset is checked against: perspective, light, palette, scale and the Warband-style army figures. Production runs in batches of about 8 to 12 images. The director generates each batch in ChatGPT from its brief, sends it as one zip, and this session checks every image, runs intake, integrates and screenshots. Each brief is written when its turn comes, so it can carry the lessons of the batch before.

## Batches
| # | Batch | Images | Brief | Status |
|---|---|---|---|---|
| P1 | The Pintado Confederacy: village parts, army figure and 3 walks, messenger | 8 | `briefs/prod-pintado-faction-set.md` | integrated; standing figure still to come |
| P2 | The Sultanates of the South: same set | 8 | `briefs/prod-sultanates-faction-set.md` | integrated |
| P3 | The Highland Clans: same set | 8 | `briefs/prod-highland-faction-set.md` | integrated |
| P3b | Army chess pieces: Lusong, Pintado, Sultanates, Highland and the Kapre (BV-99) | 5 | `briefs/batch-07-army-chess-pieces.md` | integrated, unused since BV-102 |
| P4 | Aswang chess pieces: Corrupted Soul, Tikbalang, Mangkukulam, Manananggal, on the stone base (BV-99) | 4 | `briefs/batch-08-aswang-chess-pieces.md` | integrated, unused since BV-102 |
| P5 | (merged into P4: armies no longer need walk or flight strips) | 0 | | |
| P6 | Lusong shared buildings A: Housing, Warehouse, Watchtower, Archery Range, Training Grounds, Fortifications, Garrison, Armory | 8 | to write | |
| P7 | Lusong shared buildings B and exclusives: Warrior Academy, Marketplace, Transport Hub, Administrative Hall, Treasury, Royal Guardhouse, Royal Military Council, Royal Mint, Royal Palace | 9 | to write | |
| P8 | Other faction exclusives: War Tattoo Hall, War Council, Great War Hall, Sultanate Court, Mountain Forge | 5 | to write | |
| P9 to P11 | Shared buildings in Pintado, Sultanates and Highland architecture (16 each; can be split per faction) | 48 | to write | decision below |
| P12 | Settlement tiers: per faction, extra house variants, a wall piece and the Capitol landmark (Large Village to Capitol) | about 16 | to write | |
| P13 | Terrain variants: 2 more per terrain, 2 mountain variants, coast and riverbank edge pieces | about 20 | to write | |
| P14 | Aswang world: Corrupted and Blighted ground, dead vegetation, Portal damaged and destroyed | about 8 | to write | |
| P15 | Tile improvements: 8 types (rice paddies to iron diggings), level 1 | 8 | to write | |
| P16 | Iron deposit markers, Aswang messenger, building-category icons | about 10 | to write | |
| P17 | Event illustrations (capture, destruction, Portal discovery, corruption, war, elimination and others) | about 11 | to write | |
| P18 | **Full HUD and UI kit** (director, BV-108): top bar, panel, button tile, END TURN plaque, list row, 4 icon sheets (navigation, controls, actions, status), alert marks, faction crests, message scroll | 12 | `briefs/batch-10-hud-kit.md` | brief ready: next to generate |
| P19 | **Ancient-map edge of the overworld** (director, BV-107): parchment, sea pattern, torn edge, border band and corner, compass rose, cartouche | 7 | `briefs/batch-11-ancient-map-border.md` | brief ready; procedural version in the game now |
| B0 | Battle pilot: the Lusong warrior as a painted cut-out on the existing skeleton (reference figure plus parts sheet) | 2 | `briefs/batch-09-battle-pilot-lusong-warrior.md` | dropped (BV-102: silhouettes stay) |
| B1 onward | Battle units as painted cut-outs (one parts sheet per unit: 25 units and 5 commanders), and a painted battlefield | about 35 | after the pilot | |

**BV-102:** armies on the map are now their battle silhouettes, so armies need no images; the chess pieces (P3b, P4) are kept but unused.

About 210 images in total for the campaign, in about 16 batches. Since BV-98 armies move like chess pieces, so an army needs only one image: since BV-99 that is its chess piece (a painted figurine on a carved base). The standing figures and walk strips already delivered are kept as fallbacks but are not the target look.

## Decisions for the director (answered 2026-12-05, BV-100)
The director chose a version per faction for every shared building, and new images for levels 2 and 3. **Building batches are on hold** until the building system is settled; their image counts grow accordingly (about 3x for levels).

### The questions as asked
1. **Shared buildings per faction (P9 to P11):** each faction gets its own version of the 16 shared buildings (48 more images, most faithful to the spec), or the Lusong versions are reused with a faction banner and roof colour added by the engine (no extra images).
2. **Building levels 2 and 3:** generated variants of each building (twice the building count), or the engine shows levels with extensions, banners and a level badge on the level 1 art.

## Engine work running alongside (visual session)
- **Factions:** each faction set renders as soon as it is delivered. Settlement parts are already mapped for all four factions; armies are drawn by art id.
- **Settlement tiers:** layouts for Large Village to Capitol, so P12 drops straight in.
- **Buildings:** building art and placeholders in the construction screen are tracked from the manifest.
- **Integration into the real game:** waits on the campaign session (requests R1 to R7 in `PHASE0_AUDIT.md`). Until then the prototype app remains the place where art is reviewed.
