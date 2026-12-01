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

export function validateFieldTest(data: unknown, regiments: unknown): Issue[] {
  const out: Issue[] = [];
  if (!isRec(data)) return ['fieldTest: must be an object'];
  const defs = isRec(regiments) && isRec(regiments.regiments) ? regiments.regiments : {};
  num(data, 'fieldLimit', 1, 500, out, true);
  num(data, 'command.start', 0, 100, out); num(data, 'command.cap', 1, 100, out); num(data, 'command.regenPerSecs', 0, 600, out);
  const cmd = isRec(data.command) ? data.command : {};
  if (typeof cmd.start === 'number' && typeof cmd.cap === 'number' && cmd.start > cmd.cap) out.push('command.start exceeds command.cap');
  const list = data.player;
  if (!Array.isArray(list)) out.push('player: must be an array');
  else for (const e of list as unknown[]) {
    if (!isRec(e) || typeof e.unit !== 'string' || !(e.unit in defs)) { out.push(`player: unknown regiment ${isRec(e) ? String(e.unit) : '?'}`); continue; }
    const d = defs[e.unit];
    if (isRec(d) && d.side !== 'player') out.push(`player: regiment ${e.unit} belongs to the ${String(d.side)} side`);
    if (!Number.isInteger(e.available) || (e.available as number) < 0) out.push(`player ${e.unit}: available must be an integer >= 0`);
  }
  // The Aswang's Brood: the battlefield starts empty, they come out in waves.
  for (const [k, lo, hi] of [['brood', 0, 500], ['kapre', 0, 10], ['kapreWave', 1, 50], ['waveInterval', 1, 300], ['firstWaveAt', 0, 300], ['baseWaveSize', 1, 30]] as const) num(data, `enemy.${k}`, lo, hi, out);
  if (!isRec(data.enemy) || typeof data.enemy.night !== 'boolean') out.push('enemy.night must be boolean');
  return out;
}

export function validateRegiments(data: unknown): Issue[] {
  const out: Issue[] = [];
  if (!isRec(data) || !isRec(data.regiments)) return ['regiments: needs a "regiments" object'];
  for (const [id, r] of Object.entries(data.regiments)) {
    if (!isRec(r)) { out.push(`regiment ${id}: not an object`); continue; }
    if (r.side !== 'player' && r.side !== 'enemy') out.push(`regiment ${id}: side must be player or enemy`);
    for (const k of ['name', 'archetype', 'faction', 'weapon'] as const) if (typeof r[k] !== 'string' || !r[k]) out.push(`regiment ${id}: ${k} missing`);
    if (typeof r.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(r.color)) out.push(`regiment ${id}: color must be #rrggbb`);
    num(r, 'soldiers', 1, 60, out, true); num(r, 'commandCost', 0, 10, out, true);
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
  } catch (e) { issues.push(`units: ${(e as Error).message}`); }
  try {
    const regs = readJson(join(dir, 'regiments.json'));
    issues.push(...validateRegiments(regs).map((i) => `regiments.json ${i}`));
    issues.push(...validateFieldTest(readJson(join(dir, 'fieldTest.json')), regs).map((i) => `fieldTest.json ${i}`));
  } catch (e) { issues.push(`regiments/fieldTest: ${(e as Error).message}`); }
  try { issues.push(...validateStrings(readJson(join(dir, 'strings', 'en.json'))).map((i) => `en.json ${i}`)); }
  catch (e) { issues.push(`strings/en.json: ${(e as Error).message}`); }
  return issues;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const issues = validateAll();
  if (issues.length) { console.error(issues.map((i) => `✗ ${i}`).join('\n')); process.exit(1); }
  console.log('✓ data valid');
}
