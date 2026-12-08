import { listEvents } from '../api.js';
import { renderNav } from '../session.js';
import { el, formatDate, formatMoney, dateTile } from '../ui.js';

const form = document.querySelector('#filters');
const list = document.querySelector('#events');
const status = document.querySelector('#status');
let latest = 0;

function row(event) {
  return el('a', { class: 'event-row', href: `/event.html?id=${encodeURIComponent(event.id)}` }, [
    dateTile(event),
    el('div', {}, [
      el('div', { class: 'muted small', text: formatDate(event.startsAt) }),
      el('h3', { text: event.title }),
      el('div', { class: 'muted small', text: [event.venue, event.city].filter(Boolean).join(', ') }),
      el('span', {
        class: `badge ${event.seatsLeft === 0 ? 'bad' : ''}`,
        text: event.seatsLeft === 0 ? 'Sold out' : `From ${formatMoney(event.minPriceCents)}`,
      }),
    ]),
  ]);
}

async function load() {
  const request = ++latest;
  const { q, city, max, sort } = Object.fromEntries(new FormData(form));
  try {
    const { events } = await listEvents({
      q,
      city,
      maxPriceCents: max === '' ? undefined : Math.round(Number(max) * 100),
      sort,
    });
    if (request !== latest) return; // a newer search has already started
    list.replaceChildren(...events.map(row));
    status.className = 'muted';
    status.textContent = events.length ? '' : 'No events match those filters.';
  } catch (error) {
    if (request !== latest) return;
    list.replaceChildren();
    status.className = 'error';
    status.textContent = error.message;
  }
}

async function fillCities() {
  const { events } = await listEvents();
  const cities = [...new Set(events.map((e) => e.city))].sort();
  document.querySelector('#city').append(...cities.map((city) => el('option', { value: city, text: city })));
}

renderNav();
form.addEventListener('input', load);
form.addEventListener('submit', (event) => event.preventDefault());
fillCities().catch(() => {});
load();
