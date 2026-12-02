import Phaser from 'phaser';
import { armiesAt, canMerge, canTransfer, friendsHere, MAX_SQUADS, mergeArmies, totalSoldiers, transferSquad, type Result } from '../sim/campaign/armies';
import { FACTIONS, getDef } from '../sim/battle/defs';
import type { Army, OverworldState } from '../sim/campaign/state';
import { Button } from './Button';
import { UI, UI_FONT } from './theme';

export const armyName = (a: Army): string => `Army ${a.id.replace('army-', '')}`;
const PER_PAGE = 4;

export interface ArmyPanelHooks { onChange: () => void; onDeselect: () => void; onSelect: (id: string) => void; onNext: () => void; onSettlement: (id: string) => void; settlementAt: (a: Army) => string | undefined; isPlayer: (a: Army) => boolean; message: () => string }

/** The selected army's information card and actions (docked on the interface camera), plus the merge and transfer dialogs. All rules live in src/sim/campaign/armies.ts. */
export class ArmyPanel {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private dialog: Phaser.GameObjects.GameObject[] = [];
  btns: Button[] = []; dialogBtns: Button[] = [];
  private mode: 'none' | 'merge' | 'transfer' = 'none';
  private pick?: string; private squad?: string; private page = 0; private msg = '';
  constructor(private scene: Phaser.Scene, private state: OverworldState, private reg: (o: Phaser.GameObjects.GameObject) => void, private hooks: ArmyPanelHooks) {}

  private track<T extends Phaser.GameObjects.GameObject>(list: Phaser.GameObjects.GameObject[], o: T): T { list.push(o); this.reg(o); return o; }
  private clear(): void { for (const o of this.objs) o.destroy(); this.objs = []; this.btns = []; }
  private clearDialog(): void { for (const o of this.dialog) o.destroy(); this.dialog = []; this.dialogBtns = []; }
  hide(): void { this.clear(); this.clearDialog(); this.mode = 'none'; }
  get open(): boolean { return this.mode !== 'none'; }

  /** Show the card for an army (or hide it). Called whenever the selection, position, composition or movement changes. */
  show(armyId: string | undefined): void {
    this.clear(); const a = armyId ? this.state.armies[armyId] : undefined; if (!a) { this.hide(); return; }
    const { height } = this.scene.scale.gameSize;
    const squads = a.squads.map((q) => { const d = getDef(q.unitId); return `${d.name} (${d.classLabel})  ${q.soldiers}/${d.troops}   ${q.id}`; });
    const head = [`${FACTIONS[a.faction]?.name ?? a.faction} - ${armyName(a)}`, `Hex (${a.col}, ${a.row})    Squads ${a.squads.length}/${MAX_SQUADS}    Soldiers ${totalSoldiers(a)}`, `Movement ${a.remainingMovement}/${a.movementAllowance}${this.hooks.isPlayer(a) ? '' : '   (not yours: inspect only)'}`];
    const mine = this.hooks.isPlayer(a), friends = friendsHere(this.state, a), notes: string[] = [];
    if (mine && !friends.length) notes.push('Merge and Transfer need another friendly army on this hex.');
    const m = this.hooks.message(); if (m) notes.push(m);
    this.track(this.objs, this.scene.add.text(16, 64, [...head, '', ...squads, ...(notes.length ? ['', ...notes] : [])].join('\n'), { fontFamily: UI_FONT, fontSize: '19px', color: UI.text, stroke: '#0c0a12', strokeThickness: 3, lineSpacing: 4, backgroundColor: '#0b0816dd', padding: { x: 12, y: 8 }, wordWrap: { width: 600 } }).setDepth(11));
    let x = 16; const y = height - 110;
    const add = (label: string, fn: () => void, w: number, on = true, hi = false): void => { const b = this.track(this.objs, new Button(this.scene, x + w / 2, y + 48, label, fn, { width: w, height: 96, fontSize: 22 }).setDepth(12).setHighlighted(hi).setEnabled(on)); this.btns.push(b); x += w + 12; };
    if (mine) {
      add('MERGE', () => this.openDialog('merge', a), 170, friends.length > 0);
      add('TRANSFER', () => this.openDialog('transfer', a), 200, friends.length > 0);
      const st = this.hooks.settlementAt(a); if (st) add('SETTLEMENT', () => this.hooks.onSettlement(st), 230);
      if (armiesAt(this.state, a).length > 1) add('NEXT ARMY', () => this.hooks.onNext(), 210);
    }
    add('DESELECT', () => this.hooks.onDeselect(), 190);
  }

  private openDialog(mode: 'merge' | 'transfer', a: Army): void { this.mode = mode; this.pick = undefined; this.squad = undefined; this.page = 0; this.msg = ''; this.renderDialog(a.id); }
  private closeDialog(armyId: string): void { this.mode = 'none'; this.clearDialog(); this.show(armyId); }

  private renderDialog(armyId: string): void {
    this.clearDialog(); const a = this.state.armies[armyId]; if (!a) { this.hide(); return; }
    const { width, height } = this.scene.scale.gameSize, friends = friendsHere(this.state, a), T = (x: number, y: number, t: string, size = 20, color: string = UI.text, wrap = 0) => this.track(this.dialog, this.scene.add.text(x, y, t, { fontFamily: UI_FONT, fontSize: `${size}px`, color, stroke: '#0c0a12', strokeThickness: 3, lineSpacing: 3, wordWrap: wrap ? { width: wrap } : undefined }).setDepth(41));
    const B = (x: number, y: number, label: string, fn: () => void, w: number, hi = false, on = true, size = 20): void => { const b = this.track(this.dialog, new Button(this.scene, x + w / 2, y + 48, label, fn, { width: w, height: 96, fontSize: size }).setDepth(42).setHighlighted(hi).setEnabled(on)); this.dialogBtns.push(b); };
    this.track(this.dialog, this.scene.add.rectangle(0, 0, width, height, 0x07050d, 1).setOrigin(0, 0).setDepth(40).setInteractive());
    const merge = this.mode === 'merge', other = this.pick ? this.state.armies[this.pick] : undefined;
    T(24, 14, `${merge ? 'Merge armies' : 'Transfer squads'} - hex (${a.col}, ${a.row})`, 30, UI.goldText);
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
