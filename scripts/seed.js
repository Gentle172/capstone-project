// Run with: npm run seed   (does nothing if there are already events)
import { openDatabase } from '../src/db/connection.js';
import { createSqliteRepository } from '../src/repositories/sqlite.js';
import { createEventService } from '../src/services/eventService.js';
import { config } from '../src/config.js';

const repo = createSqliteRepository(openDatabase(config.databasePath));
const events = createEventService(repo);

const SAMPLES = [
  ['Lagos Tech Meetup', 'Lagos', 'Yaba Hub', 14, [['General', 500000, 100], ['VIP', 1500000, 10]]],
  ['Abuja Jazz Night', 'Abuja', 'Transcorp Gardens', 21, [['General', 1000000, 60]]],
  ['Founders Breakfast', 'Lagos', 'Victoria Island', 5, [['Seat', 750000, 2]]],
  ['Design Systems Workshop', 'Ibadan', 'Cocoa House', 40, [['Early bird', 250000, 25]]],
];

if ((await repo.listEvents()).length > 0) {
  console.log('The database already has events. Nothing to do.');
} else {
  for (const [title, city, venue, daysAhead, tiers] of SAMPLES) {
    const startsAt = new Date(Date.now() + daysAhead * 86_400_000).toISOString();
    const event = await events.create('seed-organizer', { title, city, venue, startsAt });
    for (const [name, priceCents, capacity] of tiers) {
      await events.addTier('seed-organizer', event.id, { name, priceCents, capacity });
    }
    await events.publish('seed-organizer', event.id);
  }
  console.log(`Added ${SAMPLES.length} events to ${config.databasePath}`);
}
