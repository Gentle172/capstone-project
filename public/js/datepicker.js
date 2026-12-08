// Our own calendar. The value goes into a hidden input as YYYY-MM-DD, or
// YYYY-MM-DDTHH:MM when a time is asked for.
import { el } from './ui.js';
import { icon } from './icons.js';
import { dropdown } from './dropdown.js';

const pad = (n) => String(n).padStart(2, '0');
const key = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parse = (text) => {
  const [y, m, d] = text.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};

// One button for a span of dates: a quick choice, or click a first and last day.
export function dateRange({ id, label }) {
  const from = el('input', { type: 'hidden', name: 'from' });
  const to = el('input', { type: 'hidden', name: 'to' });
  const shown = el('span');
  const trigger = el('button', { type: 'button', id, class: 'dd-trigger', title: label, 'aria-haspopup': 'dialog', 'aria-expanded': 'false' },
    [icon('calendar', 18), shown, icon('down', 16)]);
  const panel = el('div', { class: 'cal', role: 'dialog', 'aria-label': label, hidden: true });
  const box = el('div', { class: 'dd' }, [trigger, panel, from, to]);

  const today = new Date();
  let view = today;
  const short = (k) => parse(k).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });

  function set(start, end, notify = true) {
    from.value = start;
    to.value = end;
    shown.textContent = !start ? 'Any date' : !end ? `From ${short(start)}` : start === end ? short(start) : `${short(start)} to ${short(end)}`;
    if (notify) from.dispatchEvent(new Event('input', { bubbles: true }));
  }

  const outside = (event) => !box.contains(event.target) && close(false);
  function close(refocus = true) {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside);
    if (refocus) trigger.focus();
  }

  function pick(day) {
    if (!from.value || to.value) set(day, '');
    else set(...[from.value, day].sort());
    draw(day);
    if (to.value) close();
  }

  const preset = (text, days) =>
    el('button', { type: 'button', class: 'chip', text, onclick: () => {
      set(key(today), key(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days)));
      close();
    } });

  function draw(focusDay) {
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const days = Array.from({ length: 42 }, (_, i) => {
      const date = new Date(view.getFullYear(), view.getMonth(), 1 - offset + i);
      const k = key(date);
      const between = from.value && to.value && k > from.value && k < to.value;
      return el('button', {
        type: 'button',
        class: `cal-day ${date.getMonth() === view.getMonth() ? '' : 'other'} ${k === key(today) ? 'today' : ''} ${between ? 'between' : ''}`,
        'aria-pressed': String(k === from.value || k === to.value),
        'aria-label': date.toDateString(),
        'data-day': k,
        text: String(date.getDate()),
        onclick: () => pick(k),
      });
    });
    const shift = (months) => { view = new Date(view.getFullYear(), view.getMonth() + months, 1); draw(); };
    panel.replaceChildren(
      el('div', { class: 'cal-presets' }, [preset('Next 7 days', 6), preset('Next 30 days', 29)]),
      el('div', { class: 'cal-head' }, [
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Previous month', onclick: () => shift(-1) }, [icon('left', 18)]),
        el('strong', { 'aria-live': 'polite', text: view.toLocaleDateString('en-NG', { month: 'long', year: 'numeric' }) }),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Next month', onclick: () => shift(1) }, [icon('right', 18)]),
      ]),
      el('div', { class: 'cal-grid' }, [
        ...['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => el('span', { class: 'cal-weekday', text: d })),
        ...days,
      ]),
      el('div', { class: 'cal-foot' }, [
        el('span', { class: 'muted small', text: from.value && !to.value ? 'Now pick the last day' : '' }),
        el('button', { type: 'button', class: 'link', text: 'Clear', onclick: () => { set('', ''); close(); } }),
      ]),
    );
    if (focusDay) panel.querySelector(`[data-day="${focusDay}"]`)?.focus();
  }

  trigger.addEventListener('click', () => {
    if (!panel.hidden) return close();
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside);
    draw(from.value || key(today));
  });
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  });

  box.clear = () => set('', '', false);
  box.clear();
  return box;
}

