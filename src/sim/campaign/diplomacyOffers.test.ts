import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createOverworld, migrateOverworld, type OverworldState } from './state';
import { DIPLO, atWar, declareWar, hasAccess, hasTreaty, resetDiplomacyDefault, setDiplomacyConfig, changeRelation, pairKey } from './diplomacy';
import { aiProposeOffers, aiRespondToOffers, aiWouldAccept, canPropose, invalidateOffers, offerStillValid, proposeOffer, respondOffer } from './diplomacyOffers';
import { aiContext, setAiEnabled } from './ai';
import { processDiplomacyRound } from './diplomacyTurn';
import { createArmy } from './armies';
import { rosterOf } from '../battle/defs';

beforeEach(() => { resetDiplomacyDefault(); });
afterEach(() => { setAiEnabled(false); setDiplomacyConfig({ proposed: { offers: { ...DIPLO.proposed.offers, aiProposals: { enabled: false } } } }); });
const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog', 'moro'], playerFaction: 'pintado' });
const ev = (s: OverworldState, t: string) => s.diplomacy!.events.filter((e) => e.type === t);
const know = (s: OverworldState, f: string) => aiContext(s, f).know;
const like = (s: OverworldState, a: string, b: string, n: number) => changeRelation(s, a, b, n, 'giftSent', 'test', 'test');

describe('treaty offers', () => {
  it('an offer needs a met faction and the right war state; duplicates and Aswang are refused', () => {
    const s = game(); expect(canPropose(s, 'pintado', 'tagalog', 'nap').ok).toBe(true); expect(canPropose(s, 'pintado', 'tagalog', 'truce').ok).toBe(false); expect(canPropose(s, 'pintado', 'aswang', 'nap').ok).toBe(false);
    proposeOffer(s, 'pintado', 'tagalog', 'nap'); expect(canPropose(s, 'pintado', 'tagalog', 'nap').ok).toBe(false); declareWar(s, 'pintado', 'moro', 'x'); expect(canPropose(s, 'pintado', 'moro', 'nap').ok).toBe(false); expect(canPropose(s, 'pintado', 'moro', 'truce').ok).toBe(true);
  });
  it('accepting signs the agreement (Access is directional: the proposer is the grantee); rejecting signs nothing', () => {
    const s = game(); like(s, 'tagalog', 'pintado', 30); const o = proposeOffer(s, 'pintado', 'tagalog', 'access')!; expect(respondOffer(s, o.id, true)).toBe(true);
    expect(hasAccess(s, 'pintado', 'tagalog')).toBe(true); expect(hasAccess(s, 'tagalog', 'pintado')).toBe(false); expect(s.diplomacy!.offers.length).toBe(0);
    const n = proposeOffer(s, 'pintado', 'moro', 'nap')!; respondOffer(s, n.id, false); expect(hasTreaty(s, 'pintado', 'moro', 'nap')).toBe(false); expect(ev(s, 'treatyRejected').length).toBe(1);
  });
  it('a truce accepted ends the war; answering twice or after a reload does nothing more', () => {
    const s = game(); declareWar(s, 'pintado', 'moro', 'x'); const o = proposeOffer(s, 'pintado', 'moro', 'truce')!; expect(respondOffer(s, o.id, true)).toBe(true); expect(atWar(s, 'pintado', 'moro')).toBe(false); expect(respondOffer(s, o.id, true)).toBe(false);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.diplomacy!.treaties.length).toBe(1);
  });
  it('an offer never lapses: it stays pending across many rounds and through save and load, with no expiry event', () => {
    const s = game(); const o = proposeOffer(s, 'pintado', 'tagalog', 'trade')!;
    for (let i = 0; i < 12; i++) { s.turn += 1; processDiplomacyRound(s); }
    expect(s.diplomacy!.offers.map((x) => x.id)).toEqual([o.id]); expect(ev(s, 'offerExpired').length).toBe(0); expect(ev(s, 'offerInvalid').length).toBe(0); expect(ev(s, 'treatyProposed').length).toBe(1);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.diplomacy!.offers).toEqual(s.diplomacy!.offers);
    back.turn += 8; processDiplomacyRound(back); expect(back.diplomacy!.offers.length).toBe(1); expect(respondOffer(back, o.id, true)).toBe(true); expect(hasTreaty(back, 'pintado', 'tagalog', 'trade')).toBe(true);
    expect(DIPLO.proposed.offers).not.toHaveProperty('lifetimeRounds');
  });
  it('a war makes pending offers invalid: they are removed once, noted once, and can never be accepted', () => {
    const s = game(); const o = proposeOffer(s, 'pintado', 'tagalog', 'nap')!; const t = proposeOffer(s, 'pintado', 'moro', 'trade')!;
    declareWar(s, 'pintado', 'tagalog', 'x'); expect(offerStillValid(s, o)).toBe(false); expect(offerStillValid(s, t)).toBe(true);
    expect(respondOffer(s, o.id, true)).toBe(false); expect(hasTreaty(s, 'pintado', 'tagalog', 'nap')).toBe(false); expect(ev(s, 'offerInvalid').length).toBe(1);
    expect(respondOffer(s, o.id, true)).toBe(false); invalidateOffers(s); invalidateOffers(s); processDiplomacyRound(s); expect(ev(s, 'offerInvalid').length).toBe(1); expect(s.diplomacy!.offers.map((x) => x.id)).toEqual([t.id]);
  });
  it('a truce offer becomes invalid once the war is over, and an offer for an agreement already in force is invalid', () => {
    const s = game(); declareWar(s, 'pintado', 'moro', 'x'); const o = proposeOffer(s, 'pintado', 'moro', 'truce')!; const other = proposeOffer(s, 'tagalog', 'moro', 'nap')!;
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(offerStillValid(back, o)).toBe(true);
    delete s.diplomacy!.war[pairKey('pintado', 'moro')]; expect(offerStillValid(s, o)).toBe(false); expect(respondOffer(s, o.id, true)).toBe(false);
    respondOffer(s, other.id, true); const dup = { ...other, id: 'o-x' }; s.diplomacy!.offers.push(dup); expect(offerStillValid(s, dup)).toBe(false); invalidateOffers(s); expect(s.diplomacy!.offers.length).toBe(0);
  });
});

