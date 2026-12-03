import { describe, expect, it } from 'vitest';
import { IMPROVEMENTS } from '../sim/campaign/territory';
import { KNOWN_ASSETS } from './improvementAssets';

describe('improvement map art', () => {
  it('every improvement in the data has a picture, and every picture belongs to an improvement', () => {
    for (const d of IMPROVEMENTS) expect(KNOWN_ASSETS, d.asset).toContain(d.asset);
    for (const a of KNOWN_ASSETS) expect(IMPROVEMENTS.some((d) => d.asset === a), a).toBe(true);
  });
});
