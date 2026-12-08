// Small helpers shared by every page. Data only ever becomes textContent.
import { icon } from './icons.js';

export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...[children].flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

// The one place money is formatted: 250000 shows as ₦2,500.
export function formatMoney(cents) {
  if (cents === null) return 'No tickets yet';
  if (cents === 0) return 'Free';
  return `₦${(cents / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
}

export function formatDate(iso) {
  return new Date(iso).toLocaleString('en-NG', {
    weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  });
}

export function button(label, { iconName, variant = 'primary', type = 'button', ...props } = {}) {
  return el('button', { type, class: `btn ${variant}`, ...props }, [iconName && icon(iconName, 18), el('span', { text: label })]);
}

const STATUS_LOOK = {
  paid: 'ok', published: 'ok', checked_in: 'info', pending: 'warn', offered: 'warn',
  cancelled: 'bad', refunded: 'bad', expired: 'bad',
};
export const badge = (status) =>
  el('span', { class: `badge ${STATUS_LOOK[status] ?? ''}`, text: status.replace('_', ' ') });

export const meta = (iconName, text) => el('span', { class: 'meta' }, [icon(iconName, 16), el('span', { text })]);

// Calls onEnd once when time runs out. Stops itself if the element is gone.
export function countdown(until, onEnd = () => {}) {
  const node = el('span', { class: 'countdown' });
  let timer;
  const tick = () => {
    const seconds = Math.max(0, Math.ceil((Date.parse(until) - Date.now()) / 1000));
    node.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (seconds === 0) {
      clearInterval(timer);
      onEnd();
    }
  };
  tick();
  timer = setInterval(() => (node.isConnected ? tick() : clearInterval(timer)), 1000);
  return node;
}

// An open dialog sits above everything, so floating layers must live inside it.
const topLayer = () => [...document.querySelectorAll('dialog[open]')].pop() ?? document.body;

export function toast(message, kind = 'success') {
  let stack = document.querySelector('#toasts');
  if (!stack) stack = el('div', { id: 'toasts', class: 'toasts', 'aria-live': 'polite' });
  if (stack.parentNode !== topLayer()) topLayer().append(stack);
  const note = el('div', { class: `toast ${kind}`, role: kind === 'error' ? 'alert' : 'status' }, [
    icon({ success: 'check', error: 'x', info: 'info' }[kind], 22),
    el('span', { text: message }),
    el('button', { type: 'button', class: 'toast-close', 'aria-label': 'Dismiss', text: '×', onclick: () => note.remove() }),
  ]);
  stack.append(note);
  // More than two cover the page on a phone.
  while (stack.children.length > 2) stack.firstChild.remove();
  setTimeout(() => note.remove(), kind === 'error' ? 7000 : 4500);
}

// A message for the next page, after a redirect.
export const flash = (message, kind = 'success') =>
  sessionStorage.setItem('tiketii-flash', JSON.stringify({ message, kind }));

export function showFlash() {
  const saved = sessionStorage.getItem('tiketii-flash');
  if (!saved) return;
  sessionStorage.removeItem('tiketii-flash');
  const { message, kind } = JSON.parse(saved);
  toast(message, kind);
}

export function modal(title, content, { wide = false } = {}) {
  const dialog = el('dialog', { class: `modal ${wide ? 'wide' : ''}`, 'aria-label': title });
  const close = () => dialog.close();
  dialog.append(
    el('div', { class: 'modal-head' }, [
      el('h2', { text: title }),
      el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: close }, [icon('x', 22)]),
    ]),
    el('div', { class: 'modal-body' }, [content].flat()),
  );
  dialog.addEventListener('click', (event) => event.target === dialog && close());
  dialog.addEventListener('close', () => {
    // Hand the toasts and cursor back to the page before the dialog goes.
    document.body.append(...dialog.querySelectorAll(':scope > #toasts, :scope > .cursor'));
    dialog.remove();
  });
  document.body.append(dialog);
  dialog.showModal();
  dialog.append(...document.querySelectorAll('body > .cursor'));
  return { dialog, close };
}

export function emptyState(iconName, title, text, action) {
  return el('div', { class: 'empty' }, [icon(iconName, 56), el('h3', { text: title }), el('p', { class: 'muted', text }), action]);
}

// Grey shapes that stand where the content will be, so nothing jumps.
export const skeleton = (shape) => el('div', { class: `skeleton ${shape}`, 'aria-hidden': 'true' });
export const skeletons = (shape, count) => Array.from({ length: count }, () => skeleton(shape));
export const cardSkeletons = (count = 6) =>
  Array.from({ length: count }, () =>
    el('div', { class: 'event-card', 'aria-hidden': 'true' }, [
      skeleton('s-banner'),
      el('div', { class: 'event-body' }, [skeleton('s-title'), skeleton('s-line'), skeleton('s-line short')]),
    ]));
export const loading = (children) =>
  el('div', { class: 'loading-region', role: 'status' }, [el('span', { class: 'vh', text: 'Loading' }), ...[children].flat()]);

export function paginate(items, page, size) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return { items: items.slice((current - 1) * size, current * size), page: current, pages };
}

export function pager({ page, pages }, onChange) {
  if (pages <= 1) return null;
  const arrow = (to, name, label) =>
    el('button', { type: 'button', class: 'icon-btn', 'aria-label': label, disabled: to < 1 || to > pages, onclick: () => onChange(to) }, [icon(name, 18)]);
  return el('nav', { class: 'pager', 'aria-label': 'Pages' }, [
    arrow(page - 1, 'left', 'Previous page'),
    ...Array.from({ length: pages }, (_, i) =>
      el('button', { type: 'button', class: 'page-number', 'aria-current': i + 1 === page ? 'page' : false, text: String(i + 1), onclick: () => onChange(i + 1) })),
    arrow(page + 1, 'right', 'Next page'),
  ]);
}

// columns: [heading, row => text or node]. On a phone each row becomes a card.
export function table(columns, rows, caption) {
  return el('div', { class: 'table-wrap' }, [
    el('table', {}, [
      el('caption', { class: 'vh', text: caption }),
      el('thead', {}, [el('tr', {}, columns.map(([heading]) => el('th', { scope: 'col', text: heading })))]),
      el('tbody', {}, rows.map((row) =>
        el('tr', {}, columns.map(([heading, cell]) => el('td', { 'data-label': heading }, [cell(row)]))))),
    ]),
  ]);
}

// A row of toggle chips. options: [value, label, icon?]
export function chips(options, selected, onPick, label) {
  return el('div', { class: 'chips', role: 'group', 'aria-label': label }, options.map(([value, text, iconName]) =>
    el('button', { type: 'button', class: 'chip', 'aria-pressed': String(value === selected), onclick: () => onPick(value) }, [
      iconName && icon(iconName, 16),
      el('span', { text }),
    ])));
}
