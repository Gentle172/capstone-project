import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as inv from '../src/domain/inventory.js';
import { mergeSort } from '../src/domain/sorting.js';
import { filterEvents, sortEvents, searchEvents } from '../src/domain/eventSearch.js';

const code = (expected) => (error) => error.code === expected;

function setup({ capacity = 3, priceCents = 500000, publish = true } = {}) {
  const store = inv.createStore();
  const event = inv.createEvent(store, {
    title: 'Lagos Tech Meetup', city: 'Lagos', venue: 'Yaba Hub',
    startsAt: '2026-12-05T17:00:00Z', organizerId: 'org',
  });
  const tier = inv.addTier(store, event.id, { name: 'General', priceCents, capacity });
  if (publish) inv.publishEvent(store, event.id);
  return { store, event, tier };
}

const summary = (id, title, extra = {}) => ({
  id, title, city: 'Lagos', venue: '', startsAt: '2026-12-05T17:00:00.000Z',
  minPriceCents: 100, seatsLeft: 5, ...extra,
});

test('S02 a new event is a draft with an id and is not public', () => {
  const { store, event } = setup({ publish: false });
  assert.equal(event.status, 'draft');
  assert.ok(event.id);
  assert.deepEqual(inv.listEventSummaries(store), []);
});

test('S02 missing title, city or an impossible date is rejected and nothing is saved', () => {
  const store = inv.createStore();
  const good = { title: 'T', city: 'C', startsAt: '2026-12-05', organizerId: 'o' };
  const bad = [{ title: ' ' }, { city: undefined }, { startsAt: 'soon' }, { startsAt: '2026-02-30' }, { startsAt: null }];
  for (const change of bad) {
    assert.throws(() => inv.createEvent(store, { ...good, ...change }), code('VALIDATION'));
  }
  assert.equal(store.events.size, 0);
});

test('S03 a new tier has nothing sold and every seat left', () => {
  const { tier } = setup({ capacity: 100 });
  assert.equal(tier.sold, 0);
  assert.equal(inv.seatsLeft(tier), 100);
});

test('S03 bad price, bad capacity and unknown event are rejected', () => {
  const { store, event } = setup();
  assert.throws(() => inv.addTier(store, event.id, { name: 'A', priceCents: 1.5, capacity: 1 }), code('VALIDATION'));
  assert.throws(() => inv.addTier(store, event.id, { name: 'A', priceCents: 1, capacity: 0 }), code('VALIDATION'));
  assert.throws(() => inv.addTier(store, 'nope', { name: 'A', priceCents: 1, capacity: 1 }), code('NOT_FOUND'));
});

test('publishing needs a tier, and unpublishing keeps bookings', () => {
  const { store, event, tier } = setup();
  assert.equal(inv.listEventSummaries(store).length, 1);

  const booking = inv.bookTickets(store, tier.id, 'ada', 1);
  inv.unpublishEvent(store, event.id);
  assert.deepEqual(inv.listEventSummaries(store), []);
  assert.equal(inv.findBookingByReference(store, booking.reference).status, 'pending');

  const empty = inv.createEvent(store, { title: 'T', city: 'C', startsAt: '2026-12-05', organizerId: 'o' });
  assert.throws(() => inv.publishEvent(store, empty.id), code('INVALID_STATE'));
  assert.equal(empty.status, 'draft');
});

test('S05 search and city filter ignore capitals', () => {
  const list = [summary('1', 'Lagos Tech Meetup'), summary('2', 'Abuja Jazz Night', { city: 'Abuja' })];
  assert.deepEqual(filterEvents(list, { q: 'JAZZ' }).map((e) => e.id), ['2']);
  assert.deepEqual(filterEvents(list, { city: 'lagos' }).map((e) => e.id), ['1']);
});

test('S05 maximum price drops events with no tiers and sorts cheapest first', () => {
  const list = [
    summary('1', 'A', { minPriceCents: 300 }), summary('2', 'B', { minPriceCents: null }),
    summary('3', 'C', { minPriceCents: 100 }), summary('4', 'D', { minPriceCents: 900 }),
  ];
  assert.deepEqual(searchEvents(list, { maxPriceCents: 500 }, 'price').map((e) => e.id), ['3', '1']);
});

test('S05 date sort is earliest first with ties in title order', () => {
  const list = [summary('1', 'Zed'), summary('2', 'Amy'), summary('3', 'Mid', { startsAt: '2026-12-01T00:00:00.000Z' })];
  assert.deepEqual(sortEvents(list, 'date').map((e) => e.id), ['3', '2', '1']);
});

test('availability sort puts the most seats first', () => {
  const list = [summary('1', 'A', { seatsLeft: 1 }), summary('2', 'B', { seatsLeft: 9 })];
  assert.deepEqual(sortEvents(list, 'availability').map((e) => e.id), ['2', '1']);
});

test('S05 a date-only "to" includes that whole day', () => {
  assert.equal(filterEvents([summary('1', 'A')], { to: '2026-12-05' }).length, 1);
  assert.equal(filterEvents([summary('1', 'A')], { to: '2026-12-04' }).length, 0);
});

test('S05 bad date, bad price and unknown sort are rejected', () => {
  assert.throws(() => filterEvents([], { from: 'x' }), code('VALIDATION'));
  assert.throws(() => filterEvents([], { maxPriceCents: 1.5 }), code('VALIDATION'));
  assert.throws(() => sortEvents([], 'name'), code('VALIDATION'));
  assert.throws(() => sortEvents([], 'toString'), code('VALIDATION'));
});

test('S05 the original list is never changed, and an empty list is fine', () => {
  const list = Object.freeze([summary('1', 'Zed'), summary('2', 'Amy')]);
  searchEvents(list, { q: 'z' }, 'price');
  assert.deepEqual(sortEvents(list, 'date').map((e) => e.id), ['2', '1']);
  assert.deepEqual(list.map((e) => e.id), ['1', '2']);
  assert.deepEqual(searchEvents([], {}), []);
});

test('merge sort is stable and returns a new array', () => {
  const input = [{ k: 2, n: 'a' }, { k: 1, n: 'b' }, { k: 2, n: 'c' }, { k: 1, n: 'd' }];
  const out = mergeSort(input, (x, y) => x.k - y.k);
  assert.deepEqual(out.map((i) => i.n), ['b', 'd', 'a', 'c']);
  assert.notEqual(out, input);
  assert.equal(input[0].n, 'a');
});

test('S06 booking 2 of 3 leaves 1 seat and prices in whole cents', () => {
  const { store, tier } = setup();
  const booking = inv.bookTickets(store, tier.id, 'ada', 2);
  assert.equal(booking.status, 'pending');
  assert.equal(booking.amountCents, 1000000);
  assert.equal(inv.seatsLeft(tier), 1);
});

test('S06 asking for more than is left changes nothing', () => {
  const { store, tier } = setup({ capacity: 1 });
  assert.throws(() => inv.bookTickets(store, tier.id, 'ada', 2), code('SOLD_OUT'));
  assert.equal(tier.sold, 0);
  assert.equal(store.bookings.size, 0);
});

test('S06 quantity must be a whole number from 1 to 10', () => {
  const { store, tier } = setup({ capacity: 20 });
  for (const quantity of [0, -1, 1.5, 11]) {
    assert.throws(() => inv.bookTickets(store, tier.id, 'ada', quantity), code('VALIDATION'));
  }
});
