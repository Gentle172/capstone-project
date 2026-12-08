// Optional Paystack test mode. The mock gateway stays the default.
// The card is typed on Paystack's own page, so it never reaches this server.
import { randomBytes } from 'node:crypto';
import { DomainError } from '../domain/errors.js';

const PREFIX = 'ps:';

export function createPaystackGateway({ secretKey, appUrl, fetch = globalThis.fetch }) {
  if (!secretKey?.startsWith('sk_test_')) {
    throw new Error('PAYSTACK_SECRET_KEY must be a test key (sk_test_...). Live keys are refused.');
  }

  async function api(method, path, body) {
    try {
      const res = await fetch(`https://api.paystack.co${path}`, {
        method,
        headers: { authorization: `Bearer ${secretKey}`, 'content-type': 'application/json' },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      const json = await res.json();
      if (res.ok && json.status) return json.data;
    } catch {
      // Fall through: a timeout and a refusal are reported the same way.
    }
    throw new DomainError('PAYMENT_UNAVAILABLE', 'Paystack did not accept the request. Please try again');
  }

  return {
    // The Paystack reference starts with the booking reference, so one
    // successful payment can never be used for a different booking.
    async start({ bookingReference, email, amountCents }) {
      const data = await api('POST', '/transaction/initialize', {
        email,
        amount: amountCents, // kobo
        currency: 'NGN',
        reference: `${bookingReference}-${randomBytes(6).toString('hex')}`,
        callback_url: `${appUrl}/tickets.html`,
      });
      return { url: data.authorization_url };
    },

    // Nothing the browser says is trusted: ask Paystack what really happened.
    async charge({ bookingReference, amountCents, paymentToken }) {
      const reference = paymentToken.slice(PREFIX.length);
      if (!/^[A-Za-z0-9-]+$/.test(reference) || !reference.startsWith(`${bookingReference}-`)) {
        return { ok: false };
      }
      const data = await api('GET', `/transaction/verify/${reference}`);
      // An account can add its fee on top, so "amount" may be more than the
      // price. The price asked for must match, and at least that much be taken.
      const ok =
        data.status === 'success' &&
        data.currency === 'NGN' &&
        (data.requested_amount ?? data.amount) === amountCents &&
        data.amount >= amountCents;
      return ok ? { ok, transactionId: paymentToken } : { ok };
    },

    async refund({ transactionId, amountCents }) {
      await api('POST', '/refund', { transaction: transactionId.slice(PREFIX.length), amount: amountCents });
      return { ok: true };
    },
  };
}

// Sends each charge and refund to whichever provider it belongs to.
export function withPaystack(fallback, paystack) {
  const pick = (id) => (id?.startsWith(PREFIX) ? paystack : fallback);
  return {
    async charge(details) {
      const provider = pick(details.paymentToken);
      return provider ? provider.charge(details) : { ok: false };
    },
    async refund(details) {
      const provider = pick(details.transactionId);
      if (!provider) {
        throw new DomainError('PAYMENT_UNAVAILABLE', 'Paystack is not configured');
      }
      return provider.refund(details);
    },
  };
}
