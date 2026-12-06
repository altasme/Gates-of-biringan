import { refreshMovement } from './armies';
import { ASWANG, aiConfigFor, rulesFor, type AiConfig } from './gameSetup';
import { updateEliminations } from './elimination';
import { concludeGame } from './gameOver';
import { campaignAi, campaignAiActive } from './ai';
import { processFactionEconomy } from './turns';
import { processDiplomacyRound } from './diplomacyTurn';
import { closeCycle, noteSightings, openCycle } from './turnReport/recorder';
import type { OverworldState } from './state';

/**
 * The one faction turn engine (Conquer and Campaign modes share it). Pure and deterministic.
 * A faction's turn: start, movement refresh (that faction's armies only), economy (that faction's settlements only), action phase
 * (the player acts; an AI faction runs its action, a safe no-op until AI exists), end, then the next faction. The queue is the setup's turn
 * order: human factions, the Aswang last; after the Aswang a new round begins with the first human faction.
 * Day and night are a visual state: it is night exactly during the Aswang turn. No gameplay effect depends on it.
 */
export interface TurnState {
  /** Position in the setup's turn order of the faction whose turn it is. */
  index: number;
  /** 'pending': the faction is up but its turn has not started yet (also what a save made between two turns restores); 'action': started, waiting for its actions. */
  phase: 'pending' | 'action';
  /** Visual state, true during the Aswang turn. Saved so a reload restores it; it always agrees with the active faction. */
  night: boolean;
  /** The round in which each faction's economy was last processed (a faction is processed once per round). */
  economyRound: Record<string, number>;
  /** The round in which each AI faction last took its action phase (it acts once per round, even after a reload). */
  aiRound?: Record<string, number>;
}

export type TurnEventType = 'roundStart' | 'turnStart' | 'aiAction' | 'aiFailed' | 'turnEnd' | 'roundEnd';
export interface TurnEvent { type: TurnEventType; faction: string; round: number; night: boolean; message?: string }
export interface TurnHooks {
  onRoundStart?: (state: OverworldState) => void; onRoundEnd?: (state: OverworldState) => void;
  onFactionTurnStart?: (state: OverworldState, faction: string) => void; onMovementRefresh?: (state: OverworldState, faction: string) => void;
  onEconomyProcessing?: (state: OverworldState, faction: string) => void; onFactionActionPhase?: (state: OverworldState, faction: string) => void;
  onFactionTurnEnd?: (state: OverworldState, faction: string) => void;
}
/** AI action phases by faction. No faction has behaviour yet, so every AI turn is the explicit no-op below; future AI registers here. */
export const AI_PHASES: Record<string, (state: OverworldState, faction: string, config: AiConfig) => void> = {};

export const turnOrder = (state: OverworldState): string[] => state.setup.turnOrder;
export const activeFaction = (state: OverworldState): string => state.setup.turnOrder[state.turnState.index]!;
export const isPlayerTurn = (state: OverworldState): boolean => !state.finalResult && activeFaction(state) === state.setup.playerFaction && state.turnState.phase === 'action'; // after the game is over nobody can act
export const isNight = (state: OverworldState): boolean => state.turnState.night;
const ev = (state: OverworldState, type: TurnEventType, faction: string, message?: string): TurnEvent => ({ type, faction, round: state.turn, night: state.turnState.night, ...(message ? { message } : {}) });

/** Start the active faction's turn once: movement refresh, then economy, each guarded so reloading or calling twice repeats nothing. */
export function beginFactionTurn(state: OverworldState, hooks: TurnHooks = {}, events: TurnEvent[] = []): TurnEvent[] {
  const t = state.turnState; if (t.phase !== 'pending') return events;
  const f = activeFaction(state);
  t.night = f === ASWANG; // the Aswang turn is night; every human turn is day
  if (t.index === 0) events.push(ev(state, 'roundStart', f));
  hooks.onFactionTurnStart?.(state, f);
  processDiplomacyRound(state); // once per round: treaty expiry and border incidents, before anything uses the war state
  refreshMovement(state, f); hooks.onMovementRefresh?.(state, f);
  processFactionEconomy(state, f); hooks.onEconomyProcessing?.(state, f);
  t.phase = 'action'; events.push(ev(state, 'turnStart', f));
  if (f === state.setup.playerFaction) { noteSightings(state); closeCycle(state); openCycle(state); } // the player's turn is ready: the finished cycle becomes the report, a new one starts
  return events;
}

