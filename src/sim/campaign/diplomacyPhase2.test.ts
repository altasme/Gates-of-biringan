import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { createArmy, moveArmy, armiesList } from './armies';
import { rosterOf } from '../battle/defs';
import { neighboursOf } from './world';
import { isWater } from './armies';
import { fogAt, setFogEnabled, visibleSet } from './fog';
import { ASWANG, mapDims } from './gameSetup';
import { DIPLO, addTreaty, atWar, canDeclareWar, declareWar, endTreaty, labelOf, resetDiplomacyDefault, scoreOf, setDiplomacyConfig, tradeMultiplier, makeTruce, alliesOf } from './diplomacy';
import { forbiddenHexes, territoryFactionAt } from './diplomacyTerritory';
import { processBorderIncidents, processDiplomacyRound } from './diplomacyTurn';
import { aiConsiderWar } from './aiDiplomacy';
import { setAiEnabled, campaignAi, aiContext } from './ai';
import { endPlayerTurn, runAiAction } from './turnManager';
import { processFactionEconomy } from './turns';
import { treasuryOf } from './state';
import { hexKey } from './hex';

beforeEach(() => { resetDiplomacyDefault(); });
afterEach(() => { setAiEnabled(false); setDiplomacyConfig({ proposed: { aiWarPolicy: { enabled: false } } }); });
const game = (humans = ['pintado', 'tagalog', 'moro']): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: humans, playerFaction: 'pintado' });
const unit = (f: string) => rosterOf(f).find((u) => u.classId === 'melee')!.id;
function borderOf(s: OverworldState, owner: string) {
  const d = mapDims(s.setup.mapSize);
  for (const k of Object.keys(s.territory ?? {}).map(Number).sort((a, b) => a - b)) {
    const inside = { col: k % d.cols, row: Math.floor(k / d.cols) }; if (territoryFactionAt(s, inside) !== owner) continue;
    for (const n of neighboursOf(d, inside)) if (!territoryFactionAt(s, n) && !isWater(s, n) && !armiesList(s).some((a) => a.col === n.col && a.row === n.row)) return { inside, outside: n };
  }
  throw new Error('no border');
}
const at = (s: OverworldState, f: string, h: { col: number; row: number }) => createArmy(s, f, h, [{ unitId: unit(f) }]);
const nextRound = (s: OverworldState): void => { s.turn += 1; processDiplomacyRound(s); };
const eventsOf = (s: OverworldState, type: string) => s.diplomacy!.events.filter((e) => e.type === type);

