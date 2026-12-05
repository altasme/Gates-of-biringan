import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MANIFEST, validateManifest } from './assetRegistry';

const brief = (file: string): string => { const p = `docs/visual-overhaul/briefs/${file}`; return existsSync(p) ? readFileSync(p, 'utf8') : ''; };

describe('visual overhaul asset manifest (BV-93)', () => {
  it('is valid: unique ids, known kinds and statuses, anchors and sizes, a brief for each, files for each delivered asset', () => {
    const errors = validateManifest(MANIFEST, (p) => existsSync(`public/${p}`), (b, id) => brief(b).includes(id));
    expect(errors).toEqual([]);
  });
  it('covers the seven approval prototypes', () => {
    const protos = new Set(MANIFEST.assets.map((a) => a.prototype));
    for (const p of [1, 2, 3, 4, 5, 6, 7]) expect(protos.has(p), `prototype ${p}`).toBe(true);
  });
  it('every terrain in the map data has a ground texture planned', () => {
    const terrains = Object.keys(JSON.parse(readFileSync('src/data/map.json', 'utf8')).terrains as Record<string, unknown>);
    for (const t of terrains) expect(MANIFEST.assets.some((a) => a.kind === 'texture' && a.terrain === t), t).toBe(true);
  });
  it('nothing is marked final or approved without the director (statuses start at missing)', () => {
    expect(MANIFEST.assets.filter((a) => a.status === 'final')).toEqual([]);
  });
});

describe('settlement ground clearing by terrain (BV-96)', () => {
  it('only forest villages stand in a clearing', async () => {
    const { clearingOn } = await import('./SettlementLayer');
    expect(clearingOn('forest')).toBe(true);
    for (const t of ['plains', 'hills', 'swamp', 'coast', 'river', 'mountains', undefined]) expect(clearingOn(t), String(t)).toBe(false);
  });
});
