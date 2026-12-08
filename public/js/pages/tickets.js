import * as api from '../api.js';
import { renderShell, requireSignIn } from '../shell.js';
import {
  el, formatDate, formatMoney, countdown, button, badge, meta, toast, modal,
  chips, paginate, pager, table, emptyState, skeletons, loading,
} from '../ui.js';
import { banner } from '../banner.js';
import { checkoutPanel } from '../checkout.js';
import { qrDataUrl } from '../qr.js';

const root = document.querySelector('#tickets');
const status = document.querySelector('#status');
const find = document.querySelector('#find');

const FILTERS = {
  all: ['All', () => true],
  paid: ['Ready to use', (b) => b.status === 'paid'],
  pending: ['To pay', (b) => b.status === 'pending'],
  checked_in: ['Used', (b) => b.status === 'checked_in'],
  closed: ['Cancelled', (b) => b.status === 'cancelled' || b.status === 'refunded'],
};

let bookings = [];
let filter = 'all';
let view = 'table';
let page = 1;

// Shows what will come back, and cancels only after a second, explicit click.
async function confirmCancel(booking) {
  try {
    const { paid, refundCents } = await api.refundQuote(booking.reference);
    const question = !paid
      ? 'Cancel this unpaid booking?'
      : refundCents > 0
        ? `You will get back ${formatMoney(refundCents)} of ${formatMoney(booking.amountCents)}.`
        : 'It is less than 2 days to the event, so nothing will be refunded.';
    const keep = button('Keep my ticket', { variant: 'ghost', onclick: () => box.close() });
    const confirm = button('Confirm cancel', {
      variant: 'danger',
      onclick: async () => {
        confirm.disabled = true;
        try {
          await api.cancelBooking(booking.reference);
          box.close();
          toast(refundCents > 0 ? `Cancelled. ${formatMoney(refundCents)} refunded.` : 'Booking cancelled.');
          await load();
        } catch (error) {
          toast(error.message, 'error');
          confirm.disabled = false;
        }
      },
    });
    const box = modal('Cancel booking', [el('p', { text: question }), el('div', { class: 'actions' }, [keep, confirm])]);
  } catch (error) {
    toast(error.message, 'error');
  }
}

function openCheckout(booking) {
  const box = modal(booking.event.title, checkoutPanel(booking, {
    onPaid: async () => {
      box.close();
      toast('Payment received. Your ticket is ready.');
      await load();
    },
  }));
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Ticket code copied.');
  } catch {
    toast('Copy is blocked here. Select the code and copy it.', 'error');
  }
}

function openPass(booking) {
  const image = qrDataUrl(booking.ticketCode);
  modal(booking.event.title, [
    el('img', { class: 'qr large', src: image, alt: `QR ticket ${booking.reference}` }),
    el('p', { class: 'center', text: `Admit ${booking.quantity}, ${booking.tierName}` }),
    el('p', { class: 'center code', text: booking.reference }),
    el('div', { class: 'actions' }, [
      button('Copy code', { iconName: 'copy', variant: 'ghost', onclick: () => copy(booking.ticketCode) }),
      el('a', { class: 'btn primary', href: image, download: `ticket-${booking.reference}.svg`, text: 'Download QR' }),
    ]),
  ]);
}

function stub(booking) {
  if (booking.status === 'paid' && booking.ticketCode) {
    return [
      el('button', { type: 'button', class: 'qr-frame', 'aria-label': 'Show QR full size', onclick: () => openPass(booking) }, [
        el('img', { class: 'qr', src: qrDataUrl(booking.ticketCode), alt: `QR ticket ${booking.reference}` }),
      ]),
      el('span', { class: 'admit', text: `Admit ${booking.quantity}` }),
      el('details', {}, [
        el('summary', { text: 'Show ticket code' }),
        el('p', { class: 'code small', text: booking.ticketCode }),
      ]),
    ];
  }
  const note = {
    pending: ['Held for ', countdown(booking.expiresAt, load)],
    checked_in: ['Used at the door'],
    cancelled: [booking.cancelReason === 'expired' ? 'Hold expired' : 'Cancelled'],
    refunded: [`Refunded ${formatMoney(booking.refundCents)}`],
  }[booking.status] ?? [booking.status];
  return [el('span', { class: 'admit', text: `${booking.quantity} ticket(s)` }), el('p', { class: 'muted small center' }, note)];
}

function pass(booking) {
  return el('article', { class: `pass ${booking.status}` }, [
    el('div', { class: 'pass-main' }, [
      banner({ ...booking.event, title: booking.event.title }),
      el('div', { class: 'pass-info' }, [
        el('h2', {}, [el('a', { href: `/event.html?id=${encodeURIComponent(booking.event.id)}`, text: booking.event.title })]),
        meta('calendar', formatDate(booking.event.startsAt)),
        meta('pin', [booking.event.venue, booking.event.city].filter(Boolean).join(', ')),
        meta('ticket', `${booking.quantity} × ${booking.tierName}, ${formatMoney(booking.amountCents)}`),
        el('p', {}, [badge(booking.status), ' ', el('span', { class: 'code', text: booking.reference })]),
        el('div', { class: 'actions start' }, [
          booking.status === 'pending' && button('Pay now', { iconName: 'lock', onclick: () => openCheckout(booking) }),
          (booking.status === 'pending' || booking.status === 'paid')
            && button('Cancel booking', { variant: 'ghost', onclick: () => confirmCancel(booking) }),
        ]),
      ]),
    ]),
    el('div', { class: 'pass-stub' }, stub(booking)),
  ]);
}