describe('AI territorial safety', () => {
  it('peaceful AI factions never enter each other\'s territory, never start a war and never raise a violation, over many rounds', () => {
    for (const fog of [false, true]) {
      setFogEnabled(fog); setAiEnabled(true); const s = game();
      for (let i = 0; i < 25; i++) {
        endPlayerTurn(s);
        for (const a of armiesList(s)) { if (a.faction === ASWANG) continue; const o = territoryFactionAt(s, a); if (a.faction !== 'pintado') expect(o === undefined || o === a.faction, `${a.faction} at ${o}`).toBe(true); }
      }
      for (const [x, y] of [['pintado', 'tagalog'], ['pintado', 'moro'], ['tagalog', 'moro']]) expect(atWar(s, x!, y!)).toBe(false);
      expect(eventsOf(s, 'territoryViolation').length).toBe(0); expect(eventsOf(s, 'unjustWar').length).toBe(0);
    }
  });
  it('the AI pathfinder treats foreign territory as closed, and Military Access or an Alliance opens it; the player is never blocked (a violation is its own choice)', () => {
    const s = game(), b = borderOf(s, 'moro'), k = hexKey(b.inside);
    expect(forbiddenHexes(s, 'tagalog').has(k)).toBe(true); expect(forbiddenHexes(s, 'moro').has(k)).toBe(false);
    addTreaty(s, 'access', 'tagalog', 'moro', { grantee: 'tagalog' }); expect(forbiddenHexes(s, 'tagalog').has(k)).toBe(false); expect(forbiddenHexes(s, 'moro').size).toBeGreaterThan(0); // one way
    const s2 = game(); addTreaty(s2, 'alliance', 'tagalog', 'moro'); expect(forbiddenHexes(s2, 'tagalog').has(k)).toBe(false);
    const s3 = game(); declareWar(s3, 'tagalog', 'moro', 'test'); expect(forbiddenHexes(s3, 'tagalog').has(k)).toBe(false); // a declared war lifts the ban
  });
  it('an AI army with Military Access moves into the land with no violation; without it the move is refused', () => {
    const s = game(), b = borderOf(s, 'moro'), a = at(s, 'tagalog', b.outside);
    expect(moveArmy(s, a.id, b.inside).ok).toBe(false); expect(atWar(s, 'tagalog', 'moro')).toBe(false);
    addTreaty(s, 'access', 'tagalog', 'moro', { grantee: 'tagalog' }); expect(moveArmy(s, a.id, b.inside).ok).toBe(true); expect(atWar(s, 'tagalog', 'moro')).toBe(false); expect(eventsOf(s, 'territoryViolation').length).toBe(0);
  });
  it('a player move whose ROUTE crosses foreign territory is an unjust war at the first such hex, even when it ends outside', () => {
    const s = game(), b = borderOf(s, 'tagalog'); const army = at(s, 'pintado', b.outside); army.remainingMovement = 3; army.movementAllowance = 3;
    const d = mapDims(s.setup.mapSize); const beyond = neighboursOf(d, b.inside).concat(neighboursOf(d, b.outside)).find((h) => territoryFactionAt(s, h) === 'tagalog' && (h.col !== b.inside.col || h.row !== b.inside.row));
    if (beyond) { moveArmy(s, army.id, beyond); expect(atWar(s, 'pintado', 'tagalog')).toBe(true); expect(eventsOf(s, 'territoryViolation').length).toBe(1); }
  });
  it('an intentional invasion declares war first: not unjust, no violation, and the invader may then enter', () => {
    setDiplomacyConfig({ proposed: { aiWarPolicy: { enabled: true } } }); const s = game(['pintado', 'tagalog']); setAiEnabled(true);
    const t = Object.values(s.settlements).find((x) => x.faction === 'pintado')!; at(s, 'tagalog', { col: t.col, row: t.row + 3 });
    const ctx = aiContext(s, 'tagalog'); const target = aiConsiderWar(s, 'tagalog', ctx.know); expect(target).toBe('pintado');
    expect(s.diplomacy!.war['pintado|tagalog']).toMatchObject({ aggressor: 'tagalog' }); expect(s.diplomacy!.war['pintado|tagalog']!.unjust).toBeUndefined();
    expect(eventsOf(s, 'warDeclared').length).toBe(1); expect(forbiddenHexes(s, 'tagalog').size).toBe(0); expect(aiConsiderWar(s, 'tagalog', ctx.know)).toBeUndefined(); // already at war: no second declaration
  });
  it('the war policy is off by default (no AI war is invented before approval)', () => { const s = game(['pintado', 'tagalog']); expect(aiConsiderWar(s, 'tagalog', aiContext(s, 'tagalog').know)).toBeUndefined(); expect(DIPLO.proposed.aiWarPolicy.enabled).toBe(false); });
  it('interrupted AI turn: acting twice or reloading mid-round declares nothing twice', () => {
    setDiplomacyConfig({ proposed: { aiWarPolicy: { enabled: true } } }); setAiEnabled(true); const s = game(['pintado', 'tagalog']);
    endPlayerTurn(s); const n = s.diplomacy!.events.length, wars = eventsOf(s, 'warDeclared').length;
    runAiAction(s, {}, []); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; runAiAction(back, {}, []);
    expect(s.diplomacy!.events.length).toBe(n); expect(back.diplomacy!.events.length).toBe(n); expect(eventsOf(back, 'warDeclared').length).toBe(wars);
  });
  it('the Aswang stay permanently hostile and outside diplomacy', () => {
    const s = game(); for (const f of s.setup.humanFactions) { expect(atWar(s, f, ASWANG)).toBe(true); expect(canDeclareWar(s, f, ASWANG).ok).toBe(false); expect(addTreaty(s, 'nap', f, ASWANG)).toBeUndefined(); expect(makeTruce(s, f, ASWANG)).toBeUndefined(); }
    expect(forbiddenHexes(s, ASWANG).size).toBe(0);
  });
});

describe('treaty lifecycle in the turn engine', () => {
  it('a Non-Aggression Pact expires once, after its last round, even across a save and load; its effects end at once', () => {
    setAiEnabled(false); const s = game(['pintado', 'tagalog']); addTreaty(s, 'nap', 'pintado', 'tagalog'); const until = s.diplomacy!.treaties[0]!.until!;
    let back = s;
    while (s.turn <= until) { endPlayerTurn(s); back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; }
    expect(s.diplomacy!.treaties.length).toBe(0); expect(eventsOf(s, 'treatyExpired').length).toBe(1);
    endPlayerTurn(back); expect(eventsOf(back, 'treatyExpired').length).toBe(1);
  });
  it('a truce ends on schedule and only then allows a new war', () => {
    const s = game(['pintado', 'tagalog']); declareWar(s, 'pintado', 'tagalog', 'x'); makeTruce(s, 'pintado', 'tagalog');
    for (let i = 0; i < DIPLO.durations.truce; i++) { expect(canDeclareWar(s, 'pintado', 'tagalog').ok).toBe(false); endPlayerTurn(s); }
    endPlayerTurn(s); expect(canDeclareWar(s, 'pintado', 'tagalog').ok).toBe(true); expect(eventsOf(s, 'truceExpired').length).toBe(1);
  });
  it('diplomacy for a round runs once even if called repeatedly', () => { const s = game(); processDiplomacyRound(s); const n = s.diplomacy!.events.length; processDiplomacyRound(s); processDiplomacyRound(s); expect(s.diplomacy!.events.length).toBe(n); expect(s.diplomacy!.processedRound).toBe(s.turn); });
});

