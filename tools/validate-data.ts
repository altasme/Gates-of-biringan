/** `npm run validate-data`: fails the build on missing fields, out-of-range values or bad strings (SPEC §6.4). */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

type Issue = string;
const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');

function num(obj: unknown, path: string, min: number, max: number, out: Issue[], integer = false): void {
  const v = path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
  if (typeof v !== 'number' || !Number.isFinite(v)) return void out.push(`${path}: missing or not a number`);
  if (v < min || v > max) out.push(`${path}: ${v} outside [${min}, ${max}]`);
  if (integer && !Number.isInteger(v)) out.push(`${path}: ${v} must be an integer`);
}

export function validateBalance(data: unknown): Issue[] {
  const out: Issue[] = [];
  num(data, 'army.maxSoldiers', 1, 100, out, true);
  num(data, 'battle.fieldWidth', 800, 10000, out);
  num(data, 'battle.fieldHeight', 200, 2000, out);
  num(data, 'battle.stepHz', 5, 60, out, true);
  num(data, 'battle.onFieldCap', 1, 100, out, true);
  num(data, 'battle.command.start', 0, 100, out);
  num(data, 'battle.command.regenPerSecs', 0.1, 60, out);
  num(data, 'battle.command.cap', 1, 100, out);
  num(data, 'battle.commanderCooldownSecs', 1, 600, out);
  num(data, 'battle.withdrawSafeRadius', 0, 2400, out);
  num(data, 'battle.autoresolveCapMinutes', 1, 60, out);
  num(data, 'render.fpsCap', 15, 120, out, true);
  num(data, 'field.width', 400, 10000, out);
  num(data, 'field.depth', 4, 200, out);
  num(data, 'field.meleeStandMin', 0.1, 1, out);
  num(data, 'field.meleeStandSpan', 0, 1, out);
  num(data, 'field.rangedStandFactor', 0.1, 1, out);
  num(data, 'battle.baseXPlayer', 0, 10000, out);
  num(data, 'battle.baseXEnemy', 0, 10000, out);
  num(data, 'battle.spacing', 1, 100, out);
  num(data, 'battle.damageVariance', 0, 0.5, out);
  num(data, 'battle.clearFieldWaveDelaySecs', 0, 60, out);
  num(data, 'battle.frenzy.max', 1, 1000, out);
  num(data, 'battle.frenzy.immuneAt', 1, 1000, out);
  num(data, 'battle.morale.rally', 0, 100, out);
  num(data, 'battle.morale.terrorRadius', 0, 2400, out);
  num(data, 'battle.knockbackLargeFactor', 0, 1, out);
  return out;
}

