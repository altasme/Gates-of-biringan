import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { createArmy, moveArmy, armiesList, isWater } from './armies';
import { rosterOf } from '../battle/defs';
import { neighboursOf } from './world';
import { mapDims } from './gameSetup';
import { addTreaty, atWar, resetDiplomacyDefault } from './diplomacy';
import { depthIn, territoryFactionAt } from './diplomacyTerritory';
import { endAccessPact, processDiplomacyRound } from './diplomacyTurn';
import { aiWithdrawGrace } from './aiDiplomacy';
import { setAiEnabled } from './ai';

beforeEach(() => { resetDiplomacyDefault(); }); afterEach(() => setAiEnabled(false));
const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog', 'moro'], playerFaction: 'pintado' });
const unit = (f: string) => rosterOf(f).find((u) => u.classId === 'melee')!.id;
/** Land hexes inside `owner`'s territory with their depth, shallowest first. */
function inside(s: OverworldState, owner: string, minDepth: number) {
  const d = mapDims(s.setup.mapSize), out: { col: number; row: number; depth: number }[] = [];
  for (const k of Object.keys(s.territory ?? {}).map(Number).sort((a, b) => a - b)) { const h = { col: k % d.cols, row: Math.floor(k / d.cols) }; if (territoryFactionAt(s, h) !== owner || isWater(s, h)) continue; const depth = depthIn(s, owner, h); if (depth >= minDepth) out.push({ ...h, depth }); }
  return out.sort((a, b) => b.depth - a.depth);
}
const ev = (s: OverworldState, t: string) => s.diplomacy!.events.filter((e) => e.type === t);
/** Pintado holds access to tagalog land with an army deep inside; the pact then expires at the start of the next round. */
function visiting(n = 1) {
  const s = game(); const spots = inside(s, 'tagalog', 1).reverse(); const t = addTreaty(s, 'access', 'pintado', 'tagalog', { grantee: 'pintado' })!;
  const armies = Array.from({ length: n }, (_, i) => { const a = createArmy(s, 'pintado', spots[i]!, [{ unitId: unit('pintado') }]); a.remainingMovement = a.movementAllowance; return a; });
  s.turn = t.until! + 1; processDiplomacyRound(s); return { s, armies };
}
const exitOf = (s: OverworldState, a: { col: number; row: number }) => { const d = mapDims(s.setup.mapSize); let cur = { col: a.col, row: a.row }; const seen = new Set<string>(); for (let i = 0; i < 8 && territoryFactionAt(s, cur) === 'tagalog'; i++) { seen.add(`${cur.col},${cur.row}`); const nx = neighboursOf(d, cur).filter((n) => !isWater(s, n) && depthIn(s, 'tagalog', n) < depthIn(s, 'tagalog', cur)).sort((x, y) => depthIn(s, 'tagalog', x) - depthIn(s, 'tagalog', y))[0]; if (!nx) break; cur = nx; } return cur; };

