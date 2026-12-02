import Phaser from 'phaser';

/**
 * Bake a drawing into a texture once and reuse it. A Phaser Graphics object is re-processed on every frame (rounded corners and strokes
 * are re-tessellated each time), which made the battle interface cost most of a frame on a phone (measured: hiding the Graphics-based
 * interface cut the draw time from 20 ms to 2.7 ms). A baked texture is a plain textured quad.
 * `draw` receives a Graphics and the (x, y) offset of the texture's origin inside the texture.
 */
export function bake(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): string {
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, Math.ceil(w), Math.ceil(h));
  g.destroy();
  return key;
}