export function validateStrings(data: unknown): Issue[] {
  const out: Issue[] = [];
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return ['strings: must be an object'];
  for (const [k, v] of Object.entries(data)) if (typeof v !== 'string' || v.trim() === '') out.push(`strings.${k}: must be a non-empty string`);
  return out;
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

export function validateUnits(data: unknown): Issue[] {
  const out: Issue[] = [];
  if (!isRec(data) || !isRec(data.classes) || !isRec(data.units) || !isRec(data.factions)) return ['units: needs "classes", "factions" and "units" objects'];
  for (const c of Object.values(data.classes)) {
    num(c, 'hp', 1, 5000, out); num(c, 'dmg', 0, 1000, out); num(c, 'atkPerSec', 0.1, 10, out); num(c, 'move', 0, 300, out);
    num(c, 'range', 1, 2400, out); num(c, 'armor', 0, 100, out); num(c, 'deploy', 0, 10, out, true); num(c, 'cleave', 1, 10, out, true);
    if (!isRec(c) || !Array.isArray(c.tags)) out.push('tags missing');
    if (!isRec(c) || typeof c.label !== 'string' || !c.label) out.push('class label missing');
  }
  for (const [fid, f] of Object.entries(data.factions)) if (!isRec(f) || typeof f.name !== 'string' || (f.side !== 'player' && f.side !== 'enemy')) out.push(`faction ${fid}: needs a name and a side`);
  for (const [id, u] of Object.entries(data.units)) {
    if (!isRec(u)) { out.push(`unit ${id}: not an object`); continue; }
    if (typeof u.name !== 'string' || !u.name) out.push(`unit ${id}: name missing`);
    if (typeof u.faction !== 'string' || (!(u.faction in data.factions) && u.faction !== 'any')) out.push(`unit ${id}: unknown faction ${String(u.faction)}`);
    if (u.class !== null && (typeof u.class !== 'string' || !(u.class in data.classes))) out.push(`unit ${id}: unknown class ${String(u.class)}`);
    if (u.class === null && !isRec(u.stats)) out.push(`unit ${id}: classless units need full stats`);
    if (typeof u.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(u.color)) out.push(`unit ${id}: color must be #rrggbb`);
    if (typeof u.weapon !== 'string' || !u.weapon) out.push(`unit ${id}: weapon missing`);
    if (typeof u.scale !== 'number' || u.scale <= 0) out.push(`unit ${id}: scale must be > 0`);
    if (!Number.isInteger(u.troops) || (u.troops as number) < 1) out.push(`unit ${id}: troops must be an integer >= 1`);
    if (u.aoe !== undefined) { if (!isRec(u.aoe)) out.push(`unit ${id}: aoe must be an object`); else { num(u.aoe, 'radius', 1, 600, out); num(u.aoe, 'splash', 0, 1, out); } }
  }
  // Every faction has the five standard classes exactly once (the Special slot is intentionally not defined yet).
  for (const [fid, f] of Object.entries(data.factions)) {
    if (!isRec(f)) continue;
    const mine = Object.values(data.units).filter((u) => isRec(u) && u.faction === fid).map((u) => (isRec(u) ? u.class : undefined));
    for (const c of Object.keys(data.classes)) if (mine.filter((x) => x === c).length !== 1) out.push(`faction ${fid}: needs exactly one ${c} unit`);
  }
  return out;
}

export function validateFieldTest(data: unknown, units: unknown): Issue[] {
  const out: Issue[] = [];
  if (!isRec(data)) return ['fieldTest: must be an object'];
  const defs = isRec(units) && isRec(units.units) ? units.units : {};
  num(data, 'command.start', 0, 100, out); num(data, 'command.cap', 1, 100, out); num(data, 'command.regenPerSecs', 0, 600, out);
  if (isRec(data.command) && data.command.killRewardFactor !== undefined) num(data.command, 'killRewardFactor', 0, 10, out);
  const cmd = isRec(data.command) ? data.command : {};
  if (typeof cmd.start === 'number' && typeof cmd.cap === 'number' && cmd.start > cmd.cap) out.push('command.start exceeds command.cap');
  if (!Array.isArray(data.player)) out.push('player: must be an array');
  else for (const e of data.player as unknown[]) {
    if (!isRec(e) || typeof e.unit !== 'string' || !(e.unit in defs)) { out.push(`player: unknown unit ${isRec(e) ? String(e.unit) : '?'}`); continue; }
    const d = defs[e.unit];
    if (isRec(d) && d.faction === 'aswang') out.push(`player: unit ${e.unit} belongs to the Aswang`);
    if (!Number.isInteger(e.available) || (e.available as number) < 0) out.push(`player ${e.unit}: available must be an integer >= 0`);
  }
  // The Aswang's army: the battlefield starts empty, they come out in waves.
  for (const [k, lo, hi] of [['waveInterval', 5, 300], ['waveIntervalJitter', 0, 100], ['firstWaveAt', 0, 300], ['baseWaveSize', 1, 30], ['waveJitter', 0, 30]] as const) num(data, `enemy.${k}`, lo, hi, out);
  const en = isRec(data.enemy) ? data.enemy : {};
  if (typeof en.night !== 'boolean') out.push('enemy.night must be boolean');
  if (typeof en.waveInterval === 'number' && typeof en.waveIntervalJitter === 'number' && en.waveIntervalJitter >= en.waveInterval) out.push('enemy.waveIntervalJitter must be smaller than waveInterval');
  const pool = Array.isArray(en.pool) ? (en.pool as unknown[]) : [];
  if (!pool.length) out.push('enemy.pool: needs at least one unit');
  for (const e of pool) {
    if (!isRec(e) || typeof e.unit !== 'string' || !(e.unit in defs)) { out.push(`enemy.pool: unknown unit ${isRec(e) ? String(e.unit) : '?'}`); continue; }
    if (isRec(defs[e.unit]) && (defs[e.unit] as Rec).faction !== 'aswang') out.push(`enemy.pool: unit ${e.unit} is not an Aswang unit`);
    if (!Number.isInteger(e.regiments) || (e.regiments as number) < 1) out.push(`enemy.pool ${e.unit}: regiments must be an integer >= 1`);
  }
  return out;
}

const CLASSES = ['infantry', 'archer', 'spearman', 'heavy', 'support'];

/** The matchup table must be complete, valid and consistent: A strong against B exactly when B is weak against A. */
export function validateMatchups(data: unknown): Issue[] {
  const out: Issue[] = [];
  if (!isRec(data) || !isRec(data.relations)) return ['matchups: needs a "relations" object'];
  const rel = data.relations;
  for (const c of CLASSES) {
    const r = rel[c];
    if (!isRec(r) || !Array.isArray(r.strong) || !Array.isArray(r.weak)) { out.push(`matchups ${c}: needs strong[] and weak[]`); continue; }
    for (const t of [...(r.strong as unknown[]), ...(r.weak as unknown[])]) if (!CLASSES.includes(t as string) || t === c) out.push(`matchups ${c}: invalid target ${String(t)}`);
    for (const t of r.strong as string[]) { const back = rel[t]; if (isRec(back) && Array.isArray(back.weak) && !back.weak.includes(c)) out.push(`matchups: ${c} is strong against ${t}, but ${t} is not weak against ${c}`); }
    for (const t of r.weak as string[]) { const back = rel[t]; if (isRec(back) && Array.isArray(back.strong) && !back.strong.includes(c)) out.push(`matchups: ${c} is weak against ${t}, but ${t} is not strong against ${c}`); }
  }
  for (const key of ['multipliers', 'proposed'] as const) { num(data, `${key}.strong`, 0.5, 3, out); num(data, `${key}.weak`, 0.1, 1.5, out); }
  return out;
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}


export const APPROVED_BUILDINGS = ['barracks', 'archery_range', 'armory', 'training_grounds', 'warrior_academy', 'iron_mine', 'marketplace', 'granary', 'housing', 'warehouse', 'treasury', 'transport_hub', 'administrative_hall', 'palisade', 'fortifications', 'watchtower', 'garrison'];
/** Settlement catalog: all approved settlement buildings (Farm, Lumber Mill and Gold Mine are tile improvements, see validateImprovements) present; every level approved (with source) or flagged placeholder; mappings carry a source. */
export function validateSettlementData(buildings: unknown, settlements: unknown): Issue[] {
  const out: Issue[] = [];
  const list = (Array.isArray(buildings) ? buildings : (buildings as { buildings?: unknown[] })?.buildings ?? []) as { id: string; levels: { approved?: string; placeholder?: boolean; mapping?: boolean; source?: string }[] }[];
  const ids = list.map((b) => b.id);
  const fx = (list as unknown as { id: string; faction?: string }[]).filter((b) => b.faction !== undefined), sharedIds = ids.filter((id) => !fx.some((b) => b.id === id));
  for (const id of APPROVED_BUILDINGS) if (!ids.includes(id)) out.push(`missing approved building ${id}`);
  for (const id of sharedIds) if (!APPROVED_BUILDINGS.includes(id)) out.push(`unapproved building ${id}`);
  for (const b of list as unknown as { id: string; faction?: string; names?: Record<string, string>; minTier?: string; branchLevel?: number; branches?: { id: string; factions: string[]; effects: { status: string }[] }[]; levels: { effects: { status: string }[]; placeholder?: boolean }[] }[]) {
    const HUMANS = ['tagalog', 'pintado', 'moro', 'cordillera'];
    if (b.faction !== undefined) { if (!HUMANS.includes(b.faction)) out.push(`${b.id} belongs to unknown faction ${b.faction}`); b.levels.forEach((l, i) => { if (l.effects.some((e) => e.status !== 'pending')) out.push(`${b.id} level ${i + 1}: a new faction building may only have PENDING effects`); if (!l.placeholder) out.push(`${b.id} level ${i + 1}: new values must be flagged placeholder`); }); }
    for (const f of Object.keys(b.names ?? {})) if (!HUMANS.includes(f)) out.push(`${b.id} has a name for unknown faction ${f}`);
    if (b.branches) { if (b.branches.length < 2) out.push(`${b.id} needs at least two branches (they are mutually exclusive)`); if (new Set(b.branches.map((x) => x.id)).size !== b.branches.length) out.push(`${b.id} has duplicate branch ids`); if ((b.branchLevel ?? 2) < 1 || (b.branchLevel ?? 2) > b.levels.length) out.push(`${b.id} branchLevel is out of range`); for (const x of b.branches) { if (x.effects.some((e) => e.status !== 'pending')) out.push(`${b.id} branch ${x.id}: branch effects must be PENDING until a mechanic exists`); for (const f of x.factions) if (!HUMANS.includes(f)) out.push(`${b.id} branch ${x.id} names unknown faction ${f}`); } }
  }
  if (new Set(ids).size !== ids.length) out.push('duplicate building id');
  const lim = ((buildings as { limits?: Record<string, unknown> }).limits ?? {}) as Record<string, unknown>; for (const k of Object.keys(lim)) if (!k.startsWith('_') && !ids.includes(k)) out.push(`limit for unknown building ${k}`);
  for (const b of list) b.levels.forEach((l, i) => {
    if (!l.approved && !l.placeholder) out.push(`${b.id} level ${i + 1} is neither approved nor flagged placeholder`);
    if (l.mapping && !l.source) out.push(`${b.id} level ${i + 1} is a mapping without a source`);
  });
  for (const b of list as { id: string; levels: { effects: { type: string; capacities?: Record<string, number> }[] }[] }[]) if (b.id === 'treasury') b.levels.forEach((l, i) => { const c = l.effects.find((e) => e.type === 'treasuryCapacity')?.capacities; for (const r of ['gold', 'food', 'lumber', 'iron']) if (typeof c?.[r] !== 'number' || c[r]! < 0) out.push(`treasury level ${i + 1} needs its own capacity for ${r}`); });
  const s = settlements as { tiers?: { id: string; placeholder?: boolean; approvedSlots?: string; slotsMapping?: boolean }[]; cancelRefundFraction?: { unapprovedBalancePlaceholder?: boolean }; demolishRefundFraction?: { unapprovedBalancePlaceholder?: boolean } };
  for (const t of (s.tiers ?? []) as { id: string; buildingSlots?: number; constructionCapacity?: number }[]) { if (!Number.isInteger(t.buildingSlots) || t.buildingSlots! < 1) out.push(`tier ${t.id} needs integer buildingSlots`); if (!Number.isInteger(t.constructionCapacity) || t.constructionCapacity! < 1) out.push(`tier ${t.id} needs integer constructionCapacity`); }
  for (const t of s.tiers ?? []) if (!t.placeholder && !t.approvedSlots) out.push(`tier ${t.id} is neither approved nor flagged placeholder`);
  const pi = (settlements as { passiveIncome?: { gold?: Record<string, unknown>; lumber?: unknown } }).passiveIncome;
  if (!pi) out.push('passiveIncome block is missing');
  else {
    for (const t of s.tiers ?? []) { const g = pi.gold?.[t.id]; if (!Number.isInteger(g) || (g as number) < 0) out.push(`passiveIncome.gold needs a non-negative integer for tier ${t.id}`); }
    if (!Number.isInteger(pi.lumber) || (pi.lumber as number) < 0) out.push('passiveIncome.lumber must be a non-negative integer');
  }
  if (!s.cancelRefundFraction?.unapprovedBalancePlaceholder || !s.demolishRefundFraction?.unapprovedBalancePlaceholder) out.push('refund values must be flagged unapproved placeholders');
  return out;
}

/** Settlement art data: every faction and every tier has a look, with a banner emblem (the non-colour ownership marker); emblems and styles differ per faction. */
export function validateSettlementArt(art: unknown, factions: string[]): Issue[] {
  const out: Issue[] = [], a = art as { factions?: Record<string, { emblem?: string; style?: string; banner?: string }>; tiers?: Record<string, { houses?: number }> };
  for (const f of factions) if (!a.factions?.[f]?.emblem) out.push(`faction ${f} has no settlement emblem`);
  const emblems = factions.map((f) => a.factions?.[f]?.emblem), styles = factions.map((f) => a.factions?.[f]?.style);
  if (new Set(emblems).size !== emblems.length) out.push('settlement emblems must differ per faction');
  if (new Set(styles).size !== styles.length) out.push('settlement styles must differ per faction');
  for (const tier of ['smallVillage', 'largeVillage', 'town', 'city', 'capitol']) if (!a.tiers?.[tier]) out.push(`tier ${tier} has no settlement look`);
  return out;
}

/** Game setup data: modes, difficulties, and that every registered map size is one the generator and renderer really support (none may be listed otherwise). */
export function validateGameSetupData(setup: unknown, factions: string[], map: { cols: number; rows: number }): Issue[] {
  const out: Issue[] = [], s = setup as { modes?: string[]; difficulties?: string[]; mapSizes?: Record<string, { cols: number; rows: number }>; aswang?: string; defaults?: { difficulty?: string; mapSize?: string; mode?: string } };
  if (!s.modes?.includes('conquer') || !s.modes?.includes('campaign')) out.push('modes must include conquer and campaign');
  if (!s.difficulties?.length) out.push('no difficulties'); if (!s.difficulties?.includes(s.defaults?.difficulty ?? '')) out.push('default difficulty is not registered');
  if (!s.aswang || !factions.includes(s.aswang)) out.push('the Aswang faction is not in the registry');
  const sizes = Object.entries(s.mapSizes ?? {}); if (!sizes.length) out.push('no map size');
  for (const [id, d] of sizes) if (d.cols !== map.cols || d.rows !== map.rows) out.push(`map size ${id} (${d.cols} x ${d.rows}) is not supported by the generator and renderer`);
  if (!(s.defaults?.mapSize && s.mapSizes?.[s.defaults.mapSize])) out.push('default map size is not registered');
  return out;
}

export function validateAll(dir = root): Issue[] {
  const issues: Issue[] = [];
  const walk = (d: string): void => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name.endsWith('.json')) {
        try { readJson(p); } catch (e) { issues.push(`${p}: invalid JSON (${(e as Error).message})`); }
      }
    }
  };
  walk(dir);
  try { issues.push(...validateBalance(readJson(join(dir, 'balance.json'))).map((i) => `balance.json ${i}`)); }
  catch (e) { issues.push(`balance.json: ${(e as Error).message}`); }
  try {
    const units = readJson(join(dir, 'units.json'));
    issues.push(...validateUnits(units).map((i) => `units.json ${i}`));
  } catch (e) { issues.push(`units: ${(e as Error).message}`); }
  try {
    const units = readJson(join(dir, 'units.json'));
    issues.push(...validateFieldTest(readJson(join(dir, 'fieldTest.json')), units).map((i) => `fieldTest.json ${i}`));
    issues.push(...validateMatchups(readJson(join(dir, 'matchups.json'))).map((i) => `matchups.json ${i}`));
  } catch (e) { issues.push(`fieldTest/matchups: ${(e as Error).message}`); }
  try { issues.push(...validateStrings(readJson(join(dir, 'strings', 'en.json'))).map((i) => `en.json ${i}`)); }
  catch (e) { issues.push(`strings/en.json: ${(e as Error).message}`); }
  try { issues.push(...validateSettlementData(readJson(join(dir, 'buildings.json')), readJson(join(dir, 'settlements.json'))).map((i) => `settlements ${i}`)); }
  catch (e) { issues.push(`settlements: ${(e as Error).message}`); }
  try { issues.push(...validateImprovements(readJson(join(dir, 'improvements.json')), readJson(join(dir, 'territory.json')), Object.keys((readJson(join(dir, 'map.json')) as { terrains: object }).terrains)).map((i) => `improvements ${i}`)); }
  catch (e) { issues.push(`improvements: ${(e as Error).message}`); }
  try { issues.push(...validateAiBehaviour(readJson(join(dir, 'aiBehaviour.json'))).map((i) => `aiBehaviour ${i}`)); }
  catch (e) { issues.push(`aiBehaviour: ${(e as Error).message}`); }
  try { issues.push(...validateSettlementArt(readJson(join(dir, 'settlementArt.json')), Object.keys((readJson(join(dir, 'units.json')) as { factions: object }).factions)).map((i) => `settlementArt ${i}`)); }
  catch (e) { issues.push(`settlementArt: ${(e as Error).message}`); }
  try { const m = readJson(join(dir, 'map.json')) as { cols: number; rows: number }; issues.push(...validateGameSetupData(readJson(join(dir, 'gameSetup.json')), Object.keys((readJson(join(dir, 'units.json')) as { factions: object }).factions), m).map((i) => `gameSetup ${i}`)); }
  catch (e) { issues.push(`gameSetup: ${(e as Error).message}`); }
  return issues;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const issues = validateAll();
  if (issues.length) { console.error(issues.map((i) => `✗ ${i}`).join('\n')); process.exit(1); }
  console.log('✓ data valid');
}

