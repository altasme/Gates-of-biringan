import { balance } from '../../data/types';
import { getRegimentDef } from './defs';
import { formationSize, formationSlots, slotWorld } from './formation';
import type { FieldSetupEntry, FieldSide, FieldState, RegOrder, Regiment, Soldier } from './types';

const F = balance.field;
export const FIELD_STEP = 1 / balance.battle.stepHz;
export const forwardAngle = (side: FieldSide): number => (side === 'player' ? -Math.PI / 2 : Math.PI / 2);

export function regimentFootprint(r: Regiment): { halfWidth: number; halfDepth: number } {
  const d = getRegimentDef(r.defId);
  const s = formationSize(r.soldiers.length, d.frontage, d.spacing);
  return { halfWidth: s.halfWidth, halfDepth: s.halfDepth };
}

export function createField(setup: FieldSetupEntry[]): FieldState {
  const s: FieldState = { time: 0, tick: 0, width: F.width, depth: F.depth, regiments: [] };
  let n = 0;
  for (const e of setup) {
    const def = getRegimentDef(e.unit);
    const side = e.side ?? def.side;
    const count = e.soldiers ?? def.maxSoldiers;
    const id = `r${++n}`;
    const reg: Regiment = { id, defId: def.id, side, x: e.x, y: e.y, px: e.x, py: e.y, facing: forwardAngle(side), order: 'hold', stuckSecs: 0, soldiers: [] };
    const size = formationSize(count, def.frontage, def.spacing);
    formationSlots(count, def.frontage, def.spacing).forEach((slot, i) => {
      const p = slotWorld(reg.x, reg.y, reg.facing, slot, size.ranks, def.spacing);
      reg.soldiers.push({ id: `${id}s${i + 1}`, x: p.x, y: p.y, px: p.x, py: p.y, moving: false });
    });
    s.regiments.push(reg);
  }
  return s;
}

export const findRegiment = (s: FieldState, id: string): Regiment | undefined => s.regiments.find((r) => r.id === id);

/** Zone limits in world y for a side's deployment area. */
export function zoneY(side: FieldSide): { y0: number; y1: number } {
  const z = side === 'player' ? F.playerZone : F.enemyZone;
  return { y0: z.y0 * F.depth, y1: z.y1 * F.depth };
}

const clampToField = (r: Regiment, x: number, y: number): { x: number; y: number } => {
  const f = regimentFootprint(r);
  return { x: Math.max(f.halfWidth, Math.min(F.width - f.halfWidth, x)), y: Math.max(f.halfDepth, Math.min(F.depth - f.halfDepth, y)) };
};

function overlaps(s: FieldState, r: Regiment, x: number, y: number): boolean {
  const a = regimentFootprint(r);
  for (const o of s.regiments) {
    if (o === r) continue;
    const b = regimentFootprint(o);
    if (Math.abs(x - o.x) < a.halfWidth + b.halfWidth + F.regimentGap && Math.abs(y - o.y) < a.halfDepth + b.halfDepth + F.regimentGap) return true;
  }
  return false;
}

export type FieldCommand =
  | { type: 'stance'; id: string; order: Exclude<RegOrder, 'move'> }
  | { type: 'move'; id: string; x: number; y: number }
  | { type: 'casualties'; id: string; count: number };

export function applyFieldCommand(s: FieldState, cmd: FieldCommand): boolean {
  const r = findRegiment(s, cmd.id);
  if (!r) return false;
  switch (cmd.type) {
    case 'stance': r.order = cmd.order; r.dest = undefined; r.stuckSecs = 0; return true;
    case 'move': r.order = 'move'; r.dest = clampToField(r, cmd.x, cmd.y); r.stuckSecs = 0; return true;
    case 'casualties': removeSoldiers(r, cmd.count); return true;
  }
}

/** Remove soldiers from the front rank first; the rear ranks move up to fill the gaps. */
export function removeSoldiers(r: Regiment, count: number): void {
  r.soldiers.splice(0, Math.min(count, r.soldiers.length));
}

function target(r: Regiment): { x: number; y: number } | undefined {
  switch (r.order) {
    case 'hold': return undefined;
    case 'move': return r.dest;
    case 'advance': return { x: r.x, y: r.side === 'player' ? F.advanceLimit * F.depth : (1 - F.advanceLimit) * F.depth };
    case 'retreat': return { x: r.x, y: r.side === 'player' ? F.playerZone.y1 * F.depth : F.enemyZone.y0 * F.depth };
  }
}

/** Advance the battlefield by one fixed step. Pure TypeScript: no Phaser, no DOM. */
export function stepField(s: FieldState, dt = FIELD_STEP): void {
  s.time += dt;
  s.tick++;
  for (const r of s.regiments) {
    r.px = r.x; r.py = r.y;
    const def = getRegimentDef(r.defId);
    const t = target(r);
    if (t) {
      const dx = t.x - r.x, dy = t.y - r.y, dist = Math.hypot(dx, dy);
      if (dist < 0.5) { r.order = 'hold'; r.dest = undefined; }
      else {
        const stepLen = Math.min(def.speed * dt, dist);
        const ux = dx / dist, uy = dy / dist;
        // Try the full move, then slide along one axis, so a blocked regiment goes around instead of stopping dead.
        const tries = [[ux, uy], [Math.sign(ux), 0], [0, Math.sign(uy)]] as const;
        let moved = false;
        for (const [mx, my] of tries) {
          if (mx === 0 && my === 0) continue;
          const len = mx === ux && my === uy ? stepLen : Math.min(stepLen, Math.abs(mx !== 0 ? dx : dy));
          const c = clampToField(r, r.x + mx * len, r.y + my * len);
          if (!overlaps(s, r, c.x, c.y)) { r.x = c.x; r.y = c.y; moved = true; break; }
        }
        r.stuckSecs = moved ? 0 : r.stuckSecs + dt;
        if (r.stuckSecs >= F.stuckSecs) { r.order = 'hold'; r.dest = undefined; r.stuckSecs = 0; }
      }
    }
    // Soldiers keep their slots: they walk to them faster than the regiment moves, and close gaps after losses.
    const size = formationSize(r.soldiers.length, def.frontage, def.spacing);
    const slots = formationSlots(r.soldiers.length, def.frontage, def.spacing);
    r.soldiers.forEach((sol: Soldier, i) => {
      sol.px = sol.x; sol.py = sol.y;
      const slot = slots[i];
      if (!slot) return;
      const p = slotWorld(r.x, r.y, r.facing, slot, size.ranks, def.spacing);
      const dx = p.x - sol.x, dy = p.y - sol.y, dist = Math.hypot(dx, dy);
      const stepLen = def.speed * F.soldierSpeedFactor * dt;
      if (dist <= stepLen) { sol.x = p.x; sol.y = p.y; sol.moving = dist > 0.01; }
      else { sol.x += (dx / dist) * stepLen; sol.y += (dy / dist) * stepLen; sol.moving = true; }
    });
  }
}
