// Each route reads the request, calls one service and shapes the reply.
import { DomainError } from '../domain/errors.js';

// Until Build 7 the caller simply says who they are.
function userOf(req) {
  const id = req.headers['x-user-id'];
  if (!id) throw new DomainError('UNAUTHENTICATED', 'Send an x-user-id header');
  return id;
}

export function registerRoutes(router, { events, bookings }) {
  router.add('GET', '/api/events', async ({ query }) => ({
    body: { events: await events.search(query) },
  }));

  router.add('GET', '/api/events/:id', async ({ req, params }) => ({
    body: await events.get(req.headers['x-user-id'], params.id),
  }));

  router.add('POST', '/api/events', async ({ req, body }) => ({
    status: 201,
    body: { event: await events.create(userOf(req), body) },
  }));

  router.add('POST', '/api/events/:id/tiers', async ({ req, params, body }) => ({
    status: 201,
    body: { tier: await events.addTier(userOf(req), params.id, body) },
  }));

  router.add('POST', '/api/events/:id/publish', async ({ req, params }) => ({
    body: { event: await events.publish(userOf(req), params.id) },
  }));

  router.add('POST', '/api/events/:id/unpublish', async ({ req, params }) => ({
    body: { event: await events.unpublish(userOf(req), params.id) },
  }));

  router.add('POST', '/api/bookings', async ({ req, body }) => ({
    status: 201,
    body: { booking: await bookings.book(userOf(req), body) },
  }));

  router.add('GET', '/api/bookings/:reference', async ({ req, params }) => ({
    body: { booking: await bookings.get(userOf(req), params.reference) },
  }));

  router.add('POST', '/api/bookings/:reference/pay', async ({ req, params, body }) => ({
    body: { booking: await bookings.pay(userOf(req), params.reference, body) },
  }));

  router.add('POST', '/api/bookings/:reference/cancel', async ({ req, params }) => ({
    body: { booking: await bookings.cancel(userOf(req), params.reference) },
  }));
}
