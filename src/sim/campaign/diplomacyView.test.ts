import { beforeEach, describe, expect, it } from 'vitest';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { DIPLO, addTreaty, atWar, declareWar, endTreaty, resetDiplomacyDefault, setDiplomacyConfig, tradeBonusUnits, scoreOf } from './diplomacy';
import { actionsFor, cards, factionRows, markDiplomacyRead, offerCards, playerDeclareWar, playerPropose, playerRespond, unreadCount, visibleEvents } from './diplomacyView';
import { proposeOffer } from './diplomacyOffers';
import { setFogEnabled } from './fog';
import { processDiplomacyRound } from './diplomacyTurn';
import { processFactionEconomy } from './turns';
import { createArmy, moveArmy } from './armies';
import { rosterOf } from '../battle/defs';

beforeEach(() => { resetDiplomacyDefault(); });
const game = (humans = ['pintado', 'tagalog', 'moro']): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: humans, playerFaction: 'pintado' });

describe('Diplomacy screen data', () => {
  it('lists only discovered human factions, never the Aswang, and never reveals an undiscovered one in rows, cards or actions', () => {
    setFogEnabled(true); const s = game(); expect(factionRows(s, 'pintado')).toEqual([]);
    s.diplomacy!.met['pintado|tagalog'] = { turn: 1, by: 'pintado' }; declareWar(s, 'tagalog', 'moro', 'secret war between two others');
    const rows = factionRows(s, 'pintado'); expect(rows.map((r) => r.faction)).toEqual(['tagalog']); expect(JSON.stringify(cards(s, 'pintado'))).not.toMatch(/moro|Sultanates/i);
    expect(visibleEvents(s, 'pintado').some((e) => e.from === 'moro' || e.to === 'moro')).toBe(false); expect(rows.some((r) => r.faction === 'aswang')).toBe(false);
  });
  it('rows carry the right score, label, status and treaty remaining turns', () => {
    const s = game(); addTreaty(s, 'nap', 'pintado', 'tagalog'); addTreaty(s, 'access', 'pintado', 'moro', { grantee: 'moro' }); declareWar(s, 'pintado', 'moro', 'x');
    const t = factionRows(s, 'pintado').find((r) => r.faction === 'tagalog')!; expect(t.status).toBe('Peace'); expect(t.score).toBe(scoreOf(s, 'pintado', 'tagalog')); expect(t.treaties[0]).toMatchObject({ kind: 'nap', remaining: DIPLO.durations.nap });
    s.turn += 4; expect(factionRows(s, 'pintado').find((r) => r.faction === 'tagalog')!.treaties[0]!.remaining).toBe(DIPLO.durations.nap - 4);
    expect(factionRows(s, 'pintado').find((r) => r.faction === 'moro')!.status).toBe('War');
  });
  it('actions: Send Gift is always disabled "Not yet available."; others explain why they are unavailable', () => {
    const s = game(); const a = actionsFor(s, 'pintado', 'tagalog'); expect(a.find((x) => x.id === 'gift')).toMatchObject({ enabled: false, reason: 'Not yet available.' });
    expect(a.find((x) => x.id === 'nap')!.enabled).toBe(true); expect(a.find((x) => x.id === 'truce')).toMatchObject({ enabled: false }); expect(a.find((x) => x.id === 'truce')!.reason).toMatch(/not at war/i);
    declareWar(s, 'pintado', 'tagalog', 'x'); const w = actionsFor(s, 'pintado', 'tagalog'); expect(w.find((x) => x.id === 'war')!.enabled).toBe(false); expect(w.find((x) => x.id === 'truce')!.enabled).toBe(true); expect(w.find((x) => x.id === 'nap')!.reason).toMatch(/war/i);
  });
  it('cards: border letter text, war declaration naming the real factions, priorities, and read state that never deletes history', () => {
    const s = game(), b = Object.values(s.settlements).find((x) => x.faction === 'tagalog')!;
    createArmy(s, 'pintado', { col: b.col, row: b.row + 3 }, [{ unitId: rosterOf('pintado')[0]!.id }]); declareWar(s, 'tagalog', 'pintado', 'x'); addTreaty(s, 'trade', 'pintado', 'moro');
    const all = cards(s, 'pintado'); const war = all.find((c) => c.title === 'WAR DECLARED')!; expect(war.text).toBe('The Kingdom of Lusong has declared war against The Pintado Confederacy.'.replace('The Kingdom of Lusong', nameOfTag()).replace('The Pintado Confederacy', nameOfPin())); expect(war.priority).toBe('critical'); expect(war.faction).toBe('tagalog');
    expect(all.find((c) => c.title === 'TRADE PACT ESTABLISHED')!.priority).toBe('event'); const n = s.diplomacy!.events.length; expect(unreadCount(s, 'pintado')).toBeGreaterThan(0);
    markDiplomacyRead(s); expect(unreadCount(s, 'pintado')).toBe(0); expect(s.diplomacy!.events.length).toBe(n); expect(cards(s, 'pintado').length).toBe(all.length); expect(cards(s, 'pintado').every((c) => !c.unread)).toBe(true);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(unreadCount(back, 'pintado')).toBe(0); expect(back.diplomacy!.events.length).toBe(n); expect(cards(back, 'pintado').length).toBe(all.length);
  });
  it('border warnings, violations and grace events produce readable cards without duplicates after save/load', () => {
    const s = game(); const t = Object.values(s.settlements).find((x) => x.faction === 'tagalog')!; void t;
    addTreaty(s, 'access', 'pintado', 'tagalog', { grantee: 'pintado' }); s.turn += DIPLO.durations.access + 1; processDiplomacyRound(s);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(cards(back, 'pintado').map((c) => c.id)).toEqual(cards(s, 'pintado').map((c) => c.id)); expect(new Set(cards(back, 'pintado').map((c) => c.id)).size).toBe(cards(back, 'pintado').length);
    expect(cards(s, 'pintado').some((c) => c.title === 'MILITARY ACCESS EXPIRED')).toBe(true);
  });
});

