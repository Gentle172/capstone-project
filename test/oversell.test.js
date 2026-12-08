import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db/connection.js';
import { createSqliteRepository } from '../src/repositories/sqlite.js';
import { createMemoryRepository } from '../src/repositories/memory.js';
import { createEventService } from '../src/services/eventService.js';
import { createBookingService } from '../src/services/bookingService.js';

async function lastSeat(repo) {
  const events = createEventService(repo);
  const bookings = createBookingService(repo, { charge: async () => ({ ok: true }) });
  const event = await events.create('org', { title: 'T', city: 'C', startsAt: '2027-03-05' });
  const tier = await events.addTier('org', event.id, { name: 'G', priceCents: 1, capacity: 1 });
  await events.publish('org', event.id);
  return { bookings, tier, event };
}

for (const [name, makeRepo] of [
  ['sqlite', () => createSqliteRepository(openDatabase(':memory:'))],
  ['memory', createMemoryRepository],
]) {
  test(`S08 50 people, 1 seat, exactly one winner (${name})`, async () => {
    const repo = makeRepo();
    const { bookings, tier } = await lastSeat(repo);
    const results = await Promise.allSettled(
      Array.from({ length: 50 }, (_, i) => bookings.book(`u${i}`, { tierId: tier.id, quantity: 1 })),
    );
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(results.filter((r) => r.reason?.code === 'SOLD_OUT').length, 49);
    assert.equal((await repo.getTier(tier.id)).sold, 1);
  });
}

test('data survives closing and reopening the database', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'tickets-'));
  const path = join(folder, 'test.db');
  const first = openDatabase(path);
  const { event } = await lastSeat(createSqliteRepository(first));
  first.close();

  const second = openDatabase(path);
  assert.equal((await createSqliteRepository(second).getEvent(event.id)).title, 'T');
  second.close();
  rmSync(folder, { recursive: true });
});
