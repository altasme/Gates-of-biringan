import { beforeEach, describe, expect, it } from 'vitest';
import { setAiEnabled } from './ai';
import { armiesList } from './armies';
import { defendersAt } from './battles';
import { activePortals } from './corruption';
import { setFogEnabled, visibleSet } from './fog';
import { resetAswangStart } from './aswangStart';
import { resetHordeConfig } from './horde';
import { createOverworld, type OverworldState } from './state';
import { endPlayerTurn } from './turnManager';
import { ASWANG } from './gameSetup';

const humans = ['tagalog', 'pintado', 'moro', 'cordillera'];
const fresh = (seed: number): OverworldState => createOverworld(seed, { mode: 'conquer', humanFactions: humans, playerFaction: 'tagalog' });
beforeEach(() => { setAiEnabled(true); resetAswangStart(); resetHordeConfig(); setFogEnabled(true); });

describe('Aswang Portals survive the Aswang themselves (playtest: no Portal could be found)', () => {
  it('a new Conquer game has its two configured Portals', () => { for (const seed of [7, 11, 23]) { const s = fresh(seed); expect(activePortals(s)).toHaveLength(2); } });
  it('an Aswang army never has its own Portal as an attack target, and a human army does', () => {
    const s = fresh(7), p = activePortals(s)[0]!, asw = armiesList(s).find((a) => a.faction === ASWANG)!;
    expect(defendersAt(s, asw, p)).toBeUndefined();
    const human = armiesList(s).find((a) => a.faction === 'tagalog')!; expect(defendersAt(s, human, p)?.portalId).toBe(p.id);
  });
  it('over 25 rounds, no Portal is ever deactivated during the Aswang\'s own turn', () => {
    for (const seed of [7, 11, 23]) {
      const s = fresh(seed); let before: boolean[] = [];
      const hooks = { onFactionTurnStart: (st: OverworldState, f: string) => { if (f === ASWANG) before = (st.portals ?? []).map((p) => p.active); }, onFactionTurnEnd: (st: OverworldState, f: string) => { if (f === ASWANG) (st.portals ?? []).forEach((p, i) => expect(p.active || !before[i], `${p.id} seed ${seed} round ${st.turn}`).toBe(true)); } };
      for (let r = 0; r < 25 && !s.pendingBattle; r++) endPlayerTurn(s, hooks);
    }
  });
});

describe('every faction sees the hex it stands on, so no AI faction is stuck exploring its own hex', () => {
  it('visibility includes each own settlement and army hex', () => {
    const s = fresh(7);
    for (const f of [...humans, ASWANG]) { const v = visibleSet(s, f), w = 30; for (const a of armiesList(s).filter((x) => x.faction === f)) expect(v.has(a.row * w + a.col)).toBe(true); }
  });
  it('AI human factions move out and explore over the first rounds', () => {
    const s = fresh(7); const before = Object.fromEntries(humans.slice(1).map((f) => [f, (s.explored?.[f] ?? []).length]));
    for (let r = 0; r < 12 && !s.pendingBattle; r++) endPlayerTurn(s);
    for (const f of humans.slice(1)) expect((s.explored?.[f] ?? []).length).toBeGreaterThan(before[f]!);
  });
});
