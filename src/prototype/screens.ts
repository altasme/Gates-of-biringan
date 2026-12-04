import Phaser from 'phaser';
import buildingsJson from '../data/buildings.json';
import settlementsJson from '../data/settlements.json';
import mapJson from '../data/map.json';
import unitsJson from '../data/units.json';
import { assetEntry, isDelivered } from '../render/campaign/assetRegistry';
import { artInBox, B_FONT, button, COL, H_FONT, panel, resourceIcon } from './uiKit';

/**
 * Prototypes 5 (construction interface) and 6 (landscape HUD). Read-only views of the REAL data files (buildings, tiers, map, faction names);
 * the settlement and army STATE shown is a labelled sample, because the prototype app has no campaign state. Buttons do not change anything:
 * in the game they will call the campaign session's existing rules (request R4).
 */
type Effect = { type: string; status?: string; [k: string]: unknown };
interface Level { cost: Record<string, number>; turns: number; effects: Effect[] }
interface Building { id: string; name: string; category: string; minTier: string; description: string; faction?: string; retired?: boolean; levels: Level[] }
const BUILDINGS = (buildingsJson as unknown as { buildings: Building[] }).buildings;
const TIERS = (settlementsJson as unknown as { tiers: { id: string; name: string; buildingSlots: number }[] }).tiers;
const BUILT_IN = (settlementsJson as unknown as { builtInStructures: Record<string, string> }).builtInStructures;
const TIER_RANK = Object.fromEntries(TIERS.map((t, i) => [t.id, i]));
const FACTION = 'tagalog', FACTION_NAME = (unitsJson as unknown as { factions: Record<string, { name: string }> }).factions[FACTION]!.name;
const RES_ORDER = ['gold', 'food', 'lumber', 'iron'];
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** One readable line per effect, from the data; pending effects are marked as such (their numbers are not active yet). */
export function effectText(e: Effect): string {
  const v = (k: string): string => String(e[k] ?? '');
  const t: Record<string, () => string> = {
    unlockRecruit: () => `Unlocks ${v('class')} recruitment`, recruitCapacity: () => `+${v('amount')} recruitment capacity`,
    storage: () => `+${v('capacity')} ${((e.resources as string[]) ?? []).join(', ')} storage`, defense: () => `Defence +${v('value')}`,
    populationCapacity: () => `+${v('amount') || v('capacity')} population capacity`, watchRange: () => `Watch range +${v('value') || v('amount')}`,
    garrison: () => `Garrison +${v('value') || v('amount')}`, produce: () => `Produces ${v('amount')} ${v('resource')}`,
  };
  return `${(t[e.type] ?? (() => cap(e.type.replace(/([A-Z])/g, ' $1').toLowerCase())))()}${e.status === 'pending' ? ' (pending)' : ''}`;
}

const artId = (b: string): string => `building_${b}_l1`;
const hasArt = (b: string): boolean => { try { return isDelivered(assetEntry(artId(b))); } catch { return false; } };

export interface ScreenHost { scene: Phaser.Scene; ui<T extends Phaser.GameObjects.GameObject>(o: T): T; width: number; height: number }

