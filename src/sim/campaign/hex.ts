/**
 * Centralised hex-grid maths (pointy-top). The whole campaign uses these and nothing else, so adjacency, distance and screen picking can
 * never disagree. Storage coordinates are odd-r offset (col, row); calculations use axial (q, r). Pure: no Phaser, no DOM.
 */
export interface Offset { col: number; row: number }
export interface Axial { q: number; r: number }

export const toAxial = (o: Offset): Axial => ({ q: o.col - (o.row - (o.row & 1)) / 2, r: o.row });
export const toOffset = (a: Axial): Offset => ({ col: a.q + (a.r - (a.r & 1)) / 2 + 0, row: a.r + 0 }); // + 0 turns a negative zero into 0

/** The six neighbours of an axial hex, in a fixed order (east, north-east, north-west, west, south-west, south-east). */
export const DIRECTIONS: readonly Axial[] = [{ q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 }, { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 }];

export const distance = (a: Axial, b: Axial): number => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;

/** Pixel centre of an offset hex for a hex of the given radius. */
export function hexToPixel(o: Offset, size: number): { x: number; y: number } {
  return { x: size * Math.sqrt(3) * (o.col + 0.5 * (o.row & 1)) + (size * Math.sqrt(3)) / 2, y: size * 1.5 * o.row + size };
}

/** The hex under a pixel (inverse of `hexToPixel`), via cube rounding. */
export function pixelToHex(x: number, y: number, size: number): Offset {
  const px = x - (size * Math.sqrt(3)) / 2, py = y - size;
  const qf = (Math.sqrt(3) / 3 * px - py / 3) / size, rf = ((2 / 3) * py) / size;
  let q = Math.round(qf), r = Math.round(rf); const s = Math.round(-qf - rf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - (-qf - rf));
  if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
  return toOffset({ q, r });
}

export const hexKey = (o: Offset): string => `${o.col},${o.row}`;
