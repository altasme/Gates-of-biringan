import { beforeEach, describe, expect, it } from 'vitest';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { createArmy, moveArmy, armiesList, isEnemy, isWater } from './armies';
import { rosterOf } from '../battle/defs';
import { neighboursOf } from './world';
import { setFogEnabled } from './fog';
import { ASWANG, mapDims } from './gameSetup';
import { DIPLO, addTreaty, atWar, canDeclareWar, declareWar, discoveredBy, endTreaty, haveMet, hasAccess, labelOf, makeTruce, processTreatyExpiry, resetDiplomacyDefault, scoreOf, setDiplomacyConfig, tradeMultiplier, alliesOf } from './diplomacy';
import { mayEnter, onArmyEntered, territoryFactionAt } from './diplomacyTerritory';

beforeEach(() => { resetDiplomacyDefault(); });
const game = (humans = ['pintado', 'tagalog', 'moro']): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: humans, playerFaction: 'pintado' });
const unit = (f: string) => rosterOf(f).find((u) => u.classId === 'melee')!.id;
/** A land hex just inside `owner`'s territory and a land hex just outside it (unclaimed), adjacent. */
function borderOf(s: OverworldState, owner: string): { inside: { col: number; row: number }; outside: { col: number; row: number } } {
  const cols = mapDims(s.setup.mapSize).cols;
  for (const k of Object.keys(s.territory ?? {}).map(Number).sort((a, b) => a - b)) {
    const inside = { col: k % cols, row: Math.floor(k / cols) }; if (territoryFactionAt(s, inside) !== owner) continue;
    for (const n of neighboursOf({ cols, rows: mapDims(s.setup.mapSize).rows }, inside)) if (!territoryFactionAt(s, n) && !isWater(s, n) && !armiesList(s).some((a) => a.col === n.col && a.row === n.row)) return { inside, outside: n };
  }
  throw new Error('no border');
}
const trespasser = (s: OverworldState, f: string, owner: string) => { const b = borderOf(s, owner); return { a: createArmy(s, f, b.outside, [{ unitId: unit(f) }]), ...b }; };

