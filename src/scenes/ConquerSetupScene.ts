import Phaser from 'phaser';
import { Button } from '../ui/Button';
import { TITLE_FONT, UI, UI_FONT } from '../ui/theme';
import { FACTIONS } from '../sim/battle/defs';
import { ASWANG, buildConquerSetup, humanFactionPool, SETUP_RULES, supportedMapSizes } from '../sim/campaign/gameSetup';
import { createOverworld, migrateOverworld, type OverworldState } from '../sim/campaign/state';
import { SaveManager } from '../platform/SaveManager';
import { IndexedDbSaveStorage } from '../platform/IndexedDbSaveStorage';

/**
 * Conquest Mode setup: which human factions take part, which one the player controls (the rest are AI-controlled), difficulty and map size.
 * It only builds a validated setup (sim/campaign/gameSetup.ts) and starts a NEW game from it; Campaign Mode's saves and settings are never touched.
 * Honest labels: difficulty has no gameplay effect yet and the AI factions only pass their turn.
 */
export class ConquerSetupScene extends Phaser.Scene {
  participants: string[] = [humanFactionPool().includes('pintado') ? 'pintado' : humanFactionPool()[0]!];
  player: string | undefined = this.participants[0];
  difficultyIndex = Math.max(0, SETUP_RULES.difficulties.indexOf(SETUP_RULES.defaults.difficulty));
  btns: Button[] = [];
  /** The newest saved Conquest game, if any (a finished game cannot be continued; its result is shown instead). */
  saved?: OverworldState;
  private objs: Phaser.GameObjects.GameObject[] = [];

  constructor() { super('ConquerSetup'); }

  create(): void {
    this.participants = [humanFactionPool().includes('pintado') ? 'pintado' : humanFactionPool()[0]!]; this.player = this.participants[0]; // a fresh setup every time: no stale choices from an earlier game
    this.difficultyIndex = Math.max(0, SETUP_RULES.difficulties.indexOf(SETUP_RULES.defaults.difficulty));
    this.cameras.main.setBackgroundColor(0x0b0f14);
    this.saved = undefined; this.render();
    void new SaveManager(new IndexedDbSaveStorage(), 'conquer').loadNewest<unknown>().then((l) => { const m = l ? migrateOverworld(l.envelope.state) : undefined; if (m && this.scene.isActive()) { this.saved = m; this.render(); } }).catch(() => undefined);
    this.scale.on('resize', this.render, this); this.events.once('shutdown', () => this.scale.off('resize', this.render, this));
  }

  get mapSize(): string { return supportedMapSizes()[0]!.id; }
  get difficulty(): string { return SETUP_RULES.difficulties[this.difficultyIndex]!; }
  /** The setup the current choices make, or why they cannot start a game. Never silently corrected. */
  get result() { return buildConquerSetup({ participants: this.participants, playerFaction: this.player, difficulty: this.difficulty, mapSize: this.mapSize }); }

  toggle(f: string): void { // include or exclude a faction; excluding the player leaves NO player (an explicit error), it never picks someone else
    if (this.participants.includes(f)) { this.participants = this.participants.filter((x) => x !== f); if (this.player === f) this.player = undefined; } else this.participants = [...this.participants, f];
    this.render();
  }
  setPlayer(f: string): void { if (!this.participants.includes(f)) this.participants = [...this.participants, f]; this.player = f; this.render(); }
  /** Raise or lower the number of human factions: add the next excluded faction in registry order, or drop the last participating non-player one. */
  stepCount(d: 1 | -1): void {
    const pool = humanFactionPool();
    if (d === 1) { const next = pool.find((f) => !this.participants.includes(f)); if (next) this.participants = [...this.participants, next]; }
    else { const drop = [...pool].reverse().find((f) => this.participants.includes(f) && f !== this.player); if (drop) this.participants = this.participants.filter((x) => x !== drop); }
    this.render();
  }
  cycleDifficulty(): void { this.difficultyIndex = (this.difficultyIndex + 1) % SETUP_RULES.difficulties.length; this.render(); }

