import Phaser from 'phaser';
import { balance, t } from '../data/types';
import { haptic } from '../platform/Haptics';
import { MIN_TOUCH } from '../platform/screen';
import { sfx } from '../platform/Sfx';
import { BattleView } from '../render/BattleView';
import { playerAI } from '../sim/battle/BattleAI';
import { applyCommand, createBattle, moraleOf, resultOf, STEP, step } from '../sim/battle/BattleSim';
import { getDef, SCENARIOS } from '../sim/battle/defs';
import type { BattleEvent, BattleState, Order } from '../sim/battle/types';
import { Bar } from '../ui/Bar';
import { Button } from '../ui/Button';

const PAN_SPEED = 900; // world units per second while a pan button is held
const MARGIN = 24;
const BTN = MIN_TOUCH;
const DEPLOY_UNITS = ['batukan', 'tigbangkaw', 'tigpana', 'tamingan', 'babaylan'];
const MORALE_COLOR = { steady: 0x4f86c6, shaken: 0xd9a33c, broken: 0xc94c4c } as const;

export interface BattleSceneData { scenarioId?: string; seed?: number }

/** A playable battle. The sim runs at a fixed 20 Hz; this scene only draws it and sends commands. */
export class BattleScene extends Phaser.Scene {
  state!: BattleState;
  overlay?: Phaser.GameObjects.Container;
  private view!: BattleView;
  private scenarioId = 'comp-balanced';
  private acc = 0;
  private pending: BattleEvent[] = [];
  /** `?speed=N` runs the sim N times faster and `?auto=1` lets the battle AI play (smoke tests, demos). */
  private speed = 1;
  private auto = false;
  private cmdBar!: Bar;
  private moraleBar!: Bar;
  private frenzyBar!: Bar;
  private leftText!: Phaser.GameObjects.Text;
  private mini!: Phaser.GameObjects.Graphics;
  private back!: Button;
  private panLeft!: Button;
  private panRight!: Button;
  private rallyBtn!: Button;
  deployBtns = new Map<string, Button>();
  allBtn!: Button;
  orderBtns = new Map<Order, Button>();
  private lastPan = -Infinity;

  constructor() { super('Battle'); }

  init(data: BattleSceneData): void {
    const q = new URLSearchParams(location.search);
    this.scenarioId = data.scenarioId && SCENARIOS[data.scenarioId] ? data.scenarioId : 'comp-balanced';
    const seed = data.seed ?? (q.has('seed') ? Number(q.get('seed')) : Date.now() % 100000);
    this.speed = Math.max(1, Math.min(16, Number(q.get('speed') ?? 1) || 1));
    this.auto = q.get('auto') === '1';
    this.state = createBattle(this.scenarioId, seed, true);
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
      this.deployBtns.set(id, new Button(this, 0, 0, getDef(id).name, () => applyCommand(this.state, { type: 'deploy', unitId: id }), { width: 112, fontSize: 19 }));
    }
    this.allBtn = new Button(this, 0, 0, t('battle.deployAll'), () => applyCommand(this.state, { type: 'deployAll' }), { width: 96, fontSize: 26 });
    for (const [order, key] of [['hold', 'battle.hold'], ['advance', 'battle.advance'], ['retreat', 'battle.retreat']] as const) {
      this.orderBtns.set(order, new Button(this, 0, 0, t(key), () => applyCommand(this.state, { type: 'order', order }), { width: 122, fontSize: 24 }));
    }
    this.rallyBtn = new Button(this, 0, 0, t('battle.rally'), () => { if (applyCommand(this.state, { type: 'rally' }) === 'ok') sfx.play('ui'); }, { width: 150, fontSize: 28 });
    this.cmdBar = new Bar(this, 280, 26, 0xe3c878);
    this.moraleBar = new Bar(this, 280, 26, MORALE_COLOR.steady);
    this.frenzyBar = new Bar(this, 280, 26, 0xb04a4a);
    this.leftText = this.add.text(0, 0, '', { fontSize: '22px', color: '#e8a0a0', align: 'right' }).setOrigin(1, 0);

