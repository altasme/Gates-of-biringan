import Phaser from 'phaser';
import { balance, t } from '../data/types';
import { MIN_TOUCH } from '../platform/screen';
import { makeProjection, type Projection } from '../render/projection';
import { SoldierRig } from '../render/SoldierRig';
import { getDef } from '../sim/battle/defs';
import { getRegimentDef } from '../sim/field/defs';
import { applyFieldCommand, canDeploy, createField, deployRegiment, FIELD_STEP, frontline, onFieldSoldiers, stepField } from '../sim/field/FieldSim';
import type { FieldState, RegOrder } from '../sim/field/types';
import { Bar } from '../ui/Bar';
import { Button } from '../ui/Button';

const F = balance.field;
const SOLDIER_SCALE = 1.0;
const DEPLOY = ['batukan', 'tigbangkaw', 'tigpana', 'tamingan', 'babaylan'];
/** Placeholder campaign army and encounter (sizes are not approved yet: see docs/DEVLOG.md). */
const ARMY = ['batukan', 'batukan', 'tigbangkaw', 'tigpana', 'tamingan', 'babaylan'];
const ENEMY = [{ unit: 'balbal', x: 1010 }, { unit: 'balbal', x: 1190 }, { unit: 'kapre', x: 1260 }];

/**
 * Battle System v3.4 foundation: a side-on battlefield, player on the LEFT advancing right, Aswang on the RIGHT advancing
 * left, regiments of individual soldiers, deployment from the left spawn with Command. No combat yet (the rules are not
 * approved): opposing regiments stop where they meet, which forms the frontline. The sim runs at a fixed 20 Hz.
 */
export class FieldScene extends Phaser.Scene {
  state!: FieldState;
  private proj!: Projection;
  private ground!: Phaser.GameObjects.Graphics;
  private line!: Phaser.GameObjects.Graphics;
  private rigs = new Map<string, SoldierRig>();
  private banners = new Map<string, Phaser.GameObjects.Text>();
  private info!: Phaser.GameObjects.Text;
  private cmdBar!: Bar;
  private back!: Button;
  deployBtns = new Map<string, Button>();
  orderBtns = new Map<RegOrder, Button>();
  private casBtn!: Button;
  private resetBtn!: Button;
  private acc = 0;

  constructor() { super('Field'); }

  init(): void {
    this.state = createField({ army: ARMY, enemy: ENEMY });
    this.acc = 0; this.rigs.clear(); this.banners.clear(); this.deployBtns.clear(); this.orderBtns.clear();
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x0d1218);
    this.ground = this.add.graphics().setDepth(0);
    this.line = this.add.graphics().setDepth(4);
    this.info = this.add.text(0, 0, '', { fontSize: '22px', color: '#f2e9d0' }).setDepth(2000);
    this.back = new Button(this, 0, 0, t('battle.back'), () => this.scene.start('MainMenu'), { width: 160, fontSize: 28 });
    this.cmdBar = new Bar(this, 280, 26, 0xe3c878);
    for (const id of DEPLOY) {
      this.deployBtns.set(id, new Button(this, 0, 0, getRegimentDef(id).name, () => deployRegiment(this.state, id), { width: 112, fontSize: 19 }));
    }
    for (const [order, key] of [['hold', 'battle.hold'], ['advance', 'battle.advance'], ['retreat', 'battle.retreat']] as const) {
      this.orderBtns.set(order, new Button(this, 0, 0, t(key), () => applyFieldCommand(this.state, { type: 'order', order }), { width: 122, fontSize: 24 }));
    }
    this.casBtn = new Button(this, 0, 0, 'Lose 3', () => { const f = this.state.regiments.filter((r) => r.side === 'player' && r.soldiers.length).sort((a, b) => b.x - a.x)[0]; if (f) applyFieldCommand(this.state, { type: 'casualties', id: f.id, count: 3 }); }, { width: 100, fontSize: 22 });
    this.resetBtn = new Button(this, 0, 0, 'Reset', () => this.scene.restart(), { width: 100, fontSize: 22 });
    for (const o of [this.back, this.cmdBar, ...this.deployBtns.values(), ...this.orderBtns.values(), this.casBtn, this.resetBtn]) o.setDepth(2000);
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  private layout(): void {
    const { width, height } = this.scale.gameSize;
    this.cameras.main.setSize(width, height);
    this.proj = makeProjection({ worldWidth: F.width, worldDepth: F.depth, screenWidth: width, groundTop: 300, groundBottom: height - 150 });
    const botY = height - 12 - MIN_TOUCH / 2, topY = 24 + MIN_TOUCH / 2;
    this.back.setPosition(24 + 80, topY);
    this.cmdBar.setPosition(width - 24 - 140, topY - 12);
    this.info.setPosition(24 + 180 + 16, topY - 26);
    let x = 24;
    for (const b of this.deployBtns.values()) { b.setPosition(x + 56, botY); x += 118; }
    const leftEnd = x;
    let ox = width - 24;
    for (const order of ['retreat', 'advance', 'hold'] as const) { this.orderBtns.get(order)?.setPosition(ox - 61, botY); ox -= 128; }
    this.casBtn.setPosition((leftEnd + ox) / 2 - 54, botY); this.resetBtn.setPosition((leftEnd + ox) / 2 + 54, botY);
    this.drawGround(width, height);
  }

