import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.js';

let app;
let org;
let ada;

before(async () => {
  app = await startApp();
  org = await app.signup('organizer');
  ada = await app.signup();
});
after(() => app.close());

const errorCode = (res) => res.body.error.code;
const book = (tierId, quantity, who = ada) =>
  app.call('POST', '/api/bookings', { token: who.token, body: { tierId, quantity } });
const pay = (reference, paymentToken = 'tok_ok') =>
  app.call('POST', `/api/bookings/${reference}/pay`, { token: ada.token, body: { paymentToken } });
const cancel = (reference) => app.call('POST', `/api/bookings/${reference}/cancel`, { token: ada.token });

test('create, publish, search, book and pay', async () => {
  const { eventId, tierId } = await app.publishedTier(org);
  const list = await app.call('GET', '/api/events?city=lagos&sort=price');
  assert.ok(list.body.events.some((e) => e.id === eventId));

  const booked = await book(tierId, 2);
  assert.equal(booked.status, 201);
  assert.equal(booked.body.booking.amountCents, 1000000);

  const { reference } = booked.body.booking;
  const declined = await pay(reference, 'tok_decline');
  assert.equal(declined.status, 402);
  assert.equal(errorCode(declined), 'PAYMENT_DECLINED');
  assert.equal((await pay(reference)).body.booking.status, 'paid');
  assert.equal(errorCode(await pay(reference)), 'INVALID_TRANSITION');
});

test('two pay requests at once charge the card only once', async () => {
  let charges = 0;
  const own = await startApp({ gateway: { charge: async () => (charges++, { ok: true }) } });
  const owner = await own.signup('organizer');
  const buyer = await own.signup();
  const { tierId } = await own.publishedTier(owner);
  const { body } = await own.call('POST', '/api/bookings', { token: buyer.token, body: { tierId, quantity: 1 } });
  const path = `/api/bookings/${body.booking.reference}/pay`;
  await Promise.all([1, 2].map(() => own.call('POST', path, { token: buyer.token, body: {} })));
  assert.equal(charges, 1);
  own.close();
});

test('two cancels at once release the seats only once', async () => {
  const { eventId, tierId } = await app.publishedTier(org, { capacity: 10 });
  const { reference } = (await book(tierId, 2)).body.booking;
  await book(tierId, 3);
  await Promise.all([cancel(reference), cancel(reference)]);
  assert.equal((await app.call('GET', `/api/events/${eventId}`)).body.tiers[0].sold, 3);
  assert.equal(errorCode(await pay(reference)), 'INVALID_TRANSITION');
});

test('API errors share one shape with the right status', async () => {
  const { tierId } = await app.publishedTier(org, { capacity: 1 });
  const post = (path, body, token = org.token) => app.call('POST', path, { token, body });
  const cases = [
    [await app.call('POST', '/api/events', { body: {} }), 401, 'UNAUTHENTICATED'],
    [await post('/api/events', { title: 'x' }), 400, 'VALIDATION'],
    [await post('/api/events', '{bad'), 400, 'BAD_JSON'],
    [await book(tierId, 2), 409, 'SOLD_OUT'],
    [await book('no', 1), 404, 'NOT_FOUND'],
    [await app.call('GET', '/api/events?sort=name'), 400, 'VALIDATION'],
    [await app.call('GET', '/api/events?maxPriceCents=abc'), 400, 'VALIDATION'],
  ];
  for (const [res, status, code] of cases) {
    assert.equal(res.status, status, code);
    assert.equal(errorCode(res), code);
  }
});

test('drafts stay hidden from everyone but the organizer', async () => {
  const { eventId } = await app.publishedTier(org);
  await app.call('POST', `/api/events/${eventId}/unpublish`, { token: org.token });
  assert.equal((await app.call('GET', `/api/events/${eventId}`)).status, 404);
  assert.equal((await app.call('GET', `/api/events/${eventId}`, { token: org.token })).status, 200);
});

test('a "?" inside a search is kept, and HEAD works', async () => {
  await app.publishedTier(org);
  const res = await app.call('GET', '/api/events?q=Meetup?nothing');
  assert.equal(res.body.events.length, 0);
  assert.equal((await app.call('HEAD', '/health')).status, 200);
});
