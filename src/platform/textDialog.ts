/**
 * A plain DOM dialog with a text box. Used for save export/import: selecting, pasting and the
 * clipboard need real DOM elements, not canvas ones.
 */
export interface TextDialogOptions {
  title: string;
  value: string;
  readOnly: boolean;
  action: string;
  /** Returns a message to show in the dialog, or null to close it. */
  onAction: (text: string) => Promise<string | null> | string | null;
  onClose: () => void;
}

const STYLE = {
  overlay:
    'position:fixed;inset:0;z-index:10;display:flex;align-items:flex-start;justify-content:center;background:rgba(0,0,0,.45);padding:calc(env(safe-area-inset-top) + 24px) 16px 16px;',
  box: 'width:100%;max-width:420px;background:var(--panel,#fff);border-radius:18px;padding:16px;font:16px -apple-system,system-ui,sans-serif;color:var(--text,#5a3a46);text-align:center;',
  area: 'width:100%;box-sizing:border-box;height:140px;margin:12px 0;font:16px monospace;user-select:text;-webkit-user-select:text;touch-action:auto;',
  button:
    'border:0;border-radius:12px;padding:12px 20px;margin:0 6px;font:bold 16px -apple-system,system-ui,sans-serif;',
};

export function openTextDialog(opts: TextDialogOptions): void {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css: string, text = '') => {
    const node = document.createElement(tag);
    node.style.cssText = css;
    node.textContent = text;
    return node;
  };
  const overlay = el('div', STYLE.overlay);
  const box = el('div', STYLE.box);
  const area = el('textarea', STYLE.area);
  area.value = opts.value;
  area.readOnly = opts.readOnly;
  const message = el('div', 'min-height:20px;margin-bottom:8px;');
  const close = el(
    'button',
    `${STYLE.button}background:var(--disabled,#cfc3c8);color:var(--text,#5a3a46);`,
    'Kapat',
  );
  const action = el(
    'button',
    `${STYLE.button}background:var(--accent,#e86a92);color:var(--text-light,#fff);`,
    opts.action,
  );
  const done = () => {
    overlay.remove();
    opts.onClose();
  };
  close.addEventListener('click', done);
  action.addEventListener('click', () => {
    void Promise.resolve(opts.onAction(area.value)).then((result) => {
      if (result === null) return done();
      message.textContent = result;
      if (opts.readOnly) area.select();
    });
  });
  box.append(el('strong', 'font-size:20px;', opts.title), area, message, close, action);
  overlay.append(box);
  document.body.append(overlay);
}

/** Clipboard with a fallback for non-secure contexts (dev server over LAN). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}