  /** Scenery is decoration only: its gameplay effects are not defined yet (v3.4 §8). */
  private drawGround(width: number, height: number): void {
    const g = this.ground; g.clear();
    g.fillStyle(0x0f1a2a).fillRect(0, 0, width, 300);
    g.fillStyle(0x1b2c3d).fillRect(0, 210, width, 90);
    g.fillStyle(0x243a4a).fillTriangle(0, 300, 220, 200, 480, 300).fillTriangle(380, 300, 640, 180, 900, 300).fillTriangle(780, 300, 1040, 210, 1320, 300).fillTriangle(1100, 300, 1360, 190, 1700, 300);
    g.fillStyle(0x1f2f22).fillRect(0, 300, width, height - 300);
    g.fillStyle(0x2a4130).fillRect(0, this.proj.groundTop - 8, width, 10);
    // spawn areas
    g.fillStyle(0x2a4a6b, 0.3).fillRect(0, this.proj.groundTop, this.proj.sx(F.playerSpawnX + 40), this.proj.groundBottom - this.proj.groundTop + 30);
    g.fillStyle(0x5a2a2a, 0.3).fillRect(this.proj.sx(F.enemySpawnX - 40), this.proj.groundTop, width - this.proj.sx(F.enemySpawnX - 40), this.proj.groundBottom - this.proj.groundTop + 30);
    for (const tx of [260, 520, 760, 980]) { // decorative trees
      const s = this.proj.sx(tx);
      g.fillStyle(0x3d2b1c).fillRect(s - 4, 262, 8, 38).fillStyle(0x2f5a36).fillCircle(s, 250, 24);
    }
  }

  override update(_t: number, delta: number): void {
    this.acc += Math.min(delta, 250) / 1000;
    while (this.acc >= FIELD_STEP) { stepField(this.state); this.acc -= FIELD_STEP; }
    const alpha = this.acc / FIELD_STEP;
    this.syncRigs(alpha, delta);
    this.drawFrontline();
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
      if (!b) { b = this.add.text(0, 0, '', { fontSize: '18px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5).setDepth(1500); this.banners.set(r.id, b); }
      const top = this.proj.project(r.px + (r.x - r.px) * alpha, 0);
      b.setPosition(top.sx, 0).setText(`${def.name} ${r.soldiers.length}`).setColor(r.side === 'player' ? '#cfe6ff' : '#ffb3b3').setVisible(r.soldiers.length > 0);
    }
    this.stackBanners();
    for (const [id, rig] of this.rigs) if (!live.has(id)) { rig.destroy(); this.rigs.delete(id); }
  }

  /** Stack labels that would overlap so every regiment stays readable. */
  private stackBanners(): void {
    const placed: { x: number; y: number; w: number }[] = [];
    const base = this.proj.groundTop - 74;
    for (const b of [...this.banners.values()].filter((t) => t.visible).sort((a, c) => a.x - c.x)) {
      let y = base;
      for (let guard = 0; guard < 8; guard++) {
        const hit = placed.find((p) => Math.abs(p.x - b.x) < (p.w + b.width) / 2 + 4 && Math.abs(p.y - y) < 22);
        if (!hit) break;
        y -= 22;
      }
      b.setY(y); placed.push({ x: b.x, y, w: b.width });
    }
  }

  /** The frontline is shown where the two armies meet (v3.4 §3), updated every frame. */
  private drawFrontline(): void {
    const g = this.line; g.clear();
    const fl = frontline(this.state);
    if (!fl) return;
    const x = this.proj.sx(fl.x);
    g.lineStyle(fl.contact ? 4 : 2, fl.contact ? 0xffd27f : 0xe3c878, fl.contact ? 0.95 : 0.55);
    for (let y = this.proj.groundTop - 30; y < this.proj.groundBottom + 30; y += 16) g.lineBetween(x, y, x, y + 9);
  }

  private updateHud(): void {
    const s = this.state, C = balance.battle.command;
    this.cmdBar.set(s.command / C.cap, `${t('battle.command')} ${Math.floor(s.command)}/${C.cap}`);
    for (const [id, btn] of this.deployBtns) {
      const left = s.reserve.filter((r) => r.defId === id).length;
      btn.setLabel(`${getRegimentDef(id).name}\n×${left} · ${getDef(id).deployCost}`).setEnabled(canDeploy(s, id) === 'ok');
    }
    const mine = s.regiments.find((r) => r.side === 'player');
    for (const [order, btn] of this.orderBtns) btn.setHighlighted(mine?.order === order);
    this.info.setText(`Soldiers on field ${onFieldSoldiers(s)}/${F.maxSoldiersOnField}`);
  }
}