/** Tile improvements and territory: matching terrain/resource, levels flagged approved or placeholder, one ring count per tier (rings never shrink), no Iron rule invented. Agriculture is faction-specific (BV-77): exactly one prerequisite-eligible agricultural improvement per human faction, none for the Aswang. */
export function validateImprovements(imps: unknown, territory: unknown, terrains: string[]): Issue[] {
  type Imp = { id: string; faction?: string; terrains?: string[]; extraEligible?: string; asset?: string; agricultural?: boolean; prerequisiteEligible?: boolean; resource: string; levels: { cost?: unknown; turns?: number; produce?: number; approved?: string; placeholder?: boolean }[] };
  const out: Issue[] = [], list = ((imps as { improvements?: unknown[] })?.improvements ?? []) as Imp[];
  const want: Record<string, [string, string, string]> = { rice_paddies: ['tagalog', 'food', 'plains'], island_gardens: ['pintado', 'food', 'plains'], irrigated_fields: ['moro', 'food', 'plains'], rice_terraces: ['cordillera', 'food', 'hills'], root_gardens: ['cordillera', 'food', 'plains'], iron_diggings: ['*', 'iron', 'hills'], lumber_yard: ['*', 'lumber', 'forest'], gold_mine: ['*', 'gold', 'mountains'] };
  for (const id of Object.keys(want)) if (!list.some((i) => i.id === id)) out.push(`missing improvement ${id}`);
  const seen = new Set<string>();
  for (const i of list) {
    if (seen.has(i.id)) out.push(`duplicate improvement ${i.id}`); seen.add(i.id);
    const w = want[i.id]; if (!w) { out.push(`unapproved improvement ${i.id}`); continue; }
    if (i.faction !== w[0] || i.resource !== w[1]) out.push(`${i.id}: must be faction ${w[0]} -> ${w[1]}`);
    if (!i.terrains?.length || !i.terrains.includes(w[2]) || i.terrains.some((t) => !terrains.includes(t))) out.push(`${i.id}: needs valid eligible terrain including ${w[2]}`);
    if (i.terrains?.includes('river')) out.push(`${i.id}: a river hex is never buildable`);
    if (!i.asset) out.push(`${i.id}: needs a visual asset reference`);
    if (i.agricultural && !i.prerequisiteEligible) out.push(`${i.id}: an agricultural improvement must be prerequisite-eligible`);
    if (!i.levels?.length) out.push(`${i.id}: needs levels`);
    (i.levels ?? []).forEach((l, n) => { if (!l.approved && !l.placeholder) out.push(`${i.id} level ${n + 1} is neither approved nor flagged placeholder`); if (!Number.isInteger(l.turns) || (l.produce ?? -1) < 0) out.push(`${i.id} level ${n + 1}: needs turns and produce`); });
  }
  const agri = list.filter((i) => i.agricultural); const factions = agri.map((i) => i.faction).sort().join();
  if ([...new Set(agri.map((i) => i.faction))].sort().join() !== 'cordillera,moro,pintado,tagalog' || agri.length !== 5 || agri.filter((i) => i.faction === 'cordillera').length !== 2) out.push(`agriculture must be one improvement per human faction, two for the Highland Clans (Rice Terraces and Root Gardens); found ${factions}; the Aswang have none`);
  const rings = (territory as { ringsByTier?: Record<string, number> })?.ringsByTier ?? {}; let prev = 0;
  for (const tier of ['smallVillage', 'largeVillage', 'town', 'city', 'capitol']) { const r = rings[tier]; if (!Number.isInteger(r) || r! < 1) { out.push(`territory: tier ${tier} needs integer rings >= 1`); continue; } if (r! < prev) out.push(`territory: rings shrink at ${tier}`); prev = r!; }
  const APPROVED_RINGS: Record<string, number> = { smallVillage: 1, largeVillage: 2, town: 3, city: 4, capitol: 5 };
  for (const [tier, n] of Object.entries(APPROVED_RINGS)) if (rings[tier] !== n) out.push(`territory: ${tier} must be ${n} rings (approved), found ${rings[tier]}`);
  if (!(territory as { approved?: boolean })?.approved) out.push('territory rings are approved (design decisions) and must be flagged approved');
  return out;
}

