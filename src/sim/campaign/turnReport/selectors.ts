import { FACTIONS, getDef } from '../../battle/defs';
import { buildingDef } from '../catalog';
import type { ReportEvent, TurnReport } from './types';

/** The report as plain sections of text rows (no rendering): what the report screen shows, so it can be tested without a screen. */
export interface ReportRow { text: string; tone?: 'good' | 'bad' | 'warn' | 'dim' }
export interface ReportSection { id: string; title: string; rows: ReportRow[]; /** Shown folded on small screens until opened. */ minor?: boolean }

const fname = (f: string): string => FACTIONS[f]?.name ?? (f === 'aswang' ? 'The Aswang' : f);
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));
const unit = (id: string): string => { try { return getDef(id).name; } catch { return id; } };
const bname = (id: string): string => { try { return buildingDef(id).name; } catch { return id; } };
const plural = (n: number, w: string): string => `${n} ${w}${n === 1 ? '' : 's'}`;
const BATTLE: Record<string, string> = { FIELD_BATTLE: 'Field battle', SIEGE_ATTACK: 'Siege attack', SIEGE_DEFENSE: 'Siege defence' };

export function reportSections(r: TurnReport): ReportSection[] {
  const out: ReportSection[] = [], me = r.faction;
  out.push({ id: 'resources', title: 'Resources', rows: r.resources.map((l): ReportRow => ({ text: `${cap(l.resource)}: ${l.start}, gained ${l.gained}, spent ${l.spent}, net ${signed(l.net)}, now ${l.end}`, tone: l.net < 0 ? 'warn' : undefined })).concat(
    r.resources.flatMap((l) => Object.entries(l.spentBy).map(([k, n]) => ({ text: `  ${cap(l.resource)} spent on ${k}: ${n}`, tone: 'dim' as const })))) });
  const p = r.population;
  out.push({ id: 'population', title: 'Population', rows: [
    { text: `Population: ${p.start}, grew ${p.growth}${p.capturedIn ? `, +${p.capturedIn} from captured settlements` : ''}${p.lostByCapture ? `, -${p.lostByCapture} from settlements lost` : ''}${p.toMilitary > 0 ? `, -${p.toMilitary} became Military Personnel` : p.toMilitary < 0 ? `, +${-p.toMilitary} returned from Military Personnel` : ''}${p.foundingCost ? `, -${p.foundingCost} to found a settlement` : ''}, now ${p.end}` },
    { text: 'Population losses: none tracked (the game has no rule that removes people).', tone: 'dim' },
    { text: `Soldiers in armies and garrisons: ${p.soldiersStart} to ${p.soldiersEnd} (soldiers are not extra population; a separate recruit pool does not exist yet).`, tone: 'dim' },
  ] });
  const d = r.development, dev: ReportRow[] = [];
  for (const e of d.built) if (e.t === 'built') dev.push({ text: `${e.name}: ${bname(e.building)} built (level ${e.level})`, tone: 'good' });
  for (const e of d.upgraded) if (e.t === 'built') dev.push({ text: `${e.name}: ${bname(e.building)} upgraded to level ${e.level}`, tone: 'good' });
  for (const e of d.improvements) if (e.t === 'improvement') dev.push({ text: `Resource improvement finished: ${cap(e.improvement.replace(/_/g, ' '))} level ${e.level}`, tone: 'good' });
  for (const e of d.tiers) if (e.t === 'tier') dev.push({ text: `${e.name} grew from ${cap(e.from)} to ${cap(e.to)}`, tone: 'good' });
  for (const e of d.recruited) if (e.t === 'recruited') dev.push({ text: `${e.name}: ${unit(e.unitId)} squad (${e.soldiers} soldiers) finished training`, tone: 'good' });
  for (const e of d.recruitStarted) if (e.t === 'recruitStarted') dev.push({ text: `Recruitment started: ${unit(e.unitId)} squad (${e.soldiers} soldiers)`, tone: 'dim' });
  if (!dev.length) dev.push({ text: 'Nothing was completed.', tone: 'dim' });
  for (const x of d.inProgress) dev.push({ text: `In progress: ${x.label}, ${plural(x.turnsLeft, 'turn')} left`, tone: 'dim' });
  out.push({ id: 'development', title: 'Settlement development', rows: dev });
  const m = r.military, mil: ReportRow[] = [];
  if (!m.battles.length) mil.push({ text: 'No battles were fought.', tone: 'dim' });
  else { mil.push({ text: `Battles: ${m.battles.length} (${m.won} won, ${m.lost} lost). Friendly casualties ${m.friendlyCasualties}, enemy casualties ${m.enemyCasualties}.` });
    for (const b of m.battles) mil.push({ text: `${BATTLE[b.battleType] ?? b.battleType} at (${b.hex.col}, ${b.hex.row}): ${fname(b.attackerFaction)} against ${fname(b.defenderFaction)}, ${(b.winner === 'attacker') === (b.attackerFaction === me) ? 'victory' : b.withdrew ? 'attacker withdrew' : 'defeat'} (${b.mode === 'fought' ? 'fought' : b.mode === 'simulated' ? 'simulated' : 'resolved'}); lost ${b.attackerFaction === me ? b.attackerLost : b.defenderLost}, killed ${b.attackerFaction === me ? b.defenderLost : b.attackerLost}`, tone: (b.winner === 'attacker') === (b.attackerFaction === me) ? 'good' : 'bad' }); }
  if (m.destroyed.length) mil.push({ text: `Armies destroyed: ${m.destroyed.map((x) => `${x.own ? 'yours' : fname(x.faction)} (${x.armyId.replace('army-', 'Army ')})`).join(', ')}`, tone: m.destroyed.some((x) => x.own) ? 'bad' : 'good' });
  if (m.retreated.length) mil.push({ text: `Armies that retreated after losing: ${m.retreated.map((x) => `${x.own ? 'yours' : fname(x.faction)} (${x.armyId.replace('army-', 'Army ')})`).join(', ')}`, tone: 'warn' });
  for (const x of m.preRetreats) mil.push({ text: `Withdrew before battle: ${x.armyIds.map((i) => i.replace('army-', 'Army ')).join(', ')} from (${x.from.col}, ${x.from.row}) to (${x.to.col}, ${x.to.row})`, tone: 'warn' });
  for (const x of m.armiesCreated) mil.push({ text: `New army formed at (${x.hex.col}, ${x.hex.row}) with ${plural(x.squads, 'squad')}`, tone: 'dim' });
  out.push({ id: 'military', title: 'Military', rows: mil });
  const t = r.territory, ter: ReportRow[] = [];
  for (const f of t.founded) ter.push({ text: `${fname(f.faction)} founded ${f.name}`, tone: f.faction === me ? 'good' : 'warn' });
  for (const c of t.captured) ter.push({ text: `${c.name} captured by ${fname(c.to)}${c.from ? ` from ${fname(c.from)}` : ''}`, tone: c.to === me ? 'good' : c.from === me ? 'bad' : 'warn' });
  for (const o of t.occupations) ter.push({ text: o.change === 'started' ? `${o.name}: occupation by ${fname(o.occupier)} begins` : o.change === 'progress' ? `${o.name}: occupied by ${fname(o.occupier)}, ${o.turns} of 3 turns` : o.change === 'completed' ? `${o.name}: occupation complete, it changes hands` : `${o.name}: occupation by ${fname(o.occupier)} interrupted after ${plural(o.turns, 'turn')}`, tone: o.occupier === me ? (o.change === 'interrupted' ? 'bad' : 'good') : o.change === 'interrupted' ? 'good' : 'warn' });
  for (const s of t.spotted) ter.push({ text: `${fname(s.faction)} army spotted at (${s.hex.col}, ${s.hex.row})`, tone: 'warn' });
  if (t.newlyCorrupted || t.newlyBlighted) ter.push({ text: `Corruption: ${plural(t.newlyCorrupted, 'hex')} newly corrupted, ${plural(t.newlyBlighted, 'hex')} became Blighted (in lands you know)`, tone: 'bad' });
  for (const x of t.portalsDestroyed) ter.push({ text: `Aswang Portal destroyed at (${x.hex.col}, ${x.hex.row}) by ${fname(x.by)}`, tone: x.by === me ? 'good' : 'warn' });
  if (!ter.length) ter.push({ text: 'No territory or world events.', tone: 'dim' });
  out.push({ id: 'territory', title: 'Territory and world', rows: ter });
  const e = r.enemy, en: ReportRow[] = [];
  for (const x of e.developments) if (x.t === 'built' || x.t === 'tier' || x.t === 'improvement') en.push({ text: x.t === 'built' ? `${fname(x.faction)}: ${x.name} ${x.upgrade ? 'upgraded' : 'built'} ${bname(x.building)}` : x.t === 'tier' ? `${fname(x.faction)}: ${x.name} grew to ${cap(x.to)}` : `${fname(x.faction)}: a resource improvement was finished`, tone: 'dim' });
  for (const x of e.recruitment) if (x.t === 'recruited' || x.t === 'recruitStarted') en.push({ text: `${fname(x.faction)} ${x.t === 'recruited' ? 'trained' : 'is recruiting'} a ${unit(x.unitId)} squad`, tone: 'dim' });
  for (const x of e.movements) en.push({ text: `${fname(x.faction)} army moved ${x.seenFrom && x.seenTo ? `from (${x.from.col}, ${x.from.row}) to (${x.to.col}, ${x.to.row})` : x.seenTo ? `to (${x.to.col}, ${x.to.row})` : `away from (${x.from.col}, ${x.from.row})`}`, tone: 'warn' });
  for (const b of e.battles) en.push({ text: `${BATTLE[b.battleType] ?? b.battleType} at (${b.hex.col}, ${b.hex.row}): ${fname(b.attackerFaction)} against ${fname(b.defenderFaction)}, ${fname(b.winner === 'attacker' ? b.attackerFaction : b.defenderFaction)} won`, tone: 'warn' });
  for (const c of e.captures) en.push({ text: `${fname(c.to)} captured ${c.name}`, tone: 'warn' });
  if (!en.length) en.push({ text: 'Nothing observed. Activity in the fog is not reported.', tone: 'dim' });
  out.push({ id: 'enemy', title: 'Enemy activity (what you saw)', rows: en, minor: true });
  return out;
}
export const eventLabel = (e: ReportEvent): string => e.t;
