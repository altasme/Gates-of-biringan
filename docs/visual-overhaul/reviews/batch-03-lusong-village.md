# Review: batch 3, Small Village of The Kingdom of Lusong (2026-12-04)

Four images delivered (1024 x 1024, flat white backgrounds), processed by intake with no rejections. The enclosed white pockets under the stilts and in the ladders were removed automatically (5 to 10 per building). Screenshot: `prototype2-village.png` (tab 2 of the prototype app).

## Against the brief
- **Barangay Hall:** a raised timber hall on carved red-and-gold posts, a flared thatched roof with a carved ridge and sun ornament, a veranda with a wide ladder, and the sun banner. Clearly the centrepiece.
- **Houses A and B:** stilts, woven bamboo, thatch; one with a pyramid roof, one gabled with a side platform. Same materials, different shapes.
- **Clearing:** packed earth, paths, vegetable plots, a bamboo fence and a drying rack, fading into grass.
- **Nothing off-brief:** no colonial, stone, castle or pagoda forms. Light from the upper left.

## Integration
- **New module:** `src/render/campaign/SettlementLayer.ts` composes a settlement from parts using a per-tier layout. Small Village: the hall in the centre, four homes around it alternating the two designs, the clearing underneath with its rim feathered into the terrain. Each building gets a soft contact shadow down-right. Missing parts show as labelled placeholders.
- **Clear hexes:** the terrain layer accepts hexes to keep free of scattered trees and rocks (settlements, Portals).
- **Resolution:** a new manifest field, `density` (texels per world pixel). Settlement and building parts are made at 4x, so they stay sharp at close zoom and can be shown larger on the settlement screen (prototype 5). The hall was raised from 36 to 40 px wide.
- **Placement:** review only, on the plains hex nearest the river. The real map will place settlements from campaign state, filtered by fog.

## Notes
- The tiers above Small Village need more houses and their own clearings and walls. Other factions need their own parts.
- **Margins:** some images still came within 1 % of the edge, but nothing was cut off.

## Update: transparent versions (director)
The director re-delivered all four with real transparent backgrounds (RGBA, soft anti-aliased edges, no painted checkerboard). Intake skipped background removal entirely, and there are no white pockets or rims on dark ground. These replace the white-background versions (sources in `art-source/`). Briefs from batch 4 on ask for transparency, with flat white only as the fallback.
