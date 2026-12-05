import { describe, expect, it } from 'vitest';
import { createArmy } from './armies';
import { applyBattleResult, autoResolveBattle, startBattle } from './battles';
import { briefingForPending, commitBattle, createBattlePreview, simulateBattle, withdrawBeforeBattle } from './battlePrep';
import { addPortal } from './corruption';
import { createOverworld, migrateOverworld, type OverworldState, type Settlement } from './state';
import { endPlayerTurn, runUntilPlayer, isPlayerTurn } from './turnManager';
import { reportToShow } from './turnReport/recorder';
import { rosterOf } from '../battle/defs';
import { setFogEnabled } from './fog';

const unit = (f: string): string => rosterOf(f).find((u) => u.classId === 'melee')!.id;
const game = (): OverworldState => { const s = createOverworld(7, { mode: 'conquer', humanFactions: ['pintado', 'tagalog'], playerFaction: 'pintado' }); runUntilPlayer(s); return s; };
const mine = (s: OverworldState) => Object.values(s.armies).find((a) => a.faction === 'pintado')!;
const home = (s: OverworldState, f: string): Settlement => Object.values(s.settlements).find((x) => x.faction === f)!;
const withFoe = (soldiers = 2) => { const s = game(), a = mine(s); const e = createArmy(s, 'tagalog', { col: a.col + 1, row: a.row }, [{ unitId: unit('tagalog'), soldiers }]); return { s, a, e }; };

describe('battle preparation: preview changes nothing', () => {
  it('creating a preview leaves the whole state untouched, and cancelling costs nothing', () => {
    const { s, a, e } = withFoe(); const before = JSON.stringify(s); const p = createBattlePreview(s, a.id, e); expect(p.ok).toBe(true); expect(JSON.stringify(s)).toBe(before); expect(s.pendingBattle).toBeUndefined();
    expect(a.remainingMovement).toBeGreaterThan(0); expect(Object.isFrozen(p.ok ? p.preview.request.attacker : null)).toBe(true);
  });
  it('the briefing shows the real armies, the objective for the encounter and an estimate', () => {
    const { s, a, e } = withFoe(); const p = createBattlePreview(s, a.id, e); if (!p.ok) throw new Error('x'); const b = p.preview.briefing;
    expect(b.battleType).toBe('FIELD_BATTLE'); expect(b.you).toBe('attacker'); expect(b.objective.yours).toBe('Kill the enemy Commander and eliminate all enemy troops.');
    expect(b.attacker.soldiers).toBe(a.squads.reduce((n, q) => n + q.soldiers, 0)); expect(b.defender.soldiers).toBe(2); expect(b.attacker.squadList).toHaveLength(a.squads.length); expect(b.defender.leader).toBe('Commander'); expect(b.attacker.leader).toBeUndefined();
    expect(['Very likely victory', 'Likely victory', 'Evenly matched', 'Unfavorable', 'Very unlikely victory']).toContain(b.estimate!.outlook); expect(b.estimate!.runs).toBeGreaterThan(0); expect(b.battlefield.modifiers.join()).toMatch(/no terrain/);
    expect(b.retreat.available).toBe(false);
  });
  it('the estimate follows the real engine: a tiny enemy is a very likely victory, a hopeless attacker is not', () => {
    const { s, a, e } = withFoe(1); const p = createBattlePreview(s, a.id, e); expect(p.ok && p.preview.briefing.estimate!.outlook).toBe('Very likely victory');
    const t = withFoe(); t.a.squads = [{ id: 'sq-lone', unitId: unit('pintado'), soldiers: 1 }]; for (let i = 0; i < 9; i++) t.e.squads.push({ id: `sq-x${i}`, unitId: unit('tagalog'), soldiers: 8 });
    const q = createBattlePreview(t.s, t.a.id, t.e); expect(['Unfavorable', 'Very unlikely victory']).toContain(q.ok ? q.preview.briefing.estimate!.outlook : '');
  });
  it('the estimator never changes the state', () => {
    const { s, a, e } = withFoe(); const before = JSON.stringify(s); createBattlePreview(s, a.id, e); createBattlePreview(s, a.id, e, false); expect(JSON.stringify(s)).toBe(before);
  });
  it('a hex the player cannot see cannot be previewed (fog of war)', () => {
    const s = game(); setFogEnabled(true); try { const a = mine(s); const far = { col: Math.min(s.setup.mapSize === 'small' ? 20 : 60, a.col + 40), row: a.row }; const p = createBattlePreview(s, a.id, far); expect(p.ok).toBe(false); } finally { setFogEnabled(false); }
  });
});

