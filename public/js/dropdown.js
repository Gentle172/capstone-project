// Dresses a real <select> as our own dropdown. The select stays in the form,
// so form data and validation work exactly as before.
import { el } from './ui.js';
import { icon } from './icons.js';

let count = 0;
const openLists = new Set();

document.addEventListener('pointerdown', (event) => {
  for (const close of openLists) close(event.target);
});

export function dropdown(select, { iconName } = {}) {
  const id = `dd-${++count}`;
  const value = el('span');
  const name = select.id && document.querySelector(`label[for="${select.id}"]`)?.textContent;
  const trigger = el('button', {
    type: 'button', class: 'dd-trigger', id, 'aria-haspopup': 'listbox', 'aria-expanded': 'false', title: name || false,
  }, [iconName && icon(iconName, 18), value, icon('down', 16)]);
  const list = el('ul', { class: 'dd-list', role: 'listbox', tabindex: '-1', hidden: true });
  const box = el('div', { class: 'dd' });
  select.before(box);
  box.append(select, trigger, list);
  select.classList.add('vh');
  select.tabIndex = -1;
  const label = select.id && document.querySelector(`label[for="${select.id}"]`);
  if (label) label.htmlFor = id;
  let active = 0;

  const sync = () => {
    value.textContent = select.selectedOptions[0]?.textContent ?? 'Choose';
    list.replaceChildren(...[...select.options].map((option, i) =>
      el('li', {
        id: `${id}-${i}`, role: 'option', 'aria-selected': String(option.selected), text: option.textContent,
        onclick: () => choose(i),
      })));
  };

  function highlight(index) {
    active = Math.max(0, Math.min(select.options.length - 1, index));
    [...list.children].forEach((item, i) => item.classList.toggle('active', i === active));
    list.setAttribute('aria-activedescendant', `${id}-${active}`);
    list.children[active]?.scrollIntoView({ block: 'nearest' });
  }

  const outside = (target) => !box.contains(target) && close(false);
  function close(refocus = true) {
    list.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    openLists.delete(outside);
    if (refocus) trigger.focus();
  }
  function open() {
    sync();
    list.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    openLists.add(outside);
    highlight(select.selectedIndex);
    list.focus();
  }
  function choose(index) {
    select.selectedIndex = index;
    sync();
    close();
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  trigger.addEventListener('click', () => (list.hidden ? open() : close()));
  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open();
    }
  });
  list.addEventListener('keydown', (event) => {
    const typed = event.key.length === 1 && event.key.trim().toLowerCase();
    if (event.key === 'ArrowDown') highlight(active + 1);
    else if (event.key === 'ArrowUp') highlight(active - 1);
    else if (event.key === 'Home') highlight(0);
    else if (event.key === 'End') highlight(select.options.length - 1);
    else if (event.key === 'Enter' || event.key === ' ') choose(active);
    else if (event.key === 'Escape') close();
    else if (event.key === 'Tab') return close(false);
    else if (typed) {
      const match = [...select.options].findIndex((o) => o.textContent.toLowerCase().startsWith(typed));
      if (match >= 0) highlight(match);
    } else return;
    event.preventDefault();
    event.stopPropagation(); // Escape closes the list, not the dialog around it
  });

  new MutationObserver(sync).observe(select, { childList: true });
  select.addEventListener('change', sync);
  select.form?.addEventListener('reset', () => setTimeout(sync));
  sync();
  return box;
}
