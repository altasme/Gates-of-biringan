import setupJson from '../../data/gameSetup.json';
import { FACTIONS } from '../battle/defs';

export type GameMode = 'conquer' | 'campaign';
export type Difficulty = 'easy' | 'normal' | 'hard';
/**
 * How a game is configured, for both modes (one turn engine serves both). The turn order is derived from the participating factions: the human
 * factions in the configured order, then the Aswang, always last. Nothing here is hardcoded in the turn engine.
 */
export interface GameSetup {
  mode: GameMode;
  /** Participating human factions, in turn order. */
  humanFactions: string[];
  playerFaction: string;
  /** Human factions the computer plays (no AI behaviour exists yet: their action phase is a safe no-op). */
  aiFactions: string[];
  /** The Aswang always participate and always act last. */
  aswang: string;
  difficulty: Difficulty;
  mapSize: string;
  /** humanFactions followed by the Aswang. */
  turnOrder: string[];
}

export const SETUP_RULES = setupJson as unknown as { modes: GameMode[]; difficulties: Difficulty[]; mapSizes: Record<string, { cols: number; rows: number }>; humanFactionPool: string[]; maxHumanFactions: number; aswang: string; defaults: { mode: GameMode; humanFactions: string[]; playerFaction: string; difficulty: Difficulty; mapSize: string }; visual: { bannerMs: number; transitionMs: number; nightOverlay: string; nightAlpha: number } };
export const ASWANG = SETUP_RULES.aswang;

export interface SetupOptions { mode?: GameMode; humanFactions?: string[]; playerFaction?: string; difficulty?: Difficulty; mapSize?: string; /** Campaign mode only: a predefined order (humans, then the Aswang last). */ turnOrder?: string[] }

/** Problems with a setup (empty = valid). */
export function validateGameSetup(s: GameSetup): string[] {
  const out: string[] = [];
  if (!SETUP_RULES.modes.includes(s.mode)) out.push(`unknown mode ${s.mode}`);
  if (!SETUP_RULES.difficulties.includes(s.difficulty)) out.push(`unknown difficulty ${s.difficulty}`);
  if (!SETUP_RULES.mapSizes[s.mapSize]) out.push(`unknown map size ${s.mapSize}`);
  if (s.humanFactions.length < 1 || s.humanFactions.length > SETUP_RULES.maxHumanFactions) out.push(`${s.humanFactions.length} human factions (1 to ${SETUP_RULES.maxHumanFactions})`);
  if (new Set(s.humanFactions).size !== s.humanFactions.length) out.push('a human faction is listed twice');
  for (const f of s.humanFactions) { if (f === ASWANG) out.push('the Aswang are not a human faction'); else if (!(f in FACTIONS)) out.push(`unknown faction ${f}`); else if (FACTIONS[f]!.side !== 'player') out.push(`${f} is not a human faction`); }
  if (!s.humanFactions.includes(s.playerFaction)) out.push('the player faction must participate');
  if (s.aswang !== ASWANG) out.push('the Aswang must participate');
  if (s.turnOrder.length !== s.humanFactions.length + 1 || s.turnOrder[s.turnOrder.length - 1] !== ASWANG || s.turnOrder.slice(0, -1).some((f, i) => f !== s.humanFactions[i])) out.push('the turn order must be the human factions in order, then the Aswang last');
  if (new Set(s.turnOrder).size !== s.turnOrder.length) out.push('a faction is in the turn queue twice');
  if (s.aiFactions.some((f) => !s.humanFactions.includes(f) || f === s.playerFaction) || s.aiFactions.length !== s.humanFactions.length - 1) out.push('AI factions must be exactly the other human factions');
  return out;
}

/** Build a setup from options (defaults from the data file). Returns the issues instead of throwing, so a setup screen can show them. */
export function buildGameSetup(opts: SetupOptions = {}): { ok: true; setup: GameSetup } | { ok: false; issues: string[] } {
  const d = SETUP_RULES.defaults, mode = opts.mode ?? d.mode;
  const humans = mode === 'campaign' && opts.turnOrder ? opts.turnOrder.filter((f) => f !== ASWANG) : opts.humanFactions ?? d.humanFactions;
  const setup: GameSetup = { mode, humanFactions: [...humans], playerFaction: opts.playerFaction ?? (opts.humanFactions ? opts.humanFactions[0]! : d.playerFaction), aiFactions: [], aswang: ASWANG, difficulty: opts.difficulty ?? d.difficulty, mapSize: opts.mapSize ?? d.mapSize, turnOrder: [...humans, ASWANG] };
  setup.aiFactions = setup.humanFactions.filter((f) => f !== setup.playerFaction);
  if (mode === 'campaign' && opts.turnOrder && (opts.turnOrder.indexOf(ASWANG) !== opts.turnOrder.length - 1 || opts.turnOrder.filter((f) => f === ASWANG).length !== 1)) return { ok: false, issues: ['the turn order must end with the Aswang, once'] };
  const issues = validateGameSetup(setup); return issues.length ? { ok: false, issues } : { ok: true, setup };
}
export const defaultGameSetup = (): GameSetup => { const r = buildGameSetup(); if (!r.ok) throw new Error(r.issues.join('; ')); return r.setup; };