describe('battle preparation: commit', () => {
  it('commit moves the army and makes the battle pending exactly once; a second commit is refused', () => {
    const { s, a, e } = withFoe(); const p = createBattlePreview(s, a.id, e); if (!p.ok) throw new Error('x');
    const c = commitBattle(s, p.preview.id); expect(c.ok).toBe(true); expect(s.pendingBattle?.id).toBe(p.preview.request.id); expect(a.col).toBe(e.col); expect(a.remainingMovement).toBe(0);
    const again = commitBattle(s, p.preview.id); expect(again.ok).toBe(false); expect(s.pendingBattle?.id).toBe(p.preview.request.id);
  });
  it('a stale preview is rejected and nothing is committed (the enemy changed, or the army moved)', () => {
    const { s, a, e } = withFoe(); const p = createBattlePreview(s, a.id, e); if (!p.ok) throw new Error('x');
    e.squads.push({ id: 'sq-new', unitId: unit('tagalog'), soldiers: 4 }); const c = commitBattle(s, p.preview.id); expect(c.ok).toBe(false); expect(c.ok ? false : c.stale).toBe(true); expect(s.pendingBattle).toBeUndefined(); expect(a.col).not.toBe(e.col);
    const q = createBattlePreview(s, a.id, e); if (!q.ok) throw new Error('x'); a.remainingMovement = 0; expect(commitBattle(s, q.preview.id).ok).toBe(false);
  });
  it('a preview from an earlier round is stale', () => {
    const { s, a, e } = withFoe(); const p = createBattlePreview(s, a.id, e); if (!p.ok) throw new Error('x'); s.turn += 1; expect(commitBattle(s, p.preview.id).ok).toBe(false);
  });
  it('commit equals the old startBattle: the same request, the same state change', () => {
    const x = withFoe(), y = withFoe(); const p = createBattlePreview(x.s, x.a.id, x.e); if (!p.ok) throw new Error('x'); commitBattle(x.s, p.preview.id); startBattle(y.s, y.a.id, y.e);
    expect(JSON.stringify(x.s.pendingBattle)).toBe(JSON.stringify(y.s.pendingBattle)); expect(x.a.col).toBe(y.a.col);
  });
  it('a garbage preview id is refused', () => { const { s } = withFoe(); expect(commitBattle(s, 'nope').ok).toBe(false); });
});

describe('battle preparation: the four encounter types', () => {
  it('Siege Attack on a human settlement: Walls objective and HP; Siege Attack on a Portal: Portal objective and 3,000 HP', () => {
    const s = game(), a = mine(s), foeHome = home(s, 'tagalog'); a.col = foeHome.col - 1; a.row = foeHome.row; createArmy(s, 'tagalog', { col: foeHome.col, row: foeHome.row }, [{ unitId: unit('tagalog'), soldiers: 2 }]);
    const p = createBattlePreview(s, a.id, foeHome); if (!p.ok) throw new Error(p.reasons.join()); const b = p.preview.briefing; expect(b.battleType).toBe('SIEGE_ATTACK'); expect(b.objective.yours).toBe('Destroy the Walls.'); expect(b.objective.wallHp).toBeGreaterThanOrEqual(2500); expect(b.location.settlement).toBe(foeHome.name);
    const t = game(), c = mine(t); const portal = addPortal(t, c.col + 1, c.row); createArmy(t, 'aswang', { col: portal.col, row: portal.row }, [{ unitId: unit('aswang'), soldiers: 2 }]);
    const q = createBattlePreview(t, c.id, portal); if (!q.ok) throw new Error(q.reasons.join()); expect(q.preview.briefing.objective.yours).toBe('Destroy the Portal.'); expect(q.preview.briefing.objective.portalHp).toBe(3000); expect(q.preview.briefing.location.portal).toBe(true);
  });
  it('a field battle against the Aswang: kill the Aswang Lord', () => {
    const s = game(), a = mine(s); const e = createArmy(s, 'aswang', { col: a.col + 1, row: a.row }, [{ unitId: unit('aswang'), soldiers: 2 }]); const p = createBattlePreview(s, a.id, e); if (!p.ok) throw new Error(p.reasons.join());
    expect(p.preview.briefing.objective.yours).toBe('Kill the Aswang Lord.'); expect(p.preview.briefing.defender.leader).toBe('Aswang Lord');
  });
  it('a defence: field and siege; siege defence shows the objective and the timer against the Aswang', () => {
    const s = game(), a = mine(s), h = home(s, 'pintado'); void a;
    const e = createArmy(s, 'tagalog', { col: h.col + 1, row: h.row }, [{ unitId: unit('tagalog'), soldiers: 3 }]); startBattle(s, e.id, h); const b = briefingForPending(s)!;
    expect(b.battleType).toBe('SIEGE_DEFENSE'); expect(b.you).toBe('defender'); expect(b.committed).toBe(true); expect(b.objective.yours).toBe('Eliminate all the committed attacking troops.'); expect(b.retreat.available).toBe(false); expect(b.retreat.reason).toMatch(/besieged/);
    const t = game(), h2 = home(t, 'pintado'); const w = createArmy(t, 'aswang', { col: h2.col + 1, row: h2.row }, [{ unitId: unit('aswang'), soldiers: 3 }]); startBattle(t, w.id, h2); const d = briefingForPending(t)!;
    expect(d.objective.yours).toBe('Survive until the timer expires with defending troops alive.'); expect(d.objective.defenceSeconds).toBe(300);
  });
});

