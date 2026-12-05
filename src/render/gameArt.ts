import Phaser from 'phaser';
import { assetEntry, isDelivered, MANIFEST, textureKey } from './campaign/assetRegistry';

/**
 * Painted art used across the game's screens (visual overhaul, director: "apply all art to the game except for the army"), loaded once at boot:
 * the button and panel frame, the resource icons, the messenger portraits, the building art and the Portal. The campaign map loads its own
 * terrain and village art.
 */
export const GAME_ART: string[] = MANIFEST.assets
  .filter((a) => ['ui', 'resource', 'portrait', 'building', 'portal'].includes(a.category) && a.kind !== 'concept')
  .map((a) => a.id);

/** Faction -> its messenger portrait. */
export const MESSENGER: Record<string, string> = { tagalog: 'portrait_messenger_lusong', pintado: 'portrait_messenger_pintado', moro: 'portrait_messenger_sultanates', cordillera: 'portrait_messenger_highland' };

/** The painted panel frame (ui_panel_frame) as a nine-slice box, or undefined until it is loaded. `corner` is the on-screen corner size. */
export function panelFrame(scene: Phaser.Scene, x: number, y: number, w: number, h: number, corner = 34): Phaser.GameObjects.NineSlice | undefined {
  if (!isDelivered(assetEntry('ui_panel_frame')) || !scene.textures.exists(textureKey('ui_panel_frame'))) return undefined;
  const src = scene.textures.get(textureKey('ui_panel_frame')).getSourceImage(), c = Math.round(src.width * 0.22), z = corner / c;
  return scene.add.nineslice(x, y, textureKey('ui_panel_frame'), undefined, w / z, h / z, c, c, c, c).setOrigin(0, 0).setScale(z);
}

/** Painted art for a building in a slot: the scaffold while it is being built, else the building's own art if there is one. */
export function buildingArt(building: string | undefined, underConstruction: boolean): string | undefined {
  const id = underConstruction ? 'building_scaffold' : building ? `building_${building}_l1` : undefined;
  return id && MANIFEST.assets.some((a) => a.id === id) ? id : undefined;
}
