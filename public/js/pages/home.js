import { listEvents, getConfig } from '../api.js';
import { renderShell } from '../shell.js';
import { el, formatDate, formatMoney, meta, paginate, pager, emptyState, skeleton, cardSkeletons, loading, button } from '../ui.js';
import { CATEGORY_ICONS, icon } from '../icons.js';
import { banner } from '../banner.js';
import { dropdown } from '../dropdown.js';
import { dateRange } from '../datepicker.js';

const PAGE_SIZE = 9;
const form = document.querySelector('#filters');
const list = document.querySelector('#events');
const status = document.querySelector('#status');
const categoryBar = document.querySelector('#categories');

let categories = [];
let events = [];
let category = '';
let page = 1;
let latest = 0;

function card(event) {
  const soldOut = event.seatsLeft === 0;
  return el('a', { class: 'event-card', href: `/event.html?id=${encodeURIComponent(event.id)}` }, [
    banner(event),
    el('div', { class: 'event-body' }, [
      el('h3', { text: event.title }),
      meta('calendar', formatDate(event.startsAt)),
      meta('pin', [event.venue, event.city].filter(Boolean).join(', ')),
      el('div', { class: 'event-foot' }, [
        el('strong', { text: soldOut ? 'Sold out' : formatMoney(event.minPriceCents) }),
        el('span', {
          class: `badge ${soldOut ? 'bad' : event.seatsLeft <= 5 ? 'warn' : ''}`,
          text: soldOut ? 'Waitlist open' : `${event.seatsLeft} left`,
        }),
      ]),
    ]),
  ]);
}

const grid = (items) => el('div', { class: 'grid' }, items.map(card));

function criteria() {
  const { q, city, from, to, max, sort } = Object.fromEntries(new FormData(form));
  return { q, city, from, to, sort, maxPriceCents: max === '' ? undefined : Number(max) * 100 };
}

function choose(name) {
  category = name;
  page = 1;
  draw();
}

function categoryTiles() {
  const count = (name) => events.filter((e) => !name || e.category === name).length;
  return el('div', { class: 'tiles', role: 'group', 'aria-label': 'Category' },
    [['', 'All events', 'grid'], ...categories.map((name) => [name, name, CATEGORY_ICONS[name]])].map(([value, label, iconName]) =>
      el('button', { type: 'button', class: 'tile', 'aria-pressed': String(value === category), onclick: () => choose(value) }, [
        icon(iconName, 26),
        el('strong', { text: label }),
        el('span', { text: `${count(value)} event${count(value) === 1 ? '' : 's'}` }),
      ])));
}

function draw() {
  categoryBar.replaceChildren(categoryTiles());
  // Mark the filters that are narrowing the list.
  for (const item of form.querySelectorAll('.sb-item')) {
    const field = item.querySelector('select, input');
    const idle = field.name === 'sort' ? 'date' : '';
    item.classList.toggle('on', [...item.querySelectorAll('select[name], input[type=hidden]')].some((f) => f.value !== idle));
  }

  const shown = category ? events.filter((e) => e.category === category) : events;
  status.className = 'muted';
  status.textContent = '';
  if (shown.length === 0) {
    list.replaceChildren(emptyState('search', 'No events match', 'Try another category or clear the filters.',
      button('Clear filters', { variant: 'primary', onclick: () => form.reset() })));
    return;
  }

  // With nothing narrowed down, show a shelf for each category.
  const { q, city, from, to, maxPriceCents, sort } = criteria();
  const browsing = !category && !q && !city && !from && !to && maxPriceCents === undefined && sort === 'date';
  if (browsing) {
    list.replaceChildren(...categories.map((name) => {
      const mine = events.filter((e) => e.category === name);
      if (!mine.length) return '';
      return el('section', { class: 'shelf' }, [
        el('div', { class: 'shelf-head' }, [
          el('h2', {}, [icon(CATEGORY_ICONS[name], 24), name]),
          mine.length > 3 && el('button', { type: 'button', class: 'link', text: `See all ${mine.length}`, onclick: () => choose(name) }),
        ]),
        grid(mine.slice(0, 3)),
      ]);
    }));
    return;
  }

  const slice = paginate(shown, page, PAGE_SIZE);
  page = slice.page;
  list.replaceChildren(grid(slice.items), pager(slice, (next) => {
    page = next;
    draw();
    categoryBar.scrollIntoView({ behavior: 'smooth' });
  }) ?? '');
}

async function load() {
  const request = ++latest;
  try {
    const result = await listEvents(criteria());
    if (request !== latest) return; // a newer search has already started
    events = result.events;
    draw();
  } catch (error) {
    if (request !== latest) return;
    categoryBar.replaceChildren();
    list.replaceChildren();
    status.className = 'error';
    status.textContent = error.message;
  }
}

renderShell();
categoryBar.replaceChildren(el('div', { class: 'tiles' }, Array.from({ length: 8 }, () => skeleton('s-tile'))));
list.replaceChildren(loading(el('div', { class: 'grid' }, cardSkeletons())));

const when = dateRange({ id: 'when-button', label: 'Dates' });
document.querySelector('#when').append(when);
document.querySelector('.sb-query').prepend(icon('search', 20));
document.querySelector('#clear').append(icon('x', 20));
dropdown(document.querySelector('#city'), { iconName: 'pin' });
dropdown(document.querySelector('#max'), { iconName: 'money' });
dropdown(document.querySelector('#sort'), { iconName: 'list' });

form.addEventListener('input', () => { page = 1; load(); });
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('reset', () => {
  category = '';
  page = 1;
  setTimeout(() => { when.clear(); load(); });
});

Promise.all([getConfig(), listEvents()])
  .then(([config, all]) => {
    categories = config.categories;
    const cities = [...new Set(all.events.map((e) => e.city))].sort();
    document.querySelector('#city').append(...cities.map((city) => el('option', { value: city, text: city })));
  })
  .catch(() => {})
  .finally(load);