export function datePicker({ id, name, label, withTime = false, value = '' }) {
  const input = el('input', { type: 'hidden', name, value });
  const shown = el('span');
  const trigger = el('button', { type: 'button', id, class: 'dd-trigger', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, [shown, icon('calendar', 18)]);
  const panel = el('div', { class: 'cal', role: 'dialog', 'aria-label': `Choose ${label.toLowerCase()}`, hidden: true });
  const box = el('div', { class: 'field' }, [
    el('label', { for: id, text: label }),
    el('div', { class: 'dd' }, [trigger, panel, input]),
  ]);

  const today = new Date();
  let day = value ? value.slice(0, 10) : '';
  let time = value.slice(11, 16) || '18:00';
  let view = day ? parse(day) : today;
  let focus = day || key(today);

  function commit() {
    input.value = day && withTime ? `${day}T${time}` : day;
    shown.textContent = day
      ? parse(day).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) + (withTime ? `, ${time}` : '')
      : 'Any date';
    if (withTime && !day) shown.textContent = 'Pick date and time';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  const outside = (event) => !box.contains(event.target) && close(false);
  function close(refocus = true) {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside);
    if (refocus) trigger.focus();
  }

  function shift(months) {
    view = new Date(view.getFullYear(), view.getMonth() + months, 1);
    focus = key(view);
    draw();
  }

  function pick(date) {
    day = date;
    focus = date;
    commit();
    if (withTime) draw(true);
    else close();
  }

  function draw(focusDay = false) {
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - ((first.getDay() + 6) % 7)); // weeks begin on Monday
    const days = Array.from({ length: 42 }, (_, i) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const k = key(date);
      return el('button', {
        type: 'button',
        class: `cal-day ${date.getMonth() === view.getMonth() ? '' : 'other'} ${k === key(today) ? 'today' : ''}`,
        tabindex: k === focus ? '0' : '-1',
        'aria-pressed': String(k === day),
        'aria-label': date.toDateString(),
        'data-day': k,
        text: String(date.getDate()),
        onclick: () => pick(k),
      });
    });

    let timeField = null;
    if (withTime) {
      const select = el('select', { id: `${id}-time` }, Array.from({ length: 96 }, (_, i) => {
        const t = `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`;
        return el('option', { value: t, text: t, selected: t === time });
      }));
      select.addEventListener('change', (event) => {
        event.stopPropagation();
        time = select.value;
        commit();
      });
      select.addEventListener('input', (event) => event.stopPropagation());
      timeField = el('div', { class: 'cal-time' }, [el('label', { for: `${id}-time`, text: 'Time' }), select]);
    }

    panel.replaceChildren(
      el('div', { class: 'cal-head' }, [
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Previous month', onclick: () => shift(-1) }, [icon('left', 18)]),
        el('strong', { 'aria-live': 'polite', text: view.toLocaleDateString('en-NG', { month: 'long', year: 'numeric' }) }),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Next month', onclick: () => shift(1) }, [icon('right', 18)]),
      ]),
      el('div', { class: 'cal-grid' }, [
        ...['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => el('span', { class: 'cal-weekday', text: d })),
        ...days,
      ]),
      ...(timeField ? [timeField] : []),
      el('div', { class: 'cal-foot' }, [
        el('button', { type: 'button', class: 'link', text: 'Today', onclick: () => { view = today; pick(key(today)); } }),
        el('button', { type: 'button', class: 'link', text: 'Clear', onclick: () => { day = ''; commit(); close(); } }),
        withTime && el('button', { type: 'button', class: 'link', text: 'Done', onclick: () => close() }),
      ]),
    );
    if (timeField) dropdown(timeField.querySelector('select'));
    if (focusDay) panel.querySelector(`[data-day="${focus}"]`)?.focus();
  }

  trigger.addEventListener('click', () => {
    if (!panel.hidden) return close();
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside);
    draw(true);
    panel.scrollIntoView({ block: 'nearest' });
  });

  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      return close();
    }
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!step || !event.target.classList.contains('cal-day')) return;
    event.preventDefault();
    const next = parse(focus);
    next.setDate(next.getDate() + step);
    focus = key(next);
    view = next;
    draw(true);
  });

  box.clear = () => { day = ''; commit(); };
  commit();
  return box;
}
