import Phaser from 'phaser';
import { IconButton } from './IconButton';
import { alertMarkKey, crestKey, fitText, HUD, hudText, ROW_SLOT, rowKey, surface } from './hudStyle';

export interface DrawerRow { title: string; text?: string; /** priority stripe colour on the left */ stripe?: number; /** faction colour dot */ chip?: number; /** painted priority medallion (alerts) */ mark?: keyof typeof HUD.priority; /** painted faction crest (faction id) */ crest?: string; /** Show the whole text: the row grows to fit it (wrapped, at normal size) instead of being cut to one touch row. */ full?: boolean; fn?: () => void }
export interface DrawerSpec { id: string; title: string; subtitle?: string; rows: DrawerRow[]; empty: string }

/**
 * A drawer (BV-106): the one list surface used by the navigation views (left) and the notification center (right). One drawer is open at a
 * time; it never covers the whole map, has a CLOSE control and pages its rows (touch-sized, 96 px).
 */
export class Drawer {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private page = 0;
  spec?: DrawerSpec; side: 'left' | 'right' = 'left';
  rowButtons: Phaser.GameObjects.Zone[] = [];
  constructor(private scene: Phaser.Scene, private reg: <T extends Phaser.GameObjects.GameObject>(o: T) => T, private area: (side: 'left' | 'right') => { x: number; y: number; w: number; h: number }, private onClosed: () => void) {}

  get isOpen(): boolean { return !!this.spec; }
  get id(): string | undefined { return this.spec?.id; }
  private add<T extends Phaser.GameObjects.GameObject>(o: T): T { this.objs.push(o); return this.reg(o); }
  private clear(): void { for (const o of this.objs) { this.scene.tweens.killTweensOf(o); o.destroy(); } this.objs = []; this.rowButtons = []; }

  open(side: 'left' | 'right', spec: DrawerSpec, keepPage = false): void {
    const animate = !this.spec || this.spec.id !== spec.id; if (!keepPage || animate) this.page = 0;
    this.side = side; this.spec = spec; this.render(animate);
  }
  close(): void { if (!this.spec) return; this.clear(); this.spec = undefined; this.onClosed(); }

