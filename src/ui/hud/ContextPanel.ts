import Phaser from 'phaser';
import { Button } from '../Button';
import { IconButton } from './IconButton';
import { crestKey, fitText, HUD, hudText, surface, type IconId } from './hudStyle';
import { ornateFrameKey, slotKey } from './premium';

export interface CtxAction { label: string; icon?: IconId; fn: () => void; enabled?: boolean; hi?: boolean; /** lets the scene find its own buttons (e.g. 'territory') */ group?: string }
export interface CtxSpec {
  /** Selection identity: the panel animates in only when this changes. */
  key: string;
  title: string; subtitle?: string; subtitleColor?: string; chip?: number; /** faction id: its painted crest replaces the colour chip once loaded */ crest?: string;
  /** The few lines that matter now. */
  lines: string[];
  /** Shown only after DETAILS (progressive disclosure). */
  details?: string[];
  actions: CtxAction[];
  /** The card's picture (an asset id: a general, a settlement, a land); a labelled placeholder until it is painted. */
  portrait?: string;
}

/** A thin gold rule that fades out to the right. */
function ruleKey(scene: Phaser.Scene, w: number): string {
  const key = `ctx:rule:${Math.round(w)}`; if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, Math.max(1, Math.round(w)), 3); if (!t) return key;
  const c = t.context, g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(243,217,142,0.95)'); g.addColorStop(0.6, 'rgba(201,154,62,0.55)'); g.addColorStop(1, 'rgba(201,154,62,0)');
  c.fillStyle = g; c.fillRect(0, 1, w, 1.5); t.refresh(); return key;
}

/**
 * The one contextual selection panel (BV-106), docked bottom-left beside the navigation rail: it adapts to the selected hex, settlement, army,
 * enemy army or Portal, shows only what matters (DETAILS for the rest) and carries the selection's valid actions in its bottom row.
 */
export class ContextPanel {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private lastKey = '';
  private expanded = false;
  buttons: { group?: string; btn: Button | IconButton }[] = [];
  visible = true;
  constructor(private scene: Phaser.Scene, private reg: <T extends Phaser.GameObjects.GameObject>(o: T) => T, private area: () => { x: number; bottom: number; w: number; top: number }) {}

  private add<T extends Phaser.GameObjects.GameObject>(o: T): T { this.objs.push(o); return this.reg(o); }
  destroy(): void { for (const o of this.objs) o.destroy(); this.objs = []; this.buttons = []; }
  get objects(): Phaser.GameObjects.GameObject[] { return this.objs; }

