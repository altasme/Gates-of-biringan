import type { BattleBriefing, SideInfo } from '../../sim/campaign/battlePrep';
import type { BattleLog } from '../../sim/campaign/battles';
import { FACTIONS } from '../../sim/battle/defs';
import { closeOverlay, el, showOverlay } from './overlay';

export const BRIEFING_ID = 'battle-briefing', RESULT_ID = 'battle-result';
export interface BriefingHandlers { onFight: () => void; onSimulate: () => void; onRetreat: (to: { col: number; row: number }) => void; onCancel?: () => void }

const kv = (k: string, v: string): HTMLElement => { const r = el('div', 'gob-kv'); r.append(el('span', undefined, k), el('b', undefined, v)); return r; };
function sideCard(title: string, s: SideInfo, you: boolean): HTMLElement {
  const c = el('div', 'gob-card'); c.dataset.side = title.toLowerCase(); const h = el('h4', undefined, `${title}: ${s.factionName}`); if (you) h.append(el('span', 'gob-tag', 'YOU')); c.append(h);
  c.append(kv('Soldiers', String(s.soldiers)), kv('Squads', String(s.squads)), kv('Commander', s.leader ?? (you ? 'none in the field' : 'none')));
  for (const g of s.composition) c.append(kv(`${g.unitName} (${g.classLabel})`, `${g.squads} squad${g.squads === 1 ? '' : 's'}, ${g.soldiers}`));
  const d = el('details'); d.append(el('summary', undefined, 'Soldiers in each squad')); for (const q of s.squadList) d.append(kv(`${q.unitName}`, `${q.soldiers} of ${q.maxSoldiers}`)); c.append(d);
  return c;
}
/** The pre-battle briefing: armies side by side, objectives, battlefield, the honest estimate, and the four actions. Nothing here changes the game. */
export function showBriefing(b: BattleBriefing, h: BriefingHandlers): void {
  const body = el('div');
  const loc = el('div', 'gob-card'); loc.append(kv('Battle', b.title), kv('Attacker', b.attacker.factionName), kv('Defender', b.defender.factionName), kv('Location', `Hex (${b.location.col}, ${b.location.row}) - ${b.location.terrain}, elevation ${b.location.elevation}`));
  if (b.location.settlement) loc.append(kv('Settlement', b.location.settlement)); if (b.location.portal) loc.append(kv('Objective', 'Aswang Portal')); body.append(loc);
  const grid = el('div', 'gob-grid'); grid.style.marginTop = '8px'; grid.append(sideCard('Attacker', b.attacker, b.you === 'attacker'), sideCard('Defender', b.defender, b.you === 'defender')); body.append(grid);
  const obj = el('div', 'gob-card'); obj.style.marginTop = '8px'; obj.dataset.section = 'objective'; obj.append(el('h4', undefined, 'Victory objective')); obj.append(el('div', undefined, `You: ${b.objective.yours}`), el('div', 'gob-note', `Enemy: ${b.objective.enemy}`));
  if (b.objective.wallHp) obj.append(kv('Walls', `${b.objective.wallHp} HP`)); if (b.objective.portalHp) obj.append(kv('Portal', `${b.objective.portalHp} HP`)); if (b.objective.defenceSeconds) obj.append(kv('Timer', `${b.objective.defenceSeconds} seconds`)); body.append(obj);
  const field = el('div', 'gob-card'); field.style.marginTop = '8px'; field.append(el('h4', undefined, 'Battlefield')); for (const m of b.battlefield.modifiers) field.append(el('div', 'gob-note', m)); for (const d of b.battlefield.defences) field.append(el('div', undefined, d)); body.append(field);
  if (b.estimate) { const e = el('div', 'gob-card'); e.style.marginTop = '8px'; e.dataset.section = 'estimate'; e.append(el('h4', undefined, 'ESTIMATED OUTCOME - NOT GUARANTEED'), el('div', undefined, b.estimate.outlook), el('div', 'gob-note', b.estimate.basis)); body.append(e); }
  const close = (): void => closeOverlay(BRIEFING_ID), r = b.retreat, opt = r.options[0];
  showOverlay({ id: BRIEFING_ID, title: b.title.toUpperCase(), subtitle: `${b.attacker.factionName} against ${b.defender.factionName}`, body, buttons: [
    { label: 'FIGHT', primary: true, testid: 'briefing-fight', onPress: () => { close(); h.onFight(); } },
    { label: 'SIMULATE', testid: 'briefing-simulate', onPress: () => { close(); h.onSimulate(); } },
    { label: 'RETREAT', danger: true, testid: 'briefing-retreat', disabled: !r.available, why: r.available ? `Withdraw to (${opt!.col}, ${opt!.row}), up to two hexes back` : r.reason, onPress: () => { if (opt) { close(); h.onRetreat(opt); } } },
    ...(h.onCancel ? [{ label: 'BACK TO MAP', testid: 'briefing-cancel', onPress: () => { close(); h.onCancel!(); } }] : []),
  ] });
}
/** The result of a simulated battle: outcome and casualties from the written-back result. */
export function showBattleResult(log: BattleLog | undefined, me: string, onDone: () => void): void {
  const body = el('div'), card = el('div', 'gob-card');
  if (!log) card.append(el('div', undefined, 'The battle has been resolved.'));
  else {
    const won = (log.winner === 'attacker') === (log.attackerFaction === me), mineLost = log.attackerFaction === me ? log.attackerLost : log.defenderLost, theirs = log.attackerFaction === me ? log.defenderLost : log.attackerLost;
    card.append(el('h4', undefined, won ? 'VICTORY' : 'DEFEAT'), kv('Your losses', String(mineLost ?? '?')), kv('Enemy losses', String(theirs ?? '?')), kv('Against', FACTIONS[log.attackerFaction === me ? log.defenderFaction : log.attackerFaction]?.name ?? 'the Aswang'), kv('Resolved', log.mode === 'simulated' ? 'simulated by the battle engine' : 'fought'));
    if (log.destroyed) card.append(kv('Armies destroyed', String(log.destroyed))); if (log.retreated) card.append(kv('Armies retreated', String(log.retreated)));
  }
  body.append(card);
  showOverlay({ id: RESULT_ID, title: 'BATTLE RESULT', body, buttons: [{ label: 'CONTINUE', primary: true, testid: 'result-continue', onPress: () => { closeOverlay(RESULT_ID); onDone(); } }] });
}
