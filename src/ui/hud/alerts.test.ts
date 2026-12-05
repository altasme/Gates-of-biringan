import { describe, expect, it } from 'vitest';
import { createOverworld } from '../../sim/campaign/state';
import { deriveAlerts } from './alerts';

const game = () => createOverworld(11, { mode: 'conquer', humanFactions: ['tagalog', 'pintado'], playerFaction: 'tagalog' });

describe('HUD alerts (BV-106)', () => {
  it('reports a seen enemy army beside a settlement as critical, and nothing when it is not seen (fog of war)', () => {
    const g = game(), home = Object.values(g.settlements).find((s) => s.faction === g.faction)!;
    g.armies['army-99'] = { id: 'army-99', faction: 'pintado', col: home.col + 1, row: home.row, squads: [], movementAllowance: 3, remainingMovement: 3, refreshedTurn: 0 };
    const seen = deriveAlerts(g, () => true), hidden = deriveAlerts(g, () => false);
    expect(seen[0]).toMatchObject({ priority: 'critical', id: `near:${home.id}` });
    expect(hidden.some((a) => a.id.startsWith('near:') || a.id.startsWith('contact:'))).toBe(false);
  });
  it('orders alerts critical, threat, event, info and reads without changing the state', () => {
    const g = game(), before = JSON.stringify(g), home = Object.values(g.settlements).find((s) => s.faction === g.faction)!;
    g.armies['army-98'] = { id: 'army-98', faction: 'pintado', col: home.col + 3, row: home.row, squads: [], movementAllowance: 3, remainingMovement: 3, refreshedTurn: 0 };
    const order = ['critical', 'threat', 'event', 'info'], list = deriveAlerts(g, () => true).map((a) => order.indexOf(a.priority));
    expect([...list].sort((a, b) => a - b)).toEqual(list);
    delete g.armies['army-98']; expect(JSON.stringify(g)).toBe(before);
  });
});
