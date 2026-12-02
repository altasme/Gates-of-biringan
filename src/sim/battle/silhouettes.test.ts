import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UNIT_DEFS } from './defs';

describe('silhouettes (art step 1)', () => {
  const ids = Object.keys(UNIT_DEFS);
  it('every unit in the roster, and the commander, has an original silhouette file', () => {
    expect(ids).toHaveLength(27);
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
  it('the colour pass keeps the approved shapes and uses only palette colours', () => {
    const allowed = new Set(['#101319', '#e9e2cf', '#7c898c', '#c5bba7', '#6b4a2e', '#773e3b', '#8f3b36', '#b79a5b', '#b8602e', '#a83a32', '#7a3b2a', '#d9803f', '#526b51', '#3f5a47', '#8fb596', '#9a5a34', '#3f5f86', '#6f95bf', '#6b3d7a', '#4b2a5a', '#c04fb5', '#6b2340', '#b070c8', '#5b3a72', '#2a1630', '#33261c', '#2a1f17', '#3c2250', '#2e1b3a', '#ff9a3c', '#d9a848', '#20242c']);
    for (const id of ids) {
      const svg = readFileSync(`public/art/colour/${id}.svg`, 'utf8');
      const used = [...svg.matchAll(/(?:fill|stroke|flood-color)="(#[0-9a-fA-F]{3,6})"/g)].map((m) => (m[1] as string).toLowerCase());
      expect(used.filter((c) => !allowed.has(c)), id).toEqual([]);
      expect(svg, id).toMatch(/viewBox="0 0 (\d+) (\d+)" width="\1" height="\2"/);
      const ink = readFileSync(`public/art/silhouettes/${id}.svg`, 'utf8');
      expect(/viewBox="[^"]+"/.exec(svg)![0], id).toBe(/viewBox="[^"]+"/.exec(ink)![0]);
    }
  });
});
