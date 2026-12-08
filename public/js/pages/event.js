import { getEvent, createBooking, joinWaitlist } from '../api.js';
import { el, formatDate, formatMoney, dateTile } from '../ui.js';
import { checkoutPanel } from '../checkout.js';
import { renderNav } from '../session.js';

const id = new URLSearchParams(location.search).get('id');
const root = document.querySelector('#event');
const checkout = document.querySelector('#checkout');

function paid(booking) {
  checkout.replaceChildren(
    el('section', { class: 'card', role: 'status' }, [
      el('h2', { class: 'success', text: 'Payment received' }),
      el('p', {}, ['Your booking reference is ', el('strong', { class: 'code', text: booking.reference })]),
    ]),
  );
}

function tierCard(tier) {
  const left = tier.capacity - tier.sold;
  const max = Math.min(10, left);
  const message = el('p', { class: 'error', role: 'alert' });
  const soldOut = left === 0;
  const quantity = el('input', { id: `q-${tier.id}`, type: 'number', min: 1, max: soldOut ? 10 : max, value: 1 });
  // A sold-out tier cannot be booked; the button joins the line instead.
  const button = el('button', { type: 'submit', text: soldOut ? 'Join waitlist' : 'Book' });

  return el('form', {
    class: 'card',
    onsubmit: async (event) => {
      event.preventDefault();
      button.disabled = true;
      message.textContent = '';
      try {
        if (soldOut) {
          await joinWaitlist({ tierId: tier.id, quantity: Number(quantity.value) });
          message.className = 'success';
          message.textContent = 'You are on the waitlist. Offers appear under My tickets.';
          return;
        }
        const { booking } = await createBooking({ tierId: tier.id, quantity: Number(quantity.value) });
        await render();
        checkout.replaceChildren(checkoutPanel(booking, { onPaid: paid }));
        checkout.scrollIntoView({ behavior: 'smooth' });
      } catch (error) {
        message.textContent = error.message;
        if (error.code === 'UNAUTHENTICATED') {
          message.append(' ', el('a', { href: '/login.html', text: 'Sign in' }));
          renderNav();
        }
        button.disabled = false;
      }
    },
  }, [
    el('div', { class: 'row' }, [
      el('div', {}, [
        el('strong', { text: tier.name }),
        el('div', { text: formatMoney(tier.priceCents) }),
        el('span', { class: `badge ${left === 0 ? 'bad' : ''}`, text: left === 0 ? 'Sold out' : `${left} left` }),
      ]),
      el('div', { class: 'row buy' }, [
        el('div', { class: 'field' }, [el('label', { for: `q-${tier.id}`, text: 'Quantity' }), quantity]),
        button,
      ]),
    ]),
    message,
  ]);
}

async function render() {
  try {
    const { event, tiers } = await getEvent(id);
    document.title = event.title;
    root.replaceChildren(
      el('div', { class: 'event-row' }, [
        dateTile(event),
        el('div', {}, [
          el('h1', { text: event.title }),
          el('div', { class: 'muted', text: formatDate(event.startsAt) }),
          el('div', { class: 'muted', text: [event.venue, event.city].filter(Boolean).join(', ') }),
        ]),
      ]),
      el('h2', { text: 'Tickets' }),
      ...tiers.map(tierCard),
    );
  } catch (error) {
    root.replaceChildren(el('p', { class: 'error', role: 'alert', text: error.message }));
  }
}

renderNav();
render();
