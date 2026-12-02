// Utilidades compartidas de DOM y notificaciones.

export const $ = (id) => document.getElementById(id);

export const escHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function fillSelect(sel, items, value) {
  sel.innerHTML = '';
  for (const it of items) {
    const o = document.createElement('option');
    o.value = it.value;
    o.textContent = it.label;
    if (it.group) {
      let g = [...sel.querySelectorAll('optgroup')].find((x) => x.label === it.group);
      if (!g) {
        g = document.createElement('optgroup');
        g.label = it.group;
        sel.append(g);
      }
      g.append(o);
    } else sel.append(o);
  }
  sel.value = value;
}

let toastTimer;
/** Mensaje flotante. `action` opcional: { label, run } añade un botón. */
export function toast(msg, action) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.toggle('has-action', !!action);
  if (action) {
    const b = document.createElement('button');
    b.textContent = action.label;
    b.onclick = () => {
      el.classList.remove('show');
      action.run();
    };
    el.append(b);
  }
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 9000 : 3500);
}