    const hud = [this.back, this.panLeft, this.panRight, ...this.deployBtns.values(), this.allBtn, ...this.orderBtns.values(), this.rallyBtn, this.cmdBar, this.moraleBar, this.frenzyBar, this.leftText];
    for (const o of hud) (o as Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth).setScrollFactor(0).setDepth(100);

    // Drag-to-pan; every drag also has the buttons as an alternative.
    let dragX: number | undefined;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => { if (over.length === 0) dragX = p.x; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (dragX !== undefined && p.isDown) { cam.scrollX -= p.x - dragX; dragX = p.x; this.lastPan = this.time.now; } });
    this.input.on('pointerup', () => (dragX = undefined));
    this.input.mouse?.disableContextMenu();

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
    const topY = MARGIN + BTN / 2, botY = height - 12 - BTN / 2;
    this.back.setPosition(MARGIN + 90, topY);
    this.panLeft.setPosition(MARGIN + 180 + 16 + BTN / 2, topY);
    this.panRight.setPosition(MARGIN + 180 + 16 + BTN * 1.5 + 12, topY);
    const rx = width - MARGIN - 140;
    this.cmdBar.setPosition(rx, topY - 32); this.moraleBar.setPosition(rx, topY); this.frenzyBar.setPosition(rx, topY + 32);
    this.leftText.setPosition(width - MARGIN, topY + 52);
    let x = MARGIN;
    for (const b of this.deployBtns.values()) { b.setPosition(x + 56, botY); x += 118; }
    this.allBtn.setPosition(x + 48, botY);
    const leftEnd = x + 96;
    let ox = width - MARGIN;
    for (const order of ['retreat', 'advance', 'hold'] as const) { this.orderBtns.get(order)?.setPosition(ox - 61, botY); ox -= 128; }
    this.rallyBtn.setPosition((leftEnd + ox) / 2, botY);
    if (this.overlay) this.overlay.setPosition(width / 2, height / 2);
  }

  override update(_time: number, delta: number): void {
    const s = this.state;
    this.acc += (Math.min(delta, 250) / 1000) * this.speed; // clamp so a tab switch cannot cause a huge catch-up
    let steps = 0;
    while (this.acc >= STEP && !s.outcome && steps++ < 400) {
      if (this.auto) playerAI(s);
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
    const players = units.filter((u) => u.side === 'player' && u.defId !== 'commander');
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
    this.cmdBar.set(s.command / B.command.cap, `${t('battle.command')} ${Math.floor(s.command)}/${B.command.cap}`);
    const m = moraleOf(s);
    this.moraleBar.set(s.morale / 100, `${t('battle.morale')} ${Math.round(s.morale)} · ${t(`battle.${m}` as 'battle.steady')}`, MORALE_COLOR[m]);
    this.frenzyBar.set(s.frenzy / B.frenzy.max, `Aswang Frenzy ${Math.floor(s.frenzy)}`);
    // Say plainly how much of the enemy is left and when more is coming, so a quiet field never looks like a stuck game.
    const b = s.brood;
    const onField = s.units.filter((u) => u.side === 'enemy').length;
    const left = onField + b.queue.length + b.budget + b.kapreLeft;
    const more = b.budget > 0 || b.kapreLeft > 0;
    const wave = more ? ` · ${t('battle.nextWave')} ${Math.max(0, Math.ceil(b.nextWaveAt - s.time))}s` : '';
    this.leftText.setText(`${t('battle.aswangLeft')} ${left}${wave}`);
    for (const [id, btn] of this.deployBtns) {
      const left2 = s.reserve.filter((r) => r.defId === id).length;
      btn.setLabel(`${getDef(id).name}\n×${left2} · ${getDef(id).deployCost}`).setEnabled(!s.outcome && left2 > 0 && s.command >= getDef(id).deployCost);
    }
    this.allBtn.setEnabled(!s.outcome && s.reserve.length > 0 && s.command >= 1);
    for (const [order, btn] of this.orderBtns) btn.setHighlighted(s.order === order);
    const hasCmd = s.units.some((u) => u.defId === 'commander');
    this.rallyBtn.setLabel(s.rallyCooldown > 0 && hasCmd ? `${t('battle.rally')}\n${Math.ceil(s.rallyCooldown)}s` : t('battle.rally')).setEnabled(!s.outcome && hasCmd && s.rallyCooldown <= 0);
    this.drawMinimap();
  }

  private drawMinimap(): void {
    const { width } = this.scale.gameSize, cam = this.cameras.main, W = balance.battle.fieldWidth;
    const x0 = 24 + 180 + 16 + BTN * 2 + 40, x1 = width - 24 - 300, y = 40, h = 24;
    const mx = (wx: number) => x0 + ((x1 - x0) * wx) / W;
    const g = this.mini; g.clear();
    g.fillStyle(0x000000, 0.5).fillRect(x0, y, x1 - x0, h).lineStyle(2, 0x3c5a43).strokeRect(x0, y, x1 - x0, h);
    for (const u of this.state.units) g.fillStyle(u.side === 'player' ? (u.defId === 'commander' ? 0xe3c878 : 0x6aa0d0) : 0xd07070).fillRect(mx(u.x) - 1.5, y + 4, 3, h - 8);
    g.lineStyle(2, 0xe3c878).strokeRect(mx(cam.scrollX), y - 2, ((x1 - x0) * cam.width) / W, h + 4);
  }

  private showResult(): void {
    const { width, height } = this.scale.gameSize;
    const r = resultOf(this.state);
    sfx.play(r.outcome === 'victory' ? 'victory' : 'defeat'); haptic(r.outcome === 'victory' ? 'light' : 'heavy');
    const title = r.outcome === 'victory' ? t('battle.victory') : r.outcome === 'defeat' ? t('battle.defeat') : t('battle.timeout');
    const m = Math.floor(r.durationSecs / 60), sec = Math.round(r.durationSecs % 60);
    const cmd = r.commander === 'none' ? '' : `${t('battle.commander')}: ${r.commander === 'dead' ? t('battle.fell') : t('battle.alive')}`;
    const dim = this.add.rectangle(0, 0, 2000, 1000, 0x000000, 0.65).setInteractive();
    const panel = this.add.rectangle(0, 0, 640, 500, 0x16202b).setStrokeStyle(4, 0xc9a24b);
    const head = this.add.text(0, -200, title, { fontFamily: 'serif', fontSize: '64px', color: r.outcome === 'victory' ? '#e3c878' : '#e8a0a0' }).setOrigin(0.5);
    const body = this.add.text(0, -40, [
      `${t('battle.lost')}: ${r.playerKilled.length}`, `${t('battle.survived')}: ${r.survivors.length}`,
      `${t('battle.enemiesSlain')}: ${r.enemyKilled}`, `${t('battle.duration')}: ${m}:${String(sec).padStart(2, '0')}`,
      ...(cmd ? [cmd] : []), `${t('battle.seed')}: ${r.seed}`,
    ], { fontSize: '28px', color: '#f2e9d0', align: 'center', lineSpacing: 6 }).setOrigin(0.5);
    const again = new Button(this, -150, 190, t('battle.again'), () => this.scene.restart({ scenarioId: this.scenarioId }), { width: 260 });
    const menu = new Button(this, 150, 190, t('battle.menu'), () => this.scene.start('MainMenu'), { width: 260 });
    this.children.remove(again); this.children.remove(menu);
    this.overlay = this.add.container(width / 2, height / 2, [dim, panel, head, body, again, menu]).setScrollFactor(0).setDepth(200);
    this.overlay.setSize(640, 500);
    this.layout();
  }
}
