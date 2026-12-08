// Mock card payment with a countdown for how long the seats are held.
import { pay, getConfig, startPaystack } from './api.js';
import { el, formatMoney, countdown, button, toast } from './ui.js';

// The card number never leaves the page: it is turned into a test token here.
function tokenFor(number) {
  const digits = number.replace(/\s/g, '');
  if (!/^\d{12,19}$/.test(digits)) return null;
  return digits.endsWith('0002') ? 'tok_decline' : 'tok_ok';
}

export function checkoutPanel(booking, { onPaid, onExpired }) {
  const message = el('p', { class: 'error', role: 'alert' });
  const card = el('input', { id: 'card', inputmode: 'numeric', autocomplete: 'off', placeholder: '4242 4242 4242 4242', required: true });
  const submit = button(`Pay ${formatMoney(booking.amountCents)}`, { type: 'submit', iconName: 'lock' });
  const fail = (text) => {
    message.textContent = text;
    toast(text, 'error');
  };

  // Group the digits in fours as they are typed.
  card.addEventListener('input', () => {
    card.value = card.value.replace(/\D/g, '').slice(0, 19).replace(/(.{4})(?=.)/g, '$1 ');
  });

  const form = el('form', {
    class: 'stack',
    onsubmit: async (event) => {
      event.preventDefault();
      const paymentToken = tokenFor(card.value);
      if (!paymentToken) return fail('Enter a card number of 12 to 19 digits.');
      submit.disabled = true;
      message.textContent = '';
      try {
        const result = await pay(booking.reference, { paymentToken });
        onPaid(result.booking);
      } catch (error) {
        fail(error.message);
        submit.disabled = false;
      }
    },
  }, [
    el('div', { class: 'field' }, [el('label', { for: 'card', text: 'Test card number' }), card]),
    el('p', { class: 'muted small', text: 'No real money moves. A number ending 0002 is declined.' }),
    message,
    submit,
  ]);

  // Offered only when the server has a Paystack test key.
  const paystack = el('div', { class: 'stack' });
  if (booking.amountCents > 0) {
    getConfig()
      .then((config) => {
        if (!config.paystack) return;
        paystack.append(
          el('span', { class: 'or', text: 'or' }),
          button('Pay with Paystack (test)', {
            variant: 'ghost',
            iconName: 'money',
            onclick: async () => {
              try {
                location.href = (await startPaystack(booking.reference)).url;
              } catch (error) {
                fail(error.message);
              }
            },
          }),
        );
      })
      .catch(() => {});
  }

  return el('section', { class: 'card checkout', 'aria-label': 'Checkout' }, [
    el('h2', { text: 'Checkout' }),
    el('p', {}, [`${booking.quantity} ticket(s), reference `, el('strong', { class: 'code', text: booking.reference })]),
    el('p', { class: 'hold' }, [
      'Your seats are held for ',
      countdown(booking.expiresAt, () => {
        submit.disabled = true;
        fail('The hold has expired. Please book again.');
        onExpired?.();
      }),
    ]),
    form,
    paystack,
  ]);
}
