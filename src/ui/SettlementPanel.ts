import Phaser from 'phaser';
import { getDef } from '../sim/battle/defs';
import { BUILDINGS, buildingDef, displayName, RESOURCES, tierDef, type Effect, type Resource } from '../sim/campaign/catalog';
import { canBuild, describeBuilding, canUpgrade, cancelProject, constructionCapacity, demolish, moveProject, pauseProject, populationCapacity, carriedCount, projectRows, slotsUsed, queueBuild, queueUpgrade, resumeProject, tierRequirements, upgradeTier } from '../sim/campaign/buildings';
import { factionCeiling, factionOverCapacity, factionStock, localCapacity, overCapacity } from '../sim/campaign/inventory';
import { recruitableUnits } from '../sim/campaign/recruitment';
import type { OverworldState, Settlement } from '../sim/campaign/state';
import { devSetPopulation } from '../sim/campaign/dev';
import { NAME_MAX } from '../sim/campaign/names';
import { renameProblem, renameSettlement } from '../sim/campaign/state';
import { promptText, closePrompt } from './textPrompt';
import { Button } from './Button';
import { UI, UI_FONT } from './theme';

type Mode = 'main' | 'pick' | 'tier' | 'projects';
const PER_PAGE = 4;

/** Settlement building management (full-screen modal on the interface camera). Every rule lives in src/sim/campaign; this only displays and calls it. */
export class SettlementPanel {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private mode: Mode = 'main';
  private projPage = 0;
  private slot = 0;
  private page = 0;
  private msg = '';
  private confirmDemolish = false;
  btns: Button[] = [];

  constructor(private scene: Phaser.Scene, private state: OverworldState, private id: string, private reg: (o: Phaser.GameObjects.GameObject) => void, private onChange: () => void, private onClose: () => void, private dev = false) { this.render(); }

  private get s(): Settlement { return this.state.settlements[this.id]!; }
  destroy(): void { for (const o of this.objs) o.destroy(); this.objs = []; this.btns = []; closePrompt(); }
  private add<T extends Phaser.GameObjects.GameObject>(o: T): T { this.objs.push(o); this.reg(o); return o; }
  private text(x: number, y: number, t: string, size = 20, color: string = UI.text, wrap = 0): Phaser.GameObjects.Text {
    return this.add(this.scene.add.text(x, y, t, { fontFamily: UI_FONT, fontSize: `${size}px`, color, stroke: '#0c0a12', strokeThickness: 3, lineSpacing: 3, wordWrap: wrap ? { width: wrap } : undefined }).setDepth(41));
  }
  private button(x: number, y: number, label: string, fn: () => void, w = 200, hi = false, size = 22): Button {
    const b = this.add(new Button(this.scene, x + w / 2, y + 48, label, fn, { width: w, height: 96, fontSize: size }).setDepth(42).setHighlighted(hi)); this.btns.push(b); return b;
  }
  private act(fn: () => { ok: boolean; reasons: string[] }, done = ''): void {
    const r = fn(); this.msg = r.ok ? done : r.reasons.join(' '); this.confirmDemolish = false; this.onChange(); this.render();
  }