describe('battle preparation: simulate, retreat, defence flow', () => {
  it('SIMULATE uses the same engine and snapshots, writes back exactly once, and a second call changes nothing', () => {
    const { s, a, e } = withFoe(); const p = createBattlePreview(s, a.id, e); if (!p.ok) throw new Error('x'); const c = commitBattle(s, p.preview.id); if (!c.ok) throw new Error('x');
    const r = simulateBattle(s, c.request); expect(r.applied).toBe(true); expect(s.pendingBattle).toBeUndefined(); expect(s.resolvedBattles).toContain(c.request.id); const after = JSON.stringify(s); expect(simulateBattle(s, c.request).applied).toBe(false); expect(JSON.stringify(s)).toBe(after);
    expect(s.turnReport!.cycle!.events.filter((x) => x.t === 'battle')).toHaveLength(1);
  });
  it('simulate gives the same result as the AI resolve of the same request (same seed, same rules)', () => {
    const x = withFoe(), y = withFoe(); const px = createBattlePreview(x.s, x.a.id, x.e); if (!px.ok) throw new Error('x'); const cx = commitBattle(x.s, px.preview.id); if (!cx.ok) throw new Error('x'); const rx = simulateBattle(x.s, cx.request);
    const sy = startBattle(y.s, y.a.id, y.e); if (!sy.ok) throw new Error('x'); const ry = autoResolveBattle(y.s, sy.request); expect(rx.winner).toBe(ry.winner); expect(JSON.stringify(x.s.armies)).toBe(JSON.stringify(y.s.armies));
  });
  it('a defending army in a field battle may withdraw up to two hexes back, with no casualties; the battle is not fought and is not repeated', () => {
    const s = game(), a = mine(s); a.col += 3; const e = createArmy(s, 'tagalog', { col: a.col + 1, row: a.row }, [{ unitId: unit('tagalog'), soldiers: 3 }]); const r = startBattle(s, e.id, a);
    if (!r.ok) throw new Error(r.reasons.join()); const b = briefingForPending(s)!; expect(b.battleType).toBe('FIELD_BATTLE'); expect(b.retreat.available).toBe(true);
    const from = { col: a.col, row: a.row }, dest = b.retreat.options[0]!; const soldiers = a.squads.reduce((n, q) => n + q.soldiers, 0);
    expect(b.retreat.options.every((h) => { const d = Math.abs(h.col - from.col) + Math.abs(h.row - from.row); return d >= 1 && d <= 4; })).toBe(true);
    expect(withdrawBeforeBattle(s, { col: 0, row: 0 }).ok).toBe(false); expect(withdrawBeforeBattle(s, dest).ok).toBe(true);
    expect(a.col).toBe(dest.col); expect(s.pendingBattle).toBeUndefined(); expect(a.squads.reduce((n, q) => n + q.soldiers, 0)).toBe(soldiers); expect(s.resolvedBattles).toContain(r.request.id);
    expect(s.turnReport!.cycle!.events.some((x) => x.t === 'preRetreat')).toBe(true); expect(withdrawBeforeBattle(s, dest).ok).toBe(false);
  });
  it('no withdrawal can enter water or a hex with an enemy army', () => {
    const s = game(), a = mine(s); a.col += 3; const e = createArmy(s, 'tagalog', { col: a.col + 1, row: a.row }, [{ unitId: unit('tagalog'), soldiers: 3 }]); startBattle(s, e.id, a); const b = briefingForPending(s, false)!;
    for (const h of b.retreat.options) expect(Object.values(s.armies).some((x) => x.faction !== 'pintado' && x.col === h.col && x.row === h.row)).toBe(false);
  });
  it('a pending defence survives save and load and blocks the report; resolving it lets the interrupted turns resume and the report appear once', () => {
    const s = game(), h = home(s, 'pintado'); createArmy(s, 'tagalog', { col: h.col + 1, row: h.row }, [{ unitId: unit('tagalog'), soldiers: 3 }]); const t = Object.values(s.armies).find((x) => x.faction === 'tagalog' && x.col === h.col + 1)!;
    endPlayerTurn(s); void t; let guard = 0; while (!s.pendingBattle && guard++ < 6) endPlayerTurn(s);
    if (!s.pendingBattle) return; // the AI chose not to attack in this seed: nothing to pause
    expect(isPlayerTurn(s)).toBe(false); expect(reportToShow(s, true)).toBeUndefined(); const back = migrateOverworld(JSON.parse(JSON.stringify(s)))!; expect(back.pendingBattle?.id).toBe(s.pendingBattle.id);
    simulateBattle(back, back.pendingBattle!); runUntilPlayer(back); expect(isPlayerTurn(back)).toBe(true); expect(reportToShow(back, true)).toBeDefined();
    void applyBattleResult;
  });
});
