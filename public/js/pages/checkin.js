import { listStaffEvents, checkIn } from '../api.js';
import { renderShell, requireSignIn } from '../shell.js';
import { el, formatDate, toast, table, chips, paginate, pager, skeleton, loading } from '../ui.js';
import { icon } from '../icons.js';
import { dropdown } from '../dropdown.js';

const form = document.querySelector('#form');
const status = document.querySelector('#status');
const result = document.querySelector('#result');
const code = document.querySelector('#code');

// Scans made on this screen since it was opened.
const scans = [];
let filter = 'all';
let page = 1;

function show(admitted, title, detail) {
  result.replaceChildren(el('div', { class: `verdict ${admitted ? 'yes' : 'no'}` }, [
    icon(admitted ? 'check' : 'x', 56),
    el('h2', { text: title }),
    el('p', { text: detail }),
  ]));
  toast(admitted ? 'Admitted.' : detail, admitted ? 'success' : 'error');
}

function history() {
  if (!scans.length) return;
  const matching = scans.filter((s) => filter === 'all' || String(s.admitted) === filter);
  const slice = paginate(matching, page, 8);
  page = slice.page;
  const count = (value) => scans.filter((s) => String(s.admitted) === value).length;
  document.querySelector('#history').replaceChildren(
    el('h2', { text: 'This session' }),
    chips(
      [['all', `All (${scans.length})`], ['true', `Admitted (${count('true')})`], ['false', `Refused (${count('false')})`]],
      filter,
      (value) => { filter = value; page = 1; history(); },
      'Scan result',
    ),
    table([
      ['Time', (s) => s.at.toLocaleTimeString('en-NG')],
      ['Result', (s) => el('span', { class: `badge ${s.admitted ? 'ok' : 'bad'}`, text: s.admitted ? 'admitted' : 'refused' })],
      ['Detail', (s) => s.detail],
    ], slice.items, 'Scans this session'),
    pager(slice, (to) => { page = to; history(); }) ?? '',
  );
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const { admitted } = await checkIn(Object.fromEntries(new FormData(form)));
    const detail = `${admitted.quantity} × ${admitted.tierName}, reference ${admitted.reference}`;
    show(true, 'Admit', detail);
    scans.unshift({ at: new Date(), admitted: true, detail });
    code.value = '';
  } catch (error) {
    // The server sends an exact instant; show it the way people read time.
    const detail = error.message.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/, formatDate);
    show(false, 'Do not admit', detail);
    scans.unshift({ at: new Date(), admitted: false, detail });
  }
  history();
  code.focus();
});

async function load() {
  try {
    const { events } = await listStaffEvents();
    const select = document.querySelector('#eventId');
    select.append(...events.map((e) => el('option', { value: e.id, text: `${e.title}, ${formatDate(e.startsAt)}` })));
    status.textContent = events.length ? '' : 'No organizer has assigned you to an event yet.';
    dropdown(select);
    form.hidden = false;
  } catch (error) {
    status.className = 'error';
    status.textContent = error.message;
  }
  placeholder.replaceChildren();
}

const placeholder = document.querySelector('#placeholder');
renderShell();
if (requireSignIn()) {
  placeholder.replaceChildren(loading(skeleton('s-panel')));
  load();
}
