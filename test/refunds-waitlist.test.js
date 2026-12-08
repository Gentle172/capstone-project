import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateRefund } from '../src/domain/refundPolicy.js';
import { createMemoryRepository } from '../src/repositories/memory.js';
import { createSqliteRepository } from '../src/repositories/sqlite.js';
import { openDatabase } from '../src/db/connection.js';
import { createEventService } from '../src/services/eventService.js';
import { createBookingService } from '../src/services/bookingService.js';
import { createSeatService } from '../src/services/seatService.js';
import { createWaitlistService } from '../src/services/waitlistService.js';
import { runMaintenance } from '../src/jobs/maintenance.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const START = Date.parse('2030-01-01T00:00:00Z');
const code = (expected) => ({ code: expected });

const quoteAt = (msBefore) =>
  calculateRefund({
    amountCents: 1001,
    startsAt: new Date(START).toISOString(),
    now: new Date(START - msBefore),
  });

test('refund boundaries: 7 days, 2 days, and just under each', () => {
  assert.equal(quoteAt(10 * DAY), 1001);
  assert.equal(quoteAt(7 * DAY), 1001);
  assert.equal(quoteAt(6 * DAY + 23 * HOUR), 500);
  assert.equal(quoteAt(2 * DAY), 500);
  assert.equal(quoteAt(DAY + 23 * HOUR), 0);
  assert.throws(() => quoteAt(0), code('EVENT_STARTED'));
});

async function world(repo, { capacity = 1, daysAhead = 10 } = {}) {
  let time = START - daysAhead * DAY;
  const clock = { now: () => new Date(time), advance: (ms) => (time += ms) };
  const refunds = [];
  const gateway = {
    charge: async () => ({ ok: true, transactionId: 't1' }),
    refund: async (details) => refunds.push(details),
  };
  const seats = createSeatService(repo, clock);
  const events = createEventService(repo, seats);
  const bookings = createBookingService(repo, gateway, clock, seats);
  const waitlist = createWaitlistService(repo, bookings, seats, clock);

  const event = await events.create('org', { title: 'T', city: 'C', startsAt: new Date(START).toISOString() });
  const tier = await events.addTier('org', event.id, { name: 'G', priceCents: 1000, capacity });
  await events.publish('org', event.id);

  const sold = async () => (await repo.getTier(tier.id)).sold;
  const buy = async (user, quantity = 1) => {
    const booking = await bookings.book(user, { tierId: tier.id, quantity });
    return bookings.pay(user, booking.reference, {});
  };
  const join = (user) => waitlist.join(user, { tierId: tier.id, quantity: 1 });
  const offerFor = async (user) => (await waitlist.list(user))[0];
  const tick = () => runMaintenance({ bookings, waitlist });
  return { clock, refunds, events, bookings, waitlist, tier, event, sold, buy, join, offerFor, tick };
}

const REPOS = {
  memory: createMemoryRepository,
  sqlite: () => createSqliteRepository(openDatabase(':memory:')),
};

for (const [name, makeRepo] of Object.entries(REPOS)) {
  test(`S09 refund by policy, seats released once (${name})`, async () => {
    for (const [daysAhead, refund, status] of [[10, 2000, 'refunded'], [3, 1000, 'refunded'], [1, 0, 'cancelled']]) {
      const w = await world(makeRepo(), { capacity: 5, daysAhead });
      const booking = await w.buy('ada', 2);
      await w.buy('bayo', 1);
      const cancelled = await w.bookings.cancel('ada', booking.reference);
      assert.equal(cancelled.status, status);
      assert.equal(cancelled.refundCents, refund);
      assert.equal(await w.sold(), 1);
      await assert.rejects(w.bookings.cancel('ada', booking.reference), code('INVALID_TRANSITION'));
      assert.equal(await w.sold(), 1);
      assert.equal(w.refunds.length, refund ? 1 : 0);
    }
  });

  test(`cancelling a paid booking twice at once refunds once (${name})`, async () => {
    const w = await world(makeRepo(), { capacity: 5 });
    const booking = await w.buy('ada', 2);
    await w.buy('bayo', 3);
    await Promise.allSettled([1, 2].map(() => w.bookings.cancel('ada', booking.reference)));
    assert.equal(w.refunds.length, 1);
    assert.equal(await w.sold(), 3);
  });

  test(`S10 unpaid holds expire once, paid bookings stay (${name})`, async () => {
    const w = await world(makeRepo(), { capacity: 3 });
    const pending = await w.bookings.book('ada', { tierId: w.tier.id, quantity: 2 });
    await w.buy('bayo', 1);
    w.clock.advance(11 * MINUTE);
    assert.equal((await w.tick()).holds, 1);
    assert.equal((await w.tick()).holds, 0);
    assert.equal(await w.sold(), 1);
    await assert.rejects(w.bookings.pay('ada', pending.reference, {}), code('BOOKING_EXPIRED'));
  });

  test(`S11 joining the waitlist (${name})`, async () => {
    const w = await world(makeRepo());
    await assert.rejects(w.join('early'), code('NOT_SOLD_OUT'));
    await w.buy('ada');
    assert.equal((await w.join('a')).status, 'waiting');
    await assert.rejects(w.join('a'), code('ALREADY_ON_WAITLIST'));
  });

  test(`S12 offers go in order, expire and pass on (${name})`, async () => {
    const w = await world(makeRepo());
    const booking = await w.buy('ada');
    for (const user of ['a', 'b', 'c']) await w.join(user);
    await w.bookings.cancel('ada', booking.reference);

    const first = await w.offerFor('a');
    assert.equal(first.status, 'offered');
    assert.equal((await w.offerFor('b')).status, 'waiting');
    assert.equal(await w.sold(), 1, 'the seat is held for A');
    await assert.rejects(w.bookings.book('stranger', { tierId: w.tier.id, quantity: 1 }), code('SOLD_OUT'));

    w.clock.advance(31 * MINUTE);
    await w.tick();
    await assert.rejects(w.waitlist.accept('a', first.id), code('OFFER_EXPIRED'));
    const second = await w.offerFor('b');
    assert.equal(second.status, 'offered');
    assert.equal((await w.waitlist.accept('b', second.id)).status, 'pending');
    assert.equal((await w.offerFor('c')).status, 'waiting');
    assert.equal(await w.sold(), 1);
  });

  test(`raising capacity offers the new seat to the line (${name})`, async () => {
    const w = await world(makeRepo());
    await w.buy('ada');
    await w.join('a');
    await w.events.updateTier('org', w.tier.id, { capacity: 2 });
    assert.equal((await w.offerFor('a')).status, 'offered');
  });
}
