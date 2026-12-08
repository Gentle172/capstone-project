// Paystack is faked here: the tests never use the network or a real key.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPaystackGateway } from '../src/lib/paystackGateway.js';
import { startApp } from './helpers.js';

function fakePaystack({ status = 'success', amount = 500000, requested = amount } = {}) {
  const calls = [];
  const fetch = async (url, { method, body }) => {
    const path = new URL(url).pathname;
    calls.push({ method, path, body: body && JSON.parse(body) });
    const data = path.endsWith('/initialize')
      ? { authorization_url: 'https://checkout.paystack.com/abc' }
      : { status, amount, requested_amount: requested, currency: 'NGN' };
    return { ok: true, json: async () => ({ status: true, data }) };
  };
  const gateway = createPaystackGateway({ secretKey: 'sk_test_fake', appUrl: 'http://localhost:3000', fetch });
  return { gateway, calls };
}

async function booked(paystack) {
  const app = await startApp({ paystack });
  const owner = await app.signup('organizer');
  const buyer = await app.signup();
  const { tierId } = await app.publishedTier(owner);
  const book = async () =>
    (await app.call('POST', '/api/bookings', { token: buyer.token, body: { tierId, quantity: 1 } })).body.booking.reference;
  const pay = (reference, paymentToken) =>
    app.call('POST', `/api/bookings/${reference}/pay`, { token: buyer.token, body: { paymentToken } });
  return { app, buyer, book, pay };
}

test('a live key is refused', () => {
  assert.throws(() => createPaystackGateway({ secretKey: 'sk_live_x', appUrl: 'x' }), /test key/);
});

test('starting a payment sends the amount in kobo and a reference tied to the booking', async () => {
  const { gateway, calls } = fakePaystack();
  const { app, buyer, book } = await booked(gateway);
  const reference = await book();
  const res = await app.call('POST', `/api/bookings/${reference}/paystack`, { token: buyer.token });
  assert.equal(res.body.url, 'https://checkout.paystack.com/abc');
  assert.equal(calls[0].body.amount, 500000);
  assert.ok(calls[0].body.reference.startsWith(`${reference}-`));
  app.close();
});

test('a verified payment marks the booking paid and a cancel refunds through Paystack', async () => {
  const { gateway, calls } = fakePaystack();
  const { app, buyer, book, pay } = await booked(gateway);
  const reference = await book();
  assert.equal((await pay(reference, `ps:${reference}-abc`)).body.booking.status, 'paid');
  await app.call('POST', `/api/bookings/${reference}/cancel`, { token: buyer.token });
  assert.deepEqual(calls.at(-1), {
    method: 'POST', path: '/refund', body: { transaction: `${reference}-abc`, amount: 500000 },
  });
  app.close();
});

test('one payment cannot be used for a second booking', async () => {
  const { gateway } = fakePaystack();
  const { app, book, pay } = await booked(gateway);
  const first = await book();
  const second = await book();
  assert.equal((await pay(second, `ps:${first}-abc`)).body.error.code, 'PAYMENT_DECLINED');
  app.close();
});

test('a wrong amount or an unfinished payment is not accepted', async () => {
  // The last one is a part payment: the full price was asked, less was taken.
  for (const fake of [{ amount: 100 }, { status: 'abandoned' }, { amount: 100, requested: 500000 }]) {
    const { app, book, pay } = await booked(fakePaystack(fake).gateway);
    const reference = await book();
    assert.equal((await pay(reference, `ps:${reference}-abc`)).body.error.code, 'PAYMENT_DECLINED');
    app.close();
  }
});

test('a payment with the fee added on top is accepted', async () => {
  const { app, book, pay } = await booked(fakePaystack({ amount: 517767, requested: 500000 }).gateway);
  const reference = await book();
  assert.equal((await pay(reference, `ps:${reference}-abc`)).body.booking.status, 'paid');
  app.close();
});

test('without a key, a made-up Paystack token is declined', async () => {
  const { app, book, pay } = await booked(null);
  const reference = await book();
  assert.equal((await pay(reference, `ps:${reference}-abc`)).body.error.code, 'PAYMENT_DECLINED');
  app.close();
});
