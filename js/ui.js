// Small shared UI helpers: element builder, toast, confirm dialog.

export const $ = (sel, root = document) => root.querySelector(sel);

/** h('div', {class: 'x', onclick}, child, 'text') */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.filter((c) => c != null));
  return el;
}

let toastTimer;
export function toast(text, ms = 4500) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), ms);
}

export function hideToast() {
  clearTimeout(toastTimer);
  $('#toast').classList.remove('on');
}

export function confirmDialog({ title, text, ok = 'Delete' }) {
  const dlg = $('#confirm');
  $('#confirm-title').textContent = title;
  $('#confirm-text').textContent = text;
  $('#confirm-ok').textContent = ok;
  dlg.returnValue = 'cancel';
  dlg.showModal();
  return new Promise((resolve) =>
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'ok'), { once: true }));
}

/** Close a dialog on backdrop click and on any [data-close] button. */
export function wireDialog(dlg) {
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-close]')) dlg.close();
  });
}