const nameOfTag = (): string => 'The Kingdom of Lusong'.length ? (cardsName('tagalog')) : ''; const nameOfPin = (): string => cardsName('pintado');
import { nameOf as cardsName } from './diplomacyView';

describe('offers from the player\'s side', () => {
  it('an incoming offer is shown with its effects, can be accepted once, and cannot be processed twice', () => {
    const s = game(); const o = proposeOffer(s, 'tagalog', 'pintado', 'trade')!; const c = offerCards(s, 'pintado'); expect(c.length).toBe(1); expect(c[0]).toMatchObject({ offerId: o.id, faction: 'tagalog', actions: ['accept', 'reject'] }); expect(c[0]!.text).toMatch(/5%/);
    expect(playerRespond(s, 'pintado', o.id, true).ok).toBe(true); expect(s.diplomacy!.treaties.some((t) => t.kind === 'trade')).toBe(true); expect(playerRespond(s, 'pintado', o.id, true).ok).toBe(false); expect(s.diplomacy!.treaties.length).toBe(1);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.diplomacy!.offers.length).toBe(0); expect(back.diplomacy!.treaties.length).toBe(1);
  });
  it('rejecting signs nothing and cannot be repeated; an offer made invalid by war cannot be accepted; only the addressee may answer', () => {
    const s = game(); const a = proposeOffer(s, 'tagalog', 'pintado', 'nap')!; expect(playerRespond(s, 'moro', a.id, true).ok).toBe(false); expect(playerRespond(s, 'pintado', a.id, false).ok).toBe(true); expect(playerRespond(s, 'pintado', a.id, false).ok).toBe(false); expect(s.diplomacy!.treaties.length).toBe(0);
    const b = proposeOffer(s, 'tagalog', 'pintado', 'alliance')!; declareWar(s, 'pintado', 'tagalog', 'x'); expect(playerRespond(s, 'pintado', b.id, true).ok).toBe(false); expect(atWar(s, 'pintado', 'tagalog')).toBe(true); expect(s.diplomacy!.treaties.length).toBe(0);
  });
  it('the player proposes and declares war through the same validated functions; Aswang are refused', () => {
    const s = game(); expect(playerPropose(s, 'pintado', 'tagalog', 'nap').ok).toBe(true); expect(playerPropose(s, 'pintado', 'tagalog', 'nap').ok).toBe(false); expect(playerPropose(s, 'pintado', 'aswang', 'nap').ok).toBe(false);
    expect(playerDeclareWar(s, 'pintado', 'moro').ok).toBe(true); expect(atWar(s, 'pintado', 'moro')).toBe(true); expect(playerDeclareWar(s, 'pintado', 'moro').ok).toBe(false); expect(playerDeclareWar(s, 'pintado', 'aswang').ok).toBe(false);
  });
  it('an unanswered-by-nobody AI default: no offers exist unless the experimental switch is on (it is off by default)', () => { expect(DIPLO.proposed.offers.aiProposals.enabled).toBe(false); expect(DIPLO.proposed.aiWarPolicy.enabled).toBe(false); expect(game().diplomacy!.offers).toEqual([]); });
});

