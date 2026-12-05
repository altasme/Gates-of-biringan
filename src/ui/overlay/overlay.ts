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
.gob-ov{position:fixed;inset:0;z-index:900;display:flex;align-items:stretch;justify-content:center;background:radial-gradient(ellipse at 50% 45%,rgba(20,16,34,.82),rgba(4,3,8,.94));font-family:"Trebuchet MS","Segoe UI",Roboto,Arial,sans-serif;color:#efe2c4}
.gob-box{position:relative;display:flex;flex-direction:column;width:min(100vw,880px);max-height:100dvh;background:linear-gradient(180deg,#151a30 0%,#0d1022 38%,#090b17 100%);border:2px solid #c99a3e;border-radius:6px;margin:max(6px,env(safe-area-inset-top)) 6px max(6px,env(safe-area-inset-bottom));box-shadow:0 0 0 1px #2a1b08,0 0 0 5px #0a0812,0 0 0 6px #8a6526,inset 0 0 0 1px #f3d98e44,inset 0 0 60px #00000090,0 18px 60px #000}
.gob-box::before,.gob-box::after{content:"";position:absolute;width:18px;height:18px;transform:rotate(45deg);background:linear-gradient(135deg,#f3d98e,#a8782c 55%,#5a3d14);border:1px solid #2a1b08;top:-10px;z-index:2}
.gob-box::before{left:-10px}.gob-box::after{right:-10px}
.gob-head{position:relative;padding:14px 22px 12px;background:linear-gradient(180deg,#5e1712 0%,#3a0d0a 100%);border-bottom:2px solid #c99a3e;box-shadow:inset 0 -1px 0 #f3d98e55,inset 0 1px 0 #ffffff14;border-radius:4px 4px 0 0}
.gob-title{font-family:Georgia,"Times New Roman",serif;font-size:clamp(21px,4.6vw,30px);font-weight:bold;color:#f6e7bf;letter-spacing:.08em;text-shadow:0 2px 0 #140a04,0 0 12px #c99a3e55}
.gob-sub{font-size:clamp(13px,3.2vw,16px);color:#e3c79a;margin-top:3px;letter-spacing:.03em}
.gob-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 18px;font-size:clamp(14px,3.5vw,17px);line-height:1.5;scrollbar-color:#a8782c #0a0c18}
.gob-sec{margin:0 0 14px;border:1px solid #c99a3e66;border-radius:4px;background:linear-gradient(180deg,#171c36,#11152b);box-shadow:inset 0 1px 0 #f3d98e1c,0 3px 10px #0008}
.gob-sec>summary,.gob-sec>h3{margin:0;padding:10px 14px;font-family:Georgia,"Times New Roman",serif;font-size:clamp(16px,3.9vw,19px);font-weight:bold;color:#f3d98e;letter-spacing:.04em;cursor:pointer;min-height:44px;box-sizing:border-box;display:flex;align-items:center;border-bottom:1px solid transparent;background:linear-gradient(90deg,#c99a3e22,transparent 70%);border-image:linear-gradient(90deg,#f3d98e,#c99a3e88 40%,transparent) 1}
.gob-rows{padding:4px 14px 10px}
.gob-row{padding:4px 0;border-bottom:1px solid #f3d98e12}
.gob-row.good{color:#a8ec90}.gob-row.bad{color:#ff9a8a}.gob-row.warn{color:#f4cf7a}.gob-row.dim{color:#a8a290}
.gob-foot{display:flex;flex-wrap:wrap;gap:12px;padding:12px 18px calc(12px + env(safe-area-inset-bottom));border-top:2px solid #c99a3e;background:linear-gradient(180deg,#0d1022,#06070f);box-shadow:inset 0 1px 0 #f3d98e33;border-radius:0 0 4px 4px}
.gob-btnwrap{flex:1 1 130px;display:flex;flex-direction:column;align-items:stretch}
.gob-btn{min-height:54px;font-family:Georgia,"Times New Roman",serif;font-size:clamp(15px,3.8vw,19px);font-weight:bold;letter-spacing:.08em;text-transform:uppercase;border-radius:6px;border:2px solid #c99a3e;background:linear-gradient(180deg,#262c4a,#141830 60%,#0e1124);color:#f6e7bf;text-shadow:0 2px 0 #000;cursor:pointer;padding:6px 14px;touch-action:manipulation;box-shadow:0 0 0 1px #2a1b08,inset 0 1px 0 #f3d98e40,inset 0 -2px 0 #00000080,0 4px 10px #000a;transition:transform .08s,filter .12s}
.gob-btn:hover:not(:disabled){filter:brightness(1.18)}.gob-btn:active:not(:disabled){transform:translateY(2px)}
.gob-btn.primary{background:linear-gradient(180deg,#f3d98e 0%,#c99a3e 45%,#8a6526 100%);color:#1c1006;text-shadow:0 1px 0 #f6e7bf;border-color:#fbe7a8}
.gob-btn.danger{background:linear-gradient(180deg,#7a1f18,#4a0f0b);border-color:#d0544a;color:#ffd2c8}
.gob-btn:disabled{opacity:.45;cursor:not-allowed;filter:grayscale(.5)}
.gob-why{font-size:12px;color:#a8a290;margin-top:4px;text-align:center}
.gob-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
@media (max-width:560px){.gob-grid{grid-template-columns:1fr}}
.gob-card{border:1px solid #c99a3e66;border-radius:4px;background:linear-gradient(180deg,#141932,#0e1226);padding:10px 12px;box-shadow:inset 0 1px 0 #f3d98e1c}
.gob-card h4{margin:0 0 6px;font-family:Georgia,"Times New Roman",serif;font-size:clamp(15px,3.8vw,18px);color:#f3d98e;letter-spacing:.03em}
.gob-tag{display:inline-block;padding:1px 9px;border-radius:3px;background:linear-gradient(180deg,#8c2a22,#5e1712);border:1px solid #c99a3e;color:#fff4d4;font-size:12px;font-weight:bold;margin-left:6px;letter-spacing:.05em}
.gob-kv{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px solid #f3d98e12}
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