  render(): void {
    this.destroy();
    const { width, height } = this.scene.scale.gameSize, s = this.s, tier = tierDef(s.tier);
    this.add(this.scene.add.rectangle(0, 0, width, height, 0x07050d, 1).setOrigin(0, 0).setDepth(40).setInteractive());
    this.text(24, 14, `${s.name} - ${tier.name}`, 30, UI.goldText);
    this.text(24, 54, `Population ${s.population}/${populationCapacity(s)}   Construction ${s.projects.filter((p) => p.state !== 'queued').length}/${constructionCapacity(s)}   Status: ${s.status}   Recruits: ${recruitableUnits(s).map((u) => getDef(u).name).join(', ') || 'none yet'}`, 20, UI.textDim);
    const res = RESOURCES.map((r) => `${r[0]!.toUpperCase()}${r.slice(1)} ${s.inventory[r]}/${localCapacity(s, r)}${overCapacity(s, r) ? ' OVER CAPACITY' : ''}`).join('   ');
    this.text(24, 82, `Settlement: ${res}`, 20);
    this.text(24, 108, `Faction (all stores + Treasury): ${RESOURCES.map((r) => `${r} ${factionStock(this.state, s.faction, r)}/${factionCeiling(this.state, s.faction, r)}${factionOverCapacity(this.state, s.faction, r) ? " OVER" : ""}`).join('   ')}`, 20, UI.textDim);
    const bw = 150, bx = (k: number): number => width - 24 - bw - k * (bw + 10); // header buttons from the right: CLOSE, TIER, PROJECTS, RENAME
    this.button(bx(0), 12, 'CLOSE', () => { this.destroy(); this.onClose(); }, bw, false, 22);
    this.button(bx(1), 12, this.mode === 'tier' ? 'SLOTS' : 'TIER', () => { this.mode = this.mode === 'tier' ? 'main' : 'tier'; this.msg = ''; this.render(); }, bw, this.mode === 'tier', 22);
    this.button(bx(2) - 40, 12, `PROJECTS ${s.projects.length}`, () => { this.mode = this.mode === 'projects' ? 'main' : 'projects'; this.projPage = 0; this.msg = ''; this.render(); }, bw + 40, this.mode === 'projects', 20);
    this.button(bx(3) - 40, 12, 'RENAME', () => this.startRename(), bw, false, 22);
    // Slot strip (touch buttons are at least 96 px, so slots are rows of numbered buttons; the list below names them). Carried buildings (kept after a tier upgrade) have a button too but use no slot.
    const used = slotsUsed(s), capSlots = tier.buildingSlots, carried = carriedCount(s), per = 6, rows = Math.ceil(s.buildings.length / per);
    this.text(24, 140, `Building slots ${used}/${capSlots} used. Buildings: ${s.buildings.filter((b) => b).length} (${carried} carried, no slot) - tap a number`, 20, UI.goldText);
    if (this.slot >= s.buildings.length) this.slot = 0;
    s.buildings.forEach((b, i) => this.button(24 + (i % per) * 104, 168 + Math.floor(i / per) * 100, String(i + 1), () => { this.slot = i; this.mode = 'main'; this.msg = ''; this.confirmDemolish = false; this.render(); }, 96, this.slot === i, 28));
    this.text(24, 168 + rows * 100 + 8, s.buildings.map((b, i) => { const p = s.projects.find((x) => x.slot === i); return `${i + 1}. ${b ? `${buildingDef(b.id).name} L${b.level}${b.carried ? ' (carried)' : ''}  ${stateTag(s, i)}` : p ? `${buildingDef(p.building).name} (under construction)` : 'Empty'}${p ? `  [${p.state} ${p.turnsLeft}t]` : ''}`; }).join('\n'), rows > 1 ? 18 : 20, UI.text, 620);
    if (this.mode === 'pick') this.renderPick(width); else if (this.mode === 'tier') this.renderTier(width); else if (this.mode === 'projects') this.renderProjects(width); else this.renderSlot(width);
    this.text(24, height - 34, this.msg, 20, '#f0b080', width - 48);
  }

  private renderSlot(width: number): void {
    const s = this.s, i = this.slot, b = s.buildings[i], x = 680, p = s.projects.find((q) => q.slot === i);
    if (b) {
      const def = buildingDef(b.id), lv = def.levels[b.level - 1]!, flag = lv.mapping ? ' [mapping from SPEC 5.4]' : lv.placeholder ? ' [placeholder]' : '';
      this.text(x, 140, `${displayName(b.id, s.faction)} level ${b.level}${flag}`, 24, UI.goldText);
      const r = describeBuilding(s, i)!;
      const head = r.operational ? (r.inEffect.length && r.pending.length ? 'ACTIVE - some effects work now, others are PENDING' : r.pending.length ? 'ACTIVE - but its effect is PENDING (not implemented yet)' : 'ACTIVE - effect in use') : `INACTIVE - NOT OPERATING. Missing: ${r.missing.map((m) => `${buildingDef(m.building).name} L${m.level}`).join(', ')}`;
      const lines = [head, ...r.inEffect.map((e) => `IN EFFECT: ${effectText(e)}`), ...r.idle.map((e) => `NOT APPLIED (inactive): ${effectText(e)}`), ...r.pending.map((e) => `PENDING${r.operational ? '' : ' and inactive'}: ${effectText(e)}`)];
      this.text(x, 176, lines.join('\n'), 19, r.operational ? UI.text : '#f0b080', width - x - 24);
      if (!p) {
        const up = canUpgrade(s, i), next = def.levels[b.level];
        this.button(x, 330, next ? `UPGRADE ${costLabel(next.cost)} ${next.turns}t` : 'MAX LEVEL', () => this.act(() => queueUpgrade(this.state, this.id, i), 'Upgrade started.'), 300, up.ok, 22);
        this.button(x + 316, 330, this.confirmDemolish ? 'CONFIRM' : 'DEMOLISH', () => { if (this.confirmDemolish) this.act(() => demolish(this.state, this.id, i), 'Demolished.'); else { this.confirmDemolish = true; this.msg = 'Demolishing refunds nothing (unapproved placeholder). Tap again to confirm.'; this.render(); } }, 200, this.confirmDemolish, 22);
      }
    } else if (!p) {
      this.text(x, 140, `Empty slot ${i + 1}`, 24, UI.goldText);
      this.button(x, 180, 'BUILD...', () => { this.mode = 'pick'; this.page = 0; this.msg = ''; this.render(); }, 280, true, 26);
    } else this.text(x, 140, `${buildingDef(p.building).name} under construction`, 24, UI.goldText);
    this.text(x, 452, `Construction projects: ${s.projects.length} (${s.projects.filter((q) => q.state !== 'queued').length} running of ${constructionCapacity(s)} at a time).${s.projects.length ? ' Open PROJECTS to manage them.' : ''}`, 19, UI.textDim, width - x - 24);
  }