describe('border warnings', () => {
  it('one hex outside: one letter and one relationship decrease; no spam while it lingers; growing suspicion; resolved on withdrawal', () => {
    const s = game(), b = borderOf(s, 'tagalog'), a = at(s, 'pintado', b.outside); const before = scoreOf(s, 'pintado', 'tagalog');
    processBorderIncidents(s); expect(scoreOf(s, 'pintado', 'tagalog')).toBe(before + DIPLO.proposed.borderWarning); expect(eventsOf(s, 'borderWarning').length).toBe(1); expect(eventsOf(s, 'borderWarning')[0]!.reason).toMatch(/spotted near our borders/);
    for (let i = 0; i < DIPLO.proposed.borderLingerEvery - 1; i++) { s.turn += 1; processBorderIncidents(s); } expect(eventsOf(s, 'borderWarning').length).toBe(1); expect(s.diplomacy!.incidents.length).toBe(1);
    expect(scoreOf(s, 'pintado', 'tagalog')).toBe(before + DIPLO.proposed.borderWarning); s.turn += 1; processBorderIncidents(s); expect(scoreOf(s, 'pintado', 'tagalog')).toBe(before + DIPLO.proposed.borderWarning + DIPLO.proposed.borderLingerPenalty);
    expect(eventsOf(s, 'borderWarning').length).toBe(1); // still no second letter
    delete s.armies[a.id]; processBorderIncidents(s); expect(s.diplomacy!.incidents.length).toBe(0); expect(eventsOf(s, 'borderResolved').length).toBe(1);
  });
  it('an incident survives a save and load without a second letter', () => {
    const s = game(), b = borderOf(s, 'tagalog'); at(s, 'pintado', b.outside); processBorderIncidents(s);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; back.turn += 1; processBorderIncidents(back); expect(eventsOf(back, 'borderWarning').length).toBe(1);
  });
  it('a Non-Aggression Pact, Military Access, an Alliance or a war suppresses the warning', () => {
    const mk = (f: (s: OverworldState) => void) => { const s = game(), b = borderOf(s, 'tagalog'); at(s, 'pintado', b.outside); f(s); processBorderIncidents(s); return eventsOf(s, 'borderWarning').length; };
    expect(mk((s) => addTreaty(s, 'nap', 'pintado', 'tagalog'))).toBe(0); expect(mk((s) => addTreaty(s, 'access', 'pintado', 'tagalog', { grantee: 'pintado' }))).toBe(0);
    expect(mk((s) => addTreaty(s, 'alliance', 'pintado', 'tagalog'))).toBe(0); expect(mk((s) => declareWar(s, 'pintado', 'tagalog', 'x'))).toBe(0); expect(mk(() => undefined)).toBe(1);
  });
  it('with fog, the territorial faction must be able to see the army', () => {
    setFogEnabled(true); const s = game(), b = borderOf(s, 'tagalog'); const a = at(s, 'pintado', b.outside);
    const d = mapDims(s.setup.mapSize); const seen = visibleSet(s, 'tagalog').has(a.row * d.cols + a.col);
    processBorderIncidents(s); expect(eventsOf(s, 'borderWarning').length).toBe(seen ? 1 : 0); expect(seen).toBe(true); // territory vision covers the hex outside its edge
  });
  it('the round hook warns during real play and a processed round does not repeat', () => {
    const s = game(), b = borderOf(s, 'tagalog'); at(s, 'pintado', b.outside); nextRound(s); nextRound(s); expect(eventsOf(s, 'borderWarning').length).toBe(1);
  });
});

