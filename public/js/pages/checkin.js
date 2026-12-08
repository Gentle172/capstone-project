import { listStaffEvents, checkIn } from '../api.js';
import { getSession, renderNav } from '../session.js';
import { el, formatDate } from '../ui.js';

const form = document.querySelector('#form');
const status = document.querySelector('#status');
const result = document.querySelector('#result');
const code = document.querySelector('#code');

const show = (className, title, detail) =>
  result.replaceChildren(el('div', { class: 'card' }, [el('h2', { class: className, text: title }), el('p', { text: detail })]));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const { admitted } = await checkIn(Object.fromEntries(new FormData(form)));
    show('success', 'Admit', `${admitted.quantity} × ${admitted.tierName}, reference ${admitted.reference}`);
    code.value = '';
  } catch (error) {
    show('error', 'Do not admit', error.message);
  }
});

async function load() {
  try {
    const { events } = await listStaffEvents();
    document.querySelector('#eventId').append(
      ...events.map((e) => el('option', { value: e.id, text: `${e.title}, ${formatDate(e.startsAt)}` })),
    );
    status.textContent = events.length ? '' : 'No organizer has assigned you to an event yet.';
  } catch (error) {
    status.className = 'error';
    status.textContent = error.message;
  }
}

renderNav();
if (getSession()) load();
else location.href = '/login.html';
