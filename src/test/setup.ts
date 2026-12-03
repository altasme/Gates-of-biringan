import { beforeEach } from 'vitest';
import { setAiEnabled } from '../sim/campaign/ai';
import { setAswangStart } from '../sim/campaign/aswangStart';
import { setHordeConfig } from '../sim/campaign/horde';
// Older rule tests place armies and Portals by hand and must stay still: the campaign AI is off, the Aswang start is undecided and the horde does not
// generate. Tests of the approved Aswang start / horde defaults call resetAswangStart() / resetHordeConfig() themselves.
beforeEach(() => { setAiEnabled(false); setAswangStart({ status: 'undecided' }); setHordeConfig({ generationIntervalTurns: null }); });
