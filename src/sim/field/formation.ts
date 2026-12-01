import { balance } from '../../data/types';

const F = balance.field;

/** Local formation offsets: lx across the line (centred), ld behind the front rank. A short rear rank is centred. */
export function formationSlots(count: number, frontage: number, spacing: number): { lx: number; ld: number }[] {
  const out: { lx: number; ld: number }[] = [];
  for (let i = 0; i < count; i++) {
    const rank = Math.floor(i / frontage);
    const inRank = i % frontage;
    const rankCount = Math.min(frontage, count - rank * frontage);
    out.push({ lx: (inRank - (rankCount - 1) / 2) * spacing, ld: rank * spacing * F.rankSpacingFactor });
  }
  return out;
}

export function formationSize(count: number, frontage: number, spacing: number): { halfWidth: number; halfDepth: number; ranks: number } {
  const ranks = Math.max(1, Math.ceil(count / frontage));
  const across = Math.min(frontage, Math.max(1, count));
  return { halfWidth: (across * spacing) / 2, halfDepth: (ranks * spacing * F.rankSpacingFactor) / 2, ranks };
}

/** World position of formation slot i for a regiment centred at (x, y) facing `facing` radians. */
export function slotWorld(x: number, y: number, facing: number, slot: { lx: number; ld: number }, ranks: number, spacing: number): { x: number; y: number } {
  const fx = Math.cos(facing), fy = Math.sin(facing);
  const rx = -fy, ry = fx; // right of the facing direction (screen y points down)
  const ld = slot.ld - ((ranks - 1) * spacing * F.rankSpacingFactor) / 2; // centre the block on the anchor
  return { x: x + rx * slot.lx - fx * ld, y: y + ry * slot.lx - fy * ld };
}
