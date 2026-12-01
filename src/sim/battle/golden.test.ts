import { describe, expect, it } from 'vitest';
import { autoresolve } from './autoresolve';

/**
 * Golden seeded runs. If a rules or balance change alters these, the failure shows exactly how the
 * outcome moved. Review the diff, and if the change is intended, update with `npx vitest run -u`
 * and record it in docs/DEVLOG.md (pattern from Claude-Code-Game-Studios: re-play the same seeded run
 * after every change and show the difference).
 */
describe('golden battles', () => {
  const summary = (scenario: string, seed: number) => {
    const r = autoresolve(scenario, seed).result;
    return { outcome: r.outcome, secs: Math.round(r.durationSecs), lost: r.playerKilled.length, slain: r.enemyKilled };
  };
  it('test-1 seed 1', () => expect(summary('test-1', 1)).toMatchInlineSnapshot(`
    {
      "lost": 13,
      "outcome": "victory",
      "secs": 158,
      "slain": 20,
    }
  `));
  it('test-night seed 2', () => expect(summary('test-night', 2)).toMatchInlineSnapshot(`
    {
      "lost": 13,
      "outcome": "victory",
      "secs": 132,
      "slain": 19,
    }
  `));
  it('test-kapre seed 3', () => expect(summary('test-kapre', 3)).toMatchInlineSnapshot(`
    {
      "lost": 22,
      "outcome": "victory",
      "secs": 242,
      "slain": 32,
    }
  `));
});
