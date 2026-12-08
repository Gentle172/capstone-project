import * as api from '../api.js';
import { getSession, renderNav } from '../session.js';
import { el, formatDate, formatMoney } from '../ui.js';

const root = document.querySelector('#events');
const status = document.querySelector('#status');

const field = (id, label, props) =>
  el('div', { class: 'field' }, [el('label', { for: id, text: label }), el('input', { id, ...props })]);

// Runs an action, then redraws; any error is shown next to the event.
const attempt = (message, action) => async (event) => {
  event.preventDefault();
  message.textContent = '';
  try {
    await action(event);
    await load();
  } catch (error) {
    message.textContent = error.message;
  }
};

function tierForm(event, message) {
  const value = (form, name) => form.querySelector(`[name="${name}"]`).value;
  return el('form', {
    class: 'row',
    onsubmit: attempt(message, (e) =>
      api.addTier(event.id, {
        name: value(e.target, 'name'),
        priceCents: Math.round(Number(value(e.target, 'price')) * 100),
        capacity: Number(value(e.target, 'capacity')),
      }),
    ),
  }, [
    field(`name-${event.id}`, 'Tier name', { name: 'name', required: true }),
    field(`price-${event.id}`, 'Price (₦)', { name: 'price', type: 'number', min: 0, step: '0.01', required: true }),
    field(`cap-${event.id}`, 'Seats', { name: 'capacity', type: 'number', min: 1, required: true }),
    el('button', { type: 'submit', class: 'secondary', text: 'Add tier' }),
  ]);
}

function staffForm(event, message) {
  const input = el('input', { id: `staff-${event.id}`, type: 'email', required: true });
  const note = el('span', { class: 'success small', role: 'status' });
  return el('form', {
    class: 'row',
    onsubmit: async (e) => {
      e.preventDefault();
      message.textContent = '';
      note.textContent = '';
      try {
        const { staff } = await api.assignStaff(event.id, input.value);
        note.textContent = `${staff.email} can now check people in.`;
        input.value = '';
      } catch (error) {
        message.textContent = error.message;
      }
    },
  }, [
    el('div', { class: 'field' }, [el('label', { for: `staff-${event.id}`, text: 'Door staff email' }), input]),
    el('button', { type: 'submit', class: 'secondary', text: 'Assign' }),
    note,
  ]);
}

function eventCard(event) {
  const message = el('p', { class: 'error', role: 'alert' });
  const published = event.status === 'published';
  const sales = el('div');

  return el('article', { class: 'card' }, [
    el('div', { class: 'muted small', text: `${formatDate(event.startsAt)}, ${event.city}` }),
    el('h2', { text: event.title }),
    el('span', { class: `badge ${published ? 'ok' : ''}`, text: event.status }),
    el('ul', {}, event.tiers.map((t) =>
      el('li', { text: `${t.name}: ${formatMoney(t.priceCents)}, ${t.sold} of ${t.capacity} sold` }),
    )),
    tierForm(event, message),
    staffForm(event, message),
    el('div', { class: 'row actions' }, [
      el('button', {
        type: 'button',
        text: published ? 'Unpublish' : 'Publish',
        onclick: attempt(message, () => api.setPublished(event.id, !published)),
      }),
      el('button', {
        type: 'button',
        class: 'secondary',
        text: 'Rename',
        onclick: attempt(message, async () => {
          const title = prompt('New title', event.title);
          if (title) await api.updateEvent(event.id, { title });
        }),
      }),
      el('button', {
        type: 'button',
        class: 'secondary',
        text: 'View bookings',
        onclick: async () => {
          try {
            const { bookings } = await api.listEventBookings(event.id);
            sales.replaceChildren(
              bookings.length
                ? el('ul', {}, bookings.map((b) =>
                    el('li', { text: `${b.reference}: ${b.quantity} ticket(s), ${b.status}` }),
                  ))
                : el('p', { class: 'muted', text: 'No bookings yet.' }),
            );
          } catch (error) {
            message.textContent = error.message;
          }
        },
      }),
    ]),
    sales,
    message,
  ]);
}

async function load() {
  try {
    const { events } = await api.listOwnEvents();
    root.replaceChildren(...events.map(eventCard));
    status.textContent = events.length ? '' : 'You have not created an event yet.';
  } catch (error) {
    status.className = 'error';
    status.textContent = error.message;
  }
}

const form = document.querySelector('#new-event');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#message');
  message.textContent = '';
  const details = Object.fromEntries(new FormData(form));
  try {
    // The input gives local time with no zone; send an exact instant.
    await api.createEvent({ ...details, startsAt: new Date(details.startsAt).toISOString() });
    form.reset();
    await load();
  } catch (error) {
    message.textContent = error.message;
  }
});

renderNav();
if (getSession()) load();
else location.href = '/login.html';
