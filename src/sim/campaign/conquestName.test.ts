import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** The mode's internal key stays 'conquer' (saves, setup data, code identifiers); everything a player reads says Conquest. */
describe('the Conquest mode name (display only)', () => {
  const dirs = ['src/scenes', 'src/ui', 'src/platform'];
  const files = dirs.flatMap((d) => readdirSync(d, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => `${d}/${f}`));
  it('no string literal in the interface code shows the old mode name', () => {
    const bad: string[] = [];
    for (const f of files) readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '');
      for (const m of code.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)) { const text = m[2]!; if (/conquer(?!ing)/i.test(text) && !/^(conquer|ConquerSetup|\.\/.*|.*\/ConquerSetupScene)$/.test(text) && !/^[a-z_]*conquer[a-z_]*$/.test(text)) bad.push(`${f}:${i + 1}: ${text}`); }
    });
    expect(bad).toEqual([]);
  });
  it('the buildings data text uses the new name', () => { expect(readFileSync('src/data/buildings.json', 'utf8')).not.toMatch(/Conquer Mode/); });
});
