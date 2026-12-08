import * as api from '../api.js';
import { renderShell, requireSignIn } from '../shell.js';
import {
  el, formatDate, formatMoney, button, badge, meta, toast, modal,
  chips, paginate, pager, table, emptyState, skeletons, loading,
} from '../ui.js';
import { icon } from '../icons.js';
import { banner } from '../banner.js';
import { dropdown } from '../dropdown.js';
import { datePicker } from '../datepicker.js';

const root = document.querySelector('#events');
const status = document.querySelector('#status');
const find = document.querySelector('#find');

let events = [];
let categories = [];
let filter = 'all';
let page = 1;

const field = (id, label, props) =>
  el('div', { class: 'field' }, [el('label', { for: id, text: label }), el('input', { id, ...props })]);

// A modal holding a form. The action's return value becomes the success toast.
function formModal(title, fields, submitLabel, action) {
  const submit = button(submitLabel, { type: 'submit' });
  const message = el('p', { class: 'error', role: 'alert' });
  const form = el('form', {
    class: 'stack',
    onsubmit: async (event) => {
      event.preventDefault();
      submit.disabled = true;
      message.textContent = '';
      try {
        const done = await action(Object.fromEntries(new FormData(form)));
        box.close();
        toast(done);
        await load();
      } catch (error) {
        message.textContent = error.message;
        submit.disabled = false;
      }
    },
  }, [...fields, message, submit]);
  const box = modal(title, form);
  form.querySelectorAll('select:not(.vh)').forEach(dropdown);
  return box;
}

