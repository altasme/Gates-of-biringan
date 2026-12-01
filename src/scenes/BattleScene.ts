import Phaser from 'phaser';
import { balance, t } from '../data/types';
import { BattleView } from '../render/BattleView';
import { applyCommand, createBattle, resultOf, STEP, step } from '../sim/battle/BattleSim';
import { getDef, SCENARIOS } from '../sim/battle/defs';
import type { BattleEvent, BattleState, Order } from '../sim/battle/types';
import { Button } from '../ui/Button';

const PAN_SPEED = 900; // world units per second while a pan button is held
const MARGIN = 24;
const BTN = 96;
const DEPLOY_UNITS = ['batukan', 'tigbangkaw', 'tigpana'];

export interface BattleSceneData { scenarioId?: string; seed?: number }

/** Phase 1: a playable battle. The sim runs at a fixed 20 Hz; this scene only draws it and sends commands. */
export class BattleScene extends Phaser.Scene {
  private state!: BattleState;
  private view!: BattleView;
  private scenarioId = 'test-1';
  private acc = 0;
  private pending: BattleEvent[] = [];
  private cmdText!: Phaser.GameObjects.Text;
  private cmdBar!: Phaser.GameObjects.Rectangle;
  private frenzyText!: Phaser.GameObjects.Text;
  private mini!: Phaser.GameObjects.Graphics;
  private back!: Button;
  private panLeft!: Button;
  private panRight!: Button;
  private deployBtns = new Map<string, Button>();
  private allBtn!: Button;
  private orderBtns = new Map<Order, Button>();
  private overlay?: Phaser.GameObjects.Container;
  /** Time of the last manual pan; auto-follow resumes a few seconds after it. */
  private lastPan = -Infinity;

  constructor() { super('Battle'); }

  init(data: BattleSceneData): void {
    this.scenarioId = data.scenarioId && SCENARIOS[data.scenarioId] ? data.scenarioId : 'test-1';
    this.state = createBattle(this.scenarioId, data.seed ?? (Date.now() % 100000), true);
    this.acc = 0; this.pending = []; this.overlay = undefined; this.lastPan = -Infinity;
    this.deployBtns.clear(); this.orderBtns.clear();
  }

  create(): void {
    const { fieldWidth, fieldHeight } = balance.battle;
    const cam = this.cameras.main;
    cam.setBackgroundColor(this.state.night ? 0x070b12 : 0x10161d);

    const top = (720 - fieldHeight) / 2;
    const ground = this.state.night ? 0x172233 : 0x1c2a1f, edge = this.state.night ? 0x2a3b57 : 0x3c5a43;
    this.add.rectangle(fieldWidth / 2, top + fieldHeight / 2, fieldWidth, fieldHeight, ground).setStrokeStyle(4, edge);
    this.add.rectangle(fieldWidth / 2, 540 + 4, fieldWidth, 8, edge);
    for (let i = 1; i < 3; i++) this.add.rectangle((fieldWidth / 3) * i, top + fieldHeight / 2, 2, fieldHeight, edge, 0.6);
    this.add.rectangle(balance.battle.baseXPlayer - 60, 540 - 50, 120, 100, 0x2a4a6b).setStrokeStyle(3, 0x6aa0d0);
    this.add.rectangle(balance.battle.baseXEnemy + 60, 540 - 50, 120, 100, 0x5a2a2a).setStrokeStyle(3, 0xd07070);
    this.add.text(8, 540 - 130, t('battle.baseYou'), { fontSize: '24px', color: '#9cc3e8' }).setOrigin(0, 0.5);
    this.add.text(fieldWidth - 8, 540 - 130, t('battle.baseEnemy'), { fontSize: '24px', color: '#e8a0a0' }).setOrigin(1, 0.5);

    this.view = new BattleView(this);
    this.mini = this.add.graphics().setScrollFactor(0).setDepth(100);

    this.back = new Button(this, 0, 0, t('battle.back'), () => this.scene.start('MainMenu'), { width: 180, fontSize: 28 });
    this.panLeft = new Button(this, 0, 0, t('battle.panLeft'), () => undefined, { width: BTN });
    this.panRight = new Button(this, 0, 0, t('battle.panRight'), () => undefined, { width: BTN });
    Button.hold(this.panLeft, (dt) => { cam.scrollX -= (PAN_SPEED * dt) / 1000; this.lastPan = this.time.now; });
    Button.hold(this.panRight, (dt) => { cam.scrollX += (PAN_SPEED * dt) / 1000; this.lastPan = this.time.now; });

    for (const id of DEPLOY_UNITS) {
      this.deployBtns.set(id, new Button(this, 0, 0, getDef(id).name, () => applyCommand(this.state, { type: 'deploy', unitId: id }), { width: 200, fontSize: 24 }));
    }
    this.allBtn = new Button(this, 0, 0, t('battle.deployAll'), () => applyCommand(this.state, { type: 'deployAll' }), { width: 120, fontSize: 28 });
    for (const [order, key] of [['hold', 'battle.hold'], ['advance', 'battle.advance'], ['retreat', 'battle.retreat']] as const) {
      this.orderBtns.set(order, new Button(this, 0, 0, t(key), () => applyCommand(this.state, { type: 'order', order }), { width: 150, fontSize: 26 }));
    }
    this.cmdText = this.add.text(0, 0, '', { fontSize: '26px', color: '#f2e9d0' }).setOrigin(1, 0.5);
    this.cmdBar = this.add.rectangle(0, 0, 200, 12, 0xe3c878).setOrigin(1, 0.5);
    this.frenzyText = this.add.text(0, 0, '', { fontSize: '22px', color: '#e8a0a0', align: 'right', lineSpacing: 4 }).setOrigin(1, 0);

    const hud = [this.back, this.panLeft, this.panRight, ...this.deployBtns.values(), this.allBtn, ...this.orderBtns.values(), this.cmdText, this.cmdBar, this.frenzyText];
    for (const o of hud) (o as Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth).setScrollFactor(0).setDepth(100);

    // Drag-to-pan; every drag also has the buttons as an alternative.
    let dragX: number | undefined;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => { if (over.length === 0) dragX = p.x; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (dragX !== undefined && p.isDown) { cam.scrollX -= p.x - dragX; dragX = p.x; this.lastPan = this.time.now; } });
    this.input.on('pointerup', () => (dragX = undefined));

