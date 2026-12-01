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
  num(data, 'battle.baseXPlayer', 0, 2400, out);
  num(data, 'battle.baseXEnemy', 0, 2400, out);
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
  if (!isRec(data) || !isRec(data.classes) || !isRec(data.units)) return ['units: needs "classes" and "units" objects'];
  for (const c of Object.values(data.classes)) {
    num(c, 'hp', 1, 5000, out); num(c, 'dmg', 0, 1000, out); num(c, 'atkPerSec', 0.1, 10, out); num(c, 'move', 0, 300, out);
    num(c, 'range', 1, 2400, out); num(c, 'armor', 0, 100, out); num(c, 'deploy', 0, 10, out, true); num(c, 'cleave', 1, 10, out, true);
    if (!isRec(c) || !Array.isArray(c.tags)) out.push('tags missing');
  }
  for (const [id, u] of Object.entries(data.units)) {
    if (!isRec(u)) { out.push(`unit ${id}: not an object`); continue; }
    if (u.side !== 'player' && u.side !== 'enemy') out.push(`unit ${id}: side must be player or enemy`);
    if (typeof u.name !== 'string' || !u.name) out.push(`unit ${id}: name missing`);
    if (u.class !== null && (typeof u.class !== 'string' || !(u.class in data.classes))) out.push(`unit ${id}: unknown class ${String(u.class)}`);
    if (u.class === null && !isRec(u.stats)) out.push(`unit ${id}: classless units need full stats`);
    if (typeof u.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(u.color)) out.push(`unit ${id}: color must be #rrggbb`);
    if (typeof u.scale !== 'number' || u.scale <= 0) out.push(`unit ${id}: scale must be > 0`);
  }
  return out;
}

export function validateScenarios(data: unknown, units: unknown): Issue[] {
  const out: Issue[] = [];
  if (!isRec(data)) return ['scenarios: must be an object'];
  const unitIds = isRec(units) && isRec(units.units) ? units.units : {};
  for (const [id, sc] of Object.entries(data)) {
    if (!isRec(sc) || !Array.isArray(sc.player) || !isRec(sc.enemy)) { out.push(`scenario ${id}: needs player[] and enemy{}`); continue; }
    let army = 0;
    for (const e of sc.player as unknown[]) {
      if (!isRec(e) || typeof e.unit !== 'string' || !(e.unit in unitIds)) { out.push(`scenario ${id}: unknown player unit ${isRec(e) ? String(e.unit) : '?'}`); continue; }
      if (!Number.isInteger(e.count) || (e.count as number) < 1) out.push(`scenario ${id}: bad count for ${e.unit}`);
      else army += e.count as number;
    }
    if (army < 1 || army > 24) out.push(`scenario ${id}: army size ${army} outside [1, 24]`);
    for (const [k, lo, hi] of [['brood', 0, 500], ['kapre', 0, 10], ['kapreWave', 1, 50], ['waveInterval', 1, 300], ['firstWaveAt', 0, 300], ['baseWaveSize', 1, 30]] as const)
      num(sc.enemy, k, lo, hi, out);
    if (typeof sc.enemy.night !== 'boolean') out.push(`scenario ${id}: enemy.night must be boolean`);
  }
  return out;
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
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
    issues.push(...validateScenarios(readJson(join(dir, 'scenarios.json')), units).map((i) => `scenarios.json ${i}`));
  } catch (e) { issues.push(`units/scenarios: ${(e as Error).message}`); }
  try { issues.push(...validateStrings(readJson(join(dir, 'strings', 'en.json'))).map((i) => `en.json ${i}`)); }
  catch (e) { issues.push(`strings/en.json: ${(e as Error).message}`); }
  return issues;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const issues = validateAll();
  if (issues.length) { console.error(issues.map((i) => `✗ ${i}`).join('\n')); process.exit(1); }
  console.log('✓ data valid');
}
