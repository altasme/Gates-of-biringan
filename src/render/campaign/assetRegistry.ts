import Phaser from 'phaser';
import manifestJson from '../../assets/manifest.json';
import { effectiveQuality } from '../../platform/settings';

/**
 * Visual overhaul asset registry (BV-93). Every campaign art asset is looked up here by id, never by a hard-coded path. Missing art is never invisible:
 * it renders as a labelled placeholder and is listed by `missingOf`, so a placeholder cannot pass for finished art (spec 2.3, 15.4).
 */
export type AssetKind = 'concept' | 'texture' | 'object' | 'sprite' | 'parts' | 'ui' | 'icon' | 'portrait';
export type AssetStatus = 'missing' | 'placeholder' | 'prototype' | 'approved' | 'final';
export interface AssetEntry {
  id: string; category: string; kind: AssetKind; status: AssetStatus; brief: string; prototype?: number;
  faction?: string; entity?: string; terrain?: string; state?: string; level?: number; variant?: string;
  /** Target size in world pixels at campaign zoom 1 (HIGH textures are 2x, LOW 1x). */
  size?: { w?: number; h?: number }; anchor?: [number, number];
  /** UI frames: the 9-slice corner size in world pixels. */
  nineSlice?: number;
  /** Part sheets: piece names left to right, and the scale of the HIGH sheet texture against the source image. */
  parts?: string[]; sheetScale?: number;
  /** Part sheets (intake only): join the pieces of one icon; find pieces above this alpha; grow each piece by this many source px. */
  mergePieces?: boolean; pieceAlpha?: number; piecePad?: number;
  /** Intake only: a stretched strip may touch the image edge. */
  allowEdge?: boolean;
  /** Animation strips: how many poses the delivered image holds (left to right). */
  frames?: number;
  /** Texels per world pixel of the HIGH texture (default 2; LOW is half). Higher for assets also shown large, e.g. buildings on the settlement screen. */
  density?: number;
  files?: { high: string; low: string; w: number; h: number; density?: number; sheetScale?: number; parts?: Record<string, [number, number, number, number]>; frames?: { count: number; cellW: number; cellH: number; anchor: [number, number] } }; source?: { file: string; sha256: string; intake: string; notes?: string[] };
}
export interface Manifest { version: number; dirs: { high: string; low: string; source: string }; assets: AssetEntry[] }

export const MANIFEST = manifestJson as unknown as Manifest;
const BY_ID = new Map(MANIFEST.assets.map((a) => [a.id, a]));
export const KINDS: AssetKind[] = ['concept', 'texture', 'object', 'sprite', 'parts', 'ui', 'icon', 'portrait'];
export const STATUSES: AssetStatus[] = ['missing', 'placeholder', 'prototype', 'approved', 'final'];
/** Usable in the game: the file exists and was validated by the intake tool. */
export const isDelivered = (a: AssetEntry): boolean => a.status === 'prototype' || a.status === 'approved' || a.status === 'final';

export const assetEntry = (id: string): AssetEntry => { const a = BY_ID.get(id); if (!a) throw new Error(`unknown art asset: ${id}`); return a; };
export const textureKey = (id: string): string => `art:${id}`;

/**
 * Pure validation (no Phaser): unique ids, known kinds and statuses, sane anchors and sizes, a brief for every asset, and files for every delivered asset.
 * `exists(path)` tells whether a file exists under public/ (tests pass fs.existsSync); `briefHasId(brief, id)` whether the brief file mentions the id.
 */
export function validateManifest(m: Manifest, exists: (p: string) => boolean, briefHasId: (brief: string, id: string) => boolean): string[] {
  const errors: string[] = [], seen = new Set<string>();
  for (const a of m.assets) {
    if (!/^[a-z0-9_]+$/.test(a.id)) errors.push(`${a.id}: id must be lower_snake_case`);
    if (seen.has(a.id)) errors.push(`${a.id}: duplicate id`); seen.add(a.id);
    if (!KINDS.includes(a.kind)) errors.push(`${a.id}: unknown kind ${a.kind}`);
    if (!STATUSES.includes(a.status)) errors.push(`${a.id}: unknown status ${a.status}`);
    if (a.anchor && (a.anchor.length !== 2 || a.anchor.some((v) => v < 0 || v > 1))) errors.push(`${a.id}: anchor must be two numbers in 0..1`);
    if (a.size && [a.size.w, a.size.h].some((v) => v !== undefined && !(v > 0))) errors.push(`${a.id}: size must be positive`);
    if (a.density !== undefined && ![1, 2, 3, 4].includes(a.density)) errors.push(`${a.id}: density must be 1 to 4`);
    if (a.kind !== 'concept' && a.kind !== 'parts' && !a.size) errors.push(`${a.id}: game assets need a target size`);
    if (a.brief !== 'pending' && !briefHasId(a.brief, a.id)) errors.push(`${a.id}: brief ${a.brief} missing or does not mention the id`);
    if (isDelivered(a) && a.kind !== 'concept') {
      if (!a.files) errors.push(`${a.id}: delivered but no files recorded`);
      else for (const f of [a.files.high, a.files.low]) if (!exists(f)) errors.push(`${a.id}: file missing ${f}`);
      if (!a.source) errors.push(`${a.id}: delivered without a recorded source image`);
    }
  }
  return errors;
}

/** Queue the delivered assets among `ids` at the active quality. Missing ones are skipped here and drawn as placeholders. */
export function preloadArt(scene: Phaser.Scene, ids: Iterable<string>): void {
  const low = effectiveQuality() === 'low';
  for (const id of ids) {
    const a = assetEntry(id);
    if (!isDelivered(a) || !a.files || scene.textures.exists(textureKey(id))) continue;
    scene.load.image(textureKey(id), low ? a.files.low : a.files.high);
  }
}

/** Texels of an asset's loaded texture per world pixel at the active quality: scale its sprite by 1 / this to show it at its target size. */
export const texelsOf = (a: AssetEntry): number => (a.files?.density ?? a.density ?? 2) / (effectiveQuality() === 'low' ? 2 : 1);
/** Pixels of the default-density texture per world pixel (2 for HIGH, 1 for LOW); used for baking canvases. */
export const texelsPerPixel = (): number => (effectiveQuality() === 'low' ? 1 : 2);

/** The assets among `ids` that are not delivered yet: shown on screen by prototype and debug views. */
export const missingOf = (ids: Iterable<string>): AssetEntry[] => [...ids].map(assetEntry).filter((a) => !isDelivered(a));

/** A named piece of a delivered part sheet (e.g. one resource icon) as a texture frame; returns the frame name, or undefined if not delivered. */
export function partFrame(scene: Phaser.Scene, id: string, name: string): string | undefined {
  const e = assetEntry(id), r = e.files?.parts?.[name];
  if (!isDelivered(e) || !r || !scene.textures.exists(textureKey(id))) return undefined;
  const tex = scene.textures.get(textureKey(id)), s = (e.files?.sheetScale ?? 0.3) * (effectiveQuality() === 'low' ? 0.5 : 1);
  if (!tex.has(name)) tex.add(name, 0, Math.round(r[0] * s), Math.round(r[1] * s), Math.max(1, Math.round(r[2] * s)), Math.max(1, Math.round(r[3] * s)));
  return name;
}
