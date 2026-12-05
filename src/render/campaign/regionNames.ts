import { hash01 } from '../../sim/core/hash';
import { hexToPixel, type Offset } from '../../sim/campaign/hex';
import { index, neighboursOf, type TerrainId, type World } from '../../sim/campaign/world';

/**
 * Map labels for the land's natural regions (director): every mountain range, forest, swamp, hill country, plain, river and lake big enough to
 * read gets a made-up name, generated from the world seed so the same world always has the same names (saves, reloads). Presentation only: it
 * reads the authoritative terrain and decides nothing.
 */
export type RegionKind = 'mountains' | 'forest' | 'swamp' | 'hills' | 'plains' | 'river' | 'lake';
export interface Region { kind: RegionKind; name: string; hexes: Offset[]; /** the region hex nearest its centre, where the label stands */ at: Offset }

/** Smallest region (in hexes) that gets a name. */
const MIN_SIZE: Record<RegionKind, number> = { mountains: 3, forest: 4, swamp: 3, hills: 3, plains: 6, river: 3, lake: 3 };
/** Syllables for made-up names that sound at home in the islands (not real place names). */
const START = ['Ba', 'Ka', 'La', 'Ma', 'Na', 'Pa', 'Ta', 'Sa', 'Ya', 'Lu', 'Bu', 'Gi', 'Di', 'Ri', 'Ha', 'Du', 'Si', 'Ti', 'Mu', 'Ag', 'Ka', 'Ba', 'Ma', 'Ta'];
const MID = ['la', 'ya', 'ka', 'ma', 'ta', 'ri', 'li', 'na', 'ba', 'gu', 'lo', 'mi', 'si', 'du', 'wa', 'ha'];
const END = ['ngan', 'yan', 'wan', 'lon', 'bay', 'tog', 'nin', 'sig', 'bok', 'lum', 'ding', 'had', 'gut', 'yaw', 'rib', 'ran', 'mon', 'kas', 'pay', 'nag'];
/** How a kind is named: `{}` is the made-up word. */
const PATTERNS: Record<RegionKind, string[]> = { // never "The ..." (director): every name starts with its own word or a plain noun
  mountains: ['Mount {}', '{} Peaks', '{} Range', '{} Crags'],
  forest: ['{} Forest', '{} Woods', '{} Wildwood', '{} Deepwood'],
  swamp: ['{} Marsh', '{} Mire', '{} Fen', '{} Bog'],
  hills: ['{} Hills', '{} Downs', '{} Heights', '{} Knolls'],
  plains: ['{} Plains', '{} Fields', '{} Grasslands', '{} Meadows'],
  river: ['{} River', 'River {}', '{} Stream', '{} Creek'],
  lake: ['Lake {}', '{} Lake', '{} Waters', '{} Lagoon'],
};

/** Generated words that are real (or rude) words are skipped, so every name stays made up and clean. */
const BLOCKED = new Set(['bayan', 'tiyan', 'bakas', 'lunas', 'bata', 'baboy', 'tanga', 'gago', 'ulol', 'bobo', 'puta', 'titi', 'burat', 'kantot', 'puke', 'pekpek', 'patay', 'sakit', 'dugo', 'bangkay', 'tamod', 'utin', 'kiki', 'bilat', 'pakyu', 'lintik', 'hayop', 'tarantado', 'tangina', 'sinungaling', 'malandi', 'manyak', 'kupal', 'tite', 'pokpok', 'tae', 'kalibugan', 'libog', 'bayag', 'suso', 'pwet', 'puwit', 'iyot']);
export const isBlockedWord = (w: string): boolean => BLOCKED.has(w.toLowerCase()) || [...BLOCKED].some((b) => b.length >= 4 && w.toLowerCase().includes(b));
/** A made-up word from the seed and a key: two or three syllables. */
export function madeUpWord(seed: number, key: string): string {
  const h = (k: string): number => hash01(`${seed}:name:${key}:${k}`), pick = <T,>(a: T[], k: string): T => a[Math.floor(h(k) * a.length) % a.length]!;
  return pick(START, 's') + (h('n') < 0.55 ? pick(MID, 'm') : '') + pick(END, 'e');
}

/** Water hexes with three or more water neighbours make a lake; a thinner run of water is a river. */
function waterKind(world: World, hexes: Offset[]): RegionKind {
  const wet = (o: Offset): boolean => world.terrain[index(world, o)] === 'river';
  const wide = hexes.filter((h) => neighboursOf(world, h).filter(wet).length >= 3).length;
  return wide >= Math.max(2, hexes.length * 0.4) ? 'lake' : 'river';
}

/** Every named region of the world, largest first, each name unique. */
export function regionsOf(world: World): Region[] {
  const seen = new Set<number>(), out: Region[] = [], used = new Set<string>();
  const kinds: Partial<Record<TerrainId, RegionKind>> = { mountains: 'mountains', forest: 'forest', swamp: 'swamp', hills: 'hills', plains: 'plains', river: 'river' };
  for (let i = 0; i < world.terrain.length; i++) {
    if (seen.has(i)) continue;
    const t = world.terrain[i] as TerrainId, base = kinds[t]; seen.add(i);
    if (!base) continue;
    const start = { col: i % world.cols, row: Math.floor(i / world.cols) }, hexes = [start], q = [start];
    while (q.length) for (const n of neighboursOf(world, q.shift()!)) { const j = index(world, n); if (!seen.has(j) && world.terrain[j] === t) { seen.add(j); hexes.push(n); q.push(n); } }
    const kind = base === 'river' ? waterKind(world, hexes) : base;
    if (hexes.length < MIN_SIZE[kind]) continue;
    const ps = hexes.map((h) => hexToPixel(h, 1)), mx = ps.reduce((a, p) => a + p.x, 0) / ps.length, my = ps.reduce((a, p) => a + p.y, 0) / ps.length;
    let best = 0; ps.forEach((p, k) => { if (Math.hypot(p.x - mx, p.y - my) < Math.hypot(ps[best]!.x - mx, ps[best]!.y - my)) best = k; });
    out.push({ kind, name: '', hexes, at: hexes[best]! });
  }
  out.sort((a, b) => b.hexes.length - a.hexes.length || index(world, a.at) - index(world, b.at));
  for (const r of out) {
    const key = `${r.kind}:${index(world, r.at)}`;
    for (let tries = 0; tries < 12; tries++) {
      const pat = PATTERNS[r.kind][Math.floor(hash01(`${world.seed}:pat:${key}:${tries}`) * PATTERNS[r.kind].length)]!;
      const word = madeUpWord(world.seed, `${key}:${tries}`), name = pat.replace('{}', word);
      if (!used.has(name) && !isBlockedWord(word)) { used.add(name); r.name = name; break; }
    }
  }
  return out.filter((r) => r.name);
}
