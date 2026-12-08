import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.js';
import { signTicket } from '../src/lib/ticketToken.js';
import { createSqliteRepository } from '../src/repositories/sqlite.js';
import { openDatabase } from '../src/db/connection.js';

let app;
let org;
let door;
let ada;
let event;
let other;

before(async () => {
  app = await startApp({ repo: createSqliteRepository(openDatabase(':memory:')) });
  org = await app.signup('organizer');
  door = await app.signup('staff');
  ada = await app.signup();
  event = await app.publishedTier(org, { capacity: 20 });
  other = await app.publishedTier(org);
  for (const { eventId } of [event, other]) {
    await app.call('POST', `/api/events/${eventId}/staff`, { token: org.token, body: { email: door.user.email } });
  }
});
after(() => app.close());

async function ticket({ pay = true } = {}) {
  const { body } = await app.call('POST', '/api/bookings', {
    token: ada.token, body: { tierId: event.tierId, quantity: 1 },
  });
  const { reference } = body.booking;
  if (!pay) return { reference };
  await app.call('POST', `/api/bookings/${reference}/pay`, { token: ada.token, body: {} });
  const list = await app.call('GET', '/api/bookings', { token: ada.token });
  return { reference, code: list.body.bookings.find((b) => b.reference === reference).ticketCode };
}

const scan = (code, eventId = event.eventId, who = door) =>
  app.call('POST', '/api/checkin', { token: who.token, body: { code, eventId } });
const errorCode = (res) => res.body.error?.code;

test('S14 a paid ticket is admitted and the time recorded', async () => {
  const { code, reference } = await ticket();
  const res = await scan(code);
  assert.equal(res.status, 200);
  assert.ok(res.body.admitted.checkedInAt);
  assert.equal((await app.repo.getBooking(reference)).status, 'checked_in');
});

test('S14 wrong event, wrong role and unassigned staff are refused', async () => {
  const { code } = await ticket();
  assert.equal(errorCode(await scan(code, other.eventId)), 'WRONG_EVENT');
  assert.equal(errorCode(await scan(code, event.eventId, ada)), 'FORBIDDEN');
  const stranger = await app.signup('staff');
  assert.equal(errorCode(await scan(code, event.eventId, stranger)), 'FORBIDDEN');
});

test('S15 edited and made-up codes are invalid', async () => {
  const { code, reference } = await ticket();
  const [, signature] = code.split('.');
  const edited = `${Buffer.from(JSON.stringify({ ref: 'AAAAAAAA', iat: 1 })).toString('base64url')}.${signature}`;
  for (const bad of [edited, signTicket(reference, 'guessed-secret'), 'hello', `${code}.x`, '']) {
    assert.equal(errorCode(await scan(bad)), 'INVALID', bad);
  }
});

test('S15 a second scan is a duplicate and shows the first time', async () => {
  const { code } = await ticket();
  const first = await scan(code);
  const second = await scan(code);
  assert.equal(errorCode(second), 'DUPLICATE_SCAN');
  assert.ok(second.body.error.message.includes(first.body.admitted.checkedInAt));
});

test('S15 two scans at the same moment admit exactly one', async () => {
  const { code } = await ticket();
  const results = await Promise.all([scan(code), scan(code)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
});

test('S15 a refunded booking is refused', async () => {
  const { code, reference } = await ticket();
  await app.call('POST', `/api/bookings/${reference}/cancel`, { token: ada.token });
  assert.equal(errorCode(await scan(code)), 'TICKET_NOT_VALID');
});

test('the code holds no personal data', async () => {
  const { code } = await ticket();
  const payload = JSON.parse(Buffer.from(code.split('.')[0], 'base64url'));
  assert.deepEqual(Object.keys(payload).sort(), ['iat', 'ref']);
});

test('security headers are sent on pages and API replies', async () => {
  for (const path of ['/health', '/api/events']) {
    const { headers } = await app.call('GET', path);
    assert.match(headers.get('content-security-policy'), /default-src 'self'/);
    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.equal(headers.get('referrer-policy'), 'no-referrer');
  }
});

test('repeated login attempts are rate limited', async () => {
  const strict = await startApp({ limits: { login: 3, checkin: 3 } });
  const attempt = () =>
    strict.call('POST', '/api/auth/login', { body: { email: 'a@b.co', password: 'wrongwrong' } });
  for (let i = 0; i < 3; i += 1) assert.equal((await attempt()).status, 401);
  assert.equal((await attempt()).status, 429);
  strict.close();
});