  /** Every project, four to a page, with its progress and controls. The settlement's construction capacity only limits how many run at once, never how many are listed. */
  private renderProjects(width: number): void {
    const s = this.s, rows = projectRows(s), pages = Math.max(1, Math.ceil(rows.length / 4)); if (this.projPage >= pages) this.projPage = pages - 1;
    this.text(24, 140, `Construction projects: ${rows.length} (${rows.filter((r) => r.state === 'active').length} running of ${constructionCapacity(s)} at a time)${pages > 1 ? `   page ${this.projPage + 1}/${pages}` : ''}`, 20, UI.goldText);
    if (pages > 1) this.button(width - 24 - 170, 130, `PAGE ${this.projPage + 1}/${pages}`, () => { this.projPage = (this.projPage + 1) % pages; this.render(); }, 170, false, 20);
    if (!rows.length) this.text(24, 180, 'No projects. Choose an empty slot and BUILD, or upgrade a building.', 20, UI.textDim);
    rows.slice(this.projPage * 4, this.projPage * 4 + 4).forEach((q, k) => {
      const y = 176 + k * 100, x = 24;
      this.text(x, y + 12, `${q.label}\n${q.state}${q.interrupted ? ' (interrupted)' : ''} - ${q.done}/${q.total} turns`, 20, UI.text, 330);
      this.add(this.scene.add.rectangle(x, y + 78, 300, 8, 0x0c0a12, 1).setOrigin(0, 0.5).setDepth(41)); this.add(this.scene.add.rectangle(x, y + 78, Math.max(1, 300 * (q.done / q.total)), 8, 0xe3c878, 1).setOrigin(0, 0.5).setDepth(42));
      let bx = 372;
      if (q.state === 'active') { this.button(bx, y, 'PAUSE', () => this.act(() => pauseProject(s, q.id)), 150, false, 20); bx += 160; }
      if (q.state === 'paused') { this.button(bx, y, 'RESUME', () => this.act(() => resumeProject(s, q.id)), 150, false, 20); bx += 160; }
      if (q.state === 'queued') { this.button(bx, y, 'UP', () => this.act(() => moveProject(s, q.id, -1)), 96, false, 20); this.button(bx + 104, y, 'DOWN', () => this.act(() => moveProject(s, q.id, 1)), 110, false, 20); bx += 224; }
      this.button(bx, y, 'CANCEL', () => this.act(() => cancelProject(this.state, this.id, q.id), 'Cancelled (no refund, unapproved placeholder).'), 150, false, 20);
    });
  }

  /** Rename this settlement: a text dialog, validated, applied at once. The id never changes, so every reference stays valid. */
  startRename(): void {
    promptText({ title: 'Rename settlement', value: this.s.name, max: NAME_MAX, validate: (v) => renameProblem(this.state, this.id, v), onConfirm: (v) => { this.rename(v); } });
  }
  rename(name: string): { ok: boolean; reason?: string } {
    const reason = renameProblem(this.state, this.id, name); if (reason) { this.msg = reason; this.render(); return { ok: false, reason }; }
    renameSettlement(this.state, this.id, name); this.msg = `Renamed to ${this.s.name}.`; this.onChange(); this.render(); return { ok: true };
  }