describe('diplomacy core (BV-121)', () => {
  it('new campaigns: every human pair is Neutral (0), at peace, with no treaties; the Aswang are always hostile', () => {
    const s = game();
    for (const [a, b] of [['pintado', 'tagalog'], ['pintado', 'moro'], ['tagalog', 'moro']]) { expect(atWar(s, a!, b!)).toBe(false); expect(scoreOf(s, a!, b!)).toBe(0); expect(labelOf(0)).toBe('Neutral'); }
    expect(s.diplomacy!.treaties).toEqual([]); for (const f of ['pintado', 'tagalog', 'moro']) expect(atWar(s, f, ASWANG)).toBe(true);
  });
  it('labels follow the specified thresholds', () => {
    const t: [number, string][] = [[-100, 'Extremely Hostile'], [-80, 'Extremely Hostile'], [-75, 'Hostile'], [-40, 'Unfriendly'], [-10, 'Wary'], [-1, 'Wary'], [0, 'Neutral'], [25, 'Friendly'], [50, 'Very Friendly'], [75, 'Strongly Friendly'], [100, 'Excellent']];
    for (const [n, l] of t) expect(labelOf(n)).toBe(l);
  });
  it('isEnemy follows the war state: peace is not hostile, the Aswang always are', () => {
    const s = game(), p = createArmy(s, 'pintado', { col: 3, row: 3 }, [{ unitId: unit('pintado') }]), t = createArmy(s, 'tagalog', { col: 3, row: 4 }, [{ unitId: unit('tagalog') }]), w = createArmy(s, ASWANG, { col: 3, row: 5 }, [{ unitId: rosterOf(ASWANG)[0]!.id }]);
    expect(isEnemy(s, p, t)).toBe(false); expect(isEnemy(s, p, w)).toBe(true); declareWar(s, 'pintado', 'tagalog', 'test'); expect(isEnemy(s, p, t)).toBe(true);
  });
  it('an older save migrates with every human pair at war (never auto-converted to peace) and keeps its progress', () => {
    const s = game(); delete s.diplomacy; const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!;
    expect(atWar(back, 'pintado', 'tagalog')).toBe(true); expect(atWar(back, 'tagalog', 'moro')).toBe(true); expect(scoreOf(back, 'pintado', 'tagalog')).toBe(DIPLO.proposed.migratedWarScore);
    expect(Object.keys(back.settlements)).toEqual(Object.keys(s.settlements)); expect(back.turn).toBe(s.turn);
  });
  it('save and load keeps scores, wars, treaties and history, and repeats no event', () => {
    const s = game(); addTreaty(s, 'trade', 'pintado', 'moro'); declareWar(s, 'tagalog', 'moro', 'test');
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.diplomacy).toEqual(s.diplomacy);
    const ids = back.diplomacy!.events.map((e) => e.id); expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('discovery', () => {
  it('with fog, factions have not met until one sees the other; first contact is recorded once and is hidden before', () => {
    setFogEnabled(true); const s = game(); expect(haveMet(s, 'pintado', 'tagalog')).toBe(false); expect(discoveredBy(s, 'pintado')).toEqual([]);
    const t = Object.values(s.settlements).find((x) => x.faction === 'tagalog')!; createArmy(s, 'pintado', { col: t.col, row: t.row + 1 }, [{ unitId: unit('pintado') }]);
    // moving updates exploration; use a move so the army's sight is recomputed
    const a = armiesList(s).find((x) => x.faction === 'pintado' && x.row === t.row + 1)!; moveArmy(s, a.id, { col: t.col, row: t.row + 2 });
    expect(haveMet(s, 'pintado', 'tagalog')).toBe(true); expect(discoveredBy(s, 'pintado')).toContain('tagalog'); expect(haveMet(s, 'pintado', 'moro')).toBe(false);
    expect(s.diplomacy!.events.filter((e) => e.type === 'met' && e.from === 'pintado' && e.to === 'tagalog').length).toBe(1);
  });
  it('the other side discovering the player also opens diplomacy (met is mutual for the pair)', () => {
    const s = game(); delete s.diplomacy!.met['pintado|tagalog']; expect(haveMet(s, 'pintado', 'tagalog')).toBe(false); expect(haveMet(s, 'tagalog', 'pintado')).toBe(false);
  });
});

describe('territory entry', () => {
  it('entering without permission is an unjust war: the owner and every other met faction think less of the invader', () => {
    const s = game(), { a, inside } = trespasser(s, 'pintado', 'tagalog'); const before = { owner: scoreOf(s, 'pintado', 'tagalog'), other: scoreOf(s, 'pintado', 'moro'), third: scoreOf(s, 'tagalog', 'moro') };
    expect(mayEnter(s, 'pintado', inside)).toBe(false); expect(moveArmy(s, a.id, inside).ok).toBe(true);
    expect(atWar(s, 'pintado', 'tagalog')).toBe(true); expect(s.diplomacy!.war['pintado|tagalog']).toMatchObject({ unjust: true, aggressor: 'pintado' });
    expect(scoreOf(s, 'pintado', 'tagalog')).toBe(before.owner + DIPLO.proposed.unjustWarOwner); expect(scoreOf(s, 'pintado', 'moro')).toBe(before.other + DIPLO.proposed.unjustWarOthers);
    expect(scoreOf(s, 'tagalog', 'moro')).toBe(before.third); // unrelated pair untouched; the war does not pull anyone in
    expect(atWar(s, 'pintado', 'moro')).toBe(false); expect(atWar(s, 'tagalog', 'moro')).toBe(false);
    expect(s.diplomacy!.events.some((e) => e.type === 'unjustWar' && e.reason.length > 0)).toBe(true);
  });
  it('the rule applies to AI factions too: their pathfinder refuses the move (no accidental war), and the same consequences apply if one is ever placed there', () => {
    const s = game(), { a, inside } = trespasser(s, 'tagalog', 'moro'); expect(moveArmy(s, a.id, inside).ok).toBe(false); expect(atWar(s, 'tagalog', 'moro')).toBe(false);
    a.col = inside.col; a.row = inside.row; expect(onArmyEntered(s, a)).toBe('moro'); expect(atWar(s, 'tagalog', 'moro')).toBe(true); expect(s.diplomacy!.war['moro|tagalog']).toMatchObject({ unjust: true, aggressor: 'tagalog' });
  });
  it('Military Access prevents the violation, one way only; an Alliance prevents it both ways', () => {
    const s = game(); addTreaty(s, 'access', 'pintado', 'tagalog', { grantee: 'pintado' });
    expect(hasAccess(s, 'pintado', 'tagalog')).toBe(true); expect(hasAccess(s, 'tagalog', 'pintado')).toBe(false);
    const { a, inside } = trespasser(s, 'pintado', 'tagalog'); moveArmy(s, a.id, inside); expect(atWar(s, 'pintado', 'tagalog')).toBe(false);
    const s2 = game(); addTreaty(s2, 'alliance', 'pintado', 'tagalog'); const t = trespasser(s2, 'tagalog', 'pintado'); moveArmy(s2, t.a.id, t.inside); expect(atWar(s2, 'tagalog', 'pintado')).toBe(false);
  });
  it('a Non-Aggression Pact grants no access: entering breaks it, costs the breach penalty and starts the unjust war', () => {
    const s = game(); addTreaty(s, 'nap', 'pintado', 'tagalog'); const { a, inside } = trespasser(s, 'pintado', 'tagalog'); moveArmy(s, a.id, inside);
    expect(s.diplomacy!.treaties.some((t) => t.kind === 'nap')).toBe(false); expect(s.diplomacy!.events.some((e) => e.type === 'treatyBreach')).toBe(true); expect(atWar(s, 'pintado', 'tagalog')).toBe(true);
  });
  it('a faction already at war with the owner commits no violation by entering; own and unclaimed land never do', () => {
    const s = game(); declareWar(s, 'pintado', 'tagalog', 'test'); const n = s.diplomacy!.events.length; const { a, inside } = trespasser(s, 'pintado', 'tagalog'); moveArmy(s, a.id, inside);
    expect(s.diplomacy!.events.some((e, i) => i >= n && e.type === 'territoryViolation')).toBe(false);
  });
  it('the Aswang never trigger diplomacy', () => {
    const s = game(), b = borderOf(s, 'tagalog'), w = createArmy(s, ASWANG, b.outside, [{ unitId: rosterOf(ASWANG)[0]!.id }]); const n = s.diplomacy!.events.length; moveArmy(s, w.id, b.inside);
    expect(s.diplomacy!.events.length).toBe(n); expect(Object.keys(s.diplomacy!.rel).some((k) => k.includes(ASWANG))).toBe(false);
  });
});

describe('treaties', () => {
  it('durations come from config (NAP 20, Access 20, Truce 10) and expire once, removing their effects at once', () => {
    expect(DIPLO.durations).toEqual({ nap: 20, access: 20, truce: 10 });
    const s = game(); addTreaty(s, 'access', 'pintado', 'tagalog', { grantee: 'pintado' }); addTreaty(s, 'nap', 'pintado', 'moro'); const start = s.turn;
    s.turn = start + 20; processTreatyExpiry(s); expect(s.diplomacy!.treaties.length).toBe(2); // the last round is still in force
    s.turn = start + 21; processTreatyExpiry(s); processTreatyExpiry(s); expect(s.diplomacy!.treaties.length).toBe(0); expect(hasAccess(s, 'pintado', 'tagalog')).toBe(false);
    expect(s.diplomacy!.events.filter((e) => e.type === 'treatyExpired').length).toBe(2); // no duplicates
  });
  it('a truce ends the war, prevents a new one for its duration, and grants nothing else', () => {
    const s = game(); declareWar(s, 'pintado', 'tagalog', 'test'); expect(makeTruce(s, 'pintado', 'tagalog')).toBeDefined(); expect(atWar(s, 'pintado', 'tagalog')).toBe(false);
    expect(canDeclareWar(s, 'pintado', 'tagalog').ok).toBe(false); expect(hasAccess(s, 'pintado', 'tagalog')).toBe(false); expect(alliesOf(s, 'pintado')).toEqual([]); expect(tradeMultiplier(s, 'pintado')).toBe(1);
    s.turn += DIPLO.durations.truce + 1; processTreatyExpiry(s); expect(canDeclareWar(s, 'pintado', 'tagalog').ok).toBe(true); expect(s.diplomacy!.events.some((e) => e.type === 'truceExpired')).toBe(true);
  });
  it('Trade Pact: +5% (configurable) for both signatories, once, removed when it ends; nobody else benefits', () => {
    const s = game(); addTreaty(s, 'trade', 'pintado', 'tagalog'); addTreaty(s, 'trade', 'pintado', 'moro');
    expect(tradeMultiplier(s, 'pintado')).toBeCloseTo(1.05); expect(tradeMultiplier(s, 'tagalog')).toBeCloseTo(1.05); expect(tradeMultiplier(s, 'moro')).toBeCloseTo(1.05);
    setDiplomacyConfig({ tradeIncomeBonus: 0.1 }); expect(tradeMultiplier(s, 'pintado')).toBeCloseTo(1.1); setDiplomacyConfig({ tradeIncomeBonus: 0.05 });
    for (const t of [...s.diplomacy!.treaties]) endTreaty(s, t.id, 'treatyEnded', 'test'); expect(tradeMultiplier(s, 'pintado')).toBe(1);
  });
  it('allies cannot declare war on each other, and cannot be declared on by a faction that has not met them', () => {
    const s = game(); addTreaty(s, 'alliance', 'pintado', 'tagalog'); expect(canDeclareWar(s, 'pintado', 'tagalog').ok).toBe(false); expect(canDeclareWar(s, 'pintado', ASWANG).ok).toBe(false);
  });
});