  render(spec: CtxSpec | undefined): void {
    this.destroy(); if (!spec || !this.visible) return;
    if (spec.key !== this.lastKey) this.expanded = false;
    const fresh = spec.key !== this.lastKey; this.lastKey = spec.key;
    const { x, bottom, w, top } = this.area(), pad = HUD.pad, d = HUD.depth.panel;
    // The selection card (BV-117): a 4:5 picture in a gold frame at the left, breaking out above the panel's top edge; the text and actions beside it.
    const PW = spec.portrait ? 116 : 0, PH = Math.round(PW * 1.25), POP = 20, cx = x + pad + (PW ? PW + 18 : 0), inner = w - pad * 2 - (PW ? PW + 18 : 0);
    const body = [...spec.lines, ...(this.expanded && spec.details?.length ? ['', ...spec.details] : [])];
    const actions: CtxAction[] = [...spec.actions];
    if (spec.details?.length) actions.push({ label: this.expanded ? 'LESS' : 'DETAILS', icon: 'details', fn: () => { this.expanded = !this.expanded; this.lastKey = spec.key; this.render(spec); }, hi: this.expanded });
    // Measure: title, subtitle, body, action row.
    const mark = spec.crest !== undefined || spec.chip !== undefined, title = fitText(hudText(this.scene, 0, 0, spec.title, 'title'), inner - (mark ? 34 : 0), 30, 16);
    const sub = spec.subtitle ? hudText(this.scene, 0, 0, spec.subtitle, 'caption', inner, spec.subtitleColor) : undefined;
    const text = body.length ? hudText(this.scene, 0, 0, body.join('\n'), 'body', inner) : undefined;
    const rowH = actions.length ? HUD.touch + HUD.space : 0;
    const rim = 8; // the painted panel's bottom rim needs a little more room than the top
    let h = Math.max(PW ? PH - POP + pad + rim : 0, rim + pad + title.height + 8 + (sub ? sub.height + 2 : 0) + (text ? text.height + 6 : 0) + rowH + pad);
    const maxH = bottom - top; if (h > maxH) { text?.setFontSize(16); h = Math.min(maxH, rim + pad + title.height + (sub ? sub.height + 2 : 0) + (text ? text.height + 6 : 0) + rowH + pad); }
    if (text && h >= maxH) fitText(text, inner, maxH - (rim + pad + title.height + (sub ? sub.height + 2 : 0) + 6 + rowH + pad), 13);
    const y0 = bottom - h;
    const group: Phaser.GameObjects.GameObject[] = [this.add(surface(this.scene, x, y0, w, h).setDepth(d))];
    this.add(this.scene.add.zone(x, y0, w, h).setOrigin(0, 0).setInteractive().setDepth(d)); // taps on the panel never reach the map
    let y = y0 + pad;
    const ck = spec.crest ? crestKey(this.scene, spec.crest, 30) : undefined;
    if (spec.portrait) {
      const px = x + pad, py = y0 - POP;
      group.push(this.add(this.scene.add.image(px, py, slotKey(this.scene, spec.portrait, PW, PH)).setOrigin(0, 0).setDepth(d + 0.15)));
      group.push(this.add(this.scene.add.image(px - 8, py - 8, ornateFrameKey(this.scene, PW, PH, 'hud_portrait_frame')).setOrigin(0, 0).setDepth(d + 0.16)));
    }
    if (ck) group.push(this.add(this.scene.add.image(cx + 15, y + title.height / 2, ck).setDepth(d + 0.1)));
    else if (spec.chip !== undefined) { group.push(this.add(this.scene.add.circle(cx + 12, y + title.height / 2, 9, spec.chip).setStrokeStyle(2, HUD.rimBright).setDepth(d + 0.1))); }
    group.push(this.add(title.setPosition(cx + (mark ? 34 : 0), y).setDepth(d + 0.1))); y += title.height;
    if (sub) { group.push(this.add(sub.setPosition(cx, y + 2).setDepth(d + 0.1))); y += sub.height + 2; }
    // A gold rule under the heading, fading out to the right.
    group.push(this.add(this.scene.add.image(cx, y + 5, ruleKey(this.scene, Math.min(inner, 420))).setOrigin(0, 0.5).setDepth(d + 0.1))); y += 8;
    if (text) { group.push(this.add(text.setPosition(cx, y + 6).setDepth(d + 0.1))); }
    // Action row: icon actions are 96 px squares; worded actions (builds) share the rest of the row.
    if (actions.length) {
      const ay = y0 + h - rim - pad - HUD.touch / 2, icons = actions.filter((a) => a.icon), words = actions.filter((a) => !a.icon);
      const iconW = icons.length * (HUD.touch + HUD.space), wordW = words.length ? (inner - iconW - HUD.space * (words.length - 1)) / words.length : 0;
      let ax = cx;
      for (const a of words) { const b = this.add(new Button(this.scene, ax + wordW / 2, ay, a.label, a.fn, { width: Math.max(HUD.touch, wordW), height: HUD.touch, fontSize: 18, plain: true }).setDepth(d + 0.2).setEnabled(a.enabled !== false).setHighlighted(!!a.hi)); this.buttons.push({ group: a.group, btn: b }); group.push(b); ax += wordW + HUD.space; }
      for (const a of icons) { const b = this.add(new IconButton(this.scene, ax + HUD.touch / 2, ay, a.icon!, a.label, a.fn).setDepth(d + 0.2).setEnabled(a.enabled !== false).setHighlighted(!!a.hi)); this.buttons.push({ group: a.group, btn: b }); group.push(b); ax += HUD.touch + HUD.space; }
    }
    if (fresh) for (const o of group.filter((q) => typeof (q as unknown as { alpha?: number }).alpha === 'number')) { const t = o as unknown as { alpha: number; y: number }; const ty = t.y, ta = t.alpha; t.alpha = 0; t.y = ty + 16; this.scene.tweens.add({ targets: o, alpha: ta, y: ty, duration: HUD.ms, ease: 'Cubic.easeOut' }); }
  }
}
