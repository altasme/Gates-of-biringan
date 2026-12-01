import Phaser from 'phaser';
import { balance } from '../data/types';
import { MIN_TOUCH } from '../platform/screen';
import { makeProjection, type Projection } from '../render/projection';
import { SoldierRig } from '../render/SoldierRig';
import { getRegimentDef } from '../sim/field/defs';
import { applyFieldCommand, createField, FIELD_STEP, regimentFootprint, stepField, zoneY } from '../sim/field/FieldSim';
import type { FieldSetupEntry, FieldState, RegOrder, Regiment } from '../sim/field/types';
import { Button } from '../ui/Button';

const F = balance.field;
const SOLDIER_SCALE = 1.05;
const TOP = 112, BOTTOM_PAD = 112; // screen rows kept free for the top bar and the bottom panel
const PLAYER: FieldSetupEntry[] = [
  { unit: 'batukan', x: 330, y: 0.84 * F.depth }, { unit: 'tigbangkaw', x: 650, y: 0.84 * F.depth }, { unit: 'tamingan', x: 970, y: 0.84 * F.depth },
  { unit: 'tigpana', x: 490, y: 0.94 * F.depth }, { unit: 'babaylan', x: 810, y: 0.94 * F.depth },
];
const ENEMY: FieldSetupEntry[] = [
  { unit: 'balbal', x: 330, y: 0.15 * F.depth }, { unit: 'balbal', x: 650, y: 0.15 * F.depth }, { unit: 'balbal', x: 970, y: 0.15 * F.depth }, { unit: 'kapre', x: 650, y: 0.06 * F.depth },
];

/**
 * B1-B2 prototype of Battle System v3.1: the angled battlefield, regiments of individual soldiers in formation,
 * selection, move orders and Hold/Advance/Retreat. No combat yet (B4). The sim runs at a fixed 20 Hz; this scene draws it.
 */
export class FieldScene extends Phaser.Scene {
  state!: FieldState;
  selectedId: string | undefined;
  private proj!: Projection;
  private ground!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;
  private rigs = new Map<string, SoldierRig>();
  private banners = new Map<string, Phaser.GameObjects.Text>();
  private info!: Phaser.GameObjects.Text;
  private back!: Button;
  orderBtns = new Map<RegOrder, Button>();
  private casBtn!: Button;
  private resetBtn!: Button;
  private acc = 0;

  constructor() { super('Field'); }

