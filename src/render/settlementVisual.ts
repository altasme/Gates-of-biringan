import art from '../data/settlementArt.json';
import type { TierId } from '../sim/campaign/catalog';

/** What a settlement looks like, as plain data (no Phaser): a pure function of faction and tier, so it is testable and the art chat can restyle it from settlementArt.json. */
export interface FactionArt { style: 'pitched' | 'low' | 'dome' | 'cone' | 'spire'; wall: string; roof: string; trim: string; banner: string; emblem: 'sun' | 'diamond' | 'crescent' | 'peak' | 'eye' }
export interface TierArt { houses: number; hall: number; walls: boolean; towers: number; banners: number }
export interface SettlementVisual { faction: FactionArt; tier: TierArt; tierRank: number; pips: number }

export const ART = art as unknown as { detailZoom: number; labelZoom: number; factions: Record<string, FactionArt>; tiers: Record<TierId, TierArt> };
const ORDER: TierId[] = ['smallVillage', 'largeVillage', 'town', 'city', 'capitol'];
export const FALLBACK_FACTION = 'pintado';

export function settlementVisual(faction: string, tier: TierId): SettlementVisual {
  return { faction: ART.factions[faction] ?? ART.factions[FALLBACK_FACTION]!, tier: ART.tiers[tier], tierRank: ORDER.indexOf(tier), pips: ORDER.indexOf(tier) + 1 };
}
export const detailFor = (zoom: number): 'near' | 'far' => (zoom >= ART.detailZoom ? 'near' : 'far');
export const labelsVisible = (zoom: number): boolean => zoom >= ART.labelZoom;
/** Markers grow a little when zoomed out so they stay readable (never smaller than their natural size). */
export const markerScale = (zoom: number): number => Math.min(2.1, Math.max(1, 0.8 / zoom));
