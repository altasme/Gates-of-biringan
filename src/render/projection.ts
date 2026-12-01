/**
 * Side-on battlefield projection (Battle System v3.4): the combat axis runs left to right on screen; the narrow depth
 * band only offsets soldiers vertically and scales them slightly. Pure maths, no Phaser, so it is unit tested.
 */
export interface Projection {
  project(x: number, y: number): { sx: number; sy: number; scale: number };
  /** Screen x of a world x (for markers). */
  sx(x: number): number;
  groundTop: number;
  groundBottom: number;
}

export interface ProjectionOptions {
  worldWidth: number;
  worldDepth: number;
  screenWidth: number;
  /** Screen y where the far edge of the depth band stands, and the near edge. */
  groundTop: number;
  groundBottom: number;
  /** Soldier scale at the far and near edge of the band (slight depth cue). */
  farScale?: number;
  nearScale?: number;
}

export function makeProjection(o: ProjectionOptions): Projection {
  const far = o.farScale ?? 0.9, near = o.nearScale ?? 1.1;
  const k = o.screenWidth / o.worldWidth;
  return {
    groundTop: o.groundTop, groundBottom: o.groundBottom,
    sx: (x) => x * k,
    project: (x, y) => {
      const t = y / o.worldDepth;
      return { sx: x * k, sy: o.groundTop + (o.groundBottom - o.groundTop) * t, scale: far + (near - far) * t };
    },
  };
}