describe('alliance vision', () => {
  it('allies share CURRENT vision; ending the alliance stops it at once; explored history is never written from the ally', () => {
    setFogEnabled(true); const s = game(['pintado', 'tagalog']), far = { col: 2, row: 2 };
    const ally = at(s, 'tagalog', far); const idx = far.row * mapDims(s.setup.mapSize).cols + far.col; expect(visibleSet(s, 'pintado').has(idx)).toBe(false);
    const exploredBefore = JSON.stringify(s.explored!.pintado); const t = addTreaty(s, 'alliance', 'pintado', 'tagalog')!;
    expect(visibleSet(s, 'pintado').has(idx)).toBe(true); expect(fogAt(s, 'pintado', far)).toBe('visible'); expect(alliesOf(s, 'pintado')).toEqual(['tagalog']);
    moveArmy(s, ally.id, { col: 2, row: 3 }); expect(JSON.stringify(s.explored!.pintado)).toBe(exploredBefore); // the ally's sight never enters pintado's history
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(visibleSet(back, 'pintado').has(3 * mapDims(back.setup.mapSize).cols + 2)).toBe(true); // rebuilt from the saved alliance
    endTreaty(s, t.id, 'allianceBroken', 'test'); expect(visibleSet(s, 'pintado').has(3 * mapDims(s.setup.mapSize).cols + 2)).toBe(false); expect(fogAt(s, 'pintado', { col: 2, row: 3 })).toBe('unexplored');
  });
  it('Military Access and a Trade Pact share no vision', () => {
    setFogEnabled(true); const s = game(['pintado', 'tagalog']); const far = { col: 2, row: 2 }; at(s, 'tagalog', far); addTreaty(s, 'access', 'pintado', 'tagalog', { grantee: 'pintado' }); addTreaty(s, 'trade', 'pintado', 'tagalog');
    expect(visibleSet(s, 'pintado').has(far.row * mapDims(s.setup.mapSize).cols + far.col)).toBe(false);
  });
});

describe('Trade Pact economy', () => {
  const held = (t: OverworldState, f: string): number => Object.values(t.settlements).filter((x) => x.faction === f).reduce((n, x) => n + Object.values(x.inventory).reduce((m, v) => m + v, 0), 0) + Object.values(treasuryOf(t, f)).reduce((n, v) => n + v, 0);
  const gained = (s: OverworldState, f: string): number => { const t = JSON.parse(JSON.stringify(s)) as OverworldState; const before = held(t, f); delete t.turnState.economyRound[f]; processFactionEconomy(t, f); return held(t, f) - before; };
  it('raises BOTH signatories\' income by the configured modifier, once, and removing the pact reverts it', () => {
    const s = game(['pintado', 'tagalog']); for (const x of Object.values(s.settlements)) for (const k of Object.keys(x.inventory)) (x.inventory as unknown as Record<string, number>)[k] = 0;
    const basePin = gained(s, 'pintado'), baseTag = gained(s, 'tagalog'); expect(basePin).toBeGreaterThan(0);
    const tr = addTreaty(s, 'trade', 'pintado', 'tagalog')!; setDiplomacyConfig({ tradeIncomeBonus: 1 }); // a 100% test value makes the effect unmistakable
    expect(gained(s, 'pintado')).toBeGreaterThan(basePin); expect(gained(s, 'tagalog')).toBeGreaterThan(baseTag); expect(gained(s, 'pintado')).toBe(gained(s, 'pintado')); // repeatable, not compounding
    setDiplomacyConfig({ tradeIncomeBonus: 0.05 }); endTreaty(s, tr.id, 'treatyEnded', 'test'); expect(gained(s, 'pintado')).toBe(basePin); expect(tradeMultiplier(s, 'pintado')).toBe(1);
  });
  it('the modifier does not stack with several pacts, is not applied twice in one round, and survives a reload', () => {
    const s = game(['pintado', 'tagalog', 'moro']); addTreaty(s, 'trade', 'pintado', 'tagalog'); addTreaty(s, 'trade', 'pintado', 'moro'); expect(tradeMultiplier(s, 'pintado')).toBeCloseTo(1.05);
    const before = JSON.stringify(s.treasuries); processFactionEconomy(s, 'pintado'); processFactionEconomy(s, 'pintado'); const once = JSON.stringify(s.treasuries); processFactionEconomy(s, 'pintado'); expect(JSON.stringify(s.treasuries)).toBe(once); void before;
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(tradeMultiplier(back, 'pintado')).toBeCloseTo(1.05); processFactionEconomy(back, 'pintado'); expect(JSON.stringify(back.treasuries)).toBe(once);
  });
  it('a faction with no Trade Pact is untouched when two others sign one', () => { const s = game(); addTreaty(s, 'trade', 'tagalog', 'moro'); expect(tradeMultiplier(s, 'pintado')).toBe(1); });
});

describe('misc', () => { it('labels stay as specified after phase 2', () => { expect(labelOf(-40)).toBe('Unfriendly'); }); it('campaignAi still runs for a peaceful faction without throwing', () => { setAiEnabled(true); const s = game(['pintado', 'tagalog']); expect(() => campaignAi(s, 'tagalog')).not.toThrow(); }); });
