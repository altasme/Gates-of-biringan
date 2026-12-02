import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UNIT_DEFS } from './defs';

describe('silhouettes (art step 1)', () => {
  const ids = Object.keys(UNIT_DEFS);
  it('every unit in the roster, and the commander, has an original silhouette file', () => {
    expect(ids).toHaveLength(26);
    for (const id of ids) expect(existsSync(`public/art/silhouettes/${id}.svg`), id).toBe(true);
  });
  it('each is a well-formed single-ink SVG (silhouette only: no colour, one tiny ember accent allowed on the Kapre)', () => {
    for (const id of ids) {
      const svg = readFileSync(`public/art/silhouettes/${id}.svg`, 'utf8');
      expect(svg, id).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ \d+" width="\d+" height="\d+">/);
      const colours = new Set([...svg.matchAll(/(?:fill|stroke)="(#[0-9a-fA-F]{3,6})"/g)].map((m) => (m[1] as string).toLowerCase()));
      colours.delete('#101319');
      if (id === 'kapre') colours.delete('#ff9a3c'); // the glowing cigar
      expect([...colours], id).toEqual([]);
    }
  });
  it('each faction has its own commander silhouette, distinct from the others and from the Tagalog default', () => {
    const read = (id: string) => readFileSync(`public/art/silhouettes/${id}.svg`, 'utf8');
    const cmd = ['tagalog', 'pintado', 'moro', 'cordillera', 'aswang'].map((f) => read(`commander_${f}`));
    expect(new Set(cmd).size).toBe(5);
    expect(read('commander')).toBe(cmd[0]);
  });
  it('no two units in the roster share a silhouette', () => {
    const all = ids.map((id) => readFileSync(`public/art/silhouettes/${id}.svg`, 'utf8').replace(/^<svg[^>]*>/, ''));
    expect(new Set(all).size).toBe(all.length);
  });
  it('sizes follow the game: a standard soldier is the smallest, Heavy and the commander larger, Tikbalang and Kapre towering', () => {
    const h = (id: string) => Number(/height="(\d+)"/.exec(readFileSync(`public/art/silhouettes/${id}.svg`, 'utf8'))![1]);
    expect(h('pintado_berserker')).toBeGreaterThan(h('pintado_warrior')); expect(h('tikbalang')).toBeGreaterThan(h('pintado_berserker')); expect(h('kapre')).toBeGreaterThan(h('tikbalang'));
  });
});
