import { describe, expect, it } from 'vitest';
import { cleanName, generateSettlementName, NAME_MAX } from './names';
import { addSettlement, createOverworld, migrateOverworld, renameSettlement } from './state';
import { captureSettlement } from './buildings';

describe('settlement names', () => {
  it('are generated deterministically from seed, id and faction', () => {
    expect(generateSettlementName(1, 'village-1', 'pintado')).toBe(generateSettlementName(1, 'village-1', 'pintado'));
    const all = new Set(['tagalog', 'pintado', 'moro', 'cordillera', 'aswang'].flatMap((f) => [1, 2, 3].map((s) => generateSettlementName(s, 'village-1', f))));
    expect(all.size).toBeGreaterThan(8);
  });
  it('a new campaign names its village once and keeps that name through save and load', () => {
    const s = createOverworld(7), v = s.settlements['village-1']!;
    expect(v.nameSource).toBe('generated'); expect(v.name).not.toBe('Starting Village'); expect(v.name.length).toBeGreaterThan(2);
    const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.settlements['village-1']!.name).toBe(v.name);
    expect(createOverworld(7).settlements['village-1']!.name).toBe(v.name);
  });
  it('are unique within a campaign', () => {
    const s = createOverworld(1); for (let i = 2; i < 60; i++) addSettlement(s, `village-${i}`, 'moro', i % 30, 1 + (i % 20));
    const names = Object.values(s.settlements).map((x) => x.name); expect(new Set(names).size).toBe(names.length);
  });
  it('a designed name is kept exactly and is not regenerated', () => {
    const s = createOverworld(1), d = addSettlement(s, 'v-d', 'tagalog', 3, 3, { name: 'Designed Place' });
    expect(d.name).toBe('Designed Place'); expect(d.nameSource).toBe('designed');
  });
  it('a rename sticks, rejects duplicates, empty and over-long names, and survives capture', () => {
    const s = createOverworld(1), o = addSettlement(s, 'v-2', 'pintado', 4, 4);
    expect(renameSettlement(s, 'v-2', '  My   Keep ')).toBe(true); expect(o.name).toBe('My Keep'); expect(o.nameSource).toBe('renamed');
    expect(renameSettlement(s, 'v-2', s.settlements['village-1']!.name)).toBe(false); expect(renameSettlement(s, 'v-2', '   ')).toBe(false); expect(renameSettlement(s, 'v-2', 'x'.repeat(NAME_MAX + 1))).toBe(false);
    expect(renameSettlement(s, 'nope', 'A')).toBe(false); expect(cleanName('Ok')).toBe('Ok');
    captureSettlement(s, 'v-2', 'aswang'); expect(o.name).toBe('My Keep');
  });
  it('older saves without a name source keep their names untouched', () => {
    const s = createOverworld(1), raw = JSON.parse(JSON.stringify(s)); raw.settlements['village-1'].name = 'Old Save Name'; delete raw.settlements['village-1'].nameSource;
    const back = migrateOverworld(raw)!; expect(back.settlements['village-1']!.name).toBe('Old Save Name');
  });
});
