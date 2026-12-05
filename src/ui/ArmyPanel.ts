import Phaser from 'phaser';
import { armiesAt, canMerge, compositionOf, canTransfer, friendsHere, MAX_SQUADS, mergeArmies, totalSoldiers, transferSquad, type Result } from '../sim/campaign/armies';
import { FACTIONS, getDef } from '../sim/battle/defs';
import { IconButton } from './hud/IconButton';
import type { CtxAction, CtxSpec } from './hud/ContextPanel';
import { panelFrame } from '../render/gameArt';
import type { Army, OverworldState } from '../sim/campaign/state';
import { Button } from './Button';
import { TITLE_FONT, UI, UI_FONT } from './theme';
import { bake } from './bake';
import { HUD } from './hud/hudStyle';
import { artFaction } from './hud/premium';

export const armyName = (a: Army): string => `Army ${a.id.replace('army-', '')}`;
const PER_PAGE = 4;

export interface ArmyPanelHooks { present: () => void; color: (faction: string) => number; onChange: () => void; onDeselect: () => void; onSelect: (id: string) => void; onNext: () => void; onSettlement: (id: string) => void; settlementAt: (a: Army) => string | undefined; isPlayer: (a: Army) => boolean; message: () => string; /** Could this hex be a settlement site (the approved site rules)? */ canFoundHere: (a: Army) => boolean; onFound: (a: Army) => void }

/** The selected army's information card and actions (docked on the interface camera), plus the merge and transfer dialogs. All rules live in src/sim/campaign/armies.ts. */
export class ArmyPanel {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private dialog: Phaser.GameObjects.GameObject[] = [];
  btns: (Button | IconButton)[] = []; dialogBtns: Button[] = [];
  private mode: 'none' | 'merge' | 'transfer' = 'none';
  private pick?: string; private squad?: string; private page = 0; private msg = '';
  constructor(private scene: Phaser.Scene, private state: OverworldState, private reg: (o: Phaser.GameObjects.GameObject) => void, private hooks: ArmyPanelHooks) {}

  private track<T extends Phaser.GameObjects.GameObject>(list: Phaser.GameObjects.GameObject[], o: T): T { list.push(o); this.reg(o); return o; }
  private clear(): void { for (const o of this.objs) o.destroy(); this.objs = []; this.btns = []; }
  private clearDialog(): void { for (const o of this.dialog) o.destroy(); this.dialog = []; this.dialogBtns = []; }
  hide(): void { this.clear(); this.clearDialog(); this.mode = 'none'; this.current = undefined; }
  /** Esc: close an open Merge / Transfer dialog. */
  closeOpenDialog(): boolean { if (this.mode === 'none' || !this.current) return false; this.closeDialog(this.current); return true; }
  get open(): boolean { return this.mode !== 'none'; }

  /** The army shown in the context panel (BV-106: the card and its actions live in the HUD's one selection panel). */
  current?: string;
  /** Show an army in the context panel (or none). Called whenever the selection, position, composition or movement changes. */
  show(armyId: string | undefined): void { this.current = armyId && this.state.armies[armyId] ? armyId : undefined; if (!this.current) this.clearDialog(); this.hooks.present(); }