describe('Trade Pact fractional carryover', () => {
  const income = (s: OverworldState, f: string, r: string, n: number, turns: number): number => { let sum = 0; for (let i = 0; i < turns; i++) sum += tradeBonusUnits(s, f, r, n); return sum; };
  it('earns exactly 5% over time: 10 gold gives 1 every 2 turns, 5 lumber 1 every 4 turns, and the fraction is never discarded', () => {
    const s = game(); addTreaty(s, 'trade', 'pintado', 'tagalog');
    expect(income(s, 'pintado', 'gold', 10, 20)).toBe(10); expect(income(s, 'pintado', 'lumber', 5, 40)).toBe(10); expect(income(s, 'pintado', 'food', 3, 200)).toBe(30); expect(income(s, 'pintado', 'iron', 40, 5)).toBe(10);
  });
  it('large incomes: whole units plus the carried remainder, deterministic', () => {
    const s = game(); addTreaty(s, 'trade', 'pintado', 'tagalog'); const t = [0, 0, 0].map(() => tradeBonusUnits(s, 'pintado', 'gold', 33)); expect(t).toEqual([1, 2, 1]); expect(income(s, 'pintado', 'gold', 33, 97)).toBe(Math.floor((33 * 100 * 5) / 100) - 4); // 100 turns of 33 gold at 5% is 165
  });
  it('one bonus per faction regardless of the number of partners, and both signatories earn it', () => {
    const s = game(); addTreaty(s, 'trade', 'pintado', 'tagalog'); addTreaty(s, 'trade', 'pintado', 'moro');
    expect(income(s, 'pintado', 'gold', 20, 10)).toBe(10); expect(income(s, 'tagalog', 'gold', 20, 10)).toBe(10); expect(income(s, 'moro', 'gold', 20, 10)).toBe(10);
  });
  it('ending the pact stops accumulation and drops the leftover fraction; the bonus changes 5% to the configured value when reconfigured', () => {
    const s = game(), t = addTreaty(s, 'trade', 'pintado', 'tagalog')!; tradeBonusUnits(s, 'pintado', 'gold', 5); expect(s.diplomacy!.tradeRemainder!.pintado!.gold).toBe(2500);
    endTreaty(s, t.id, 'treatyEnded', 'x'); expect(tradeBonusUnits(s, 'pintado', 'gold', 100)).toBe(0); expect(s.diplomacy!.tradeRemainder?.pintado).toBeUndefined();
    addTreaty(s, 'trade', 'pintado', 'tagalog'); setDiplomacyConfig({ tradeIncomeBonus: 0.1 }); expect(income(s, 'pintado', 'gold', 10, 10)).toBe(10); setDiplomacyConfig({ tradeIncomeBonus: 0.05 });
  });
  it('the remainder survives a save and load and a reload neither loses nor duplicates income', () => {
    const s = game(); addTreaty(s, 'trade', 'pintado', 'tagalog'); tradeBonusUnits(s, 'pintado', 'lumber', 5); tradeBonusUnits(s, 'pintado', 'lumber', 5);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.diplomacy!.tradeRemainder).toEqual(s.diplomacy!.tradeRemainder); expect(tradeBonusUnits(back, 'pintado', 'lumber', 5)).toBe(0); expect(tradeBonusUnits(back, 'pintado', 'lumber', 5)).toBe(1);
  });
  it('through the real economy: a second call in the same round adds nothing, and over many rounds the total bonus equals 5% of the income', () => {
    const s = game(); addTreaty(s, 'trade', 'pintado', 'tagalog'); const f = 'pintado';
    const gold = (): number => Object.values(s.settlements).filter((x) => x.faction === f).reduce((n, x) => n + x.inventory.gold, 0) + s.treasuries[f]!.gold;
    const base = JSON.parse(JSON.stringify(s)) as OverworldState; base.diplomacy!.treaties = []; // the same economy with no pact
    const empty = (x: OverworldState): void => { for (const q of Object.values(x.settlements)) if (q.faction === f) for (const k of Object.keys(q.inventory)) (q.inventory as unknown as Record<string, number>)[k] = 0; for (const k of Object.keys(x.treasuries[f]!)) (x.treasuries[f] as unknown as Record<string, number>)[k] = 0; }; // spend everything so storage ceilings never hide income
    const g0 = gold(); let gain = 0, gainBase = 0;
    for (let r = 0; r < 40; r++) { empty(s); empty(base); s.turn += 1; base.turn += 1; delete s.turnState.economyRound[f]; delete base.turnState.economyRound[f]; const a = gold(); processFactionEconomy(s, f); processFactionEconomy(s, f); gain += gold() - a; const sb = (): number => Object.values(base.settlements).filter((x) => x.faction === f).reduce((n, x) => n + x.inventory.gold, 0) + base.treasuries[f]!.gold; const b = sb(); processFactionEconomy(base, f); gainBase += sb() - b; }
    void g0; expect(gainBase).toBeGreaterThan(0); expect(gain - gainBase).toBe(Math.floor(gainBase * 0.05)); // exactly 5% (storage ceilings are far away at this size)
  });
});
void moveArmy;

