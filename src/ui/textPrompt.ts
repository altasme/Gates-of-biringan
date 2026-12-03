/**
 * A small text-entry dialog for renaming. Phaser has no text input, so this is a native HTML overlay (the keyboard works on phones and desktops),
 * styled like the game's lacquer panels. One dialog at a time. `validate` returns an error message (shown, dialog stays open) or undefined.
 */
let open: HTMLElement | undefined;
export interface PromptOptions { title: string; value: string; max: number; validate: (value: string) => string | undefined; onConfirm: (value: string) => void; onCancel?: () => void }

export function closePrompt(): void { open?.remove(); open = undefined; }

export function promptText(o: PromptOptions): HTMLElement {
  closePrompt();
  const wrap = document.createElement('div'); wrap.dataset.testid = 'text-prompt';
  wrap.style.cssText = 'position:fixed;inset:0;background:rgba(7,5,13,.82);display:flex;align-items:center;justify-content:center;z-index:1000;font-family:"Trebuchet MS","Segoe UI",Roboto,Arial,sans-serif';
  const box = document.createElement('div');
  box.style.cssText = 'background:#16141f;border:2px solid #b79a5b;border-radius:12px;padding:18px 20px;width:min(86vw,420px);color:#f2e9d0;box-shadow:0 6px 30px #000a';
  const title = document.createElement('div'); title.textContent = o.title; title.style.cssText = 'font-size:20px;font-weight:bold;color:#e9cf8a;margin-bottom:10px';
  const input = document.createElement('input'); input.type = 'text'; input.value = o.value; input.maxLength = o.max; input.setAttribute('aria-label', o.title);
  input.style.cssText = 'width:100%;box-sizing:border-box;font-size:20px;padding:10px;border-radius:8px;border:1.5px solid #b79a5b;background:#0b0816;color:#f2e9d0';
  const err = document.createElement('div'); err.style.cssText = 'min-height:22px;margin:8px 0;color:#f0b080;font-size:16px';
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:12px;justify-content:flex-end';
  const mk = (label: string, primary: boolean, fn: () => void): HTMLButtonElement => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = `min-width:120px;min-height:52px;font-size:20px;font-weight:bold;border-radius:10px;border:2px solid #b79a5b;background:${primary ? '#2b3a22' : '#262236'};color:#f2e9d0;cursor:pointer`; b.addEventListener('click', fn); return b; };
  const confirm = (): void => { const v = input.value.replace(/\s+/g, ' ').trim(); const e = o.validate(v); if (e) { err.textContent = e; return; } closePrompt(); o.onConfirm(v); };
  const cancel = (): void => { closePrompt(); o.onCancel?.(); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') confirm(); else if (e.key === 'Escape') cancel(); });
  row.append(mk('CANCEL', false, cancel), mk('SAVE NAME', true, confirm)); box.append(title, input, err, row); wrap.append(box); document.body.append(wrap); open = wrap;
  setTimeout(() => { input.focus(); input.select(); }, 30);
  return wrap;
}