  /** The context panel's content for the shown army: what matters now, the composition behind DETAILS, and only the valid actions. */
  contextSpec(): CtxSpec | undefined {
    const a = this.current ? this.state.armies[this.current] : undefined; if (!a) return undefined;
    const mine = this.hooks.isPlayer(a), friends = friendsHere(this.state, a), m = this.hooks.message();
    const lines = [`Movement ${a.remainingMovement}/${a.movementAllowance}    ${a.squads.length}/${MAX_SQUADS} squads    ${totalSoldiers(a)} soldiers`];
    if (m) lines.push(m);
    const details = ['Army composition', ...compositionOf(a).map((g) => `${g.name} (${g.classLabel}): ${g.squads} ${g.squads === 1 ? 'squad' : 'squads'}, ${g.soldiers}/${g.maxSoldiers} soldiers`), `Hex (${a.col}, ${a.row})`];
    if (mine && !friends.length) details.push('Merge and Transfer appear when another of your armies shares this hex.');
    const actions: CtxAction[] = [];
    if (mine) {
      if (friends.length) { actions.push({ label: 'MERGE', icon: 'merge', fn: () => this.openDialog('merge', a), group: 'army' }); actions.push({ label: 'TRANSFER', icon: 'transfer', fn: () => this.openDialog('transfer', a), group: 'army' }); }
      const st = this.hooks.settlementAt(a); if (st) actions.push({ label: 'SETTLEMENT', icon: 'manage', fn: () => this.hooks.onSettlement(st), group: 'army' });
      if (!st && this.hooks.canFoundHere(a)) actions.push({ label: 'FOUND SETTLEMENT', icon: 'manage', fn: () => this.hooks.onFound(a), group: 'army' });
      if (armiesAt(this.state, a).length > 1) actions.push({ label: 'NEXT ARMY', icon: 'next', fn: () => this.hooks.onNext(), group: 'army' });
    }
    actions.push({ label: 'DESELECT', icon: 'deselect', fn: () => this.hooks.onDeselect(), group: 'army' });
    return { key: `army:${a.id}`, portrait: `portrait_general_${artFaction(a.faction)}`, title: armyName(a), chip: this.hooks.color(a.faction), crest: a.faction, subtitle: `${FACTIONS[a.faction]?.name ?? a.faction}${mine ? '' : '  -  not yours: inspect only'}`, subtitleColor: mine ? undefined : '#f0b080', lines, details, actions };
  }

  private openDialog(mode: 'merge' | 'transfer', a: Army): void { this.mode = mode; this.pick = undefined; this.squad = undefined; this.page = 0; this.msg = ''; this.renderDialog(a.id); }
  private closeDialog(armyId: string): void { this.mode = 'none'; this.clearDialog(); this.show(armyId); }

