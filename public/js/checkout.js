// Mock card payment with a countdown for how long the seats are held.
import { pay, getConfig, startPaystack } from './api.js';
import { el, formatMoney, countdown } from './ui.js';

// The card number never leaves the page: it is turned into a test token here.
function tokenFor(number) {
  const digits = number.replace(/\s/g, '');
  if (!/^\d{12,19}$/.test(digits)) return null;
  return digits.endsWith('0002') ? 'tok_decline' : 'tok_ok';
}

export function checkoutPanel(booking, { onPaid, onExpired }) {
  const message = el('p', { class: 'error', role: 'alert' });
  const card = el('input', { id: 'card', inputmode: 'numeric', autocomplete: 'off', placeholder: '4242 4242 4242 4242', required: true });
  const button = el('button', { type: 'submit', text: `Pay ${formatMoney(booking.amountCents)}` });

  const form = el('form', {
    class: 'stack',
    onsubmit: async (event) => {
      event.preventDefault();
      const paymentToken = tokenFor(card.value);
      if (!paymentToken) {
        message.textContent = 'Enter a card number of 12 to 19 digits.';
        return;
      }
      button.disabled = true;
      message.textContent = '';
      try {
        const result = await pay(booking.reference, { paymentToken });
        onPaid(result.booking);
      } catch (error) {
        message.textContent = error.message;
        button.disabled = false;
      }
    },
  }, [
    el('div', { class: 'field' }, [el('label', { for: 'card', text: 'Test card number' }), card]),
    el('p', { class: 'muted small', text: 'No real money moves. A number ending 0002 is declined.' }),
    message,
    button,
  ]);

  // Offered only when the server has a Paystack test key.
  const paystack = el('div', { class: 'row actions' });
  if (booking.amountCents > 0) {
    getConfig()
      .then((config) => {
        if (!config.paystack) return;
        paystack.append(
          el('button', {
            type: 'button',
            class: 'secondary',
            text: 'Pay with Paystack (test)',
            onclick: async () => {
              try {
                location.href = (await startPaystack(booking.reference)).url;
              } catch (error) {
                message.textContent = error.message;
              }
            },
          }),
        );
      })
      .catch(() => {});
  }

  return el('section', { class: 'card', 'aria-label': 'Checkout' }, [
    el('h2', { text: 'Checkout' }),
    el('p', {}, [`${booking.quantity} ticket(s), reference `, el('strong', { class: 'code', text: booking.reference })]),
    el('p', {}, [
      'Your seats are held for ',
      countdown(booking.expiresAt, () => {
        button.disabled = true;
        message.textContent = 'The hold has expired. Please book again.';
        onExpired?.();
      }),
    ]),
    form,
    paystack,
  ]);
}
