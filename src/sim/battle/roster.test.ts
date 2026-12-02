import { describe, expect, it } from 'vitest';
import { FACTIONS, getDef, rosterOf, UNIT_DEFS } from './defs';
import type { ClassId } from './types';
import unitsJson from '../../data/units.json';
import fieldTest from '../../data/fieldTest.json';

const CLASSES: ClassId[] = ['infantry', 'archer', 'spearman', 'heavy', 'support'];

/** The director's roster (UNIT CLASS & ROSTER REVAMP): faction -> [class, unit name, quantity]. */
const ROSTER: Record<string, [ClassId, string, number][]> = {
  tagalog: [['infantry', 'Tagalog Warrior', 8], ['archer', 'Tagalog Bowman', 5], ['spearman', 'Tagalog Spearman', 3], ['heavy', 'Tagalog Champion', 1], ['support', 'Tagalog Conjurer', 1]],
  pintado: [['infantry', 'Pintado Warrior', 8], ['archer', 'Pintado Marksman', 5], ['spearman', 'Pintado Spearman', 3], ['heavy', 'Pintado Berserker', 1], ['support', 'Pintado Shaman', 1]],
  moro: [['infantry', 'Moro Infantry', 8], ['archer', 'Moro Ranger', 5], ['spearman', 'Moro Spearguard', 3], ['heavy', 'Moro Executioner', 1], ['support', 'Moro Mystic', 1]],
  cordillera: [['infantry', 'Bontoc Warrior', 8], ['archer', 'Kalinga Sharpshooter', 5], ['spearman', 'Ifugao Pikeman', 3], ['heavy', 'Ifugao Aristocrat', 1], ['support', 'Ibaloi Healer', 1]],
  aswang: [['infantry', 'Corrupted Soul', 10], ['archer', 'Manananggal', 3], ['spearman', 'Tikbalang', 1], ['heavy', 'Kapre', 1], ['support', 'Mangkukulam', 1]],
};