  private renderDialog(armyId: string): void {
    this.clearDialog(); const a = this.state.armies[armyId]; if (!a) { this.hide(); return; }
    const { width, height } = this.scene.scale.gameSize, friends = friendsHere(this.state, a), T = (x: number, y: number, t: string, size = 20, color: string = UI.text, wrap = 0) => this.track(this.dialog, this.scene.add.text(x, y, t, { fontFamily: UI_FONT, fontSize: `${size}px`, color, stroke: '#0c0a12', strokeThickness: 3, lineSpacing: 3, wordWrap: wrap ? { width: wrap } : undefined }).setDepth(41));
    const B = (x: number, y: number, label: string, fn: () => void, w: number, hi = false, on = true, size = 20): void => { const b = this.track(this.dialog, new Button(this.scene, x + w / 2, y + 48, label, fn, { width: w, height: 96, fontSize: size }).setDepth(42).setHighlighted(hi).setEnabled(on)); this.dialogBtns.push(b); };
    // The same stage as the settlement screen: a navy vignette, the painted frame, a gold rule under the header and between the columns.
    const bg = bake(this.scene, `army:bg:${width}x${height}`, width, height, (g) => {
      g.fillStyle(0x07050d, 1).fillRect(0, 0, width, height);
      for (let i = 0; i < 14; i++) g.fillStyle(0x141a30, 0.07).fillEllipse(width / 2, height * 0.46, width * (1.15 - i * 0.06), height * (1.1 - i * 0.055));
    });
    this.track(this.dialog, this.scene.add.image(0, 0, bg).setOrigin(0, 0).setDepth(40).setInteractive());
    const frame = panelFrame(this.scene, 0, 0, width, height); if (frame) this.track(this.dialog, frame.setDepth(40.5));
    const merge = this.mode === 'merge', other = this.pick ? this.state.armies[this.pick] : undefined;
    const rule = (x: number, y: number, w: number, h: number): void => { this.track(this.dialog, this.scene.add.rectangle(x, y, w, h, HUD.rim, 0.55).setOrigin(0, 0).setDepth(40.6)); };
    rule(24, 138, width - 48, 1.5); if (!merge) rule(642, 150, 1.5, height - 190);
    T(24, 14, `${merge ? 'Merge armies' : 'Transfer squads'} - hex (${a.col}, ${a.row})`, 30, UI.goldText).setFontFamily(TITLE_FONT).setFontStyle('bold');
    T(24, 54, `${armyName(a)}: ${a.squads.length}/${MAX_SQUADS} squads   Movement ${a.remainingMovement}/${a.movementAllowance}`, 20, UI.textDim);
    // The check for the current choice, shown before anything is confirmed.
    let check: Result | undefined; let line = merge ? 'Choose the army to absorb.' : 'Choose a squad, then the army that receives it.';
    if (merge && other) { check = canMerge(this.state, a.id, other.id); line = check.ok ? `${armyName(a)} + ${armyName(other)} = ${a.squads.length + other.squads.length}/${MAX_SQUADS} squads. ${armyName(other)} is removed; every squad is kept.` : check.reasons.join(' '); }
    if (!merge && other && this.squad) { check = canTransfer(this.state, a.id, other.id, this.squad); line = check.ok ? `Move ${this.squad} to ${armyName(other)} (${other.squads.length + 1}/${MAX_SQUADS} squads).${a.squads.length === 1 ? ` ${armyName(a)} would be empty and is removed.` : ''}` : check.reasons.join(' '); }
    T(24, 90, line, 20, check ? (check.ok ? UI.goldText : '#f0b080') : UI.text, width - 760);
    B(width - 240, 12, 'CLOSE', () => this.closeDialog(a.id), 216);
    B(width - 500, 12, merge ? 'CONFIRM' : 'TRANSFER', () => this.confirm(a.id), 240, true, !!check?.ok, 22);
    const listA = merge ? [] : a.squads, pages = Math.max(1, Math.ceil(Math.max(listA.length, friends.length) / PER_PAGE));
    if (pages > 1) B(width - 680, 12, `PAGE ${this.page + 1}/${pages}`, () => { this.page = (this.page + 1) % pages; this.renderDialog(a.id); }, 170);
    if (!merge) {
      T(24, 150, 'Squads in this army', 20, UI.goldText);
      listA.slice(this.page * PER_PAGE, this.page * PER_PAGE + PER_PAGE).forEach((q, k) => { const d = getDef(q.unitId); B(24, 176 + k * 100, `${d.name} ${q.soldiers}/${d.troops}  ${q.id}`, () => { this.squad = q.id; this.renderDialog(a.id); }, 600, this.squad === q.id, true, 19); });
    }
    T(merge ? 24 : 660, 150, merge ? 'Friendly armies on this hex' : 'Receiving army', 20, UI.goldText);
    friends.slice(this.page * PER_PAGE, this.page * PER_PAGE + PER_PAGE).forEach((o, k) => B(merge ? 24 : 660, 176 + k * 100, `${armyName(o)}  ${o.squads.length} squads, ${totalSoldiers(o)} soldiers  -> ${merge ? a.squads.length + o.squads.length : o.squads.length + 1}/${MAX_SQUADS}`, () => { this.pick = o.id; this.renderDialog(a.id); }, 600, this.pick === o.id, true, 19));
    if (this.msg) T(24, height - 36, this.msg, 20, '#f0b080', width - 48);
  }

  private confirm(armyId: string): void {
    if (!this.pick) return;
    const r = this.mode === 'merge' ? mergeArmies(this.state, armyId, this.pick) : this.squad ? transferSquad(this.state, armyId, this.pick, this.squad) : { ok: false, reasons: ['Choose a squad.'] };
    if (!r.ok) { this.msg = r.reasons.join(' '); this.renderDialog(armyId); return; }
    const gone = !this.state.armies[armyId]; this.mode = 'none'; this.clearDialog(); this.hooks.onChange(); if (gone) this.hooks.onSelect(this.pick); else this.show(armyId);
  }
}
