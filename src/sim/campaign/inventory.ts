import { emptyStock, RESOURCES, tierDef, type Cost, type Resource, type Stock } from './catalog';
import { activeEffects } from './buildings';
import { recResource } from './turnReport/recorder';
import { treasuryOf, type OverworldState, type Settlement } from './state';

/**
 * Resource storage and spending. Each settlement holds its own inventory (Gold, Lumber, Iron in Warehouses; Food in Granaries); the
 * faction's stock is the SUM of the settlement inventories plus the Treasury's shared storage, which holds real resources of its own.
 * Population is separate. Capacity never deletes anything: stock above a lowered capacity stays spendable but cannot grow.
 */
export const factionSettlements = (state: OverworldState, faction: string): Settlement[] =>
  Object.values(state.settlements).filter((s) => s.faction === faction).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** Local capacity: the tier's base storage plus the active storage buildings that cover this resource. */
export function localCapacity(s: Settlement, r: Resource): number {
  return tierDef(s.tier).baseStorage[r] + activeEffects(s).filter((x) => x.effect.type === 'storage' && x.effect.resources?.includes(r)).reduce((n, x) => n + (x.effect.capacity ?? 0), 0);
}
/** The faction's active Treasury capacities per resource (an active Treasury building in its Capitol), or undefined when it has none. It is ADDITIONAL to the local storage of every settlement. */
export function treasuryCaps(state: OverworldState, faction: string): Partial<Record<Resource, number>> | undefined {
  for (const s of factionSettlements(state, faction)) {
    if (s.tier !== 'capitol') continue;
    const t = activeEffects(s).find((x) => x.effect.type === 'treasuryCapacity');
    if (t) return t.effect.capacities ?? {};
  }
  return undefined;
}
export const treasuryCapacity = (state: OverworldState, faction: string, r: Resource): number => treasuryCaps(state, faction)?.[r] ?? 0;
export const hasTreasury = (state: OverworldState, faction: string): boolean => treasuryCaps(state, faction) !== undefined;

export function factionStock(state: OverworldState, faction: string, r: Resource): number {
  return factionSettlements(state, faction).reduce((n, s) => n + s.inventory[r], 0) + treasuryOf(state, faction)[r];
}
export function factionStockAll(state: OverworldState, faction: string): Stock {
  const o = emptyStock(); for (const r of RESOURCES) o[r] = factionStock(state, faction, r); return o;
}
/** The faction-wide ceiling for a resource: every settlement's local capacity PLUS the Treasury's additional capacity. */
export const factionCeiling = (state: OverworldState, faction: string, r: Resource): number =>
  factionSettlements(state, faction).reduce((n, s) => n + localCapacity(s, r), 0) + treasuryCapacity(state, faction, r);
export const overCapacity = (s: Settlement, r: Resource): boolean => s.inventory[r] > localCapacity(s, r);
export const factionOverCapacity = (state: OverworldState, faction: string, r: Resource): boolean => factionStock(state, faction, r) > factionCeiling(state, faction, r);

/**
 * Credit production to a settlement: local storage first, then (with an active Treasury) the shared storage. Never beyond the local
 * capacity, never beyond the faction ceiling, and never when already over capacity. Returns the amount actually stored; the rest is not produced.
 */
export function credit(state: OverworldState, s: Settlement, r: Resource, amount: number, tag = 'production'): number {
  if (amount <= 0) return 0;
  const room = Math.max(0, factionCeiling(state, s.faction, r) - factionStock(state, s.faction, r)); // never past the faction ceiling, nothing when already over it
  const toLocal = Math.min(amount, Math.max(0, localCapacity(s, r) - s.inventory[r]), room);
  s.inventory[r] += toLocal;
  const tr = treasuryOf(state, s.faction), toTreasury = hasTreasury(state, s.faction) ? Math.min(amount - toLocal, room - toLocal, Math.max(0, treasuryCapacity(state, s.faction, r) - tr[r])) : 0;
  if (toTreasury > 0) tr[r] += toTreasury;
  recResource(state, s.faction, r, toLocal + toTreasury, 'income', tag);
  return toLocal + toTreasury;
}

/** What the faction is short of for this cost (empty when affordable). */
export function shortOf(state: OverworldState, faction: string, cost: Cost): Resource[] {
  return (Object.keys(cost) as Resource[]).filter((r) => factionStock(state, faction, r) < (cost[r as 'gold'] ?? 0));
}

/**
 * Atomic faction spending. Checks the whole faction stock first and changes nothing if any resource is short. Otherwise it deducts, resource by
 * resource: the project-owning settlement first, then the other settlements in ascending settlement id, then the Treasury's shared storage.
 * Inventories never go negative.
 */
export function spend(state: OverworldState, ownerId: string, cost: Cost, tag = 'other'): { ok: true } | { ok: false; short: Resource[] } {
  const owner = state.settlements[ownerId]; if (!owner) return { ok: false, short: [] };
  const short = shortOf(state, owner.faction, cost); if (short.length) return { ok: false, short };
  const order = [owner, ...factionSettlements(state, owner.faction).filter((s) => s.id !== owner.id)];
  for (const r of Object.keys(cost) as Resource[]) {
    let need = cost[r as 'gold'] ?? 0;
    for (const s of order) { const take = Math.min(need, s.inventory[r]); s.inventory[r] -= take; need -= take; }
    if (need > 0) { const tr = treasuryOf(state, owner.faction); tr[r] -= Math.min(need, tr[r]); }
    recResource(state, owner.faction, r, cost[r as 'gold'] ?? 0, 'spend', tag);
  }
  return { ok: true };
}

/** After any capacity change nothing is deleted: this only exists so callers have one place to re-check state (kept for save/load and demolition symmetry). */
/**
 * Credit a refund (cancel or demolish) through the same rules as production: local capacity first, then the Treasury, never beyond a ceiling.
 * Returns what did not fit (reported to the caller, never silently added past capacity). All refund fractions are 0 placeholders for now.
 */
export function creditRefund(state: OverworldState, s: Settlement, cost: Cost, fraction: number): Stock {
  const lost = emptyStock();
  if (fraction <= 0) return lost;
  for (const r of RESOURCES) { const a = Math.floor((cost[r as 'gold'] ?? 0) * fraction); if (a > 0) lost[r] = a - credit(state, s, r, a); }
  return lost;
}

export function syncStorage(state: OverworldState): void { void state; }
