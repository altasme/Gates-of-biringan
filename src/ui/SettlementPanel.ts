import Phaser from 'phaser';
import { BUILDINGS, buildingDef, displayName, RESOURCES, tierDef, type Resource } from '../sim/campaign/catalog';
import { activeEffects, canBuild, canUpgrade, cancelProject, constructionCapacity, demolish, isActive, moveProject, pauseProject, pendingEffects, populationCapacity, queueBuild, queueUpgrade, resumeProject, tierRequirements, upgradeTier } from '../sim/campaign/buildings';
import { factionCeiling, factionStock, localCapacity, overCapacity } from '../sim/campaign/inventory';
import { recruitableUnits } from '../sim/campaign/recruitment';
import type { OverworldState, Settlement } from '../sim/campaign/state';
import { Button } from './Button';
import { UI, UI_FONT } from './theme';

type Mode = 'main' | 'pick' | 'tier';
const PER_PAGE = 4;

/** Settlement building management (full-screen modal on the interface camera). Every rule lives in src/sim/campaign; this only displays and calls it. */
export class SettlementPanel {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private mode: Mode = 'main';
  private slot = 0;
  private page = 0;
  private msg = '';
  private confirmDemolish = false;
  btns: Button[] = [];

  constructor(private scene: Phaser.Scene, private state: OverworldState, private id: string, private reg: (o: Phaser.GameObjects.GameObject) => void, private onChange: () => void, private onClose: () => void) { this.render(); }

