/** Logical screen sizing (SPEC §6.8): height fixed at 720, width flexes 1280 (16:9) to 1640 (~20.5:9). */
export const LOGICAL_HEIGHT = 720;
export const MIN_LOGICAL_WIDTH = 1280;
export const MAX_LOGICAL_WIDTH = 1640;
/**
 * Minimum touch target in logical units. 48 dp on the Redmi 14C (about 2x density, 1640x720 px) is
 * ~96 px; we use 96 so the target holds on any screen at or above that density.
 */
export const MIN_TOUCH = 96;

export function computeLogicalSize(parentWidth: number, parentHeight: number): { width: number; height: number } {
  const aspect = parentHeight > 0 ? parentWidth / parentHeight : MIN_LOGICAL_WIDTH / LOGICAL_HEIGHT;
  const width = Math.round(Math.min(MAX_LOGICAL_WIDTH, Math.max(MIN_LOGICAL_WIDTH, LOGICAL_HEIGHT * aspect)));
  return { width, height: LOGICAL_HEIGHT };
}