/** Prototype 5: the settlement management screen of a Small Village of The Kingdom of Lusong (sample state: Barracks under construction). */
export function constructionScreen(h: ScreenHost, select = 'granary'): void {
  const { scene: s, ui, width: W, height: H } = h, x0 = 28, y0 = 66, w = W - 56, hh = H - 66 - 72;
  ui(s.add.rectangle(0, 0, W, H, 0x05040a, 0.55).setOrigin(0, 0));
  ui(panel(s, x0, y0, w, hh));
  ui(s.add.text(x0 + 34, y0 + 26, 'SMALL VILLAGE', { fontFamily: H_FONT, fontStyle: '700', fontSize: '24px', color: COL.cream }));
  ui(s.add.text(x0 + 34, y0 + 58, `${FACTION_NAME} · sample settlement state`, { fontFamily: B_FONT, fontSize: '13px', color: COL.dim }));
  const tier = TIERS[0]!, leftW = Math.round(w * 0.42);

  // Slots: the built-in faction structure (no slot), the tier's slots, and the slots that higher tiers add (locked).
  const cardW = (leftW - 60) / 2, cardH = (hh - 130) / 2;
  const slots: { title: string; art?: string; sub: string; state: 'builtin' | 'building' | 'open' | 'locked'; progress?: number }[] = [
    { title: BUILDINGS.find((b) => b.id === BUILT_IN[FACTION])?.name ?? 'Faction hall', art: 'settle_lusong_hall', sub: 'Built in, uses no slot', state: 'builtin' },
    { title: 'Barracks', art: 'building_scaffold', sub: 'Slot 1 · under construction 1 / 2 turns', state: 'building', progress: 0.5 },
    ...TIERS.slice(1, 3).map((t) => ({ title: `Slot ${t.buildingSlots}`, sub: `Unlocks at ${t.name}`, state: 'locked' as const })),
  ];
  slots.forEach((sl, i) => {
    const cx = x0 + 30 + (i % 2) * (cardW + 14), cy = y0 + 96 + Math.floor(i / 2) * (cardH + 14);
    const locked = sl.state === 'locked';
    ui(s.add.rectangle(cx, cy, cardW, cardH, locked ? 0x16141c : 0x221f2c, 0.95).setOrigin(0, 0).setStrokeStyle(1.5, sl.state === 'building' ? COL.goldBright : COL.gold, locked ? 0.35 : 0.8));
    if (sl.art) ui(artInBox(s, sl.art, cx + cardW / 2, cy + cardH * 0.45, cardW - 24, cardH - 70, sl.title));
    else ui(s.add.text(cx + cardW / 2, cy + cardH * 0.42, '🔒', { fontSize: '30px' }).setOrigin(0.5).setAlpha(0.5));
    ui(s.add.text(cx + 12, cy + cardH - 46, sl.title.toUpperCase(), { fontFamily: H_FONT, fontStyle: '700', fontSize: '14px', color: locked ? COL.dim : COL.cream }));
    ui(s.add.text(cx + 12, cy + cardH - 25, sl.sub, { fontFamily: B_FONT, fontSize: '12px', color: sl.state === 'building' ? COL.parchment : COL.dim }));
    if (sl.progress !== undefined) { ui(s.add.rectangle(cx + 12, cy + 10, cardW - 24, 6, 0x000000, 0.6).setOrigin(0, 0)); ui(s.add.rectangle(cx + 12, cy + 10, (cardW - 24) * sl.progress, 6, COL.goldBright).setOrigin(0, 0)); }
  });

  // Picker: what this faction may build at this tier (from the data), then the next tier's buildings as locked previews.
  const mine = BUILDINGS.filter((b) => !b.retired && (!b.faction || b.faction === '*' || b.faction === FACTION) && b.id !== BUILT_IN[FACTION]);
  const now = mine.filter((b) => TIER_RANK[b.minTier] === 0), next = mine.filter((b) => TIER_RANK[b.minTier] === 1);
  const px = x0 + leftW + 10, pw = w - leftW - 40;
  ui(s.add.text(px, y0 + 92, `BUILD IN SLOT 1   ·   ${now.length} available at ${tier.name}, ${mine.length - now.length} more at higher tiers`, { fontFamily: B_FONT, fontStyle: '600', fontSize: '12px', color: COL.parchment }));
  const cols = 4, cw = (pw - (cols - 1) * 8) / cols, ch = 92;
  [...now, ...next.slice(0, cols * 2 - now.length > 0 ? cols * 2 - now.length : 0)].forEach((b, i) => {
    const cx = px + (i % cols) * (cw + 8), cy = y0 + 112 + Math.floor(i / cols) * (ch + 8), open = TIER_RANK[b.minTier] === 0, sel = b.id === select;
    const card = ui(s.add.rectangle(cx, cy, cw, ch, sel ? 0x2b3a22 : open ? 0x221f2c : 0x16141c, 0.95).setOrigin(0, 0).setStrokeStyle(sel ? 2 : 1, sel ? COL.goldBright : COL.gold, open ? 0.8 : 0.3));
    if (open) card.setInteractive({ useHandCursor: true }).on('pointerup', () => h.scene.events.emit('proto:select', b.id));
    ui(artInBox(s, artId(b.id), cx + cw / 2, cy + 36, cw - 16, 58, hasArt(b.id) ? '' : b.category));
    ui(s.add.text(cx + cw / 2, cy + ch - 22, b.name, { fontFamily: B_FONT, fontStyle: '600', fontSize: '12px', color: open ? COL.cream : COL.dim }).setOrigin(0.5, 0));
    if (!open) ui(s.add.text(cx + cw - 6, cy + 5, TIERS[TIER_RANK[b.minTier]!]!.name, { fontFamily: B_FONT, fontSize: '9px', color: COL.dim }).setOrigin(1, 0));
  });

  // Preview of the selected building: art, category, cost, time, effects, and a confirm button (inactive in the prototype).
  const b = BUILDINGS.find((x) => x.id === select)!, lv = b.levels[0]!, dy = y0 + 112 + 2 * (ch + 8) + 8, dh = y0 + hh - dy - 28;
  ui(s.add.rectangle(px, dy, pw, dh, 0x16141c, 0.95).setOrigin(0, 0).setStrokeStyle(1.5, COL.goldBright, 0.8));
  ui(artInBox(s, artId(b.id), px + dh * 0.55, dy + dh / 2, dh - 16, dh - 16, b.category));
  const tx = px + dh * 1.1 + 6;
  ui(s.add.text(tx, dy + 12, b.name.toUpperCase(), { fontFamily: H_FONT, fontStyle: '700', fontSize: '20px', color: COL.cream }));
  ui(s.add.text(tx, dy + 40, `${cap(b.category)} · Level 1 of ${b.levels.length}`, { fontFamily: B_FONT, fontSize: '12px', color: COL.dim }));
  ui(s.add.text(tx, dy + 60, b.description, { fontFamily: B_FONT, fontSize: '13px', color: COL.parchment, wordWrap: { width: pw - (tx - px) - 16 } }));
  let cx2 = tx; const cy2 = dy + dh - 92;
  for (const r of RES_ORDER) { const n = lv.cost[r]; if (!n) continue; ui(resourceIcon(s, cx2 + 11, cy2 + 10, r, 22)); ui(s.add.text(cx2 + 26, cy2 + 1, String(n), { fontFamily: B_FONT, fontStyle: '700', fontSize: '16px', color: COL.cream })); cx2 += 78; }
  ui(s.add.text(cx2 + 4, cy2 + 2, `⏳ ${lv.turns} turns`, { fontFamily: B_FONT, fontStyle: '600', fontSize: '14px', color: COL.cream }));
  ui(s.add.text(tx, cy2 + 30, lv.effects.map(effectText).join('   ·   '), { fontFamily: B_FONT, fontSize: '13px', color: COL.green, wordWrap: { width: pw - (tx - px) - 16 } }));
  ui(button(s, px + pw - 120, dy + dh - 28, 200, 'BUILD', undefined, false));
  ui(s.add.text(px + pw - 230, dy + dh - 28, 'prototype: not connected to the rules', { fontFamily: B_FONT, fontSize: '10px', color: COL.dim }).setOrigin(1, 0.5));
}

