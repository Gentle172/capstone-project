import { listBookings, cancelBooking } from '../api.js';
import { getSession, renderNav } from '../session.js';
import { el, formatDate, formatMoney } from '../ui.js';
import { checkoutPanel } from '../checkout.js';

const root = document.querySelector('#tickets');
const status = document.querySelector('#status');

function ticket(booking) {
  const message = el('p', { class: 'error', role: 'alert' });
  const actions = el('div', { class: 'row' });

  if (booking.status === 'pending') {
    actions.append(
      el('button', {
        type: 'button',
        text: 'Pay now',
        onclick: (event) => {
          event.target.disabled = true;
          actions.after(checkoutPanel(booking, { onPaid: load }));
        },
      }),
      el('button', {
        type: 'button',
        class: 'secondary',
        text: 'Cancel booking',
        onclick: async () => {
          try {
            await cancelBooking(booking.reference);
            await load();
          } catch (error) {
            message.textContent = error.message;
          }
        },
      }),
    );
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
    actions,
    message,
  ]);
}

async function load() {
  try {
    const { bookings } = await listBookings();
    root.replaceChildren(...bookings.map(ticket));
    status.textContent = bookings.length ? '' : 'You have no tickets yet.';
  } catch (error) {
    root.replaceChildren();
    status.className = 'error';
    status.textContent = error.message;
  }
}

renderNav();
if (getSession()) load();
else location.href = '/login.html';
