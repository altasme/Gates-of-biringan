import type Phaser from 'phaser';
import { animKey, artIdFor, createUnitAnims, QUEUED_ATLASES, textureKey, unitArtDir, UNIT_ART } from '../unitArt';

/**
 * Director (BV-102): every army on the world map is drawn as a battle silhouette, the same figure and animations as in battle.
 * Campaign armies show the unit of their first non-commander squad; a faction's default is its basic warrior (the Aswang: the Corrupted Soul).
 */
export const FACTION_BATTLER: Record<string, string> = { tagalog: 'tagalog_warrior', pintado: 'pintado_warrior', moro: 'moro_infantry', cordillera: 'bontoc_warrior', aswang: 'corrupted_soul' };
/** Height of a human battler on the map in world px, head top to feet (big creatures stand taller, as in battle). */
export const BATTLER_H = 40;
/** Art units from head top to feet of the drawn human figures. */
const FIGURE_UNITS = 92;

/** The battle figure for a campaign army. */
export function battlerForArmy(a: { faction: string; squads: { unitId: string }[] }): string {
  const lead = a.squads.find((q) => q.unitId !== 'commander' && q.unitId !== 'aswang_lord') ?? a.squads[0];
  const id = lead ? artIdFor(lead.unitId, a.faction) : '';
  return UNIT_ART[id] ? id : FACTION_BATTLER[a.faction] ?? 'tagalog_warrior';
}

/** Map scale for a battle figure's atlas (pixels per art unit differ by figure and quality). */
export const battlerScale = (id: string, px: number): number => BATTLER_H / (FIGURE_UNITS * px);

const INFLIGHT = new Set<string>();
/**
 * Load the atlases of the given figures that are not loaded yet, outside the scene loader, and add each only if no scene loader has queued it
 * meanwhile (a battle starting while the map is still loading). `done` runs when they are ready; returns true if nothing was missing.
 */
export function ensureBattlers(scene: Phaser.Scene, ids: Iterable<string>, done: () => void): boolean {
  const want = [...new Set(ids)].filter((id) => UNIT_ART[id]), tex = scene.textures;
  const missing = want.filter((id) => !tex.exists(textureKey(id)));
  if (!missing.length) { createUnitAnims(scene, want); return true; }
  let left = missing.length;
  const one = (): void => { if (--left === 0) { createUnitAnims(scene, want.filter((id) => tex.exists(textureKey(id)))); done(); } };
  for (const id of missing) {
    const key = textureKey(id);
    const ready = (): void => { if (tex.exists(key)) one(); else tex.once(`addtexture-${key}`, one); };
    if (INFLIGHT.has(key) || QUEUED_ATLASES.has(key)) { ready(); continue; }
    INFLIGHT.add(key);
    const img = new Image();
    img.onload = () => { void fetch(`${unitArtDir()}/${id}.json`).then((r) => r.json()).then((json: object) => { INFLIGHT.delete(key); if (!tex.exists(key) && !QUEUED_ATLASES.has(key)) tex.addAtlasJSONHash(key, img, json); ready(); }).catch(() => INFLIGHT.delete(key)); };
    img.onerror = () => INFLIGHT.delete(key);
    img.src = `${unitArtDir()}/${id}.webp`;
  }
  return false;
}

/** A battler sprite standing with its feet at (x, y), playing the battle idle (started at a random frame so armies do not breathe in step). */
export function battlerSprite(scene: Phaser.Scene, id: string, x: number, y: number, px: number, facing: 1 | -1 = 1): Phaser.GameObjects.Sprite {
  const art = UNIT_ART[id]!, s = battlerScale(id, px);
  const sp = scene.add.sprite(x, y, textureKey(id), 'idle_0').setOrigin(...art.origin).setScale(s * facing, s);
  sp.play({ key: animKey(id, 'idle'), startFrame: Math.floor(Math.random() * (art.clips.idle?.frames ?? 1)) });
  return sp;
}