describe('AI evaluation', () => {
  it('never accepts below the treaty minimum, even when polite; a good relationship alone is not automatic acceptance for an Alliance it does not need', () => {
    const s = game(), o = proposeOffer(s, 'pintado', 'tagalog', 'trade')!; expect(aiWouldAccept(s, 'tagalog', o, know(s, 'tagalog')).accept).toBe(false); like(s, 'tagalog', 'pintado', 12); expect(aiWouldAccept(s, 'tagalog', o, know(s, 'tagalog')).accept).toBe(true);
    const s2 = game(); like(s2, 'tagalog', 'pintado', 60); const a = proposeOffer(s2, 'pintado', 'tagalog', 'alliance')!; const t = Object.values(s2.settlements).find((x) => x.faction === 'tagalog')!;
    for (let i = 0; i < 4; i++) createArmy(s2, 'tagalog', { col: t.col, row: t.row }, [{ unitId: rosterOf('tagalog').find((u) => u.classId === 'melee')!.id }]);
    const r = aiWouldAccept(s2, 'tagalog', a, { ...know(s2, 'tagalog'), sees: () => true }); expect(r.accept).toBe(false); expect(r.reason).toMatch(/does not need/); // it sees the proposer's much smaller force and needs no partner
  });
  it('a weaker faction accepts an alliance for protection; a common enemy makes an alliance attractive', () => {
    const s = game(); like(s, 'tagalog', 'pintado', 60); const a = proposeOffer(s, 'pintado', 'tagalog', 'alliance')!; expect(aiWouldAccept(s, 'tagalog', a, know(s, 'tagalog')).accept).toBe(true);
    declareWar(s, 'tagalog', 'moro', 'x'); declareWar(s, 'pintado', 'moro', 'x'); expect(aiWouldAccept(s, 'tagalog', a, know(s, 'tagalog')).reason).toMatch(/common enemy/);
  });
  it('truce: accepted when the war is not clearly winning, refused when it is', () => {
    const s = game(); declareWar(s, 'pintado', 'tagalog', 'x'); const o = proposeOffer(s, 'pintado', 'tagalog', 'truce')!; expect(aiWouldAccept(s, 'tagalog', o, { ...know(s, 'tagalog'), sees: () => true }).accept).toBe(true);
    const t = Object.values(s.settlements).find((x) => x.faction === 'tagalog')!; for (let i = 0; i < 6; i++) createArmy(s, 'tagalog', { col: t.col, row: t.row }, [{ unitId: rosterOf('tagalog').find((u) => u.classId === 'melee')!.id }]);
    expect(aiWouldAccept(s, 'tagalog', o, know(s, 'tagalog')).accept).toBe(false);
  });
  it('AI answers offers on its turn exactly once; its proposals are off by default and work when enabled, to AI and player alike', () => {
    const s = game(); proposeOffer(s, 'pintado', 'tagalog', 'nap'); like(s, 'tagalog', 'pintado', 0); expect(aiRespondToOffers(s, 'tagalog', know(s, 'tagalog'))).toBe(1); expect(aiRespondToOffers(s, 'tagalog', know(s, 'tagalog'))).toBe(0);
    expect(aiProposeOffers(s, 'moro', know(s, 'moro'))).toBeUndefined();
    setDiplomacyConfig({ proposed: { offers: { ...DIPLO.proposed.offers, aiProposals: { enabled: true } } } }); like(s, 'moro', 'tagalog', 0);
    const o = aiProposeOffers(s, 'moro', know(s, 'moro')); expect(o).toBeDefined(); expect(aiProposeOffers(s, 'moro', know(s, 'moro'))).toBeUndefined(); // one at a time
    expect(aiRespondToOffers(s, o!.to, know(s, o!.to))).toBe(1);
  });
});
