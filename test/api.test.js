import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTicketingApp } from '../src/createTicketingApp.js';
import { createMemoryRepository } from '../src/repositories/memory.js';

let server;
let base;

before(async () => {
  server = createTicketingApp({ repo: createMemoryRepository() });
  await new Promise((done) => server.listen(0, done));
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

async function call(method, path, { user, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: user ? { 'x-user-id': user } : {},
    body: typeof body === 'string' ? body : body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function publishedTier(capacity = 3) {
  const { body } = await call('POST', '/api/events', {
    user: 'org', body: { title: 'Meetup', city: 'Lagos', startsAt: '2027-03-05T17:00:00Z' },
  });
  const eventId = body.event.id;
  const tier = await call('POST', `/api/events/${eventId}/tiers`, {
    user: 'org', body: { name: 'General', priceCents: 500000, capacity },
  });
  await call('POST', `/api/events/${eventId}/publish`, { user: 'org' });
  return { eventId, tierId: tier.body.tier.id };
}

const errorCode = (res) => res.body.error.code;

test('create, publish, search, book and pay', async () => {
  const { eventId, tierId } = await publishedTier();
  const list = await call('GET', '/api/events?city=lagos&sort=price');
  assert.ok(list.body.events.some((e) => e.id === eventId));

  const booked = await call('POST', '/api/bookings', { user: 'ada', body: { tierId, quantity: 2 } });
  assert.equal(booked.status, 201);
  assert.equal(booked.body.booking.amountCents, 1000000);

  const path = `/api/bookings/${booked.body.booking.reference}/pay`;
  const declined = await call('POST', path, { user: 'ada', body: { paymentToken: 'tok_decline' } });
  assert.equal(declined.status, 402);
  assert.equal(errorCode(declined), 'PAYMENT_DECLINED');

  const paid = await call('POST', path, { user: 'ada', body: { paymentToken: 'tok_ok' } });
  assert.equal(paid.body.booking.status, 'paid');

  const again = await call('POST', path, { user: 'ada', body: { paymentToken: 'tok_ok' } });
  assert.equal(errorCode(again), 'INVALID_TRANSITION');
});

test('a cancelled booking releases its seats and cannot be paid', async () => {
  const { eventId, tierId } = await publishedTier();
  const { body } = await call('POST', '/api/bookings', { user: 'ada', body: { tierId, quantity: 2 } });
  const path = `/api/bookings/${body.booking.reference}`;
  assert.equal((await call('POST', `${path}/cancel`, { user: 'ada' })).body.booking.status, 'cancelled');
  assert.equal(errorCode(await call('POST', `${path}/pay`, { user: 'ada' })), 'INVALID_TRANSITION');
  assert.equal(errorCode(await call('POST', `${path}/cancel`, { user: 'ada' })), 'INVALID_TRANSITION');
  assert.equal((await call('GET', `/api/events/${eventId}`)).body.tiers[0].sold, 0);
});

test('API errors share one shape with the right status', async () => {
  const { eventId, tierId } = await publishedTier(1);
  const cases = [
    [await call('POST', '/api/events', { body: {} }), 401, 'UNAUTHENTICATED'],
    [await call('POST', '/api/events', { user: 'org', body: { title: 'x' } }), 400, 'VALIDATION'],
    [await call('POST', '/api/events', { user: 'org', body: '{bad' }), 400, 'BAD_JSON'],
    [await call('POST', `/api/events/${eventId}/publish`, { user: 'other' }), 403, 'FORBIDDEN'],
    [await call('POST', '/api/bookings', { user: 'ada', body: { tierId, quantity: 2 } }), 409, 'SOLD_OUT'],
    [await call('POST', '/api/bookings', { user: 'ada', body: { tierId: 'no', quantity: 1 } }), 404, 'NOT_FOUND'],
    [await call('GET', '/api/events?sort=name'), 400, 'VALIDATION'],
    [await call('GET', '/api/events?maxPriceCents=abc'), 400, 'VALIDATION'],
  ];
  for (const [res, status, code] of cases) {
    assert.equal(res.status, status, code);
    assert.equal(errorCode(res), code);
  }
});

test('only the buyer can pay for a booking, and drafts stay hidden', async () => {
  const { eventId, tierId } = await publishedTier();
  const { body } = await call('POST', '/api/bookings', { user: 'ada', body: { tierId, quantity: 1 } });
  const res = await call('POST', `/api/bookings/${body.booking.reference}/pay`, { user: 'bayo' });
  assert.equal(errorCode(res), 'FORBIDDEN');

  await call('POST', `/api/events/${eventId}/unpublish`, { user: 'org' });
  assert.equal((await call('GET', `/api/events/${eventId}`)).status, 404);
  assert.equal((await call('GET', `/api/events/${eventId}`, { user: 'org' })).status, 200);
});
