import Phaser from 'phaser';
import { type DeviceTestResult, recommend, saveSettings, settings } from '../platform/settings';
import { layer, preloadBattlefield } from '../render/battlefield';
import { UNIT_ART } from '../render/unitArt';
import unitArtLow from '../render/unitArt.low.json';
import { Button } from '../ui/Button';
import { UI, UI_FONT } from '../ui/theme';

/** The figures used as the test crowd: a mix of standard, heavy, tall, giant and fast units. */
const CROWD = ['pintado_warrior', 'pintado_spearman', 'pintado_berserker', 'corrupted_soul', 'tikbalang', 'kapre'];
const LOADS = [30, 60];
const PX_PER_UNIT = 0.75;
const lowMeta = unitArtLow as unknown as Record<string, { px: number }>;

interface Stage { label: string; set: 'high' | 'low'; sprites: number; /** Warm-up stages run but are not reported: phones speed up and slow down in the first seconds (clocks, heat), and the first measured stage must not get an easier start. */ burnIn?: boolean }
const STAGES: Stage[] = [{ label: 'warm-up', set: 'high', sprites: 60, burnIn: true }, ...LOADS.flatMap((n) => (['high', 'low'] as const).map((set) => ({ label: `${set.toUpperCase()} pictures, ${n} soldiers`, set, sprites: n })))];

/** Where the game reads its speed: a fixed, repeatable crowd of animated soldiers on the real battlefield backdrop, drawn at each picture quality. */
export class DeviceTestScene extends Phaser.Scene {
  /** Test hook: milliseconds measured per stage (3000 normally; the smoke test shortens it). */
  private stageMs = 3000;
  private stage = -1;
  private elapsed = 0;
  private frames: number[] = [];
  private sprites: Phaser.GameObjects.Sprite[] = [];
  private results: DeviceTestResult['stages'] = [];
  private status!: Phaser.GameObjects.Text;
  private running = false;
  /** Set when the test is done (read by the smoke test). */
  result?: DeviceTestResult;
  private resultButtons: Button[] = [];

  constructor() { super('DeviceTest'); }

  init(data: { ms?: number; sprites?: number[] }): void {
    this.stageMs = data?.ms ?? 3000; this.stage = -1; this.elapsed = 0; this.frames = []; this.sprites = []; this.results = []; this.running = false; this.result = undefined; this.resultButtons = [];
  }

  preload(): void {
    preloadBattlefield(this);
    for (const id of CROWD) {
      this.load.atlas(`bench-high-${id}`, `art/units/${id}.webp`, `art/units/${id}.json`);
      this.load.atlas(`bench-low-${id}`, `art/units-low/${id}.webp`, `art/units-low/${id}.json`);
    }
  }

  create(): void {
    const { width, height } = this.scale.gameSize;
    const horizon = height - 164;
    this.cameras.main.setBackgroundColor(0x0b0f14);
    layer(this, 'bf-sky', 0, horizon + 25, 0, 1).setDepth(-10).setDisplaySize(Math.max(width, 1640), horizon + 25);
    layer(this, 'bf-far', 0, horizon, 0, 1).setDepth(-9);
    layer(this, 'bf-mid', 0, horizon + 14, 0, 1).setDepth(-8);
    layer(this, 'bf-ground', 0, horizon - 30, 0, 0).setDepth(0);
    for (const set of ['high', 'low']) for (const id of CROWD) {
      const meta = UNIT_ART[id]; if (!meta) continue;
      for (const clip of ['walk', 'attack'] as const) {
        const c = meta.clips[clip]; if (!c) continue;
        this.anims.create({ key: `bench-${set}-${id}:${clip}`, frames: this.anims.generateFrameNames(`bench-${set}-${id}`, { prefix: `${clip}_`, start: 0, end: c.frames - 1 }), frameRate: c.fps, repeat: -1 });
      }
    }
    this.status = this.add.text(width / 2, 70, 'Device test: keep the screen on and do not touch it for about 20 seconds.', { fontFamily: UI_FONT, fontSize: '26px', color: UI.text, stroke: '#0c0a12', strokeThickness: 5, align: 'center' }).setOrigin(0.5).setDepth(100);
    this.nextStage();
  }