/** AI behaviour: every difficulty has the same switches, all flagged as unapproved placeholders, and a harder difficulty never judges fights less than an easier one. */
export function validateAiBehaviour(data: unknown): Issue[] {
  const out: Issue[] = [], d = data as { placeholder?: boolean; weakArmyFraction?: number; attackMargin?: number; difficulty?: Record<string, { attackMinStrengthRatio?: number; defendSettlements?: boolean; retreatWhenOutmatched?: boolean; recruitPerSettlementPerTurn?: number; planning?: boolean; reinforceAllies?: boolean; developSettlements?: boolean; targetSelection?: string }> };
  if (!d?.placeholder) out.push('aiBehaviour must stay flagged placeholder until approved');
  let prev = -1; for (const k of ['easy', 'normal', 'hard']) { const x = d?.difficulty?.[k]; if (!x) { out.push(`aiBehaviour: missing ${k}`); continue; }
    if (typeof x.attackMinStrengthRatio !== 'number' || x.attackMinStrengthRatio < prev) out.push(`aiBehaviour ${k}: attackMinStrengthRatio must be a number not below the easier difficulty`); prev = x.attackMinStrengthRatio ?? prev;
    if (typeof x.defendSettlements !== 'boolean' || typeof x.retreatWhenOutmatched !== 'boolean' || !Number.isInteger(x.recruitPerSettlementPerTurn)) out.push(`aiBehaviour ${k}: incomplete`);
    if (typeof x.planning !== 'boolean' || typeof x.reinforceAllies !== 'boolean' || typeof x.developSettlements !== 'boolean' || !['nearest', 'weakest'].includes(x.targetSelection ?? '')) out.push(`aiBehaviour ${k}: strategy switches incomplete`); }
  type Sp = { urgentRadius?: number; reserveRadius?: number; assessStrength?: boolean; allocateAcrossSettlements?: boolean; reserveForRecruitment?: boolean };
  const spend = (d as unknown as { spending?: { priorities?: string[]; minimumSquadsPerSettlement?: number; urgentMaxSquadsPerSettlement?: number; additionalTargetSquadsPerSettlement?: number } })?.spending;
  const PRI = ['urgentDefence', 'minimumRecruitment', 'essentialDevelopment', 'additionalRecruitment', 'lowerDevelopment'];
  if (!spend?.priorities || [...spend.priorities].sort().join() !== [...PRI].sort().join()) out.push('aiBehaviour: spending.priorities must list each of the five priorities exactly once');
  for (const k of ['minimumSquadsPerSettlement', 'urgentMaxSquadsPerSettlement', 'additionalTargetSquadsPerSettlement'] as const) if (!Number.isInteger(spend?.[k]) || (spend?.[k] ?? -1) < 0) out.push(`aiBehaviour: spending.${k} must be a non-negative integer`);
  const sp = (k: string): Sp | undefined => (d?.difficulty?.[k] as unknown as { spending?: Sp } | undefined)?.spending; let pr: Sp | undefined;
  for (const k of ['easy', 'normal', 'hard']) { const x = sp(k); if (!x || !Number.isInteger(x.urgentRadius) || !Number.isInteger(x.reserveRadius) || x.reserveRadius! < x.urgentRadius! || typeof x.assessStrength !== 'boolean' || typeof x.allocateAcrossSettlements !== 'boolean' || typeof x.reserveForRecruitment !== 'boolean') { out.push(`aiBehaviour ${k}: spending profile incomplete`); continue; }
    if (pr && (x.urgentRadius! < pr.urgentRadius! || x.reserveRadius! < pr.reserveRadius! || (pr.assessStrength && !x.assessStrength) || (pr.allocateAcrossSettlements && !x.allocateAcrossSettlements) || (pr.reserveForRecruitment && !x.reserveForRecruitment))) out.push(`aiBehaviour ${k}: spending quality must not be below the easier difficulty`); pr = x; }
  for (const k of ['weakArmyFraction', 'attackMargin'] as const) if (typeof d?.[k] !== 'number' || d[k]! <= 0) out.push(`aiBehaviour: ${k} must be a positive number`);
  return out;
}