describe('Military Access withdrawal grace (spec 7.5)', () => {
  it('expiry opens one grace per visiting army and notifies once; it is not renewed access', () => {
    const { s, armies } = visiting(); expect(s.diplomacy!.graces!.length).toBe(1); expect(ev(s, 'graceStarted').length).toBe(1); expect(ev(s, 'treatyExpired').length).toBe(1);
    expect(s.diplomacy!.treaties.length).toBe(0); expect(atWar(s, 'pintado', 'tagalog')).toBe(false); expect(armies[0]!.faction).toBe('pintado');
    processDiplomacyRound(s); processDiplomacyRound(s); expect(ev(s, 'graceStarted').length).toBe(1); // exactly once
  });
  it('normal withdrawal: the army can leave within the turn, no war, the grace resolves quietly', () => {
    const { s, armies } = visiting(); const a = armies[0]!; const out = exitOf(s, a); expect(territoryFactionAt(s, out)).not.toBe('tagalog');
    expect(moveArmy(s, a.id, out).ok).toBe(true); expect(atWar(s, 'pintado', 'tagalog')).toBe(false);
    s.turn += 1; processDiplomacyRound(s); expect(atWar(s, 'pintado', 'tagalog')).toBe(false); expect(s.diplomacy!.graces!.length).toBe(0); expect(ev(s, 'graceResolved').length).toBe(1); expect(ev(s, 'territoryViolation').length).toBe(0);
  });
  it('the army may not advance deeper: that is an unauthorised entry', () => {
    const { s, armies } = visiting(); const a = armies[0]!, d = mapDims(s.setup.mapSize); const deeper = neighboursOf(d, a).find((n) => !isWater(s, n) && depthIn(s, 'tagalog', n) > depthIn(s, 'tagalog', a));
    expect(deeper).toBeDefined(); moveArmy(s, a.id, deeper!); expect(atWar(s, 'pintado', 'tagalog')).toBe(true); expect(ev(s, 'territoryViolation').length).toBe(1);
  });
  it('failure to withdraw: after the grace turn the presence is an unauthorised violation with the usual consequences', () => {
    const { s } = visiting(); expect(atWar(s, 'pintado', 'tagalog')).toBe(false); s.turn += 1; processDiplomacyRound(s);
    expect(ev(s, 'graceExpired').length).toBe(1); expect(atWar(s, 'pintado', 'tagalog')).toBe(true); expect(s.diplomacy!.war['pintado|tagalog']).toMatchObject({ unjust: true }); expect(s.diplomacy!.graces!.length).toBe(0);
  });
  it('multiple armies are judged separately; a partial withdrawal still ends in war for the one that stayed', () => {
    const { s, armies } = visiting(2); expect(s.diplomacy!.graces!.length).toBe(2); expect(ev(s, 'graceStarted').length).toBe(2);
    expect(moveArmy(s, armies[0]!.id, exitOf(s, armies[0]!)).ok).toBe(true); s.turn += 1; processDiplomacyRound(s);
    expect(ev(s, 'graceResolved').length).toBe(1); expect(ev(s, 'graceExpired').length).toBe(1); expect(atWar(s, 'pintado', 'tagalog')).toBe(true); expect(ev(s, 'territoryViolation').length).toBe(1);
  });
  it('the grace survives a save and load, and loading repeats nothing', () => {
    const { s, armies } = visiting(); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.diplomacy!.graces).toEqual(s.diplomacy!.graces); expect(ev(back, 'graceStarted').length).toBe(1);
    expect(moveArmy(back, armies[0]!.id, exitOf(back, back.armies[armies[0]!.id]!)).ok).toBe(true); back.turn += 1; processDiplomacyRound(back); expect(atWar(back, 'pintado', 'tagalog')).toBe(false); expect(ev(back, 'graceResolved').length).toBe(1);
    const stay = migrateOverworld(JSON.parse(JSON.stringify(s)))!; stay.turn += 1; processDiplomacyRound(stay); expect(atWar(stay, 'pintado', 'tagalog')).toBe(true);
  });
  it('an AI-controlled army follows the same rules and withdraws on its own', () => {
    const s = game(); const spots = inside(s, 'moro', 1).reverse(); const t = addTreaty(s, 'access', 'tagalog', 'moro', { grantee: 'tagalog' })!;
    const a = createArmy(s, 'tagalog', spots[0]!, [{ unitId: unit('tagalog') }]); a.remainingMovement = a.movementAllowance; s.turn = t.until! + 1; processDiplomacyRound(s); expect(s.diplomacy!.graces!.length).toBe(1);
    expect(aiWithdrawGrace(s, 'tagalog').has(a.id)).toBe(true); expect(territoryFactionAt(s, state(s, a.id))).not.toBe('moro'); s.turn += 1; processDiplomacyRound(s); expect(atWar(s, 'tagalog', 'moro')).toBe(false); expect(ev(s, 'graceResolved').length).toBe(1);
  });
  it('ending an access pact on purpose gives the same grace; a war lifts it', () => {
    const s = game(); const spots = inside(s, 'tagalog', 1); const t = addTreaty(s, 'access', 'pintado', 'tagalog', { grantee: 'pintado' })!; createArmy(s, 'pintado', spots[0]!, [{ unitId: unit('pintado') }]);
    expect(endAccessPact(s, t.id, 'ended by request')).toBe(true); expect(s.diplomacy!.graces!.length).toBe(1); expect(armiesList(s).length).toBeGreaterThan(0);
  });
});
const state = (s: OverworldState, id: string) => ({ col: s.armies[id]!.col, row: s.armies[id]!.row });
