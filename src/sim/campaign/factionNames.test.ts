import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FACTIONS, UNIT_DEFS, rosterOf } from '../battle/defs';
import { activeFaction, endPlayerTurn, isNight } from './turnManager';
import { buildConquerSetup, humanFactionPool, ASWANG } from './gameSetup';
import { createOverworld, migrateOverworld } from './state';
import { evaluateConquerVictory, markEliminated } from './victory';
import { armiesList } from './armies';

/** The official names (the faction registry in units.json is the single source of display names). */
const OFFICIAL: Record<string, string> = { tagalog: 'The Kingdom of Lusong', pintado: 'The Pintado Confederacy', moro: 'The Sultanates of the South', cordillera: 'The Highland Clans', aswang: 'Aswang' };
const OLD = ['Tagalog Rajahnate', 'Visayan Pintado', 'Moro Sultanate', 'Cordillera Highland Alliance', 'Aswang Dominion'];

function files(dir: string, ext: string[], out: string[] = []): string[] {
  for (const n of readdirSync(dir)) { if (n === 'node_modules' || n === 'dist') continue; const p = join(dir, n); if (statSync(p).isDirectory()) files(p, ext, out); else if (ext.some((e) => n.endsWith(e))) out.push(p); }
  return out;
}

describe('official faction names', () => {
  it('all five factions resolve to their official names, from one registry', () => {
    for (const [id, name] of Object.entries(OFFICIAL)) { expect(FACTIONS[id]!.name).toBe(name); for (const u of rosterOf(id)) expect(u.factionName).toBe(name); }
    expect(Object.keys(FACTIONS)).toHaveLength(5); expect(new Set(Object.values(FACTIONS).map((f) => f.name)).size).toBe(5);
  });
  it('the internal faction ids are unchanged', () => { expect(Object.keys(FACTIONS)).toEqual(['tagalog', 'pintado', 'moro', 'cordillera', 'aswang']); expect(humanFactionPool()).toEqual(['tagalog', 'pintado', 'moro', 'cordillera']); expect(ASWANG).toBe('aswang'); });
  it('no previous faction title remains in the game code, data or art tools', () => {
    const hits = [...files('src', ['.ts', '.json']), ...files('tools', ['.mjs', '.ts'])].filter((f) => !f.endsWith('factionNames.test.ts')).filter((f) => { const t = readFileSync(f, 'utf8'); return OLD.some((o) => t.includes(o)); });
    expect(hits).toEqual([]);
  });
  it('unit names and rosters are untouched and still belong to the same factions', () => {
    const owner: Record<string, string> = { tagalog_warrior: 'tagalog', pintado_warrior: 'pintado', pintado_marksman: 'pintado', bontoc_warrior: 'cordillera', kalinga_sharpshooter: 'cordillera', ifugao_pikeman: 'cordillera', ibaloi_healer: 'cordillera', tikbalang: 'aswang', kapre: 'aswang' };
    for (const [id, f] of Object.entries(owner)) expect(UNIT_DEFS[id]!.faction).toBe(f); // each unit is still attached to the same faction id
    for (const f of humanFactionPool()) expect(rosterOf(f)).toHaveLength(5);
    expect(UNIT_DEFS.pintado_warrior!.name).toBe('Pintado Warrior'); expect(UNIT_DEFS.tagalog_warrior!.name).toBe('Tagalog Warrior'); expect(rosterOf('pintado').map((u) => u.classId)).toEqual(['infantry', 'archer', 'spearman', 'heavy', 'support']);
    expect(rosterOf('pintado').find((u) => u.classId === 'infantry')!.troops).toBe(8);
  });
});

describe('the rename leaves saves and systems alone', () => {
  it('a save stores ids only, so an old save loads and shows the new names', () => {
    const s = createOverworld(7, { mode: 'conquer', humanFactions: ['tagalog', 'pintado', 'moro'], playerFaction: 'pintado' }); const json = JSON.stringify(s);
    for (const n of [...Object.values(OFFICIAL).filter((x) => x !== 'Aswang'), ...OLD]) expect(json).not.toContain(n);
    const back = migrateOverworld(JSON.parse(json))!; expect(back).toEqual(s); expect(FACTIONS[back.setup.playerFaction]!.name).toBe('The Pintado Confederacy'); expect(back.setup.turnOrder.map((f) => FACTIONS[f]!.name)).toEqual(['The Kingdom of Lusong', 'The Pintado Confederacy', 'The Sultanates of the South', 'Aswang']);
  });
  it('faction selection, army and settlement ownership and the turn order work for every faction', () => {
    for (const f of humanFactionPool()) { const s = createOverworld(3, { mode: 'conquer', humanFactions: humanFactionPool(), playerFaction: f }); expect(s.faction).toBe(f); expect(armiesList(s)[0]!.faction).toBe(f); expect(Object.values(s.settlements)[0]!.faction).toBe(f); expect(activeFaction(s)).toBe(f); }
    const r = buildConquerSetup({ participants: ['moro', 'cordillera'], playerFaction: 'cordillera', difficulty: 'normal', mapSize: 'standard' }); expect(r.ok && r.setup.turnOrder).toEqual(['moro', 'cordillera', 'aswang']);
  });
  it('the Aswang keep their turn, night and victory rules', () => {
    const s = createOverworld(3, { mode: 'conquer', humanFactions: ['tagalog', 'pintado'], playerFaction: 'pintado' }), seen: [string, boolean][] = [];
    endPlayerTurn(s, { onFactionTurnStart: (st, f) => seen.push([f, isNight(st)]) }); expect(seen).toEqual([['aswang', true], ['tagalog', false], ['pintado', false]]);
    markEliminated(s, 'tagalog'); expect(evaluateConquerVictory(s).status).toBe('ongoing'); markEliminated(s, 'pintado'); expect(evaluateConquerVictory(s).status).toBe('aswangVictory');
  });
});
