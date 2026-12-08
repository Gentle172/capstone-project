import { getEvent, createBooking, joinWaitlist } from '../api.js';
import { el, formatDate, formatMoney, meta, button, toast, emptyState, skeleton, loading } from '../ui.js';
import { banner } from '../banner.js';
import { checkoutPanel } from '../checkout.js';
import { renderShell } from '../shell.js';

const id = new URLSearchParams(location.search).get('id');
const root = document.querySelector('#event');
const checkout = el('div', { id: 'checkout' });

function paid(booking) {
  toast('Payment received. Your ticket is ready.');
  checkout.replaceChildren(
    el('section', { class: 'card success-panel', role: 'status' }, [
      el('h2', { text: 'Payment received' }),
      el('p', {}, ['Your booking reference is ', el('strong', { class: 'code', text: booking.reference })]),
      el('a', { class: 'btn primary', href: '/tickets.html', text: 'See my ticket' }),
    ]),
  );
}

function stepper(inputId, max) {
  const input = el('input', { id: inputId, type: 'number', min: 1, max, value: 1 });
  const step = (by) => { input.value = Math.min(max, Math.max(1, Number(input.value) + by)); };
  return {
    input,
    node: el('div', { class: 'stepper' }, [
      el('button', { type: 'button', 'aria-label': 'One fewer', text: '−', onclick: () => step(-1) }),
      input,
      el('button', { type: 'button', 'aria-label': 'One more', text: '+', onclick: () => step(1) }),
    ]),
  };
}

function tierCard(tier) {
  const left = tier.capacity - tier.sold;
  const soldOut = left === 0;
  const quantity = stepper(`q-${tier.id}`, soldOut ? 10 : Math.min(10, left));
  // A sold-out tier cannot be booked; the button joins the line instead.
  const submit = button(soldOut ? 'Join waitlist' : 'Book', { type: 'submit', iconName: soldOut ? 'clock' : 'ticket' });
  const meter = el('span');
  meter.style.width = `${Math.round((tier.sold / tier.capacity) * 100)}%`;

  return el('form', {
    class: 'card tier',
    onsubmit: async (event) => {
      event.preventDefault();
      submit.disabled = true;
      try {
        const wanted = { tierId: tier.id, quantity: Number(quantity.input.value) };
        if (soldOut) {
          await joinWaitlist(wanted);
          toast('You are on the waitlist. Offers appear under My tickets.');
          return;
        }
        const { booking } = await createBooking(wanted);
        toast('Seats held. Complete payment to keep them.', 'info');
        await render();
        checkout.replaceChildren(checkoutPanel(booking, { onPaid: paid }));
        checkout.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (error) {
        toast(error.message, 'error');
        if (error.code === 'UNAUTHENTICATED') renderShell();
        submit.disabled = false;
      }
    },
  }, [
    el('div', { class: 'tier-head' }, [
      el('h3', { text: tier.name }),
      el('strong', { class: 'price', text: formatMoney(tier.priceCents) }),
    ]),
    el('div', { class: 'meter', 'aria-hidden': 'true' }, [meter]),
    el('span', { class: `badge ${soldOut ? 'bad' : left <= 5 ? 'warn' : 'ok'}`, text: soldOut ? 'Sold out' : `${left} left` }),
    el('div', { class: 'tier-buy' }, [
      el('div', { class: 'field' }, [el('label', { for: `q-${tier.id}`, text: 'Quantity' }), quantity.node]),
      submit,
    ]),
  ]);
}

async function render() {
  try {
    const { event, tiers } = await getEvent(id);
    document.title = `${event.title} | Tiketii`;
    const when = new Date(event.startsAt);
    root.replaceChildren(
      banner(event),
      el('div', { class: 'event-detail' }, [
        el('div', {}, [
          el('h1', { text: event.title }),
          el('div', { class: 'facts card' }, [
            meta('calendar', when.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
            meta('clock', formatDate(event.startsAt).split(',').pop().trim()),
            meta('pin', [event.venue, event.city].filter(Boolean).join(', ')),
            meta('money', 'Full refund until 7 days before, half until 2 days before'),
          ]),
        ]),
        el('div', {}, [el('h2', { text: 'Tickets' }), ...tiers.map(tierCard), checkout]),
      ]),
    );
  } catch (error) {
    root.replaceChildren(emptyState('alert', 'We could not open that event', error.message,
      el('a', { class: 'btn primary', href: '/', text: 'Browse events' })));
  }
}

renderShell();
root.replaceChildren(loading([
  skeleton('s-hero'),
  el('div', { class: 'event-detail' }, [
    el('div', {}, [skeleton('s-heading'), skeleton('s-panel')]),
    el('div', {}, [skeleton('s-title'), skeleton('s-panel')]),
  ]),
]));
render();