describe('faction rosters (director: Unit Class & Roster Revamp)', () => {
  it.each(Object.keys(ROSTER))('%s has exactly the five standard classes with the listed unit names', (faction) => {
    const units = rosterOf(faction);
    expect(units.map((u) => [u.classId, u.name])).toEqual((ROSTER[faction] as [ClassId, string, number][]).map(([c, n]) => [c, n]));
    expect(new Set(units.map((u) => u.classId))).toEqual(new Set(CLASSES));
  });
  it('there are five factions and the Special slot is not defined for any of them', () => {
    expect(Object.keys(FACTIONS).sort()).toEqual(['aswang', 'cordillera', 'moro', 'pintado', 'tagalog']);
    expect(Object.values(UNIT_DEFS).filter((u) => u.classId === null).map((u) => u.id)).toEqual(['commander', 'aswang_lord']); // nothing invented for Special; the Lord is the Aswang's battle leader, not a roster class
    expect(JSON.stringify(unitsJson)).not.toMatch(/special/i);
  });
  it('class labels are the five standard ones, shown in the deploy UI', () => {
    for (const u of Object.values(UNIT_DEFS)) if (u.classId) expect(u.classLabel).toBe(u.classId[0]!.toUpperCase() + u.classId.slice(1));
  });
  it('troops per deploy are the roster numbers (one tap brings the whole group); the test config offers one group of each unit, two of the Warrior and the Marksman (director, for testing)', () => {
    for (const [faction, list] of Object.entries(ROSTER)) for (const [c, name, n] of list) { const u = rosterOf(faction).find((x) => x.classId === c)!; expect(u.name).toBe(name); expect(u.troops).toBe(n); }
    expect(getDef('commander').troops).toBe(1);
    const player = fieldTest.player as { unit: string; available: number }[];
    expect(player.map((p) => p.unit)).toEqual(['commander', 'pintado_warrior', 'pintado_marksman', 'pintado_spearman', 'pintado_berserker', 'pintado_shaman']);
    for (const p of player) expect(p.available).toBe(['pintado_warrior', 'pintado_marksman'].includes(p.unit) ? 2 : 1); // groups available: a configurable test value
    const pool = Object.fromEntries((fieldTest.enemy.pool as { unit: string; regiments: number }[]).map((p) => [getDef(p.unit).name, p.regiments]));
    expect(Object.keys(pool).sort()).toEqual((ROSTER.aswang as [ClassId, string, number][]).map(([, n]) => n).sort());
    // the Aswang are not human and are meant to have an unfair advantage: more regiments of every unit than the player's one
    for (const n of Object.values(pool)) expect(n).toBeGreaterThan(1);
  });
  it('every faction inherits the same class stats and the same deploy costs (Infantry 1, Archer 2, Spearman 2, Support 3, Heavy 4: better units cost more, director) unless a stat block is carried over', () => {
    const cost: Record<ClassId, number> = { infantry: 1, archer: 2, spearman: 2, heavy: 4, support: 3 };
    for (const u of Object.values(UNIT_DEFS)) if (u.classId) expect(u.deployCost).toBe(cost[u.classId]);
    for (const f of ['tagalog', 'moro', 'cordillera']) for (const c of CLASSES) {
      const a = rosterOf(f).find((u) => u.classId === c)!, b = rosterOf('pintado').find((u) => u.classId === c)!;
      expect([a.hp, a.dmg, a.atkPerSec, a.move, a.range, a.armor]).toEqual([b.hp, b.dmg, b.atkPerSec, b.move, b.range, b.armor]);
    }
  });
  it('previous unit stats are carried over unchanged (except the director changes: Kapre HP 900, Tikbalang HP 300, Mangkukulam range 240): Pintado = old Batukan/Tigpana/Tigbangkaw/Tamingan/Babaylan, Corrupted Soul = Balbal, Kapre', () => {
    const pw = getDef('pintado_warrior'); expect([pw.hp, pw.dmg, pw.atkPerSec, pw.move, pw.range, pw.armor]).toEqual([100, 10, 1, 45, 24, 0]);
    const cs = getDef('corrupted_soul'); expect([cs.hp, cs.dmg, cs.atkPerSec, cs.move]).toEqual([90, 12, 1.2, 60]); expect(cs.tags).toContain('frenzy');
    const kp = getDef('kapre'); expect([kp.hp, kp.dmg, kp.atkPerSec, kp.move, kp.armor, kp.cleave]).toEqual([900, 40, 0.5, 25, 3, 1]); // Kapre HP raised from the spec's 600 to 900 (director) expect(kp.aoe).toEqual({ radius: 120, splash: 0.5 }); expect(kp.classId).toBe('heavy'); expect(kp.tags).toEqual(expect.arrayContaining(['large', 'terror']));
    expect(getDef('tikbalang').hp).toBe(300); expect(getDef('mangkukulam').range).toBe(240); // director: tougher Tikbalang and Kapre, longer Mangkukulam reach
    expect(getDef('pintado_shaman').healPerSec).toBe(6);
  });
  it('abilities are not invented from names: only the Pintado Shaman heals; the other Support units have none', () => {
    for (const u of Object.values(UNIT_DEFS)) if (u.classId === 'support') expect(u.healPerSec > 0).toBe(u.id === 'pintado_shaman');
  });
  it('the Manananggal is an aerial Archer that hovers high above the ground line (well over a standing soldier\'s height); no other unit hovers', () => {
    const m = getDef('manananggal'); expect(m.classId).toBe('archer'); expect(m.tags).toContain('aerial'); expect(m.hover).toBeGreaterThanOrEqual(140); expect(m.weapon).toBe('tongue');
    expect(Object.values(UNIT_DEFS).filter((u) => u.hover > 0).map((u) => u.id)).toEqual(['manananggal']);
  });
  it('the Tikbalang towers over regular units and the Kapre over the Tikbalang', () => {
    expect(getDef('tikbalang').scale).toBeGreaterThan(1.3); expect(getDef('kapre').scale).toBeGreaterThan(getDef('tikbalang').scale);
  });
});