  private nextStage(): void {
    for (const s of this.sprites) s.destroy();
    this.sprites = []; this.frames = []; this.elapsed = 0; this.stage++;
    if (this.stage >= STAGES.length) { this.finish(); return; }
    const st = STAGES[this.stage] as Stage, { width, height } = this.scale.gameSize, ground = height - 164 + 21;
    this.status.setText(`Device test ${this.stage + 1} of ${STAGES.length}: ${st.label}`);
    for (let i = 0; i < st.sprites; i++) {
      const id = CROWD[i % CROWD.length] as string, meta = UNIT_ART[id]; if (!meta) continue;
      const scale = id === 'kapre' ? 2.2 : id === 'tikbalang' ? 1.6 : id === 'pintado_berserker' ? 1.25 : 1;
      const px = st.set === 'low' ? lowMeta[id]?.px ?? meta.px : meta.px;
      const x = 40 + ((i * 97) % (width - 80)), y = ground + ((i * 53) % 90) - 20;
      const sp = this.add.sprite(x, y, `bench-${st.set}-${id}`, 'walk_0').setOrigin(meta.origin[0], meta.origin[1]).setScale((i % 2 ? -1 : 1) * (PX_PER_UNIT * scale) / px, (PX_PER_UNIT * scale) / px).setDepth(y);
      sp.play({ key: `bench-${st.set}-${id}:${i % 3 === 0 ? 'attack' : 'walk'}`, startFrame: i % 5 });
      this.sprites.push(sp);
    }
    this.running = true;
  }

  override update(_t: number, delta: number): void {
    if (!this.running) return;
    this.elapsed += delta;
    if (this.elapsed < 700) return; // warm-up: textures upload and animations settle
    this.frames.push(delta);
    if (this.elapsed >= 700 + this.stageMs) {
      const st = STAGES[this.stage] as Stage;
      if (st.burnIn) { this.running = false; this.time.delayedCall(50, () => this.nextStage()); return; }
      const f = [...this.frames].sort((a, b) => a - b), n = f.length;
      const total = f.reduce((a, b) => a + b, 0);
      this.results.push({ label: st.label, set: st.set, sprites: st.sprites, fps: Math.round((n / total) * 10000) / 10, p95: Math.round((f[Math.min(n - 1, Math.floor(n * 0.95))] ?? 0) * 10) / 10, slowPct: Math.round((f.filter((d) => d > 33.4).length / n) * 1000) / 10 });
      this.running = false;
      this.time.delayedCall(50, () => this.nextStage());
    }
  }

  private deviceLine(): string {
    let gpu = 'unknown GPU', maxTex = 0;
    try {
      const gl = (this.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      if (gl && ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
      if (gl) maxTex = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE));
    } catch { /* leave unknown */ }
    return `${gpu} | max texture ${maxTex} | ${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio.toFixed(1)} | ${this.game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas'}`;
  }

  private finish(): void {
    for (const set of ['high', 'low']) for (const id of CROWD) { const k = `bench-${set}-${id}`; if (this.textures.exists(k)) this.textures.remove(k); }
    const result: DeviceTestResult = { at: new Date().toISOString().slice(0, 16).replace('T', ' '), build: __BUILD__, device: this.deviceLine(), stages: this.results, recommended: recommend(this.results) };
    this.result = result; settings.lastTest = result; void saveSettings();
    const { width, height } = this.scale.gameSize;
    this.status.destroy();
    const lines = [
      'DEVICE TEST RESULT', `${result.at}  build ${result.build}`, result.device, '',
      ...result.stages.map((s) => `${s.label.padEnd(30)} ${String(s.fps).padStart(5)} fps   95%: ${String(s.p95).padStart(5)} ms   slow: ${s.slowPct}%`), '',
      `Recommended picture quality: ${result.recommended.toUpperCase()}`,
    ];
    const panel = this.add.rectangle(width / 2, height / 2 - 20, width - 80, 440, 0x0b0816, 0.88).setStrokeStyle(2, UI.gold).setDepth(90);
    this.add.text(panel.x - panel.width / 2 + 28, panel.y - panel.height / 2 + 20, lines.join('\n'), { fontFamily: 'monospace', fontSize: '17px', color: UI.text, lineSpacing: 6, wordWrap: { width: panel.width - 56 } }).setOrigin(0, 0).setDepth(100);
    const y = height - 66;
    this.resultButtons = [
      new Button(this, width / 2 - 340, y, `USE ${result.recommended.toUpperCase()}`, () => { settings.quality = result.recommended; void saveSettings().then(() => location.reload()); }, { width: 300, fontSize: 28 }),
      new Button(this, width / 2, y, 'COPY RESULT', () => { void navigator.clipboard?.writeText(lines.join('\n')).catch(() => undefined); }, { width: 300, fontSize: 28 }),
      new Button(this, width / 2 + 340, y, 'BACK', () => this.scene.start('Settings'), { width: 300, fontSize: 28 }),
    ];
    for (const b of this.resultButtons) b.setDepth(120);
  }
}
