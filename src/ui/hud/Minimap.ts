import Phaser from 'phaser';
import { hexToPixel } from '../../sim/campaign/hex';
import { HUD } from './hudStyle';
import { ornateFrameKey } from './premium';

/** One hex as the minimap shows it: terrain colour, fog, and the owning faction's colour (territory). */
export interface MiniCell { terrain: number; fog: 'unexplored' | 'explored' | 'visible'; owner?: number }
/** A settlement or army dot. */
export interface MiniDot { col: number; row: number; color: number; kind: 'settlement' | 'army' | 'portal'; mine: boolean }

const mix = (a: number, b: number, t: number): number => {
  const ch = (s: number): number => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
const css = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

/**
 * The strategic minimap (BV-117): the whole campaign map in an ornate gold frame at the right of the screen, with terrain, fog of war,
 * territory, settlements, armies the player can see and the camera's view. Tap or drag on it to move the camera. Presentation only: it
 * shows what the map already shows.
 */
export class Minimap {
  readonly zone: Phaser.GameObjects.Zone;
  private readonly img: Phaser.GameObjects.Image;
  private readonly view: Phaser.GameObjects.Rectangle;
  private readonly key: string;
  private readonly k: number;
  private readonly ox: number; private readonly oy: number;

  constructor(private scene: Phaser.Scene, keep: <T extends Phaser.GameObjects.GameObject>(o: T) => T, private x: number, private y: number, private w: number, private h: number,
    private world: { cols: number; rows: number; width: number; height: number; hexSize: number }, onPan: (wx: number, wy: number) => void) {
    const d = HUD.depth.control;
    // The map is fitted into the window with its aspect kept (centred).
    this.k = Math.min(w / world.width, h / world.height); this.ox = (w - world.width * this.k) / 2; this.oy = (h - world.height * this.k) / 2;
    this.key = `minimap:${w}x${h}`;
    if (!scene.textures.exists(this.key)) scene.textures.createCanvas(this.key, w, h);
    keep(scene.add.rectangle(x, y, w, h, 0x05060c, 1).setOrigin(0, 0).setDepth(d - 0.2));
    this.img = keep(scene.add.image(x, y, this.key).setOrigin(0, 0).setDepth(d - 0.1));
    this.view = keep(scene.add.rectangle(x, y, 10, 10).setOrigin(0, 0).setStrokeStyle(1.5, 0xfbe7a8, 0.95).setFillStyle(0xfbe7a8, 0.08).setDepth(d + 0.05));
    keep(scene.add.image(x - 8, y - 8, ornateFrameKey(scene, w, h, 'hud_minimap_frame')).setOrigin(0, 0).setDepth(d + 0.1));
    this.zone = keep(scene.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true }).setDepth(d + 0.2));
    const pan = (p: Phaser.Input.Pointer): void => onPan((p.x - x - this.ox) / this.k, (p.y - y - this.oy) / this.k);
    this.zone.on('pointerdown', pan); this.zone.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.isDown) pan(p); });
  }

  /** Repaint the map (after a turn, a move or a change of fog). */
  draw(cells: MiniCell[], dots: MiniDot[]): void {
    const t = this.scene.textures.get(this.key) as Phaser.Textures.CanvasTexture, c = t.getContext(), { cols, hexSize } = this.world, k = this.k, R = hexSize * k * 1.04;
    c.clearRect(0, 0, this.w, this.h);
    const hex = (cx: number, cy: number, r: number): void => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = (Math.PI / 180) * (60 * i - 30); c[i ? 'lineTo' : 'moveTo'](cx + r * Math.cos(a), cy + r * Math.sin(a)); } c.closePath(); };
    const at = (col: number, row: number): { x: number; y: number } => { const p = hexToPixel({ col, row }, hexSize); return { x: this.ox + p.x * k, y: this.oy + p.y * k }; };
    cells.forEach((cell, i) => {
      const p = at(i % cols, Math.floor(i / cols));
      if (cell.fog === 'unexplored') { hex(p.x, p.y, R); c.fillStyle = (i + Math.floor(i / cols)) % 2 ? '#191624' : '#15121f'; c.fill(); return; } // the unknown world: dark lacquer, its shape still readable
      let col = cell.owner !== undefined ? mix(cell.terrain, cell.owner, 0.45) : cell.terrain;
      if (cell.fog === 'explored') col = mix(col, 0x0a0a14, 0.5);
      hex(p.x, p.y, R); c.fillStyle = css(col); c.fill();
    });
    // Territory edges read as a thin bright line where the owner changes.
    c.lineWidth = Math.max(1, R * 0.28);
    cells.forEach((cell, i) => {
      if (cell.owner === undefined || cell.fog === 'unexplored') return; const p = at(i % cols, Math.floor(i / cols));
      hex(p.x, p.y, R * 0.92); c.strokeStyle = css(mix(cell.owner, 0xffffff, 0.15)) + '55'; c.stroke();
    });
    for (const d of dots) {
      const p = at(d.col, d.row), r = d.kind === 'army' ? Math.max(2.2, R * 0.55) : Math.max(3, R * 0.95);
      c.beginPath(); if (d.kind === 'army') c.arc(p.x, p.y, r, 0, Math.PI * 2); else c.rect(p.x - r, p.y - r, r * 2, r * 2);
      c.fillStyle = css(d.kind === 'portal' ? 0xc04fb5 : d.color); c.fill(); c.lineWidth = 1.2; c.strokeStyle = d.mine ? '#fbe7a8' : '#0a0910'; c.stroke();
    }
    t.refresh();
  }

  /** Move the camera box (world rectangle of the view). */
  showView(wx: number, wy: number, ww: number, wh: number): void {
    const k = this.k, x0 = Phaser.Math.Clamp(this.x + this.ox + wx * k, this.x, this.x + this.w), y0 = Phaser.Math.Clamp(this.y + this.oy + wy * k, this.y, this.y + this.h);
    const x1 = Phaser.Math.Clamp(this.x + this.ox + (wx + ww) * k, this.x, this.x + this.w), y1 = Phaser.Math.Clamp(this.y + this.oy + (wy + wh) * k, this.y, this.y + this.h);
    this.view.setPosition(x0, y0).setSize(Math.max(4, x1 - x0), Math.max(4, y1 - y0));
  }
}
