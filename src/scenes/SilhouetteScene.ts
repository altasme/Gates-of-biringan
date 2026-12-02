import Phaser from 'phaser';
import { FACTIONS, UNIT_DEFS } from '../sim/battle/defs';
import { Button } from '../ui/Button';

/** Source SVGs are drawn at 0.75 screen px per unit, so a standard soldier is about 75 px tall in battle. */
const PX_PER_UNIT = 0.75;
const TEXTURE_SCALE = 3; // rasterise 3x so zooming in stays crisp
const ORDER = ['tagalog', 'pintado', 'moro', 'cordillera', 'aswang'];
const COLS = 6;
const ART_H = 172; // local height of every silhouette SVG
const COMMANDER_ART = ORDER.map((f) => `commander_${f}`);
interface Art { id: string; name: string; classLabel: string; scale: number; hover: number }
const artOf = (id: string): Art => {
  const u = UNIT_DEFS[id];
  if (u) return u;
  const f = id.slice(10);
  return { id, name: `${FACTIONS[f]?.name.split(' ')[0] ?? 'Aswang'} Commander`, classLabel: 'Commander', scale: 1.2, hover: 0 };
};

/**
 * Art step 1 (Master Art Direction): silhouette approval at gameplay scale. Shows every unit as pure ink at the size it has in a battle,
 * with zoom (x1, x2, x3) and a mixed crowd, so the silhouettes can be judged ON THE PHONE. Not part of the game itself.
 */
export class SilhouetteScene extends Phaser.Scene {
  private zoom = 1;
  private crowd = false;
  private art = true; // true: the painted roster art; false: the plain silhouettes
  private layer!: Phaser.GameObjects.Container;
  btns: Button[] = [];
  private contentHeight = 0;

  constructor() { super('Silhouettes'); }

  preload(): void {
    for (const id of [...Object.keys(UNIT_DEFS), ...COMMANDER_ART]) {
      if (!this.textures.exists(`sil-${id}`)) this.load.svg(`sil-${id}`, `art/silhouettes/${id}.svg`, { scale: TEXTURE_SCALE });
      if (!this.textures.exists(`unit-${id}`)) this.load.image(`unit-${id}`, `art/units/${id}.png`);
    }
  }

  create(): void {
    const cam = this.cameras.main;
    cam.setBackgroundColor(0x8f8d88);
    this.layer = this.add.container(0, 0);
    this.btns = [
      new Button(this, 0, 0, 'BACK', () => this.scene.start('MainMenu'), { width: 140, fontSize: 26 }),
      ...[1, 2, 3].map((z) => new Button(this, 0, 0, `×${z}`, () => { this.zoom = z; this.crowd = false; this.build(); }, { width: 110, fontSize: 28 })),
      new Button(this, 0, 0, 'CROWD', () => { this.crowd = true; this.build(); }, { width: 170, fontSize: 26 }),
      new Button(this, 0, 0, 'ART / SIL', () => { this.art = !this.art; this.build(); }, { width: 190, fontSize: 24 }),
    ];
    for (const b of this.btns) b.setScrollFactor(0).setDepth(100);
    let dragY: number | undefined;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => { if (over.length === 0) dragY = p.y; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (dragY !== undefined && p.isDown) { cam.scrollY = Phaser.Math.Clamp(cam.scrollY - (p.y - dragY), 0, Math.max(0, this.contentHeight - cam.height)); dragY = p.y; } });
    this.input.on('pointerup', () => (dragY = undefined));
    this.build();
    this.scale.on('resize', this.build, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.build, this));
  }

  private unitsOf(f: string): Art[] { return [...Object.values(UNIT_DEFS).filter((u) => u.faction === f && u.id !== 'commander'), artOf(`commander_${f}`)]; }

  private putUnit(id: string, x: number, ground: number, z: number): Phaser.GameObjects.Image {
    const u = artOf(id);
    const img = this.art
      ? this.add.image(x, ground - u.hover * z, `unit-${id}`).setOrigin(0.5, 1).setScale(0.55 * z)
      : this.add.image(x, ground - u.hover * z, `sil-${id}`).setOrigin(0.5, 1).setScale((PX_PER_UNIT * z) / TEXTURE_SCALE);
    this.layer.add(img);
    return img;
  }

  private build(): void {
    const { width, height } = this.scale.gameSize;
    const cam = this.cameras.main;
    cam.setSize(width, height); cam.scrollY = 0;
    this.layer.removeAll(true);
    const hud = 120, z = this.zoom;
    let y = hud + 24;
    if (this.crowd) {
      const ids = [...Object.keys(UNIT_DEFS).filter((i) => i !== 'commander'), ...COMMANDER_ART];
      let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        const ground = hud + 280 + r * 190;
        this.layer.add(this.add.rectangle(width / 2, ground + 4, width, 4, 0x46563a));
        for (let i = 0; i < Math.ceil(width / 52); i++) this.putUnit(ids[Math.floor(rnd() * ids.length)] as string, 30 + i * 52 + rnd() * 14, ground + rnd() * 12, 1);
      }
      this.contentHeight = hud + 280 + rows * 190;
    } else {
      const colW = width / COLS;
      for (const f of ORDER) {
        const list = this.unitsOf(f);
        const heightOf = (u: Art): number => (this.art ? this.textures.get(`unit-${u.id}`).getSourceImage().height * 0.55 + u.hover : ART_H * u.scale * PX_PER_UNIT + u.hover) * z;
        const rowH = Math.max(...list.map(heightOf)) + 52;
        const ground = y + rowH - 40;
        this.layer.add(this.add.text(14, y - 6, FACTIONS[f]?.name ?? f, { fontSize: '20px', color: '#2b1c1c', fontStyle: 'bold' }).setOrigin(0, 0));
        this.layer.add(this.add.rectangle(width / 2, ground + 3, width - 20, 3, 0x46563a));
        list.forEach((u, i) => {
          const x = colW * (i + 0.5);
          this.putUnit(u.id, x, ground, z);
          this.layer.add(this.add.text(x, ground + 8, u.name, { fontSize: '16px', color: '#1c2630', fontStyle: 'bold' }).setOrigin(0.5, 0));
          this.layer.add(this.add.text(x, ground + 26, u.classLabel.toUpperCase(), { fontSize: '12px', color: '#3b4654' }).setOrigin(0.5, 0));
        });
        y += rowH + 22;
      }
      this.contentHeight = y;
    }
    cam.setBounds(0, 0, width, Math.max(height, this.contentHeight));
    const bw = [140, 110, 110, 110, 170, 190];
    let x = 24;
    this.btns.forEach((b, i) => { b.setPosition(x + (bw[i] as number) / 2, 72); x += (bw[i] as number) + 10; });
    this.btns.forEach((b, i) => b.setHighlighted(i >= 1 && i <= 3 ? !this.crowd && this.zoom === i : i === 4 ? this.crowd : i === 5 && this.art));
  }
}