  /** Validate, create a brand-new Conquest game with the chosen setup, and enter the overworld. Returns the problems instead if the setup is invalid. */
  start(): string[] {
    const r = this.result; if (!r.ok) return r.issues;
    const seed = (this.registry.get('worldSeed') as number | undefined) ?? (Date.now() % 100000);
    const st = createOverworld(seed, { mode: 'conquer', humanFactions: r.setup.humanFactions, playerFaction: r.setup.playerFaction, difficulty: r.setup.difficulty, mapSize: r.setup.mapSize });
    this.registry.set('gameMode', 'conquer'); this.registry.set('overworld', st); this.registry.set('worldSeed', st.seed); this.registry.set('newGame', true);
    this.scene.start('World'); return [];
  }

  /** Continue the saved Conquest game (its own save slots; Campaign saves are never touched). */
  continueGame(): void { this.registry.set('gameMode', 'conquer'); this.registry.set('overworld', undefined); this.registry.set('newGame', false); this.scene.start('World'); }

  private render(): void {
    for (const o of this.objs) o.destroy(); this.objs = []; this.btns = [];
    const { width, height } = this.scale.gameSize, r = this.result, pool = humanFactionPool();
    const T = (x: number, y: number, s: string, size = 20, color: string = UI.text, wrap = 0, font = UI_FONT) => { const o = this.add.text(x, y, s, { fontFamily: font, fontSize: `${size}px`, color, stroke: '#0c0a12', strokeThickness: 3, lineSpacing: 4, wordWrap: wrap ? { width: wrap } : undefined }); this.objs.push(o); return o; };
    const B = (x: number, y: number, label: string, fn: () => void, w: number, hi = false, on = true, size = 22) => { const b = new Button(this, x + w / 2, y + 48, label, fn, { width: w, height: 96, fontSize: size }).setHighlighted(hi).setEnabled(on); this.objs.push(b); this.btns.push(b); return b; };
    T(24, 14, 'CONQUEST MODE - NEW GAME', 34, UI.goldText, 0, TITLE_FONT);
    T(24, 62, 'Tap a faction to include or exclude it. Choose YOU on the one you play; the others take AI turns.', 18, UI.textDim, width - 48);
    pool.forEach((f, i) => {
      const inGame = this.participants.includes(f), y = 100 + i * 100, name = FACTIONS[f]!.name;
      B(24, y, `${inGame ? 'IN ' : 'OUT'}  ${name}`, () => this.toggle(f), 420, inGame, true, 20);
      B(456, y, f === this.player ? 'YOU' : inGame ? 'AI' : 'PLAY AS', () => this.setPlayer(f), 150, f === this.player, true, 22);
    });
    const x = 650, w = width - x - 24;
    B(x, 100, `Human factions: ${this.participants.length} of ${pool.length}`, () => undefined, w - 220, false, false, 20);
    B(x + w - 210, 100, '-', () => this.stepCount(-1), 100, false, this.participants.length > 1, 36); B(x + w - 100, 100, '+', () => this.stepCount(1), 100, false, this.participants.length < pool.length, 36);
    B(x, 200, `Difficulty: ${this.difficulty.toUpperCase()}`, () => this.cycleDifficulty(), w, false, true, 22);
    const order = r.ok ? r.setup.turnOrder.map((f, k) => `${k + 1}. ${FACTIONS[f]!.name}${f === r.setup.playerFaction ? ' (you)' : f === ASWANG ? ' (AI, night)' : ' (AI)'}`).join('\n') : 'Turn order: fix the problem below first.';
    T(x, 306, `Turn order each round:\n${order}`, 18, UI.text, w);
    T(x, 484, `Aswang: always included, always last, at night.\nMap: ${supportedMapSizes()[0]!.label} (the only size supported).\nDifficulty will shape how the AI plays; the AI is not built yet, so it has no effect. AI factions only pass their turn.`, 16, UI.textDim, w);
    B(24, height - 106, 'BACK', () => this.scene.start('MainMenu'), 200, false, true, 24);
    B(width - 344, height - 106, 'START GAME', () => { this.start(); }, 320, true, r.ok, 26);
    const sv = this.saved;
    if (sv && !sv.finalResult) B(width - 344 - 16 - 340, height - 106, `CONTINUE - ROUND ${sv.turn}`, () => this.continueGame(), 340, false, true, 22);
    if (sv?.finalResult) T(width - 344 - 16 - 340, height - 98, `Last game: ${sv.finalResult.kind === 'victory' ? 'VICTORY' : 'DEFEAT'} (round ${sv.finalResult.round})`, 19, UI.goldText, 340);
    if (!r.ok) T(240, height - 98, r.issues.join(' '), 18, '#f0b080', sv ? 300 : width - 640);
  }
}
