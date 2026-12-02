import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UNIT_DEFS } from '../sim/battle/defs';
import { artIdFor, CLIPS, UNIT_ART } from './unitArt';

const FACTIONS = ['tagalog', 'pintado', 'moro', 'cordillera', 'aswang'];
const artIds = [...Object.keys(UNIT_DEFS).filter((id) => id !== 'commander' && id !== 'aswang_lord'), ...FACTIONS.map((f) => `commander_${f}`)];

describe('unit frame animation (art step 4)', () => {
  it('every unit and every faction commander has an atlas and animation data', () => {
    expect(artIds).toHaveLength(30);
    for (const id of artIds) {
      expect(existsSync(`public/art/units/${id}.webp`), id).toBe(true);
      expect(existsSync(`public/art/units/${id}.json`), id).toBe(true);
      expect(UNIT_ART[id], id).toBeDefined();
    }
  });
  it('each has the five master clips (idle, walk, attack, hit, death), every frame present in its atlas', () => {
    for (const id of artIds) {
      const atlas = JSON.parse(readFileSync(`public/art/units/${id}.json`, 'utf8')) as { frames: Record<string, unknown>; meta: { size: { w: number; h: number } } };
      for (const clip of CLIPS) {
        const c = UNIT_ART[id]!.clips[clip];
        expect(c, `${id} ${clip}`).toBeDefined();
        for (let i = 0; i < c!.frames; i++) expect(atlas.frames[`${clip}_${i}`], `${id} ${clip}_${i}`).toBeDefined();
      }
      expect(UNIT_ART[id]!.clips.attack!.impact, id).toBeLessThan(UNIT_ART[id]!.clips.attack!.frames);
      expect(UNIT_ART[id]!.clips.idle!.loop && UNIT_ART[id]!.clips.walk!.loop && !UNIT_ART[id]!.clips.death!.loop, id).toBe(true);
      // Mobile texture limit.
      expect(Math.max(atlas.meta.size.w, atlas.meta.size.h), id).toBeLessThanOrEqual(4096);
    }
  });
  it('the commander uses the art of the army faction (director decision); other units their own art', () => {
    for (const f of FACTIONS) expect(artIdFor('commander', f)).toBe(`commander_${f}`);
    expect(artIdFor('pintado_warrior', 'tagalog')).toBe('pintado_warrior');
  });
  it('the battlefield layers exist, with a base for each human faction and the Gates of Biringan', () => {
    for (const f of ['sky', 'far', 'mid', 'ground', 'base-aswang', 'base-tagalog', 'base-pintado', 'base-moro', 'base-cordillera']) expect(existsSync(`public/art/battlefield/${f}.svg`), f).toBe(true);
  });
});
