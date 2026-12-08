import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, SECRET } from './helpers.js';
import { signToken } from '../src/lib/token.js';

let app;
before(async () => (app = await startApp()));
after(() => app.close());

const signup = (body) => app.call('POST', '/api/auth/signup', { body });
const login = (body) => app.call('POST', '/api/auth/login', { body });
const me = (token) => app.call('GET', '/api/auth/me', { token });

test('S01 signup stores only a hash and returns a token', async () => {
  const res = await signup({ email: 'Ada@Example.com', password: 'password123' });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, 'attendee');
  assert.equal(res.body.user.passwordHash, undefined);
  assert.ok(res.body.token);
  const stored = await app.repo.getUserByEmail('ada@example.com');
  assert.match(stored.passwordHash, /^scrypt\$/);
  assert.ok(!JSON.stringify(stored).includes('password123'));
});

test('S01 repeated email, short password and bad role are refused', async () => {
  await signup({ email: 'dup@example.com', password: 'password123' });
  assert.equal((await signup({ email: 'dup@example.com', password: 'password123' })).body.error.code, 'EMAIL_TAKEN');
  assert.equal((await signup({ email: 'a@b.co', password: 'short' })).body.error.code, 'VALIDATION');
  assert.equal((await signup({ email: 'a@b.co', password: 'password123', role: 'admin' })).body.error.code, 'VALIDATION');
});

test('S01 wrong password and unknown email look the same', async () => {
  await signup({ email: 'bayo@example.com', password: 'password123' });
  const wrong = await login({ email: 'bayo@example.com', password: 'nope-nope' });
  const unknown = await login({ email: 'ghost@example.com', password: 'nope-nope' });
  assert.equal(wrong.body.error.code, 'INVALID_CREDENTIALS');
  assert.deepEqual(wrong.body, unknown.body);
  assert.ok((await login({ email: 'bayo@example.com', password: 'password123' })).body.token);
});

test('S01 missing, edited, expired or unsigned tokens are refused', async () => {
  const { token, user } = await app.signup();
  assert.equal((await me(token)).body.user.id, user.id);

  const [header, payload, sig] = token.split('.');
  const edited = Buffer.from(JSON.stringify({ sub: 'someone-else', exp: 9999999999 })).toString('base64url');
  const none = Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url');
  const expired = signToken({ sub: user.id }, SECRET, { ttlSeconds: -1 });
  const otherSecret = signToken({ sub: user.id }, 'another-secret');
  for (const bad of [undefined, `${header}.${edited}.${sig}`, `${none}.${payload}.`, expired, otherSecret, 'x']) {
    const res = await me(bad);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'UNAUTHENTICATED');
  }
});

test('S13 people only reach their own bookings and events', async () => {
  const orgA = await app.signup('organizer');
  const orgB = await app.signup('organizer');
  const a = await app.signup();
  const b = await app.signup();
  const { eventId, tierId } = await app.publishedTier(orgA);
  const { body } = await app.call('POST', '/api/bookings', { token: a.token, body: { tierId, quantity: 1 } });
  const path = `/api/bookings/${body.booking.reference}`;

  for (const res of [
    await app.call('GET', path, { token: b.token }),
    await app.call('POST', `${path}/pay`, { token: b.token, body: {} }),
    await app.call('POST', `${path}/cancel`, { token: b.token }),
    await app.call('PATCH', `/api/events/${eventId}`, { token: orgB.token, body: { title: 'Mine now' } }),
    await app.call('GET', `/api/events/${eventId}/bookings`, { token: orgB.token }),
    await app.call('POST', '/api/events', { token: a.token, body: {} }),
  ]) {
    assert.equal(res.body.error?.code, 'FORBIDDEN');
  }
  assert.equal((await app.call('GET', '/api/bookings', { token: b.token })).body.bookings.length, 0);
  assert.equal((await app.call('GET', '/api/bookings', { token: a.token })).body.bookings.length, 1);
});

test('an organizer can edit their event but not shrink below seats sold', async () => {
  const org = await app.signup('organizer');
  const buyer = await app.signup();
  const { eventId, tierId } = await app.publishedTier(org);
  await app.call('POST', '/api/bookings', { token: buyer.token, body: { tierId, quantity: 2 } });
  const renamed = await app.call('PATCH', `/api/events/${eventId}`, { token: org.token, body: { title: 'New name' } });
  assert.equal(renamed.body.event.title, 'New name');
  const shrunk = await app.call('PATCH', `/api/tiers/${tierId}`, { token: org.token, body: { capacity: 1 } });
  assert.equal(shrunk.body.error.code, 'INVALID_STATE');
});
