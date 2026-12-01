import { MIN_TOUCH } from '../../platform/screen';

export const MARGIN = 24;
export const ROW = MIN_TOUCH; // one touch row (about 48 dp)
const GAP = 8;

export interface BattleLayout {
  width: number;
  height: number;
  /** Centre y of the top HUD row, the deployment row and the tactical/debug row. */
  hudY: number;
  deployY: number;
  controlsY: number;
  /** Battlefield band between the HUD and the deployment row. */
  fieldTop: number;
  fieldBottom: number;
}

/** Responsive three-area layout (v3.5 §3, §17): top HUD, battlefield, bottom control panel. */
export function battleLayout(width: number, height: number): BattleLayout {
  const controlsY = height - 12 - ROW / 2;
  const deployY = controlsY - ROW - GAP;
  const hudY = MARGIN + ROW / 2;
  return { width, height, hudY, deployY, controlsY, fieldTop: hudY + ROW / 2 + GAP, fieldBottom: deployY - ROW / 2 - GAP };
}
