import Phaser from 'phaser';
import { getDef } from '../sim/battle/defs';
import { BUILDINGS, branchesFor, buildingDef, displayDescription, displayName, levelName, supportsBuilding, RESOURCES, tierDef, type Effect, type Resource } from '../sim/campaign/catalog';
import { branchNeed, canBuild, describeBuilding, canUpgrade, cancelProject, constructionCapacity, demolish, moveProject, pauseProject, populationCapacity, carriedCount, projectRows, slotsUsed, queueBuild, queueUpgrade, resumeProject, tierRequirements, upgradeTier } from '../sim/campaign/buildings';
import { factionCeiling, factionOverCapacity, factionStock, localCapacity, overCapacity } from '../sim/campaign/inventory';
import type { OverworldState, Settlement } from '../sim/campaign/state';
import { devSetPopulation } from '../sim/campaign/dev';
import { NAME_MAX } from '../sim/campaign/names';
import { assignSquad, availableRecruits, formArmy, garrisonOf, jobsOf, militaryPersonnel, queueRecruit, recruitOptions, replenishCost, replenishSquad, returnToRecruits, RECRUIT } from '../sim/campaign/recruitment';
import { armiesAt } from '../sim/campaign/armies';
import { armyName } from './ArmyPanel';
import { renameProblem, renameSettlement } from '../sim/campaign/state';
import { promptText, closePrompt } from './textPrompt';
import { Button } from './Button';
import { UI, UI_FONT } from './theme';
import { buildingArt, panelFrame } from '../render/gameArt';
import { textureKey } from '../render/campaign/assetRegistry';

type Mode = 'main' | 'pick' | 'tier' | 'projects' | 'recruit';
const PER_PAGE = 4;

/** Settlement building management (full-screen modal on the interface camera). Every rule lives in src/sim/campaign; this only displays and calls it. */
export class SettlementPanel {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private mode: Mode = 'main';
  /** Recruit view: false = recruit new squads, true = top up or stand down squads standing here (BV-109). */
  private reinforce = false;
  private projPage = 0;
  private recCls: string | undefined;
  private garPage = 0;
  private slot = 0;
  private page = 0;
  private msg = '';
  private confirmDemolish = false;
  btns: Button[] = [];

  constructor(private scene: Phaser.Scene, private state: OverworldState, private id: string, private reg: (o: Phaser.GameObjects.GameObject) => void, private onChange: () => void, private onClose: () => void, private dev = false) { this.render(); }

  /** Open a view directly (the HUD's RECRUIT navigation opens the recruitment view). */
  setMode(m: Mode): void { this.mode = m; this.msg = ''; this.render(); }