/** The active faction's action phase for an AI faction: its registered behaviour, or a no-op. A failure is recorded and never blocks the engine. */
export function runAiAction(state: OverworldState, hooks: TurnHooks = {}, events: TurnEvent[] = []): TurnEvent[] {
  const f = activeFaction(state);
  if (state.turnState.aiRound?.[f] === state.turn) { events.push(ev(state, 'aiAction', f, 'already acted this round')); return events; } // never twice in one turn
  if (state.pendingBattle) return events; // a battle the player must fight is waiting
  try { const ai = AI_PHASES[f] ?? (campaignAiActive(state) ? campaignAi : undefined); if (ai) ai(state, f, aiConfigFor(state.setup, f)); /* the selected difficulty reaches an AI only through this config */ hooks.onFactionActionPhase?.(state, f); if (state.pendingBattle) return events; (state.turnState.aiRound ??= {})[f] = state.turn; events.push(ev(state, 'aiAction', f, ai ? undefined : `no AI for this mode: no action`)); }
  catch (e) { (state.turnState.aiRound ??= {})[f] = state.turn; events.push(ev(state, 'aiFailed', f, e instanceof Error ? e.message : String(e))); }
  return events;
}

/** Finish the active faction's turn and move to the next; after the last faction the round ends and the next begins. The next turn is left 'pending'. */
export function endFactionTurn(state: OverworldState, hooks: TurnHooks = {}, events: TurnEvent[] = []): TurnEvent[] {
  const t = state.turnState, f = activeFaction(state); if (t.phase !== 'action') return events; // a turn that has not started cannot end (no skipped or duplicate turns)
  hooks.onFactionTurnEnd?.(state, f); events.push(ev(state, 'turnEnd', f));
  noteSightings(state); // hostile armies the player can see now that it was not told about
  if (rulesFor(state.setup).elimination) { updateEliminations(state); concludeGame(state); } // after the turn's ownership and army changes: eliminations, then Conquest victory, then the player's final result (once)
  if (t.index + 1 >= state.setup.turnOrder.length) {
    hooks.onRoundEnd?.(state); events.push(ev(state, 'roundEnd', f));
    state.turn += 1; t.index = 0; hooks.onRoundStart?.(state);
  } else t.index += 1;
  t.phase = 'pending'; t.night = activeFaction(state) === ASWANG; // an Aswang turn starts at night; going back to a human faction restores day
  return events;
}

/** Run turns until it is the player's turn (begins pending turns, lets AI factions act and end). Used at game start, after the player ends a turn and after a load. */
export function runUntilPlayer(state: OverworldState, hooks: TurnHooks = {}, events: TurnEvent[] = []): TurnEvent[] {
  const guard = state.setup.turnOrder.length * 3 + 3;
  for (let i = 0; i < guard; i++) {
    beginFactionTurn(state, hooks, events);
    if (activeFaction(state) === state.setup.playerFaction) return events;
    runAiAction(state, hooks, events); if (state.pendingBattle) return events; /* the turn resumes once the player's defence is fought and written back */ endFactionTurn(state, hooks, events);
  }
  throw new Error('turn engine did not reach the player turn'); // cannot happen with a valid setup; fails loudly rather than hanging
}

/** The player ends their turn. Refused (nothing changes) when it is not the player's turn. */
export function endPlayerTurn(state: OverworldState, hooks: TurnHooks = {}): TurnEvent[] {
  if (!isPlayerTurn(state)) return [];
  const events = endFactionTurn(state, hooks); return runUntilPlayer(state, hooks, events);
}

/** After loading a save: complete whatever the save was in the middle of (a pending start, an AI turn) without repeating anything. */
export const resumeTurns = (state: OverworldState, hooks: TurnHooks = {}): TurnEvent[] => runUntilPlayer(state, hooks);
/** After a load on the player's own turn: make sure a cycle is open (an older save has none), without ever opening a second one. */
export const ensureReportCycle = (state: OverworldState): void => { if (isPlayerTurn(state)) openCycle(state); };

/** The turn state's consistency (empty = valid). */
export function validateTurnState(state: OverworldState): string[] {
  const out: string[] = [], t = state.turnState, n = state.setup.turnOrder.length;
  if (!Number.isInteger(t.index) || t.index < 0 || t.index >= n) out.push(`turn index ${t.index}`);
  else if (t.night !== (activeFaction(state) === ASWANG)) out.push('night does not match the active faction');
  if (t.phase !== 'pending' && t.phase !== 'action') out.push(`turn phase ${t.phase}`);
  if (!Number.isInteger(state.turn) || state.turn < 1) out.push(`round ${state.turn}`);
  if (state.faction !== state.setup.playerFaction) out.push('player faction differs from the setup');
  for (const [f, r] of Object.entries(t.economyRound)) if (!state.setup.turnOrder.includes(f) || r > state.turn) out.push(`economy round of ${f}`);
  return out;
}