    this.layout();
    cam.scrollX = 0;
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => { this.scale.off('resize', this.layout, this); this.view.destroy(); });
  }

  private layout(): void {
    const { width, height } = this.scale.gameSize;
    const cam = this.cameras.main;
    cam.setSize(width, height);
    cam.setBounds(0, 0, balance.battle.fieldWidth, 720); // wider screens show more of the lane
    const topY = MARGIN + BTN / 2, botY = height - MARGIN / 2 - BTN / 2;
    this.back.setPosition(MARGIN + 90, topY);
    this.panLeft.setPosition(MARGIN + 180 + 16 + BTN / 2, topY);
    this.panRight.setPosition(MARGIN + 180 + 16 + BTN * 1.5 + 12, topY);
    this.cmdText.setPosition(width - MARGIN, topY - 18);
    this.cmdBar.setPosition(width - MARGIN, topY + 10);
    this.frenzyText.setPosition(width - MARGIN, topY + 26);
    let x = MARGIN;
    for (const b of this.deployBtns.values()) { b.setPosition(x + 100, botY); x += 208; }
    this.allBtn.setPosition(x + 60, botY);
    x = width - MARGIN;
    for (const order of ['retreat', 'advance', 'hold'] as const) { this.orderBtns.get(order)?.setPosition(x - 75, botY); x -= 158; }
    if (this.overlay) this.overlay.setPosition(width / 2, height / 2);
  }

  override update(_time: number, delta: number): void {
    const s = this.state;
    this.acc += Math.min(delta, 250) / 1000; // clamp so a tab switch cannot cause a huge catch-up
    while (this.acc >= STEP && !s.outcome) {
      step(s);
      this.acc -= STEP;
      this.pending.push(...s.events);
      s.events = [];
    }
    if (s.outcome) this.acc = 0;
    const events = this.pending; this.pending = [];
    this.view.update(s, events, s.outcome ? 1 : this.acc / STEP, delta);
    this.autoFollow(delta);
    this.updateHud();
    if (s.outcome && !this.overlay) this.showResult();
  }

  /** Keep the front line in view unless the player is panning by hand. */
  private autoFollow(dtMs: number): void {
    if (this.time.now - this.lastPan < 3000) return;
    const cam = this.cameras.main, units = this.state.units;
    const players = units.filter((u) => u.side === 'player');
    if (players.length === 0) return;
    const front = Math.max(...players.map((u) => u.x));
    const foes = units.filter((u) => u.side === 'enemy');
    const nearest = foes.length ? foes.reduce((a, b) => (Math.abs(a.x - front) < Math.abs(b.x - front) ? a : b)).x : front;
    const focus = Math.abs(nearest - front) < 700 ? (front + nearest) / 2 : front + 150;
    const target = Phaser.Math.Clamp(focus - cam.width / 2, 0, balance.battle.fieldWidth - cam.width);
    cam.scrollX += (target - cam.scrollX) * Math.min(1, dtMs * 0.004);
  }

  private updateHud(): void {
    const s = this.state, B = balance.battle;
    this.cmdText.setText(`${t('battle.command')} ${Math.floor(s.command)}/${B.command.cap}`);
    this.cmdBar.setSize(200 * (s.command / B.command.cap), 12);
    // Say plainly how much of the enemy is left and when more is coming, so a quiet field never looks like a stuck game.
    const b = s.brood;
    const onField = s.units.filter((u) => u.side === 'enemy').length;
    const left = onField + b.queue.length + b.budget + b.kapreLeft;
    const more = b.budget > 0 || b.kapreLeft > 0;
    const wave = more ? ` · ${t('battle.nextWave')} ${Math.max(0, Math.ceil(b.nextWaveAt - s.time))}s` : '';
    this.frenzyText.setText(`${t('battle.aswangLeft')} ${left}${wave}\nFrenzy ${Math.floor(s.frenzy)}`);
    for (const [id, btn] of this.deployBtns) {
      const left = s.reserve.filter((r) => r.defId === id).length;
      btn.setLabel(`${getDef(id).name} ×${left}`).setEnabled(!s.outcome && left > 0 && s.command >= getDef(id).deployCost);
    }
    this.allBtn.setEnabled(!s.outcome && s.reserve.length > 0 && s.command >= 1);
    for (const [order, btn] of this.orderBtns) btn.setHighlighted(s.order === order);
    this.drawMinimap();
  }

  private drawMinimap(): void {
    const { width } = this.scale.gameSize, cam = this.cameras.main, W = balance.battle.fieldWidth;
    const x0 = 24 + 180 + 16 + BTN * 2 + 40, x1 = width - 24 - 240, y = 40, h = 24;
    const mx = (wx: number) => x0 + ((x1 - x0) * wx) / W;
    const g = this.mini; g.clear();
    g.fillStyle(0x000000, 0.5).fillRect(x0, y, x1 - x0, h).lineStyle(2, 0x3c5a43).strokeRect(x0, y, x1 - x0, h);
    for (const u of this.state.units) g.fillStyle(u.side === 'player' ? 0x6aa0d0 : 0xd07070).fillRect(mx(u.x) - 1.5, y + 4, 3, h - 8);
    g.lineStyle(2, 0xe3c878).strokeRect(mx(cam.scrollX), y - 2, ((x1 - x0) * cam.width) / W, h + 4);
  }

  private showResult(): void {
    const { width, height } = this.scale.gameSize;
    const r = resultOf(this.state);
    const title = r.outcome === 'victory' ? t('battle.victory') : r.outcome === 'defeat' ? t('battle.defeat') : t('battle.timeout');
    const m = Math.floor(r.durationSecs / 60), sec = Math.round(r.durationSecs % 60);
    const dim = this.add.rectangle(0, 0, 2000, 1000, 0x000000, 0.65).setInteractive();
    const panel = this.add.rectangle(0, 0, 640, 480, 0x16202b).setStrokeStyle(4, 0xc9a24b);
    const head = this.add.text(0, -190, title, { fontFamily: 'serif', fontSize: '64px', color: r.outcome === 'victory' ? '#e3c878' : '#e8a0a0' }).setOrigin(0.5);
    const body = this.add.text(0, -35, [
      `${t('battle.lost')}: ${r.playerKilled.length}`, `${t('battle.survived')}: ${r.survivors.length}`,
      `${t('battle.enemiesSlain')}: ${r.enemyKilled}`, `${t('battle.duration')}: ${m}:${String(sec).padStart(2, '0')}`,
      `${t('battle.seed')}: ${r.seed}`,
    ], { fontSize: '30px', color: '#f2e9d0', align: 'center', lineSpacing: 8 }).setOrigin(0.5);
    const again = new Button(this, -150, 180, t('battle.again'), () => this.scene.restart({ scenarioId: this.scenarioId }), { width: 260 });
    const menu = new Button(this, 150, 180, t('battle.menu'), () => this.scene.start('MainMenu'), { width: 260 });
    this.overlay = this.add.container(width / 2, height / 2, [dim, panel, head, body, again, menu]).setScrollFactor(0).setDepth(200);
    this.overlay.setSize(640, 480);
    // Move the buttons into the container after creation so they stay in the overlay's coordinate space.
    this.children.remove(again); this.children.remove(menu);
    this.overlay.add([again, menu]);
    this.layout();
  }
}