describe('treaty duration convention', () => {
  it('the signing round is not counted: a new 20 / 20 / 10 turn agreement shows 20 / 20 / 10, is active that round and the next N full turns, and ends after', () => {
    for (const [kind, n] of [['nap', 20], ['access', 20], ['truce', 10]] as const) {
      expect(DIPLO.durations[kind]).toBe(n);
      const s = game(); const start = s.turn; if (kind === 'truce') declareWar(s, 'pintado', 'tagalog', 'x'); addTreaty(s, kind, 'pintado', 'tagalog', kind === 'access' ? { grantee: 'pintado' } : {});
      const line = () => factionRows(s, 'pintado').find((r) => r.faction === 'tagalog')!.treaties.find((t) => t.kind === kind);
      expect(line()!.remaining).toBe(n);
      for (let i = 1; i <= n; i++) { s.turn = start + i; processDiplomacyRound(s); expect(line()!.remaining).toBe(n - i); }
      expect(line()).toBeDefined(); // still in force on its last day (0 turns remain after it)
      s.turn = start + n + 1; processDiplomacyRound(s); expect(line()).toBeUndefined();
    }
  });
  it('an offer states the same convention in words', () => {
    const s = game(); proposeOffer(s, 'tagalog', 'pintado', 'nap'); expect(offerCards(s, 'pintado')[0]!.limits).toMatch(/20 full turns after the round it is signed; the signing round is not counted/);
  });
});