/** Prototype 6: the landscape campaign HUD over the map (sample values, labelled). */
export function hud(h: ScreenHost, terrainAt: string): void {
  const { scene: s, ui, width: W, height: H } = h;
  // Top bar: faction, resources with icons (tabular numbers), turn and day.
  ui(s.add.rectangle(0, 56, W, 50, COL.navy, 0.9).setOrigin(0, 0)); ui(s.add.rectangle(0, 106, W, 2, COL.gold, 0.8).setOrigin(0, 0));
  ui(s.add.rectangle(20, 63, 26, 36, 0xa83a32).setOrigin(0, 0).setStrokeStyle(1.5, COL.goldBright));
  ui(s.add.text(28, 73, '☀', { fontSize: '14px', color: '#d9a848' }));
  ui(s.add.text(56, 70, FACTION_NAME.toUpperCase(), { fontFamily: H_FONT, fontStyle: '700', fontSize: '16px', color: COL.cream }));
  const sample: Record<string, string> = { gold: '320', food: '145 / 300', lumber: '210', iron: '18', population: '64 / 80' };
  let x = 380;
  for (const r of [...RES_ORDER, 'population']) { ui(resourceIcon(s, x, 81, r, 30)); ui(s.add.text(x + 20, 72, sample[r]!, { fontFamily: B_FONT, fontStyle: '700', fontSize: '16px', color: COL.cream })); x += r === 'food' || r === 'population' ? 140 : 96; }
  ui(s.add.text(W - 250, 70, 'ROUND 3  ·  ☀ DAY', { fontFamily: H_FONT, fontStyle: '600', fontSize: '15px', color: '#e9cf8a' }).setOrigin(0, 0));
  ui(button(s, W - 100, H - 108, 160, 'END TURN', () => undefined));
  ui(s.add.text(W - 16, 114, 'sample values', { fontFamily: B_FONT, fontSize: '10px', color: COL.dim }).setOrigin(1, 0));

  // Army panel (bottom left): figure, counts, movement, location, actions.
  const ax = 16, ay = H - 262, aw = 350, ah = 190;
  ui(panel(s, ax, ay, aw, ah));
  ui(artInBox(s, 'army_lusong_base', ax + 58, ay + ah / 2, 80, ah - 50));
  ui(s.add.text(ax + 108, ay + 26, 'LUSONG HOST', { fontFamily: H_FONT, fontStyle: '700', fontSize: '17px', color: COL.cream }));
  ui(s.add.text(ax + 108, ay + 52, '24 soldiers · 3 squads', { fontFamily: B_FONT, fontStyle: '600', fontSize: '13px', color: COL.parchment }));
  ui(s.add.text(ax + 108, ay + 72, 'Infantry ×8 · Spearmen ×8 · Archers ×8', { fontFamily: B_FONT, fontSize: '11px', color: COL.dim }));
  ui(s.add.text(ax + 108, ay + 92, `Movement 2 / 3   ·   ${terrainAt}`, { fontFamily: B_FONT, fontSize: '12px', color: COL.parchment }));
  ui(button(s, ax + 168, ay + ah - 34, 110, 'MOVE', () => undefined)); ui(button(s, ax + 284, ay + ah - 34, 110, 'MERGE', undefined, false));

  // Terrain panel (bottom centre): the selected hex, from map.json.
  const tKey = Object.entries(mapJson.terrains).find(([, v]) => (v as { name: string }).name === terrainAt)?.[0] ?? 'plains';
  const tv = (mapJson.terrains as Record<string, { name: string; elevation: number }>)[tKey]!;
  const tx = ax + aw + 14, tw = 300;
  ui(panel(s, tx, ay + 60, tw, ah - 60));
  ui(artInBox(s, `terrain_${tKey === 'river' ? 'river_water' : `${tKey}_ground`}`, tx + 50, ay + 120, 64, 64));
  ui(s.add.text(tx + 96, ay + 82, tv.name.toUpperCase(), { fontFamily: H_FONT, fontStyle: '700', fontSize: '14px', color: COL.cream }));
  ui(s.add.text(tx + 96, ay + 106, `Elevation ${tv.elevation}  ·  Visible  ·  Unowned`, { fontFamily: B_FONT, fontSize: '12px', color: COL.parchment }));

  // Event message (right): the messenger with a report.
  const ex = W - 400, ey = 130, ew = 384, eh = 170;
  ui(panel(s, ex, ey, ew, eh));
  ui(artInBox(s, 'portrait_messenger_lusong', ex + 72, ey + eh / 2, 108, 108));
  ui(s.add.text(ex + 136, ey + 26, 'A MESSENGER ARRIVES', { fontFamily: H_FONT, fontStyle: '700', fontSize: '14px', color: '#e9cf8a' }));
  ui(s.add.text(ex + 136, ey + 50, 'The Barracks of the Small Village is complete. Infantry can now be recruited there.', { fontFamily: B_FONT, fontSize: '13px', color: COL.cream, wordWrap: { width: ew - 156 } }));
  ui(button(s, ex + ew - 96, ey + eh - 34, 140, 'DISMISS', () => undefined));
}