  private renderPick(width: number): void {
    const s = this.s, x = 680, list = BUILDINGS.filter((d) => !d.id.startsWith('_')), pages = Math.ceil(list.length / PER_PAGE);
    this.text(x, 138, `Build in slot ${this.slot + 1}  (page ${this.page + 1}/${pages})`, 20, UI.goldText);
    list.slice(this.page * PER_PAGE, this.page * PER_PAGE + PER_PAGE).forEach((d, k) => {
      const l1 = d.levels[0]!, can = canBuild(this.state, s, d.id, this.slot), y = 168 + k * 100;
      this.button(x, y, `${d.name}  ${costLabel(l1.cost)}  ${l1.turns}t${l1.mapping ? ' [map]' : l1.placeholder ? ' [ph]' : ''}`, () => { if (can.ok) this.act(() => queueBuild(this.state, this.id, d.id, this.slot), `${d.name} started.`); else { this.msg = `${d.name}: ${can.reasons.join(' ')}`; this.render(); } }, width - x - 24, can.ok, 19);
    });
    this.button(x, 168 + PER_PAGE * 100, 'PREV', () => { this.page = (this.page + pages - 1) % pages; this.render(); }, 140, false, 20);
    this.button(x + 160, 168 + PER_PAGE * 100, 'NEXT', () => { this.page = (this.page + 1) % pages; this.render(); }, 140, false, 20);
    this.button(x + 320, 168 + PER_PAGE * 100, 'BACK', () => { this.mode = 'main'; this.render(); }, 140, false, 20);
  }

  private renderTier(width: number): void {
    const s = this.s, x = 680, t = tierRequirements(this.state, s);
    if (!t.next) { this.text(x, 142, 'Highest tier reached.', 22, UI.goldText); return; }
    this.text(x, 142, `Upgrade to ${tierDef(t.next).name}${t.placeholder ? ' [placeholder requirements]' : ''}`, 22, UI.goldText);
    this.text(x, 180, t.items.map((i) => `${i.met ? 'OK ' : 'NEED'}  ${i.label}: ${i.have}/${i.need}`).join('\n'), 19, UI.text, width - x - 24);
    if (!t.items[0]!.met) this.text(x, 180 + t.items.length * 28 + 70, 'Population growth is not implemented yet, so this cannot be met in normal play (unresolved design blocker).', 18, '#f0b080', width - x - 24);
    this.text(x, 180 + t.items.length * 28 + 10, `New tier: ${tierDef(t.next).buildingSlots} building slots (${tierDef(t.next).placeholder ? 'placeholder' : 'approved'}). Resources are spent when the upgrade starts.`, 18, UI.textDim, width - x - 24);
    if (this.dev) this.button(x + 320, 500, `DEV: POP ${t.items[0]!.need}`, () => { devSetPopulation(this.state, this.id, t.items[0]!.need); this.msg = 'DEV ONLY: population set directly (growth is not implemented).'; this.onChange(); this.render(); }, 300, false, 20);
    this.button(x, 500, 'UPGRADE TIER', () => this.act(() => upgradeTier(this.state, this.id), 'Settlement upgraded.'), 300, t.ok, 24);
  }
}
const costLabel = (c: Partial<Record<Resource, number>>): string => RESOURCES.map((r) => (c[r] ? `${r[0]!.toUpperCase()}${c[r]}` : '')).filter(Boolean).join(' ') || 'free';

const effectText = (e: Effect): string => e.note ?? [e.type, e.resource, e.class, e.amount !== undefined ? `+${e.amount}` : '', e.capacity !== undefined ? `cap ${e.capacity}` : '', e.baseHpBonusPct ? `+${e.baseHpBonusPct}% base HP` : ''].filter(Boolean).join(' ');
/** Slot list tag: never shows an inactive building as operational. */
const stateTag = (s: Settlement, i: number): string => { const r = describeBuilding(s, i)!; return r.operational ? (r.pending.length ? (r.inEffect.length ? 'ACTIVE (some effects pending)' : 'ACTIVE (effect pending)') : 'ACTIVE') : (r.pending.length ? 'INACTIVE (effect pending)' : 'INACTIVE'); };
