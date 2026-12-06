import { beforeEach } from 'vitest';
import { setAiEnabled } from '../sim/campaign/ai';
import { setAswangStart } from '../sim/campaign/aswangStart';
import { setHordeConfig } from '../sim/campaign/horde';
import { setFogEnabled } from '../sim/campaign/fog';
import { setDiplomacyDefault } from '../sim/campaign/diplomacy';
// Fog of war is off in the older rule tests (they assume a fully known map); fog.test.ts switches it on.
// Older rule tests place armies and Portals by hand and must stay still: the campaign AI is off, the Aswang start is undecided and the horde does not
// generate. Tests of the approved Aswang start / horde defaults call resetAswangStart() / resetHordeConfig() themselves.
beforeEach(() => { setFogEnabled(false); setAiEnabled(false); setAswangStart({ status: 'undecided' }); setHordeConfig({ generationIntervalTurns: null }); setDiplomacyDefault('war'); });
// Diplomacy (BV-121): older rule tests assume every different human faction is an enemy, so new campaigns in tests start at war; diplomacy.test.ts restores the real peace default.