  init(): void {
    this.state = createField([...PLAYER, ...ENEMY]);
    this.selectedId = undefined; this.acc = 0; this.rigs.clear(); this.banners.clear(); this.orderBtns.clear();
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x0d1218);
    this.ground = this.add.graphics().setDepth(0);
    this.overlay = this.add.graphics().setDepth(5);
    this.info = this.add.text(0, 0, '', { fontSize: '22px', color: '#f2e9d0', lineSpacing: 4 }).setDepth(2000).setScrollFactor(0);
    this.back = new Button(this, 0, 0, 'Back', () => this.scene.start('MainMenu'), { width: 160, fontSize: 28 });
    for (const [order, label] of [['hold', 'Hold'], ['advance', 'Advance'], ['retreat', 'Retreat']] as const) {
      this.orderBtns.set(order, new Button(this, 0, 0, label, () => this.selected() && applyFieldCommand(this.state, { type: 'stance', id: this.selectedId as string, order }), { width: 150, fontSize: 26 }));
    }
    this.casBtn = new Button(this, 0, 0, 'Lose 3', () => this.selected() && applyFieldCommand(this.state, { type: 'casualties', id: this.selectedId as string, count: 3 }), { width: 130, fontSize: 24 });
    this.resetBtn = new Button(this, 0, 0, 'Reset', () => this.scene.restart(), { width: 130, fontSize: 24 });
    for (const o of [this.back, ...this.orderBtns.values(), this.casBtn, this.resetBtn]) o.setDepth(2000);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => { if (over.length === 0) this.onTap(p.x, p.y); });
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  private selected(): Regiment | undefined { return this.state.regiments.find((r) => r.id === this.selectedId); }

  private layout(): void {
    const { width, height } = this.scale.gameSize;
    this.cameras.main.setSize(width, height);
    this.proj = makeProjection({ worldWidth: F.width, worldDepth: F.depth, screenWidth: width, top: TOP, bottom: height - BOTTOM_PAD });
    const botY = height - 12 - MIN_TOUCH / 2;
    this.back.setPosition(24 + 80, 24 + MIN_TOUCH / 2);
    let x = 24;
    for (const order of ['hold', 'advance', 'retreat'] as const) { this.orderBtns.get(order)?.setPosition(x + 75, botY); x += 158; }
    this.casBtn.setPosition(width - 24 - 65 - 138, botY); this.resetBtn.setPosition(width - 24 - 65, botY);
    this.info.setPosition(x + 12, height - 12 - MIN_TOUCH + 4).setWordWrapWidth(width - 24 - 2 * 138 - x - 36);
    this.drawGround(width, height);
  }

  private drawGround(width: number, height: number): void {
    const g = this.ground; g.clear();
    g.fillStyle(0x0d1218).fillRect(0, 0, width, height);
    g.fillStyle(0x1f2f22).fillPoints(this.pts(this.proj.quad(0, 0, F.width, F.depth)), true);
    g.lineStyle(3, 0x3c5a43).strokePoints(this.pts(this.proj.quad(0, 0, F.width, F.depth)), true);
    for (let i = 1; i < 10; i++) { // depth cue lines
      const a = this.proj.project(0, (F.depth * i) / 10), b = this.proj.project(F.width, (F.depth * i) / 10);
      g.lineStyle(1, 0x2a4130, 0.7).lineBetween(a.sx, a.sy, b.sx, b.sy);
    }
    for (const [side, color] of [['player', 0x2a4a6b], ['enemy', 0x5a2a2a]] as const) {
      const z = zoneY(side);
      g.fillStyle(color, 0.28).fillPoints(this.pts(this.proj.quad(0, z.y0, F.width, z.y1)), true);
    }
  }

  private pts(flat: number[]): Phaser.Math.Vector2[] {
    const out: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < flat.length; i += 2) out.push(new Phaser.Math.Vector2(flat[i] as number, flat[i + 1] as number));
    return out;
  }

  private onTap(sx: number, sy: number): void {
    const w = this.proj.unproject(sx, sy);
    if (w.y < 0 || w.y > F.depth) return;
    const hit = this.state.regiments.filter((r) => r.side === 'player').find((r) => {
      const f = regimentFootprint(r);
      return Math.abs(w.x - r.x) <= f.halfWidth + 24 && Math.abs(w.y - r.y) <= f.halfDepth + 30;
    });
    if (hit) { this.selectedId = hit.id; return; }
    const sel = this.selected();
    if (sel) applyFieldCommand(this.state, { type: 'move', id: sel.id, x: w.x, y: w.y });
  }

  override update(_t: number, delta: number): void {
    this.acc += Math.min(delta, 250) / 1000;
    while (this.acc >= FIELD_STEP) { stepField(this.state); this.acc -= FIELD_STEP; }
    const alpha = this.acc / FIELD_STEP;
    this.syncRigs(alpha, delta);
    this.drawOverlay(alpha);
    this.updateHud();
  }

  private syncRigs(alpha: number, dt: number): void {
    const live = new Set<string>();
    for (const r of this.state.regiments) {
      const def = getRegimentDef(r.defId);
      for (const s of r.soldiers) {
        live.add(s.id);
        let rig = this.rigs.get(s.id);
        if (!rig) { rig = new SoldierRig(this, s, def); this.rigs.set(s.id, rig); }
        const p = this.proj.project(s.px + (s.x - s.px) * alpha, s.py + (s.y - s.py) * alpha);
        rig.place(p.sx, p.sy, p.scale, s.moving, dt, SOLDIER_SCALE);
      }
      let b = this.banners.get(r.id);
      if (!b) { b = this.add.text(0, 0, '', { fontSize: '20px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5).setDepth(1500); this.banners.set(r.id, b); }
      const f = regimentFootprint(r);
      const top = this.proj.project(r.x + (r.px - r.x) * (1 - alpha), r.y - f.halfDepth);
      b.setPosition(top.sx, top.sy - 62 * top.scale * SOLDIER_SCALE).setText(`${def.name} ${r.soldiers.length}`).setColor(r.side === 'player' ? '#cfe6ff' : '#ffb3b3').setVisible(r.soldiers.length > 0);
    }
    for (const [id, rig] of this.rigs) if (!live.has(id)) { rig.destroy(); this.rigs.delete(id); }
  }

  private drawOverlay(alpha: number): void {
    const g = this.overlay; g.clear();
    const sel = this.selected();
    if (!sel) return;
    const f = regimentFootprint(sel);
    const x = sel.px + (sel.x - sel.px) * alpha, y = sel.py + (sel.y - sel.py) * alpha;
    g.lineStyle(3, 0xe3c878).strokePoints(this.pts(this.proj.quad(x - f.halfWidth - 10, y - f.halfDepth - 12, x + f.halfWidth + 10, y + f.halfDepth + 12)), true);
    if (sel.dest) {
      const a = this.proj.project(sel.x, sel.y), d = this.proj.project(sel.dest.x, sel.dest.y);
      g.lineStyle(2, 0xe3c878, 0.8).lineBetween(a.sx, a.sy, d.sx, d.sy);
      g.lineStyle(4, 0xe3c878).strokeEllipse(d.sx, d.sy, 46 * d.scale, 20 * d.scale);
    }
  }

  private updateHud(): void {
    const sel = this.selected();
    const total = this.state.regiments.reduce((n, r) => n + r.soldiers.length, 0);
    this.info.setText(sel
      ? [`${getRegimentDef(sel.defId).name}: ${sel.soldiers.length}/${getRegimentDef(sel.defId).maxSoldiers} soldiers · order: ${sel.order}`, `Tap the ground to move it. Soldiers on field: ${total}/${F.maxSoldiersOnField}`]
      : ['Tap one of your regiments (blue zone) to select it.', `Soldiers on field: ${total}/${F.maxSoldiersOnField}`]);
    for (const [order, btn] of this.orderBtns) btn.setEnabled(!!sel).setHighlighted(sel?.order === order);
    this.casBtn.setEnabled(!!sel);
  }
}
