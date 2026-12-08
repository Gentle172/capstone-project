// Run with: npm run oversell
// 50 people try to book the last seat at the same moment.
import { openDatabase } from '../src/db/connection.js';
import { createSqliteRepository } from '../src/repositories/sqlite.js';
import { createEventService } from '../src/services/eventService.js';
import { createBookingService } from '../src/services/bookingService.js';
import { createMockPaymentGateway } from '../src/lib/mockPaymentGateway.js';

const db = openDatabase(':memory:');
const repo = createSqliteRepository(db);
const events = createEventService(repo);
const bookings = createBookingService(repo, createMockPaymentGateway());

const event = await events.create('org', { title: 'Last Seat', city: 'Lagos', startsAt: '2027-03-05' });
const tier = await events.addTier('org', event.id, { name: 'General', priceCents: 100000, capacity: 10 });
await events.publish('org', event.id);
await bookings.book('early-bird', { tierId: tier.id, quantity: 9 });

const results = await Promise.allSettled(
  Array.from({ length: 50 }, (_, i) => bookings.book(`user-${i}`, { tierId: tier.id, quantity: 1 })),
);

const succeeded = results.filter((r) => r.status === 'fulfilled').length;
const { seats } = db.prepare('SELECT SUM(quantity) AS seats FROM bookings').get();
const { sold } = db.prepare('SELECT sold FROM ticket_tiers WHERE id = ?').get(tier.id);

console.log(`Requests for the last seat: 50`);
console.log(`Bookings that succeeded:    ${succeeded}`);
console.log(`Seats in bookings:          ${seats} (capacity 10)`);
console.log(`"sold" column says:         ${sold}`);