function asTable(rows) {
  return table([
    ['Reference', (b) => el('span', { class: 'code', text: b.reference })],
    ['Event', (b) => b.event.title],
    ['Date', (b) => formatDate(b.event.startsAt)],
    ['Tickets', (b) => `${b.quantity} × ${b.tierName}`],
    ['Total', (b) => formatMoney(b.amountCents)],
    ['Status', (b) => badge(b.status)],
    ['Action', (b) => {
      const action = (text, run) => el('button', { type: 'button', class: 'link', text, onclick: () => run(b) });
      return el('span', { class: 'row-actions' }, [
        b.status === 'paid' && b.ticketCode && action('Show QR', openPass),
        b.status === 'pending' && action('Pay now', openCheckout),
        (b.status === 'pending' || b.status === 'paid') && action('Cancel', confirmCancel),
      ]);
    }],
  ], rows, 'Your bookings');
}

function draw() {
  document.querySelector('#filters').replaceChildren(chips(
    Object.entries(FILTERS).map(([key, [label, test]]) => [key, `${label} (${bookings.filter(test).length})`]),
    filter,
    (value) => { filter = value; page = 1; draw(); },
    'Status',
  ));
  document.querySelector('#views').replaceChildren(chips(
    [['table', 'Table', 'list'], ['passes', 'Passes', 'ticket']],
    view,
    (value) => { view = value; page = 1; draw(); },
    'View',
  ));

  const term = find.value.trim().toLowerCase();
  const matching = bookings
    .filter(FILTERS[filter][1])
    .filter((b) => `${b.event.title} ${b.reference}`.toLowerCase().includes(term));
  const slice = paginate(matching, page, view === 'passes' ? 4 : 8);
  page = slice.page;
  status.textContent = '';

  if (!matching.length) {
    root.replaceChildren(emptyState('ticket', bookings.length ? 'Nothing matches' : 'No tickets yet',
      bookings.length ? 'Try another filter or search.' : 'Find something to go to and it will show up here.',
      !bookings.length && el('a', { class: 'btn primary', href: '/', text: 'Discover events' })));
    return;
  }
  const content = view === 'passes' ? el('div', { class: 'passes' }, slice.items.map(pass)) : asTable(slice.items);
  root.replaceChildren(content, pager(slice, (to) => { page = to; draw(); }) ?? '');
}

function waitlistCard(entry) {
  const offered = entry.status === 'offered';
  return el('article', { class: `card offer ${offered ? 'live' : ''}` }, [
    el('div', {}, [
      el('strong', { text: entry.event.title }),
      el('div', { class: 'muted small', text: `${entry.quantity} × ${entry.tierName}` }),
    ]),
    offered
      ? el('div', {}, ['A seat is held for you for ', countdown(entry.offerExpiresAt, load)])
      : badge(entry.status === 'expired' ? 'expired' : 'waiting'),
    offered && button('Accept', {
      iconName: 'check',
      onclick: async () => {
        try {
          await api.acceptOffer(entry.id);
          toast('Seat accepted. Pay to confirm it.', 'info');
          await load();
        } catch (error) {
          toast(error.message, 'error');
        }
      },
    }),
  ]);
}

async function load() {
  try {
    const [mine, line] = await Promise.all([api.listBookings(), api.listWaitlist()]);
    bookings = mine.bookings.slice().reverse(); // newest first
    document.querySelector('#waitlist').replaceChildren(
      ...(line.entries.length ? [el('h2', { text: 'Waitlist' }), ...line.entries.map(waitlistCard)] : []),
    );
    draw();
  } catch (error) {
    root.replaceChildren();
    status.className = 'error';
    status.textContent = error.message;
  }
}

// Paystack sends the buyer back here with its reference in the address.
async function finishPaystack() {
  const reference = new URLSearchParams(location.search).get('reference');
  if (!reference) return load();
  try {
    await api.pay(reference.split('-')[0], { paymentToken: `ps:${reference}` });
    toast('Payment received. Your ticket is ready.');
  } catch (error) {
    toast(error.message, 'error');
  }
  history.replaceState(null, '', location.pathname);
  await load();
}

find.addEventListener('input', () => { page = 1; draw(); });
renderShell();
if (requireSignIn()) {
  document.querySelector('#filters').replaceChildren(el('div', { class: 'chips' }, skeletons('s-chip', 4)));
  root.replaceChildren(loading(skeletons('s-row', 5)));
  finishPaystack();
}
