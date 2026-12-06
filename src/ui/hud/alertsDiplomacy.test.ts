import { beforeEach, describe, expect, it } from 'vitest';
import { createOverworld, type OverworldState } from '../../sim/campaign/state';
import { declareWar, resetDiplomacyDefault } from '../../sim/campaign/diplomacy';
import { markDiplomacyRead } from '../../sim/campaign/diplomacyView';
import { proposeOffer } from '../../sim/campaign/diplomacyOffers';
import { deriveAlerts } from './alerts';

beforeEach(() => { resetDiplomacyDefault(); });
const game = (): OverworldState => createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog', 'moro'], playerFaction: 'pintado' });
describe('diplomacy in the notification bell', () => {
  it('pending offers and unread important letters become alerts that open Diplomacy; reading clears them', () => {
    const s = game(); proposeOffer(s, 'tagalog', 'pintado', 'alliance'); declareWar(s, 'moro', 'pintado', 'x');
    const a = deriveAlerts(s, () => true).filter((x) => x.open === 'diplomacy'); expect(a.some((x) => x.title.includes('ALLIANCE PROPOSED') && x.priority === 'threat')).toBe(true); expect(a.some((x) => x.title === 'WAR DECLARED' && x.priority === 'critical')).toBe(true);
    markDiplomacyRead(s); expect(deriveAlerts(s, () => true).filter((x) => x.open === 'diplomacy').some((x) => x.title === 'WAR DECLARED')).toBe(false);
  });
  it('an unmet faction never appears in the bell', () => {
    const s = game(); proposeOffer(s, 'tagalog', 'pintado', 'nap'); declareWar(s, 'tagalog', 'moro', 'x'); delete s.diplomacy!.met['pintado|tagalog']; delete s.diplomacy!.met['moro|pintado'];
    expect(JSON.stringify(deriveAlerts(s, () => true).filter((x) => x.open === 'diplomacy'))).not.toMatch(/Lusong|Sultanates/);
  });
});
