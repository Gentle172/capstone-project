// Password reset and event categories.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inferCategory } from '../src/domain/categories.js';
import { openDatabase } from '../src/db/connection.js';
import { createSqliteRepository } from '../src/repositories/sqlite.js';
import { createMemoryRepository } from '../src/repositories/memory.js';
import { startApp } from './helpers.js';

for (const [name, makeRepo] of [
  ['memory', createMemoryRepository],
  ['sqlite', () => createSqliteRepository(openDatabase(':memory:'))],
]) {
  test(`a reset link works once and never logs anyone in (${name})`, async () => {
    const mail = [];
    const app = await startApp({ repo: makeRepo(), sendMail: (m) => mail.push(m), limits: { reset: 20 } });
    await app.signup();
    const forgot = (email) => app.call('POST', '/api/auth/forgot', { body: { email } });

    const known = await forgot('attendee1@example.com');
    const unknown = await forgot('nobody@example.com');
    assert.deepEqual(known.body, unknown.body);
    assert.equal(mail.length, 1);

    const token = mail[0].link.split('#')[1];
    assert.equal((await app.call('GET', '/api/auth/me', { token })).status, 401);

    const reset = (password) => app.call('POST', '/api/auth/reset', { body: { token, password } });
    assert.equal((await reset('short')).body.error.code, 'VALIDATION');
    assert.equal((await reset('a-new-password')).status, 200);
    assert.equal((await reset('another-password')).body.error.code, 'INVALID');

    const login = (password) =>
      app.call('POST', '/api/auth/login', { body: { email: 'attendee1@example.com', password } });
    assert.equal((await login('password123')).status, 401);
    assert.equal((await login('a-new-password')).status, 200);
    app.close();
  });

  test(`events are grouped by category (${name})`, async () => {
    const app = await startApp({ repo: makeRepo() });
    const owner = await app.signup('organizer');
    const create = (extra) =>
      app.call('POST', '/api/events', {
        token: owner.token, body: { title: 'Abuja Jazz Night', city: 'Abuja', startsAt: '2030-01-01T10:00:00Z', ...extra },
      });
    const guessed = (await create()).body.event.id;
    const chosen = (await create({ category: 'Community' })).body.event.id;
    assert.equal((await create({ category: 'Nonsense' })).body.error.code, 'VALIDATION');
    for (const id of [guessed, chosen]) {
      await app.call('POST', `/api/events/${id}/tiers`, { token: owner.token, body: { name: 'A', priceCents: 0, capacity: 1 } });
      await app.call('POST', `/api/events/${id}/publish`, { token: owner.token });
    }
    const music = await app.call('GET', '/api/events?category=Music');
    assert.deepEqual(music.body.events.map((e) => e.id), [guessed]);
    app.close();
  });
}

test('the category is read from the name', () => {
  assert.equal(inferCategory('Lagos Tech Meetup'), 'Tech');
  assert.equal(inferCategory('Design Systems Workshop'), 'Arts & design');
  assert.equal(inferCategory('Founders Breakfast'), 'Business');
  assert.equal(inferCategory('Clean-up Day'), 'Community');
  assert.equal(inferCategory('Street Food Festival'), 'Food & drink');
  assert.equal(inferCategory('Felabration Festival'), 'Music');
});
