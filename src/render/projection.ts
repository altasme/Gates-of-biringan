/**
 * Angled battlefield projection (Battle System v3.1 §29): maps simulation coordinates to the screen and back.
 * Pure maths, no Phaser, so it is unit tested. The simulation never sees these numbers.
 */
export interface Projection {
  project(x: number, y: number): { sx: number; sy: number; scale: number };
  unproject(sx: number, sy: number): { x: number; y: number };
  /** Screen polygon of a world rectangle, for ground and zone drawing. */
  quad(x0: number, y0: number, x1: number, y1: number): number[];
}

export interface ProjectionOptions {
  worldWidth: number;
  worldDepth: number;
  screenWidth: number;
  /** Screen y of the far edge and of the near edge of the field. */
  top: number;
  bottom: number;
  /** Scale of the far edge relative to the near edge (1 = no perspective). */
  farScale?: number;
  /** Fraction of the screen width used by the near edge. */
  nearFill?: number;
}

export function makeProjection(o: ProjectionOptions): Projection {
  const far = o.farScale ?? 0.62;
  const nearHalf = (o.screenWidth * (o.nearFill ?? 0.96)) / 2;
  const cx = o.screenWidth / 2;
  const scaleAt = (t: number) => far + (1 - far) * t;
  const project = (x: number, y: number) => {
    const t = y / o.worldDepth;
    const s = scaleAt(t);
    return { sx: cx + ((x - o.worldWidth / 2) / (o.worldWidth / 2)) * nearHalf * s, sy: o.top + (o.bottom - o.top) * t, scale: s };
  };
  const unproject = (sx: number, sy: number) => {
    const t = (sy - o.top) / (o.bottom - o.top);
    const s = scaleAt(t);
    return { x: o.worldWidth / 2 + ((sx - cx) / (nearHalf * s)) * (o.worldWidth / 2), y: t * o.worldDepth };
  };
  const quad = (x0: number, y0: number, x1: number, y1: number) => {
    const a = project(x0, y0), b = project(x1, y0), c = project(x1, y1), d = project(x0, y1);
    return [a.sx, a.sy, b.sx, b.sy, c.sx, c.sy, d.sx, d.sy];
  };
  return { project, unproject, quad };
}
