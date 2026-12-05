import Phaser from 'phaser';
import type { TierId } from '../../sim/campaign/catalog';
import { assetEntry, isDelivered, texelsOf, textureKey } from './assetRegistry';

/**
 * Settlements from art parts (visual overhaul, prototype 2). A settlement is composed, not one picture per combination: a ground clearing, the
 * faction's built-in hall in the centre and houses around it, placed by a per-tier layout. Only presentation: it receives faction, tier and position
 * from the caller (later the campaign's authoritative settlement data, filtered by fog) and never decides anything.
 * Light from the upper left: one soft contact shadow per building, offset down-right. Missing parts are drawn as labelled placeholder blocks.
 */
export interface SettlementView { faction: string; tier: TierId; x: number; y: number; seed: number; /** the settlement hex's terrain: decides the ground clearing (see clearingOn) */ terrain?: string; /** override: false = never a clearing */ ground?: boolean }

/**
 * Director (BV-96): a village in forest stands in a clearing cut out of the jungle; on plains, hills, swamp, coast and river banks the stilt houses
 * stand directly on the land or in the water, with no clearing. Terrains the director has not ruled on (mountains) also get none, until asked.
 */
/** Director (BV-97): villages drawn bigger on the overworld map. Every part, gap and shadow scales together, from the settlement's centre. */
export const SETTLEMENT_SCALE = 1.5;

export const CLEARING_TERRAINS: readonly string[] = ['forest'];
export const clearingOn = (terrain: string | undefined): boolean => !!terrain && CLEARING_TERRAINS.includes(terrain);

/** Art ids per faction (parts not yet delivered fall back to labelled placeholders). */
const PARTS: Record<string, { hall: string; houses: string[] }> = {
  tagalog: { hall: 'settle_lusong_hall', houses: ['settle_lusong_house_a', 'settle_lusong_house_b'] },
  pintado: { hall: 'settle_pintado_hall', houses: ['settle_pintado_house_a', 'settle_pintado_house_b'] },
  moro: { hall: 'settle_sultanates_hall', houses: ['settle_sultanates_house_a', 'settle_sultanates_house_b'] },
  cordillera: { hall: 'settle_highland_hall', houses: ['settle_highland_house_a', 'settle_highland_house_b'] },
};
const GROUND: Partial<Record<TierId, string>> = { smallVillage: 'settle_ground_small' };
/** Building slots per tier, world px from the settlement centre: [x, y, house index or -1 for the hall]. Small Village: hall plus four homes. */
const LAYOUT: Partial<Record<TierId, [number, number, number][]>> = {
  smallVillage: [[0, -4, -1], [-27, -13, 0], [25, -15, 1], [-22, 13, 1], [21, 12, 0]],
};

/** True when this faction and tier have painted art (the campaign map falls back to the older settlement icon otherwise). */
export const hasSettlementArt = (faction: string, tier: TierId): boolean => !!PARTS[faction] && !!LAYOUT[tier];
/** Every settlement art id (for preloading). */
export const SETTLEMENT_ASSETS = [...new Set([...Object.values(PARTS).flatMap((p) => [p.hall, ...p.houses]), ...Object.values(GROUND)])];

export class SettlementLayer {
  readonly objects: Phaser.GameObjects.GameObject[] = [];
  readonly missing = new Set<string>();
  constructor(private readonly scene: Phaser.Scene) {}

  private delivered(id: string): boolean {
    const ok = isDelivered(assetEntry(id)) && this.scene.textures.exists(textureKey(id));
    if (!ok) this.missing.add(id);
    return ok;
  }

  /** The clearing with its rim feathered into the terrain (baked once per asset). */
  private groundTexture(id: string): string {
    const key = `${textureKey(id)}:feather`;
    if (this.scene.textures.exists(key)) return key;
    const src = this.scene.textures.get(textureKey(id)).getSourceImage() as HTMLImageElement, w = src.width, h = src.height;
    const tex = this.scene.textures.createCanvas(key, w, h)!, g = tex.getContext();
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    g.save(); g.translate(w / 2, h / 2); g.scale(1, h / w);
    const gr = g.createRadialGradient(0, 0, w * 0.3, 0, 0, w * 0.5); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.75, 'rgba(0,0,0,0.92)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(-w / 2, -w / 2, w, w); g.restore();
    tex.refresh(); return key;
  }

  private shadowTexture(): string {
    const key = 'settle:shadow';
    if (!this.scene.textures.exists(key)) { const c = this.scene.textures.createCanvas(key, 128, 128)!, g = c.getContext(), gr = g.createRadialGradient(64, 64, 2, 64, 64, 63); gr.addColorStop(0, 'rgba(43,42,64,0.5)'); gr.addColorStop(1, 'rgba(43,42,64,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); c.refresh(); }
    return key;
  }

  private placeholder(x: number, y: number, w: number, label: string, depth: number): void {
    const s = this.scene;
    this.objects.push(s.add.rectangle(x, y - w * 0.4, w, w * 0.8, 0x7a5a8a, 0.85).setStrokeStyle(1, 0xf4ecd8, 0.6).setDepth(depth));
    this.objects.push(s.add.text(x, y - w * 0.4, label, { fontFamily: 'Inter, sans-serif', fontSize: '6px', color: '#f4ecd8' }).setOrigin(0.5).setDepth(depth));
  }

  add(v: SettlementView): void {
    const parts = PARTS[v.faction], layout = LAYOUT[v.tier], ground = GROUND[v.tier];
    const base = v.y * 0.001 + 3, S = SETTLEMENT_SCALE;
    if (ground && v.ground !== false && clearingOn(v.terrain) && this.delivered(ground)) {
      const e = assetEntry(ground);
      this.objects.push(this.scene.add.image(v.x, v.y, this.groundTexture(ground)).setOrigin(e.anchor?.[0] ?? 0.5, e.anchor?.[1] ?? 0.5).setScale(S / texelsOf(e)).setDepth(base));
    }
    if (!parts || !layout) { this.placeholder(v.x, v.y, 40 * S, `${v.faction} ${v.tier}`, base + 0.5); return; }
    // Back to front, so nearer buildings overlap the ones behind.
    for (const [dx, dy, hi] of [...layout].sort((a, b) => a[1] - b[1])) {
      const id = hi < 0 ? parts.hall : parts.houses[(hi + v.seed) % parts.houses.length]!, x = v.x + dx * S, y = v.y + dy * S, e = assetEntry(id), want = (e.size?.w ?? 24) * S, d = base + 0.1 + (dy + 40) * 0.001;
      this.objects.push(this.scene.add.image(x + want * 0.12, y + 1.5, this.shadowTexture()).setDisplaySize(want * 1.15, want * 0.34).setDepth(d - 0.0005));
      if (!this.delivered(id)) { this.placeholder(x, y, want, id.replace('settle_', ''), d); continue; }
      this.objects.push(this.scene.add.image(x, y, textureKey(id)).setOrigin(e.anchor?.[0] ?? 0.5, e.anchor?.[1] ?? 1).setScale(S / texelsOf(e)).setDepth(d));
    }
  }

  destroy(): void { for (const o of this.objects) o.destroy(); this.objects.length = 0; this.missing.clear(); }
}
