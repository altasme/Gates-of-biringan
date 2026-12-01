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
  return out;
}

export function validateStrings(data: unknown): Issue[] {
  const out: Issue[] = [];
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return ['strings: must be an object'];
  for (const [k, v] of Object.entries(data)) if (typeof v !== 'string' || v.trim() === '') out.push(`strings.${k}: must be a non-empty string`);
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
  try { issues.push(...validateStrings(readJson(join(dir, 'strings', 'en.json'))).map((i) => `en.json ${i}`)); }
  catch (e) { issues.push(`strings/en.json: ${(e as Error).message}`); }
  return issues;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const issues = validateAll();
  if (issues.length) { console.error(issues.map((i) => `✗ ${i}`).join('\n')); process.exit(1); }
  console.log('✓ data valid');
}
