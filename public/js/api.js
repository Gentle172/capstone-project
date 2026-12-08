// The only file that touches data. Same shapes as docs/api-examples.md.
// Build 7 swaps the mock data for fetch without changing the pages.
import { mockEvents } from './mockData.js';

const bookings = new Map();
const fail = (code, message) => Promise.reject(Object.assign(new Error(message), { code }));

function summary({ event, tiers }) {
  return {
    ...event,
    minPriceCents: Math.min(...tiers.map((t) => t.priceCents)),
    seatsLeft: tiers.reduce((total, t) => total + t.capacity - t.sold, 0),
  };
}

export async function listEvents({ q = '', city = '', maxPriceCents, sort = 'date' } = {}) {
  const needle = q.trim().toLowerCase();
  const events = mockEvents
    .map(summary)
    .filter((e) => `${e.title}\n${e.venue}`.toLowerCase().includes(needle))
    .filter((e) => !city || e.city === city)
    .filter((e) => !maxPriceCents || e.minPriceCents <= maxPriceCents);
  const compare = {
    date: (a, b) => a.startsAt.localeCompare(b.startsAt),
    price: (a, b) => a.minPriceCents - b.minPriceCents,
    availability: (a, b) => b.seatsLeft - a.seatsLeft,
  }[sort];
  return { events: events.sort(compare) };
}

export async function getEvent(id) {
  const found = mockEvents.find((item) => item.event.id === id);
  return found ? structuredClone(found) : fail('NOT_FOUND', 'Event not found');
}

export async function createBooking({ tierId, quantity }) {
  const tier = mockEvents.flatMap((item) => item.tiers).find((t) => t.id === tierId);
  if (!tier || tier.capacity - tier.sold < quantity) return fail('SOLD_OUT', 'Not enough seats left');
  tier.sold += quantity;
  const booking = {
    reference: Math.random().toString(36).slice(2, 10).toUpperCase(),
    tierId,
    quantity,
    amountCents: tier.priceCents * quantity,
    status: 'pending',
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
  };
  bookings.set(booking.reference, booking);
  return { booking: { ...booking } };
}

export async function pay(reference, { paymentToken }) {
  const booking = bookings.get(reference);
  if (!booking) return fail('NOT_FOUND', 'Booking not found');
  if (paymentToken === 'tok_decline') return fail('PAYMENT_DECLINED', 'The card was declined. You can try again');
  booking.status = 'paid';
  return { booking: { ...booking } };
}
