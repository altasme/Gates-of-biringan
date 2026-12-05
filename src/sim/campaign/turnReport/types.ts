import type { Resource } from '../catalog';
import type { Offset } from '../hex';

/**
 * The end-of-turn report's data model. Events are recorded WHERE state actually changes (spend/credit, construction finishing, a battle being
 * written back, an occupation changing hands...), never guessed from the final state. They are plain JSON, so an open cycle survives save and load.
 * Fog of war: an event about another faction carries `seen` (did the report's player see its hex at the moment it happened); the report only ever
 * shows what the player saw.
 */
export type ReportEvent =
  | { t: 'resource'; faction: string; resource: Resource; amount: number; kind: 'income' | 'spend'; tag: string }
  | { t: 'population'; faction: string; settlement: string; delta: number; cause: 'growth' | 'capture' | 'recruitment' | 'replenishment' | 'standdown' | 'founding' }
  | { t: 'built'; faction: string; settlement: string; name: string; building: string; level: number; upgrade: boolean; seen: boolean }
  | { t: 'improvement'; faction: string; hex: Offset; improvement: string; level: number; seen: boolean }
  | { t: 'tier'; faction: string; settlement: string; name: string; from: string; to: string; seen: boolean }
  | { t: 'recruitStarted'; faction: string; settlement: string; unitId: string; soldiers: number; seen: boolean }
  | { t: 'recruited'; faction: string; settlement: string; name: string; unitId: string; soldiers: number; seen: boolean }
  | { t: 'battle'; id: string; hex: Offset; battleType: string; attackerFaction: string; defenderFaction: string; winner: 'attacker' | 'defender'; /** The attacker left the battle with the Withdraw rule. */ withdrew?: boolean; mode: 'fought' | 'simulated' | 'auto'; attackerLost: number; defenderLost: number; destroyed: { faction: string; armyId: string }[]; retreated: { faction: string; armyId: string }[]; settlement?: string; portal?: string; seen: boolean }
  | { t: 'preRetreat'; faction: string; armyIds: string[]; from: Offset; to: Offset; seen: boolean }
  | { t: 'founded'; faction: string; settlement: string; name: string; hex: Offset; seen: boolean }
  | { t: 'captured'; settlement: string; name: string; from: string; to: string; seen: boolean }
  | { t: 'occupation'; settlement: string; name: string; occupier: string; change: 'started' | 'progress' | 'interrupted' | 'completed'; turns: number; seen: boolean }
  | { t: 'blight'; corrupted: number; blighted: number; hexes: number[] }
  | { t: 'portalDestroyed'; portal: string; hex: Offset; by: string; seen: boolean }
  | { t: 'spotted'; faction: string; armyId: string; hex: Offset }
  | { t: 'moved'; faction: string; armyId: string; from: Offset; to: Offset; seenFrom: boolean; seenTo: boolean }
  | { t: 'armyCreated'; faction: string; armyId: string; hex: Offset; squads: number; seen: boolean };

export type ResourceTotals = Record<Resource, number>;
export interface CycleStart { round: number; stock: ResourceTotals; population: number; soldiers: number }
/** The open cycle: from the player's turn (after its start processing) to the player's next turn (after that turn's start processing). */
export interface ReportCycle { id: number; start: CycleStart; events: ReportEvent[]; /** Hostile army ids already announced as spotted this cycle. */ spotted: string[]; /** Last visible position of each hostile army the player has seen, to tell a visible movement from none. */ }

export interface ResourceLine { resource: Resource; start: number; gained: number; spent: number; net: number; end: number; /** What the gold or other resource was spent on. */ spentBy: Record<string, number> }
export interface TurnReport {
  cycleId: number; fromRound: number; toRound: number; faction: string;
  resources: ResourceLine[];
  population: { start: number; growth: number; capturedIn: number; lostByCapture: number; /** Net population that became Military Personnel (recruitment and replenishment) minus soldiers returned to Available Recruits. */ toMilitary: number; /** Population taken by founding a settlement. */ foundingCost: number; end: number; soldiersStart: number; soldiersEnd: number };
  development: { built: ReportEvent[]; upgraded: ReportEvent[]; improvements: ReportEvent[]; tiers: ReportEvent[]; recruited: ReportEvent[]; recruitStarted: ReportEvent[]; inProgress: { label: string; turnsLeft: number }[] };
  military: { battles: Extract<ReportEvent, { t: 'battle' }>[]; won: number; lost: number; friendlyCasualties: number; enemyCasualties: number; destroyed: { faction: string; armyId: string; own: boolean }[]; retreated: { faction: string; armyId: string; own: boolean }[]; preRetreats: Extract<ReportEvent, { t: 'preRetreat' }>[]; armiesCreated: Extract<ReportEvent, { t: 'armyCreated' }>[] };
  territory: { founded: Extract<ReportEvent, { t: 'founded' }>[]; captured: Extract<ReportEvent, { t: 'captured' }>[]; occupations: Extract<ReportEvent, { t: 'occupation' }>[]; spotted: Extract<ReportEvent, { t: 'spotted' }>[]; blightHexes: number; newlyCorrupted: number; newlyBlighted: number; portalsDestroyed: Extract<ReportEvent, { t: 'portalDestroyed' }>[] };
  enemy: { developments: ReportEvent[]; recruitment: ReportEvent[]; movements: Extract<ReportEvent, { t: 'moved' }>[]; battles: Extract<ReportEvent, { t: 'battle' }>[]; captures: Extract<ReportEvent, { t: 'captured' }>[] };
  eventCount: number;
}
export interface TurnReportState { nextCycleId: number; cycle?: ReportCycle; /** A finished report waiting for the player to read it. */ pending?: TurnReport; /** Cycle ids already shown (a report is shown once). */ shown: number[] }
export const emptyTotals = (): ResourceTotals => ({ gold: 0, food: 0, lumber: 0, iron: 0 });
