import { describe, expect, it } from 'vitest';
import { autoresolveField } from '../sim/field/FieldAI';
import { battleSetup, createCampaign, endTurn, moveArmy } from '../sim/campaign/CampaignSim';
import { SaveManager } from './SaveManager';
import { MemorySaveStorage } from './SaveStorage';

describe('campaign saves (SPEC 6.9)', () => {
  it('the state round-trips through JSON and the safe SaveManager unchanged, and the same seed replays the same battle', async () => {
    const s = createCampaign(7); moveArmy(s, 'army-1', 'rice-fields'); endTurn(s);
    const mgr = new SaveManager(new MemorySaveStorage()); await mgr.autosave(s.seed, s);
    const back = await mgr.loadNewest<typeof s>(); expect(back!.envelope.state).toEqual(s); expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    const setup = battleSetup(s, { armyId: 'army-1', from: 'rice-fields', target: 'haunted-plain' });
    expect(autoresolveField(setup, 3).result).toEqual(autoresolveField(setup, 3).result);
  });
});