  private get s(): Settlement { return this.state.settlements[this.id]!; }
  destroy(): void { for (const o of this.objs) o.destroy(); this.objs = []; this.btns = []; closePrompt(); }
  /** The painted frame around the whole panel (ui_panel_frame), over the dark backdrop. */
  private frame(width: number, height: number): void { const f = panelFrame(this.scene, 0, 0, width, height); if (f) this.add(f.setDepth(40.5)); }
  /** The painted building (or scaffold) at the right of the slot view, if there is art for it; returns the width it takes. */
  private art(id: string | undefined, width: number): number {
    if (!id || !this.scene.textures.exists(textureKey(id))) return 0;
    const im = this.add(this.scene.add.image(width - 40, 318, textureKey(id)).setOrigin(1, 1).setDepth(41)); im.setScale(Math.min(150 / im.width, 150 / im.height)); return im.displayWidth + 24;
  }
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
    if (s.faction !== this.state.faction) { // read-only: another faction's settlement offers no management at all (the simulation refuses these actions too)
      this.add(this.scene.add.rectangle(0, 0, width, height, 0x07050d, 1).setOrigin(0, 0).setDepth(40).setInteractive()); this.frame(width, height);
      this.text(24, 14, `${s.name} - ${tier.name}`, 26, UI.goldText); this.text(24, 60, 'This settlement belongs to another faction. You cannot manage it.', 22);
      this.button(width - 24 - 134, 12, 'CLOSE', () => { this.destroy(); this.onClose(); }, 134, false, 20); return;
    }
    this.add(this.scene.add.rectangle(0, 0, width, height, 0x07050d, 1).setOrigin(0, 0).setDepth(40).setInteractive()); this.frame(width, height);
    this.text(24, 14, `${s.name} - ${tier.name}`, 26, UI.goldText);
    this.text(24, 54, `Population ${s.population}/${populationCapacity(s)} (Available Recruits ${availableRecruits(s)}, Military Personnel ${militaryPersonnel(this.state, s.faction)})  Construction ${s.projects.filter((p) => p.state !== 'queued').length}/${constructionCapacity(s)}  ${s.status}`, 17);
    const res = RESOURCES.map((r) => `${r[0]!.toUpperCase()}${r.slice(1)} ${s.inventory[r]}/${localCapacity(s, r)}${overCapacity(s, r) ? '!' : ''}`).join('  ');
    this.text(24, 82, `Here: ${res}${RESOURCES.some((r) => overCapacity(s, r)) ? '  (! = over capacity)' : ''}`, 17);
    this.text(24, 108, `Faction (all stores + Treasury): ${RESOURCES.map((r) => `${r} ${factionStock(this.state, s.faction, r)}/${factionCeiling(this.state, s.faction, r)}${factionOverCapacity(this.state, s.faction, r) ? " OVER" : ""}`).join('   ')}`, 20, UI.textDim);
    let hx = width - 24; const place = (w: number): number => { hx -= w; const at = hx; hx -= 8; return at; }; // header buttons from the right, side by side: CLOSE, TIER, PROJECTS, RENAME, RECRUIT
    this.button(place(134), 12, 'CLOSE', () => { this.destroy(); this.onClose(); }, 134, false, 20);
    this.button(place(134), 12, this.mode === 'tier' ? 'SLOTS' : 'TIER', () => { this.mode = this.mode === 'tier' ? 'main' : 'tier'; this.msg = ''; this.render(); }, 134, this.mode === 'tier', 20);
    this.button(place(170), 12, `PROJECTS ${s.projects.length}`, () => { this.mode = this.mode === 'projects' ? 'main' : 'projects'; this.projPage = 0; this.msg = ''; this.render(); }, 170, this.mode === 'projects', 18);
    this.button(place(134), 12, 'RENAME', () => this.startRename(), 134, false, 20);
    this.button(place(148), 12, 'RECRUIT', () => { this.mode = this.mode === 'recruit' ? 'main' : 'recruit'; this.reinforce = false; this.garPage = 0; this.msg = ''; this.render(); }, 148, this.mode === 'recruit', 20);
    // Slot strip (touch buttons are at least 96 px, so slots are rows of numbered buttons; the list below names them). Carried buildings (kept after a tier upgrade) have a button too but use no slot.
    if (this.mode !== 'projects' && this.mode !== 'recruit') { // the slot strip belongs to the slot, build and tier views; the projects and recruitment views use the whole panel
      const used = slotsUsed(s), capSlots = tier.buildingSlots, carried = carriedCount(s), per = 6, rows = Math.ceil(s.buildings.length / per);
      this.text(24, 140, `Building slots ${used}/${capSlots} used. Buildings: ${s.buildings.filter((b) => b).length} (${carried} carried, no slot) - tap a number`, 20, UI.goldText);
      if (this.slot >= s.buildings.length) this.slot = 0;
      s.buildings.forEach((b, i) => this.button(24 + (i % per) * 104, 168 + Math.floor(i / per) * 100, String(i + 1), () => { this.slot = i; this.mode = 'main'; this.msg = ''; this.confirmDemolish = false; this.render(); }, 96, this.slot === i, 28));
      this.text(24, 168 + rows * 100 + 8, s.buildings.map((b, i) => { const p = s.projects.find((x) => x.slot === i); return `${i + 1}. ${b ? `${buildingDef(b.id).name} L${b.level}${b.carried ? ' (carried)' : ''}  ${stateTag(s, i)}` : p ? `${buildingDef(p.building).name} (under construction)` : 'Empty'}${p ? `  [${p.state} ${p.turnsLeft}t]` : ''}`; }).join('\n'), rows > 1 ? 18 : 20, UI.text, 620);
    }
    if (this.mode === 'pick') this.renderPick(width); else if (this.mode === 'tier') this.renderTier(width); else if (this.mode === 'projects') this.renderProjects(width); else if (this.mode === 'recruit') this.renderRecruit(width); else this.renderSlot(width);
    this.text(24, height - 34, this.msg, 20, '#f0b080', width - 48);
  }

  private renderSlot(width: number): void {
    const s = this.s, i = this.slot, b = s.buildings[i], x = 680, p = s.projects.find((q) => q.slot === i);
    const room = this.art(buildingArt(b?.id ?? p?.building, !!p), width);
    if (b) {
      const def = buildingDef(b.id), lv = def.levels[b.level - 1]!, flag = lv.mapping ? ' [mapping from SPEC 5.4]' : lv.placeholder ? ' [placeholder]' : '';
      const chosen = branchesFor(b.id, s.faction).find((q) => q.id === b.branch);
      this.text(x, 140, `${levelName(b.id, b.level, s.faction)} (${displayName(b.id, s.faction)}) level ${b.level}${flag}${chosen ? ` - ${chosen.name}` : ''}`, 22, UI.goldText);
      if (!supportsBuilding(b.id, s.faction)) this.text(x, 300, 'CAPTURED - another faction\'s building: kept at its level, its effects are OFF. Demolish it to free the slot.', 18, '#f0b080', width - x - 24);
      const r = describeBuilding(s, i)!;
      const head = r.operational ? (r.inEffect.length && r.pending.length ? 'ACTIVE - some effects work now, others are PENDING' : r.pending.length ? 'ACTIVE - but its effect is PENDING (not implemented yet)' : 'ACTIVE - effect in use') : `INACTIVE - NOT OPERATING. Missing: ${r.missing.map((m) => `${buildingDef(m.building).name} L${m.level}`).join(', ')}`;
      const lines = [head, ...r.inEffect.map((e) => `IN EFFECT: ${effectText(e)}`), ...r.idle.map((e) => `NOT APPLIED (inactive): ${effectText(e)}`), ...r.pending.map((e) => `PENDING${r.operational ? '' : ' and inactive'}: ${effectText(e)}`)];
      lines.unshift(displayDescription(b.id, s.faction));
      this.text(x, 176, lines.join('\n'), 19, r.operational ? UI.text : '#f0b080', width - x - 24 - room);
      if (!p) {
        const next = def.levels[b.level], need = branchNeed(s, i);
        if (need.required && next) {
          this.text(x, 280, 'Choose ONE specialization (permanent, exclusive; effects are PENDING until their system exists):', 17, UI.textDim, width - x - 24);
          branchesFor(b.id, s.faction).filter((q) => need.options.includes(q.id)).forEach((q, k) => { const up = canUpgrade(s, i, this.state.faction, q.id); this.button(x + k * 316, 330, `${q.name} ${costLabel(next.cost)} ${next.turns}t`, () => this.act(() => queueUpgrade(this.state, this.id, i, this.state.faction, q.id), 'Upgrade started.'), 300, up.ok, 17); });
        } else { const up = canUpgrade(s, i, this.state.faction);
        this.button(x, 330, next ? `UPGRADE ${costLabel(next.cost)} ${next.turns}t` : 'MAX LEVEL', () => this.act(() => queueUpgrade(this.state, this.id, i, this.state.faction), 'Upgrade started.'), 300, up.ok, 22); }
        this.button(x + 316, 330, this.confirmDemolish ? 'CONFIRM' : 'DEMOLISH', () => { if (this.confirmDemolish) this.act(() => demolish(this.state, this.id, i, this.state.faction), 'Demolished.'); else { this.confirmDemolish = true; this.msg = 'Demolishing refunds nothing (unapproved placeholder). Tap again to confirm.'; this.render(); } }, 200, this.confirmDemolish, 22);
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
      if (q.state === 'active') { this.button(bx, y, 'PAUSE', () => this.act(() => pauseProject(s, q.id, this.state.faction)), 150, false, 20); bx += 160; }
      if (q.state === 'paused') { this.button(bx, y, 'RESUME', () => this.act(() => resumeProject(s, q.id, this.state.faction)), 150, false, 20); bx += 160; }
      if (q.state === 'queued') { this.button(bx, y, 'UP', () => this.act(() => moveProject(s, q.id, -1, this.state.faction)), 96, false, 20); this.button(bx + 104, y, 'DOWN', () => this.act(() => moveProject(s, q.id, 1, this.state.faction)), 110, false, 20); bx += 224; }
      this.button(bx, y, 'CANCEL', () => this.act(() => cancelProject(this.state, this.id, q.id, this.state.faction), 'Cancelled (no refund, unapproved placeholder).'), 150, false, 20);
    });
  }

  /** Optional top-up and stand-down of the squads standing at this settlement (waiting squads and armies on its hex). Each replacement soldier costs 1 Available Recruit (= 1 Population) plus the per-soldier Gold and Food; stand-down returns soldiers to the recruits, never automatically. */
  private renderReinforce(width: number): void {
    const s = this.s, rows: { id: string; army?: string; unitId: string; soldiers: number }[] = [...garrisonOf(s).map((q) => ({ id: q.id, unitId: q.unitId, soldiers: q.soldiers })), ...armiesAt(this.state, s).filter((a) => a.faction === s.faction).flatMap((a) => a.squads.map((q) => ({ id: q.id, army: a.id, unitId: q.unitId, soldiers: q.soldiers })))];
    const per = 4, pages = Math.max(1, Math.ceil(rows.length / per)); if (this.garPage >= pages) this.garPage = 0;
    this.text(24, 140, `Squads here: ${rows.length}. Top up: 1 Available Recruit and 1 Population per soldier, plus Gold and Food per soldier. Stand down: soldiers go back to the recruits (no refund).${pages > 1 ? `  (page ${this.garPage + 1}/${pages})` : ''}`, 17, UI.goldText, width - 340);
    if (pages > 1) this.button(width - 24 - 140, 170, 'PAGE', () => { this.garPage = (this.garPage + 1) % pages; this.render(); }, 140, false, 18);
    if (!rows.length) this.text(24, 200, 'No squads are standing here.', 20, UI.textDim);
    rows.slice(this.garPage * per, this.garPage * per + per).forEach((q, k) => {
      const y = 200 + k * 100, max = getDef(q.unitId).troops, room = max - q.soldiers, c = replenishCost(q.unitId, Math.max(1, room));
      this.text(24, y + 8, `${getDef(q.unitId).name}${q.army ? ` (in ${armyName(this.state.armies[q.army]!)})` : ' (waiting)'}\n${q.soldiers}/${max} soldiers${room > 0 ? `  - full top-up: Gold ${c.gold ?? 0}, Food ${c.food ?? 0}, Population ${room}` : '  - full'}`, 18, UI.text, 560);
      this.button(600, y, '+1', () => this.act(() => replenishSquad(this.state, this.id, q.id, 1, this.state.faction), 'Soldier added.'), 110, false, 20).setEnabled(room > 0);
      this.button(720, y, 'FILL', () => this.act(() => replenishSquad(this.state, this.id, q.id, room, this.state.faction), 'Squad topped up.'), 130, true, 20).setEnabled(room > 0);
      this.button(860, y, '-1', () => this.act(() => returnToRecruits(this.state, this.id, q.id, 1, this.state.faction), 'Soldier returned to the recruits.'), 110, false, 20);
    });
  }

  /** Recruitment: only the classes this settlement can recruit are offered; the others are explained in words. Finished squads wait here until assigned. */
  private renderRecruit(width: number): void {
    const s = this.s, opts = recruitOptions(s), ok = opts.filter((o) => o.available), x = 680;
    this.button(width - 24 - 260, 128, this.reinforce ? 'RECRUIT NEW' : 'TOP UP / STAND DOWN', () => { this.reinforce = !this.reinforce; this.garPage = 0; this.msg = ''; this.render(); }, 260, this.reinforce, 17);
    if (this.reinforce) { this.renderReinforce(width); return; }
    if (!ok.some((o) => o.cls === this.recCls)) this.recCls = ok[0]?.cls;
    const sel = ok.find((o) => o.cls === this.recCls);
    this.text(24, 140, `Recruit one full squad (queue ${jobsOf(s).length}/${RECRUIT.queueLimit}, ${RECRUIT.simultaneous} at a time; times are placeholders)`, 18, UI.goldText, 640);
    ok.forEach((o, k) => this.button(24, 170 + k * 100, `${o.name} (${o.cls})  Squad = ${o.maxSoldiers} Soldiers`, () => { this.recCls = o.cls; this.msg = ''; this.render(); }, 620, this.recCls === o.cls, 20));
    if (sel) {
      const cost = sel.squadCost, full = jobsOf(s).length >= RECRUIT.queueLimit;
      this.text(x, 140, `${sel.name}: Squad = ${sel.maxSoldiers} Soldiers\nGold ${cost.gold ?? 0}  Food ${cost.food ?? 0}  Population ${sel.maxSoldiers}  ${sel.turns} turns\n${full ? 'Queue full' : `Queue ${jobsOf(s).length}/${RECRUIT.queueLimit}: a place is free`}`, 20, UI.text, width - x - 24);
      this.button(x, 220, 'RECRUIT SQUAD', () => this.act(() => queueRecruit(this.state, this.id, sel.cls as never, this.state.faction), 'Squad recruitment started.'), Math.min(360, width - x - 24), true, 24);
    }
    const jobs = jobsOf(s); this.text(x, 290, jobs.length ? `In training:\n${jobs.map((j) => `${getDef(j.unitId).name} (Squad = ${j.soldiers} Soldiers) - ${j.state === 'active' ? `${j.turnsLeft} turns left` : 'waiting'}`).join('\n')}` : 'Nothing in training.', 18, UI.textDim, width - x - 24);
    const squads = garrisonOf(s), per = 2, pages = Math.max(1, Math.ceil(squads.length / per)), friends = armiesAt(this.state, s).filter((a) => a.faction === s.faction && a.squads.length < 10);
    this.text(x, 396, `Waiting squads: ${squads.length}${pages > 1 ? `  (page ${Math.min(this.garPage, pages - 1) + 1}/${pages})` : ''}`, 20, UI.goldText);
    if (pages > 1) this.button(width - 24 - 140, 380, 'PAGE', () => { this.garPage = (this.garPage + 1) % pages; this.render(); }, 140, false, 18);
    squads.slice(this.garPage * per, this.garPage * per + per).forEach((q, k) => {
      const y = 426 + k * 100; this.text(x, y + 14, `${getDef(q.unitId).name}\nSquad = ${q.soldiers} Soldiers`, 17, UI.text, 190);
      const eligible = friends[0]; this.button(x + 200, y, eligible ? `TO ${armyName(eligible).toUpperCase()}` : 'NO ARMY', () => this.act(() => assignSquad(this.state, this.id, q.id, eligible!.id, this.state.faction), 'Squad assigned.'), 150, !!eligible, 17).setEnabled(!!eligible);
      this.button(x + 360, y, 'NEW ARMY', () => this.act(() => formArmy(this.state, this.id, [q.id], this.state.faction), 'New army formed.'), 150, false, 17);
    });
    const no = opts.filter((o) => !o.available); if (no.length) this.text(24, 676 - 30, no.map((o) => `${o.name}: ${o.requires}`).join('  |  '), 15, UI.textDim, 640);
  }

  /** Rename this settlement: a text dialog, validated, applied at once. The id never changes, so every reference stays valid. */
  startRename(): void {
    promptText({ title: 'Rename settlement', value: this.s.name, max: NAME_MAX, validate: (v) => renameProblem(this.state, this.id, v, this.state.faction), onConfirm: (v) => { this.rename(v); } });
  }
  rename(name: string): { ok: boolean; reason?: string } {
    const reason = renameProblem(this.state, this.id, name, this.state.faction); if (reason) { this.msg = reason; this.render(); return { ok: false, reason }; }
    renameSettlement(this.state, this.id, name, this.state.faction); this.msg = `Renamed to ${this.s.name}.`; this.onChange(); this.render(); return { ok: true };
  }

  private renderPick(width: number): void {
    const s = this.s, x = 680, list = BUILDINGS.filter((d) => !d.id.startsWith('_') && supportsBuilding(d.id, s.faction) && !d.retired), pages = Math.ceil(list.length / PER_PAGE);
    this.text(x, 138, `Build in slot ${this.slot + 1}  (page ${this.page + 1}/${pages})`, 20, UI.goldText);
    list.slice(this.page * PER_PAGE, this.page * PER_PAGE + PER_PAGE).forEach((d, k) => {
      const l1 = d.levels[0]!, can = canBuild(this.state, s, d.id, this.slot), y = 168 + k * 100;
      this.button(x, y, `${displayName(d.id, s.faction)}  ${costLabel(l1.cost)}  ${l1.turns}t${l1.mapping ? ' [map]' : l1.placeholder ? ' [ph]' : ''}`, () => { if (can.ok) this.act(() => queueBuild(this.state, this.id, d.id, this.slot, this.state.faction), `${d.name} started.`); else { this.msg = `${d.name}: ${can.reasons.join(' ')}`; this.render(); } }, width - x - 24, can.ok, 19);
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
    this.button(x, 500, 'UPGRADE TIER', () => this.act(() => upgradeTier(this.state, this.id, this.state.faction), 'Settlement upgraded.'), 300, t.ok, 24);
  }
}
const costLabel = (c: Partial<Record<Resource, number>>): string => RESOURCES.map((r) => (c[r] ? `${r[0]!.toUpperCase()}${c[r]}` : '')).filter(Boolean).join(' ') || 'free';

const effectText = (e: Effect): string => e.note ?? [e.type, e.resource, e.class, e.amount !== undefined ? `+${e.amount}` : '', e.capacity !== undefined ? `cap ${e.capacity}` : '', e.baseHpBonusPct ? `+${e.baseHpBonusPct}% base HP` : ''].filter(Boolean).join(' ');
/** Slot list tag: never shows an inactive building as operational. */
const stateTag = (s: Settlement, i: number): string => { const r = describeBuilding(s, i)!; return r.operational ? (r.pending.length ? (r.inEffect.length ? 'ACTIVE (some effects pending)' : 'ACTIVE (effect pending)') : 'ACTIVE') : (r.pending.length ? 'INACTIVE (effect pending)' : 'INACTIVE'); };
