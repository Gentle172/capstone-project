import * as api from '../api.js';
import { getSession, renderNav } from '../session.js';
import { el, formatDate, formatMoney, countdown } from '../ui.js';
import { checkoutPanel } from '../checkout.js';
import { qrDataUrl } from '../qr.js';

const root = document.querySelector('#tickets');
const status = document.querySelector('#status');

const button = (text, onclick, extra = {}) => el('button', { type: 'button', text, onclick, ...extra });

// Shows what will come back, and cancels only after a second, explicit click.
async function confirmCancel(booking, area, message) {
  try {
    const { paid, refundCents } = await api.refundQuote(booking.reference);
    const question = !paid
      ? 'Cancel this unpaid booking?'
      : refundCents > 0
        ? `You will get back ${formatMoney(refundCents)} of ${formatMoney(booking.amountCents)}.`
        : 'It is less than 2 days to the event, so nothing will be refunded.';
    area.replaceChildren(
      el('p', { text: question }),
      el('div', { class: 'row actions' }, [
        button('Confirm cancel', async () => {
          try {
            await api.cancelBooking(booking.reference);
            await load();
          } catch (error) {
            message.textContent = error.message;
          }
        }),
        button('Keep my ticket', load, { class: 'secondary' }),
      ]),
    );
  } catch (error) {
    message.textContent = error.message;
  }
}

function ticket(booking) {
  const message = el('p', { class: 'error', role: 'alert' });
  const area = el('div', { class: 'row actions' });

  if (booking.status === 'pending') {
    area.append(
      button('Pay now', (event) => {
        event.target.disabled = true;
        area.after(checkoutPanel(booking, { onPaid: load }));
      }),
    );
  }
  if (booking.status === 'pending' || booking.status === 'paid') {
    area.append(button('Cancel booking', () => confirmCancel(booking, area, message), { class: 'secondary' }));
  }

  return el('article', { class: 'card' }, [
    el('div', { class: 'muted small', text: formatDate(booking.event.startsAt) }),
    el('h2', {}, [el('a', { href: `/event.html?id=${encodeURIComponent(booking.event.id)}`, text: booking.event.title })]),
    el('p', { text: `${booking.quantity} × ${booking.tierName}, ${formatMoney(booking.amountCents)}` }),
    el('p', {}, [
      el('span', { class: `badge ${booking.status === 'paid' ? 'ok' : ''}`, text: booking.status.replace('_', ' ') }),
      ' ',
      el('span', { class: 'code', text: booking.reference }),
    ]),
    booking.refundCents > 0 && el('p', { class: 'success', text: `Refunded ${formatMoney(booking.refundCents)}` }),
    booking.status === 'paid' && booking.ticketCode && el('div', {}, [
      el('img', { class: 'qr', src: qrDataUrl(booking.ticketCode), alt: `QR ticket ${booking.reference}` }),
      el('details', {}, [
        el('summary', { text: 'Show ticket code' }),
        el('p', { class: 'code small', text: booking.ticketCode }),
      ]),
    ]),
    area,
    message,
  ]);
}

function waitlistCard(entry) {
  const message = el('p', { class: 'error', role: 'alert' });
  const offered = entry.status === 'offered';
  return el('article', { class: 'card' }, [
    el('h2', { text: entry.event.title }),
    el('p', { text: `${entry.quantity} × ${entry.tierName}` }),
    offered
      ? el('p', {}, ['A seat is held for you for ', countdown(entry.offerExpiresAt)])
      : el('span', { class: 'badge', text: entry.status === 'expired' ? 'Offer expired' : 'On the waitlist' }),
    offered && button('Accept', async () => {
      try {
        await api.acceptOffer(entry.id);
        await load();
      } catch (error) {
        message.textContent = error.message;
      }
    }),
    message,
  ]);
}

async function load() {
  try {
    const [{ bookings }, { entries }] = await Promise.all([api.listBookings(), api.listWaitlist()]);
    root.replaceChildren(...entries.map(waitlistCard), ...bookings.map(ticket));
    status.textContent = bookings.length || entries.length ? '' : 'You have no tickets yet.';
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
  let problem = '';
  try {
    await api.pay(reference.split('-')[0], { paymentToken: `ps:${reference}` });
  } catch (error) {
    problem = error.message;
  }
  history.replaceState(null, '', location.pathname);
  await load();
  if (problem) {
    status.className = 'error';
    status.textContent = problem;
  }
}

renderNav();
if (getSession()) finishPaystack();
else location.href = '/login.html';