  private render(animate: boolean): void {
    this.clear(); const spec = this.spec!; const { x, y, w, h } = this.area(this.side), pad = HUD.pad, d = HUD.depth.drawer, all: Phaser.GameObjects.GameObject[] = [];
    const push = <T extends Phaser.GameObjects.GameObject>(o: T): T => { all.push(o); return this.add(o); };
    push(surface(this.scene, x, y, w, h).setDepth(d));
    push(this.scene.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive().setDepth(d));
    const headH = HUD.touch, rowH = HUD.touch, gap = HUD.space, per = Math.max(1, Math.floor((h - headH - pad * 3) / (rowH + gap))), avail = Math.max(per * (rowH + gap), h - headH - pad * 3 + gap), rw0 = w - pad * 2;
    // Rows are one touch row tall, except `full` rows, which grow to show all their text. Pages are filled by height.
    const painted = rowKey(this.scene, rw0, rowH).painted, textW = rw0 - (painted ? rowH * (ROW_SLOT[0] + ROW_SLOT[2]) + 12 : 18 + 24) - 22;
    const heightOf = (r: DrawerRow): number => {
      if (!r.full || !r.text) return rowH;
      const a = hudText(this.scene, 0, 0, r.title, 'body', 0, HUD.parchment).setFontStyle('bold'), b = hudText(this.scene, 0, 0, r.text, 'caption', textW);
      const need = 12 + a.height + 2 + b.height + 10; a.destroy(); b.destroy(); return Math.min(Math.max(rowH, Math.ceil(need)), avail - gap);
    };
    const pageList: { r: DrawerRow; h: number }[][] = [[]]; let used = 0;
    for (const r of spec.rows) { const rh = heightOf(r); if (used + rh + gap > avail && pageList[pageList.length - 1]!.length) { pageList.push([]); used = 0; } pageList[pageList.length - 1]!.push({ r, h: rh }); used += rh + gap; }
    const pages = pageList.length;
    if (this.page >= pages) this.page = pages - 1;
    push(fitText(hudText(this.scene, x + pad, y + pad + 4, spec.title, 'heading'), w - pad * 2 - (HUD.touch + gap) * 2, 36, 18).setDepth(d + 0.1));
    push(fitText(hudText(this.scene, x + pad, y + pad + 40, spec.subtitle ?? (pages > 1 ? `Page ${this.page + 1} of ${pages}` : `${spec.rows.length || 'No'} ${spec.rows.length === 1 ? 'entry' : 'entries'}`), 'caption'), w - pad * 2 - (HUD.touch + gap) * 2, 20, 11).setDepth(d + 0.1));
    let bx = x + w - pad - HUD.touch / 2;
    push(new IconButton(this.scene, bx, y + pad + HUD.touch / 2, 'close', 'CLOSE', () => this.close()).setDepth(d + 0.2)); bx -= HUD.touch + gap;
    if (pages > 1) push(new IconButton(this.scene, bx, y + pad + HUD.touch / 2, 'page', 'MORE', () => { this.page = (this.page + 1) % pages; this.render(false); }).setDepth(d + 0.2));
    let ry = y + pad * 2 + headH;
    if (!spec.rows.length) push(hudText(this.scene, x + pad, ry + 8, spec.empty, 'body', w - pad * 2, HUD.dim).setDepth(d + 0.1));
    for (const { r, h: rowH } of pageList[this.page] ?? []) {
      const rw = w - pad * 2, row = rowKey(this.scene, rw, rowH);
      const bg = push(this.scene.add.image(x + pad, ry, row.key).setOrigin(0, 0).setDepth(d + 0.05));
      let tx = x + pad + 18;
      if (row.painted) {
        // Painted row: the marker slot at the left holds the alert medallion, else the faction crest, else the priority colour.
        const [fx, fy, fw, fh] = ROW_SLOT, sx = x + pad + HUD.touch * (fx + fw / 2), sy = ry + HUD.touch * (fy + fh / 2);
        const mk = r.mark ? alertMarkKey(this.scene, r.mark, 40) : undefined, ck = !mk && r.crest ? crestKey(this.scene, r.crest, 36) : undefined;
        if (mk || ck) push(this.scene.add.image(sx, sy, (mk ?? ck)!).setDepth(d + 0.1));
        else if (r.stripe !== undefined || r.chip !== undefined) push(this.scene.add.rectangle(sx, sy, HUD.touch * fw * 0.5, HUD.touch * fh * 0.8, (r.stripe ?? r.chip)!, 1).setDepth(d + 0.1));
        tx = x + pad + HUD.touch * (fx + fw) + 12;
      } else {
        if (r.stripe !== undefined) push(this.scene.add.rectangle(x + pad + 3, ry + 6, 6, rowH - 12, r.stripe, 1).setOrigin(0, 0).setDepth(d + 0.1));
        if (r.chip !== undefined) { push(this.scene.add.circle(tx + 8, ry + 24, 8, r.chip).setStrokeStyle(2, HUD.rimBright).setDepth(d + 0.1)); tx += 24; }
      }
      // Text stays inside the row's rims: a title with a detail line is one line, a title alone may take two; both shrink, then end with an ellipsis.
      const inner = r.full ? 9999 : rowH - 30, tw = rw - (tx - x - pad) - 22, ty = ry + 14;
      let t = fitText(hudText(this.scene, tx, ty, r.title, 'body', 0, HUD.parchment).setFontStyle('bold'), tw, 24, 15);
      if (!r.text && t.text !== r.title) { t.destroy(); t = fitText(hudText(this.scene, tx, ty, r.title, 'body', tw, HUD.parchment).setFontStyle('bold'), tw, inner, 14); }
      push(t.setDepth(d + 0.1));
      if (r.text) push(fitText(hudText(this.scene, tx, ty + t.height + 2, r.text, 'caption', tw), tw, inner - t.height - 2, r.full ? 14 : 11).setDepth(d + 0.1));
      else t.setY(ry + (rowH - t.height) / 2);
      if (r.fn) {
        const fn = r.fn, z = push(this.scene.add.zone(x + pad, ry, rw, rowH).setOrigin(0, 0).setInteractive({ useHandCursor: true }).setDepth(d + 0.3));
        z.on('pointerdown', () => bg.setTint(0xc8b890)); z.on('pointerout', () => bg.clearTint()); z.on('pointerup', () => { bg.clearTint(); fn(); });
        this.rowButtons.push(z);
      }
      ry += rowH + gap;
    }
    if (animate) for (const o of all.filter((q) => typeof (q as unknown as { alpha?: number }).alpha === 'number')) { const t = o as unknown as { x: number; alpha: number }; const tx = t.x, ta = t.alpha; t.alpha = 0; t.x = tx + (this.side === 'left' ? -16 : 16); this.scene.tweens.add({ targets: o, x: tx, alpha: ta, duration: HUD.ms, ease: 'Cubic.easeOut' }); }
  }
}
