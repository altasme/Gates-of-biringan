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
      "lost": 11,
      "outcome": "victory",
      "secs": 164,
      "slain": 22,
    }
  `));
  it('test-night seed 2', () => expect(summary('test-night', 2)).toMatchInlineSnapshot(`
    {
      "lost": 13,
      "outcome": "victory",
      "secs": 139,
      "slain": 20,
    }
  `));
  it('test-kapre seed 3', () => expect(summary('test-kapre', 3)).toMatchInlineSnapshot(`
    {
      "lost": 9,
      "outcome": "victory",
      "secs": 328,
      "slain": 63,
    }
  `));
  it('comp-shield seed 4', () => expect(summary('comp-shield', 4)).toMatchInlineSnapshot(`
    {
      "lost": 10,
      "outcome": "victory",
      "secs": 361,
      "slain": 49,
    }
  `));
  it('comp-skirmish seed 5', () => expect(summary('comp-skirmish', 5)).toMatchInlineSnapshot(`
    {
      "lost": 7,
      "outcome": "victory",
      "secs": 276,
      "slain": 67,
    }
  `));
});