function eventFields(event = {}) {
  const category = el('select', { id: 'category', name: 'category' }, [
    el('option', { value: '', text: 'Work it out from the title' }),
    ...categories.map((name) => el('option', { value: name, text: name, selected: name === event.category })),
  ]);
  // The picker works in local time; the server stores an exact instant.
  const local = event.startsAt
    ? new Date(Date.parse(event.startsAt) - new Date(event.startsAt).getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
    : '';
  return [
    field('title', 'Title', { name: 'title', required: true, value: event.title ?? '' }),
    field('city', 'City', { name: 'city', required: true, value: event.city ?? '' }),
    field('venue', 'Venue', { name: 'venue', value: event.venue ?? '' }),
    el('div', { class: 'field' }, [el('label', { for: 'category', text: 'Category' }), category]),
    datePicker({ id: 'startsAt', name: 'startsAt', label: 'Starts', withTime: true, value: local }),
  ];
}

const withInstant = (details) => {
  if (!details.startsAt) throw new Error('Pick the date and time the event starts.');
  return { ...details, startsAt: new Date(details.startsAt).toISOString() };
};

const newEvent = () =>
  formModal('New event', eventFields(), 'Create draft', async (details) => {
    await api.createEvent(withInstant(details));
    return 'Draft created. Add a ticket tier next.';
  });

const editEvent = (event) =>
  formModal('Edit event', eventFields(event), 'Save changes', async (details) => {
    await api.updateEvent(event.id, withInstant(details));
    return 'Changes saved.';
  });

const addTier = (event) =>
  formModal(`Add a tier to ${event.title}`, [
    field('tier-name', 'Tier name', { name: 'name', required: true }),
    field('tier-price', 'Price (₦)', { name: 'price', type: 'number', min: 0, step: '0.01', required: true }),
    field('tier-seats', 'Seats', { name: 'capacity', type: 'number', min: 1, required: true }),
  ], 'Add tier', async ({ name, price, capacity }) => {
    await api.addTier(event.id, { name, priceCents: Math.round(Number(price) * 100), capacity: Number(capacity) });
    return 'Tier added.';
  });

const addStaff = (event) =>
  formModal(`Door staff for ${event.title}`, [
    el('p', { class: 'muted', text: 'They need a staff account first.' }),
    field('staff-email', 'Door staff email', { name: 'email', type: 'email', required: true }),
  ], 'Assign', async ({ email }) => {
    const { staff } = await api.assignStaff(event.id, email);
    return `${staff.email} can now check people in.`;
  });

async function showBookings(event) {
  try {
    const { bookings } = await api.listEventBookings(event.id);
    const tierName = new Map(event.tiers.map((t) => [t.id, t.name]));
    const list = el('div');
    let state = 'all';
    let at = 1;
    let term = '';
    const draw = () => {
      const matching = bookings.filter((b) =>
        (state === 'all' || b.status === state) && b.reference.toLowerCase().includes(term));
      const slice = paginate(matching, at, 8);
      at = slice.page;
      list.replaceChildren(
        chips(
          [['all', 'All'], ['paid', 'Paid'], ['pending', 'Pending'], ['checked_in', 'Checked in'], ['refunded', 'Refunded'], ['cancelled', 'Cancelled']],
          state,
          (value) => { state = value; at = 1; draw(); },
          'Booking status',
        ),
        matching.length
          ? table([
              ['Reference', (b) => el('span', { class: 'code', text: b.reference })],
              ['Tier', (b) => tierName.get(b.tierId) ?? ''],
              ['Tickets', (b) => String(b.quantity)],
              ['Total', (b) => formatMoney(b.amountCents)],
              ['Booked', (b) => formatDate(b.createdAt)],
              ['Status', (b) => badge(b.status)],
            ], slice.items, `Bookings for ${event.title}`)
          : el('p', { class: 'muted', text: bookings.length ? 'No bookings match.' : 'No bookings yet.' }),
        pager(slice, (to) => { at = to; draw(); }) ?? '',
      );
    };
    const search = el('input', {
      type: 'search', placeholder: 'Search by reference', 'aria-label': 'Search by reference',
      oninput: () => { term = search.value.trim().toLowerCase(); at = 1; draw(); },
    });
    draw();
    modal(`Bookings for ${event.title}`, [search, list], { wide: true });
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function togglePublish(event, control) {
  control.disabled = true;
  try {
    const publish = event.status !== 'published';
    await api.setPublished(event.id, publish);
    toast(publish ? 'Published. People can book it now.' : 'Unpublished. It is hidden from the public.');
    await load();
  } catch (error) {
    toast(error.message, 'error');
    control.disabled = false;
  }
}

function tierRows(event) {
  if (!event.tiers.length) return el('p', { class: 'muted', text: 'No ticket tiers yet. Add one before publishing.' });
  return table([
    ['Tier', (t) => t.name],
    ['Price', (t) => formatMoney(t.priceCents)],
    ['Taken', (t) => `${t.sold} of ${t.capacity} sold`],
    ['Filled', (t) => {
      const bar = el('span');
      bar.style.width = `${Math.round((t.sold / t.capacity) * 100)}%`;
      return el('div', { class: 'meter', role: 'img', 'aria-label': `${t.sold} of ${t.capacity}` }, [bar]);
    }],
  ], event.tiers, `Ticket tiers for ${event.title}`);
}

function eventCard(event) {
  const published = event.status === 'published';
  const publish = button(published ? 'Unpublish' : 'Publish', {
    variant: published ? 'ghost' : 'primary',
    iconName: published ? 'x' : 'check',
    onclick: () => togglePublish(event, publish),
  });
  return el('article', { class: 'card manage' }, [
    el('div', { class: 'manage-head' }, [
      banner(event),
      el('div', {}, [
        el('h2', { text: event.title }),
        meta('calendar', formatDate(event.startsAt)),
        meta('pin', [event.venue, event.city].filter(Boolean).join(', ')),
        badge(event.status),
      ]),
    ]),
    tierRows(event),
    el('div', { class: 'actions start' }, [
      publish,
      button('Add tier', { variant: 'ghost', iconName: 'plus', onclick: () => addTier(event) }),
      button('Door staff', { variant: 'ghost', iconName: 'shield', onclick: () => addStaff(event) }),
      button('Edit', { variant: 'ghost', iconName: 'edit', onclick: () => editEvent(event) }),
      button('View bookings', { variant: 'ghost', iconName: 'list', onclick: () => showBookings(event) }),
    ]),
  ]);
}

function stats() {
  const tiers = events.flatMap((e) => e.tiers);
  const value = tiers.reduce((n, t) => n + t.sold * t.priceCents, 0);
  const stat = (iconName, value, label) =>
    el('div', { class: 'stat card' }, [icon(iconName, 32), el('strong', { text: value }), el('span', { class: 'muted', text: label })]);
  document.querySelector('#stats').replaceChildren(
    stat('calendar', String(events.length), 'Events'),
    stat('check', String(events.filter((e) => e.status === 'published').length), 'Published'),
    stat('users', String(tiers.reduce((n, t) => n + t.sold, 0)), 'Seats taken'),
    // formatMoney says "Free" for nothing, which reads wrong as a total.
    stat('money', value ? formatMoney(value) : '₦0', 'Value of seats taken'),
  );
}

function draw() {
  const count = (value) => events.filter((e) => value === 'all' || e.status === value).length;
  document.querySelector('#filters').replaceChildren(chips(
    [['all', `All (${count('all')})`], ['published', `Published (${count('published')})`], ['draft', `Drafts (${count('draft')})`]],
    filter,
    (value) => { filter = value; page = 1; draw(); },
    'Event status',
  ));
  const term = find.value.trim().toLowerCase();
  const matching = events.filter((e) =>
    (filter === 'all' || e.status === filter) && `${e.title} ${e.city}`.toLowerCase().includes(term));
  const slice = paginate(matching, page, 4);
  page = slice.page;
  status.textContent = '';
  if (!matching.length) {
    root.replaceChildren(emptyState('calendar',
      events.length ? 'Nothing matches' : 'You have not created an event yet.',
      events.length ? 'Try another filter or search.' : 'Create a draft, add tickets, then publish.',
      !events.length && button('New event', { iconName: 'plus', onclick: newEvent })));
    return;
  }
  root.replaceChildren(...slice.items.map(eventCard), pager(slice, (to) => { page = to; draw(); }) ?? '');
}

async function load() {
  try {
    ({ events } = await api.listOwnEvents());
    events.reverse(); // newest first
    stats();
    draw();
  } catch (error) {
    root.replaceChildren();
    document.querySelector('#stats').replaceChildren();
    status.className = 'error';
    status.textContent = error.message;
  }
}

find.addEventListener('input', () => { page = 1; draw(); });
document.querySelector('#new').append(button('New event', { iconName: 'plus', onclick: newEvent }));
renderShell();
if (requireSignIn()) {
  document.querySelector('#stats').replaceChildren(...skeletons('s-stat', 4));
  root.replaceChildren(loading(skeletons('s-panel', 3)));
  api.getConfig().then((config) => { categories = config.categories; }).catch(() => {});
  load();
}
