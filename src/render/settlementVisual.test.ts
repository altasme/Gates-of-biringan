import { describe, expect, it } from 'vitest';
import { ART, detailFor, labelsVisible, markerScale, settlementVisual } from './settlementVisual';
import { createOverworld, createSettlement, migrateOverworld } from '../sim/campaign/state';
import { captureSettlement } from '../sim/campaign/buildings';
import { TIER_IDS } from '../sim/campaign/catalog';
import { FACTIONS } from '../sim/battle/defs';
import { validateSettlementArt } from '../../tools/validate-data';
import artJson from '../data/settlementArt.json';

describe('settlement visuals', () => {
  it('every faction and tier has a look; faction identity is not colour alone', () => {
    expect(validateSettlementArt(artJson, Object.keys(FACTIONS))).toEqual([]);
    const emblems = Object.keys(FACTIONS).map((f) => settlementVisual(f, 'town').faction.emblem); expect(new Set(emblems).size).toBe(5);
    const styles = Object.keys(FACTIONS).map((f) => settlementVisual(f, 'town').faction.style); expect(new Set(styles).size).toBe(5);
    const banners = Object.keys(FACTIONS).map((f) => settlementVisual(f, 'town').faction.banner); expect(new Set(banners).size).toBe(5);
  });
  it('development increases up the tiers', () => {
    const v = TIER_IDS.map((t) => settlementVisual('pintado', t));
    expect(v.map((x) => x.pips)).toEqual([1, 2, 3, 4, 5]);
    for (let i = 1; i < v.length; i++) { expect(v[i]!.tier.houses + v[i]!.tier.hall * 4).toBeGreaterThan(v[i - 1]!.tier.houses + v[i - 1]!.tier.hall * 4); expect(v[i]!.tier.banners).toBeGreaterThanOrEqual(v[i - 1]!.tier.banners); }
    expect(v[0]!.tier.walls).toBe(false); expect(v[3]!.tier.walls).toBe(true); expect(v[4]!.tier.walls).toBe(true); expect(v[4]!.tier.hall).toBeGreaterThan(v[3]!.tier.hall);
  });
  it('an unknown faction falls back safely', () => { expect(settlementVisual('nobody', 'city').faction.emblem).toBeTruthy(); });
  it('zoom picks detail, labels and marker scale', () => {
    expect(detailFor(ART.detailZoom)).toBe('near'); expect(detailFor(ART.detailZoom - 0.01)).toBe('far');
    expect(labelsVisible(1)).toBe(true); expect(labelsVisible(0.4)).toBe(false);
    expect(markerScale(1)).toBe(1); expect(markerScale(0.35)).toBeGreaterThan(markerScale(0.6)); expect(markerScale(0.35)).toBeLessThanOrEqual(2.1);
  });
});

describe('names and ownership stay in the authoritative state', () => {
  it('a settlement name survives save/load, tier upgrades and capture', () => {
    const s = createOverworld(1), v = s.settlements['village-1']!; v.name = 'Placeholder One';
    const other = createSettlement('village-2', 'Placeholder Two', 'pintado', 5, 5); s.settlements[other.id] = other;
    captureSettlement(s, 'village-2', 'aswang'); v.tier = 'town';
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!;
    expect(back.settlements['village-1']!.name).toBe('Placeholder One'); expect(back.settlements['village-2']!.name).toBe('Placeholder Two'); expect(back.settlements['village-2']!.faction).toBe('aswang');
    expect(back.settlements['village-1']!.tier).toBe('town'); expect(back.v).toBe(3); // no save-format change
  });
});
