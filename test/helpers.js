// A running app plus a tiny client, shared by the API tests.
import { createTicketingApp } from '../src/createTicketingApp.js';
import { createMemoryRepository } from '../src/repositories/memory.js';

export const SECRET = 'test-secret-only';

export async function startApp(options = {}) {
  const repo = options.repo ?? createMemoryRepository();
  const server = createTicketingApp({
    repo,
    authSecret: SECRET,
    ticketSecret: 'test-ticket-secret-only',
    ...options,
  });
  await new Promise((done) => server.listen(0, done));
  const base = `http://localhost:${server.address().port}`;

  async function call(method, path, { token, body } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: typeof body === 'string' ? body : body && JSON.stringify(body),
    });
    return { status: res.status, body: method === 'HEAD' ? null : await res.json(), headers: res.headers };
  }

  let accounts = 0;
  async function signup(role = 'attendee') {
    accounts += 1;
    const res = await call('POST', '/api/auth/signup', {
      body: { email: `${role}${accounts}@example.com`, password: 'password123', role },
    });
    return { token: res.body.token, user: res.body.user };
  }

  async function publishedTier(owner, { capacity = 3, startsAt = '2030-03-05T17:00:00Z' } = {}) {
    const { body } = await call('POST', '/api/events', {
      token: owner.token, body: { title: 'Meetup', city: 'Lagos', startsAt },
    });
    const eventId = body.event.id;
    const tier = await call('POST', `/api/events/${eventId}/tiers`, {
      token: owner.token, body: { name: 'General', priceCents: 500000, capacity },
    });
    await call('POST', `/api/events/${eventId}/publish`, { token: owner.token });
    return { eventId, tierId: tier.body.tier.id };
  }

  return { server, repo, base, call, signup, publishedTier, close: () => server.close() };
}
