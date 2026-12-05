/**
 * Full-screen HTML overlays for the campaign's text-heavy screens (end-of-turn report, battle briefing). HTML gives native touch scrolling, large
 * touch targets and no dependence on hover, and works at every screen size: the body scrolls, the action bar never leaves the screen.
 * Dark navy, gold rim, parchment text, like the rest of the game. One overlay at a time per id.
 */
export interface OverlayButton { label: string; primary?: boolean; danger?: boolean; disabled?: boolean; /** Why it is unavailable, shown under the button. */ why?: string; testid?: string; onPress: () => void }
export interface OverlayOptions { id: string; title: string; subtitle?: string; body: HTMLElement; buttons: OverlayButton[] }

const open = new Map<string, HTMLElement>();
export const closeOverlay = (id: string): void => { open.get(id)?.remove(); open.delete(id); };
export const overlayOpen = (id: string): boolean => open.has(id);

const CSS = `
.gob-ov{position:fixed;inset:0;z-index:900;display:flex;align-items:stretch;justify-content:center;background:rgba(6,5,12,.88);font-family:"Trebuchet MS","Segoe UI",Roboto,Arial,sans-serif;color:#efe2c4}
.gob-box{display:flex;flex-direction:column;width:min(100vw,860px);max-height:100dvh;background:#0e1120;border:2px solid #b79a5b;border-radius:12px;margin:max(6px,env(safe-area-inset-top)) 6px max(6px,env(safe-area-inset-bottom));box-shadow:0 8px 40px #000c}
.gob-head{padding:12px 16px 8px;border-bottom:1px solid #b79a5b66}
.gob-title{font-size:clamp(20px,4.4vw,28px);font-weight:bold;color:#e9cf8a;letter-spacing:.04em}
.gob-sub{font-size:clamp(13px,3.2vw,16px);color:#a8a290;margin-top:2px}
.gob-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:10px 16px;font-size:clamp(14px,3.5vw,17px);line-height:1.45}
.gob-sec{margin:0 0 12px;border:1px solid #b79a5b44;border-radius:8px;background:#141830}
.gob-sec>summary,.gob-sec>h3{margin:0;padding:10px 12px;font-size:clamp(15px,3.8vw,18px);font-weight:bold;color:#e9cf8a;cursor:pointer;min-height:44px;box-sizing:border-box;display:flex;align-items:center}
.gob-rows{padding:2px 12px 10px}
.gob-row{padding:3px 0;border-bottom:1px dotted #ffffff12}
.gob-row.good{color:#9ed8a0}.gob-row.bad{color:#f09a8a}.gob-row.warn{color:#f0cc7a}.gob-row.dim{color:#a8a290}
.gob-foot{display:flex;flex-wrap:wrap;gap:10px;padding:10px 16px calc(10px + env(safe-area-inset-bottom));border-top:1px solid #b79a5b66;background:#0a0c18;border-radius:0 0 10px 10px}
.gob-btnwrap{flex:1 1 130px;display:flex;flex-direction:column;align-items:stretch}
.gob-btn{min-height:52px;font-size:clamp(15px,3.8vw,19px);font-weight:bold;border-radius:10px;border:2px solid #b79a5b;background:#1c2038;color:#efe2c4;cursor:pointer;padding:6px 12px;touch-action:manipulation}
.gob-btn.primary{background:#7a5a1c;color:#fff4d4;border-color:#e9cf8a}.gob-btn.danger{border-color:#d0544a;color:#f4b0a6}
.gob-btn:disabled{opacity:.45;cursor:not-allowed}
.gob-why{font-size:12px;color:#a8a290;margin-top:3px;text-align:center}
.gob-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
@media (max-width:560px){.gob-grid{grid-template-columns:1fr}}
.gob-card{border:1px solid #b79a5b55;border-radius:8px;background:#10142a;padding:8px 10px}
.gob-card h4{margin:0 0 4px;font-size:clamp(15px,3.8vw,18px);color:#e9cf8a}
.gob-tag{display:inline-block;padding:1px 8px;border-radius:10px;background:#7a5a1c;color:#fff4d4;font-size:12px;font-weight:bold;margin-left:6px}
.gob-kv{display:flex;justify-content:space-between;gap:10px;padding:2px 0;border-bottom:1px dotted #ffffff12}
.gob-note{font-size:12px;color:#a8a290;margin-top:4px}
`;
let styled = false;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

export function showOverlay(o: OverlayOptions): HTMLElement {
  closeOverlay(o.id);
  if (!styled) { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); styled = true; }
  const wrap = el('div', 'gob-ov'); wrap.dataset.testid = o.id; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', o.title);
  const box = el('div', 'gob-box'), head = el('div', 'gob-head'); head.append(el('div', 'gob-title', o.title)); if (o.subtitle) head.append(el('div', 'gob-sub', o.subtitle));
  const body = el('div', 'gob-body'); body.append(o.body);
  const foot = el('div', 'gob-foot');
  for (const b of o.buttons) {
    const w = el('div', 'gob-btnwrap'), btn = el('button', `gob-btn${b.primary ? ' primary' : ''}${b.danger ? ' danger' : ''}`, b.label); btn.type = 'button'; btn.disabled = !!b.disabled; if (b.testid) btn.dataset.testid = b.testid;
    btn.addEventListener('click', () => { if (!btn.disabled) b.onPress(); }); w.append(btn); if (b.why) w.append(el('div', 'gob-why', b.why)); foot.append(w);
  }
  box.append(head, body, foot); wrap.append(box); document.body.append(wrap); open.set(o.id, wrap);
  return wrap;
}
/** A list of titled sections of text rows (the report body). */
export function sectionsView(sections: { id: string; title: string; rows: { text: string; tone?: string }[]; minor?: boolean }[]): HTMLElement {
  const root = el('div');
  for (const s of sections) {
    const d = el('details', 'gob-sec'); d.dataset.section = s.id; if (!s.minor) d.open = true;
    d.append(el('summary', undefined, s.title)); const rows = el('div', 'gob-rows'); for (const r of s.rows) rows.append(el('div', `gob-row${r.tone ? ` ${r.tone}` : ''}`, r.text)); d.append(rows); root.append(d);
  }
  return root;
}