  private get s(): Settlement { return this.state.settlements[this.id]!; }
  destroy(): void { for (const o of this.objs) o.destroy(); this.objs = []; this.btns = []; }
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
    this.text(24, 14, `${s.name} - ${tier.name}${tier.placeholder ? ' [placeholder values]' : ''}`, 30, UI.goldText);
    this.text(24, 54, `Population ${s.population}/${populationCapacity(s)}   Construction ${s.projects.filter((p) => p.state !== 'queued').length}/${constructionCapacity(s)}   Status: ${s.status}   Recruits: ${recruitableUnits(s).join(', ') || 'none yet'}`, 20, UI.textDim);
    const res = RESOURCES.map((r) => `${r[0]!.toUpperCase()}${r.slice(1)} ${s.inventory[r]}/${localCapacity(s, r)}${overCapacity(s, r) ? ' OVER CAPACITY' : ''}`).join('   ');
    this.text(24, 82, `Settlement: ${res}`, 20);
    this.text(24, 108, `Faction (all stores + Treasury): ${RESOURCES.map((r) => `${r} ${factionStock(this.state, s.faction, r)}/${factionCeiling(this.state, s.faction, r)}`).join('   ')}`, 20, UI.textDim);
    this.button(width - 240, 12, 'CLOSE', () => { this.destroy(); this.onClose(); }, 216, false, 24);
    this.button(width - 460, 12, this.mode === 'tier' ? 'SLOTS' : 'TIER', () => { this.mode = this.mode === 'tier' ? 'main' : 'tier'; this.msg = ''; this.render(); }, 200, this.mode === 'tier', 24);
    // Slot strip (touch buttons are at least 96 px, so slots are a row of numbered buttons; the list below names them)
    this.text(24, 140, `Building slots (${s.buildings.length}) - tap a number`, 20, UI.goldText);
    if (this.slot >= s.buildings.length) this.slot = 0;
    s.buildings.forEach((b, i) => this.button(24 + i * 104, 168, String(i + 1), () => { this.slot = i; this.mode = 'main'; this.msg = ''; this.confirmDemolish = false; this.render(); }, 96, this.slot === i, 28));
    this.text(24, 282, s.buildings.map((b, i) => { const p = s.projects.find((x) => x.slot === i); return `${i + 1}. ${b ? `${buildingDef(b.id).name} L${b.level}  ${isActive(s, i) ? 'ACTIVE' : 'INACTIVE'}` : p ? `${buildingDef(p.building).name} (under construction)` : 'Empty'}${p ? `  [${p.state} ${p.turnsLeft}t]` : ''}`; }).join('\n'), 20, UI.text, 620);
    if (this.mode === 'pick') this.renderPick(width); else if (this.mode === 'tier') this.renderTier(width); else this.renderSlot(width);
    this.text(24, height - 34, this.msg, 20, '#f0b080', width - 48);
  }

  private renderSlot(width: number): void {
    const s = this.s, i = this.slot, b = s.buildings[i], x = 680, p = s.projects.find((q) => q.slot === i);
    if (b) {
      const def = buildingDef(b.id), lv = def.levels[b.level - 1]!, flag = lv.mapping ? ' [mapping from SPEC 5.4]' : lv.placeholder ? ' [placeholder]' : '';
      this.text(x, 140, `${displayName(b.id, s.faction)} level ${b.level}${flag}`, 24, UI.goldText);
      const eff = [...activeEffects(s).filter((e) => e.building === b.id).map((e) => `ACTIVE: ${e.effect.note ?? e.effect.type}`), ...pendingEffects(s).filter((e) => e.building === b.id).map((e) => `PENDING (no effect yet): ${e.effect.note ?? e.effect.type}`)];
      this.text(x, 176, `${isActive(s, i) ? 'Active' : 'INACTIVE - a prerequisite is missing.'}\n${eff.join('\n')}`, 19, UI.text, width - x - 24);
      if (!p) {
        const up = canUpgrade(s, i), next = def.levels[b.level];
        this.button(x, 330, next ? `UPGRADE ${costLabel(next.cost)} ${next.turns}t` : 'MAX LEVEL', () => this.act(() => queueUpgrade(this.state, this.id, i), 'Upgrade started.'), 300, up.ok, 22);
        this.button(x + 316, 330, this.confirmDemolish ? 'CONFIRM' : 'DEMOLISH', () => { if (this.confirmDemolish) this.act(() => demolish(this.state, this.id, i), 'Demolished.'); else { this.confirmDemolish = true; this.msg = 'Demolishing refunds nothing (unapproved placeholder). Tap again to confirm.'; this.render(); } }, 200, this.confirmDemolish, 22);
      }
    } else if (!p) {
      this.text(x, 140, `Empty slot ${i + 1}`, 24, UI.goldText);
      this.button(x, 180, 'BUILD...', () => { this.mode = 'pick'; this.page = 0; this.msg = ''; this.render(); }, 280, true, 26);
    } else this.text(x, 140, `${buildingDef(p.building).name} under construction`, 24, UI.goldText);
    this.text(x, 452, `Projects${s.projects.length > 2 ? ` (first 2 of ${s.projects.length})` : ''}`, 20, UI.goldText);
    if (!s.projects.length) this.text(x, 482, 'None', 20, UI.textDim);
    s.projects.slice(0, 2).forEach((q, k) => {
      const y = 480 + k * 100 - (k ? 0 : 0);
      this.text(x, y + 20, `${buildingDef(q.building).name} ${q.kind === 'upgrade' ? `-> L${q.toLevel}` : 'new'}\n${q.state}${q.interrupted ? ' (interrupted)' : ''} ${q.turnsLeft}t`, 19, UI.text, 220);
      let bx = x + 230;
      if (q.state === 'active') { this.button(bx, y, 'PAUSE', () => this.act(() => pauseProject(s, q.id)), 130, false, 19); bx += 140; }
      if (q.state === 'paused') { this.button(bx, y, 'RESUME', () => this.act(() => resumeProject(s, q.id)), 130, false, 19); bx += 140; }
      if (q.state === 'queued') { this.button(bx, y, 'UP', () => this.act(() => moveProject(s, q.id, -1)), 96, false, 19); this.button(bx + 100, y, 'DN', () => this.act(() => moveProject(s, q.id, 1)), 96, false, 19); bx += 200; }
      this.button(bx, y, 'CANCEL', () => this.act(() => cancelProject(this.state, this.id, q.id), 'Cancelled (no refund, unapproved placeholder).'), 130, false, 19);
    });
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
    const s = this.s, x = 680, t = tierRequirements(s);
    if (!t.next) { this.text(x, 142, 'Highest tier reached.', 22, UI.goldText); return; }
    this.text(x, 142, `Upgrade to ${tierDef(t.next).name}${t.placeholder ? ' [placeholder requirements]' : ''}`, 22, UI.goldText);
    this.text(x, 180, t.items.map((i) => `${i.met ? 'OK ' : 'NEED'}  ${i.label}: ${i.have}/${i.need}`).join('\n'), 19, UI.text, width - x - 24);
    this.text(x, 180 + t.items.length * 28 + 10, `New tier: ${tierDef(t.next).slots} slots (${tierDef(t.next).placeholder ? 'placeholder' : 'approved'}). Resources are spent when the upgrade starts.`, 18, UI.textDim, width - x - 24);
    this.button(x, 500, 'UPGRADE TIER', () => this.act(() => upgradeTier(this.state, this.id), 'Settlement upgraded.'), 300, t.ok, 24);
  }
}
const costLabel = (c: Partial<Record<Resource, number>>): string => RESOURCES.map((r) => (c[r] ? `${r[0]!.toUpperCase()}${c[r]}` : '')).filter(Boolean).join(' ') || 'free';
