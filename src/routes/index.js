// Each route checks who is asking, calls one service and shapes the reply.
import { registerAuthRoutes } from './auth.js';
import { DomainError } from '../domain/errors.js';
import { CATEGORIES } from '../domain/categories.js';

export function registerRoutes(router, services, guards) {
  const { events, bookings, waitlist, checkin, paystack } = services;
  const { requireUser, requireRole, limitCheckin } = guards;
  const organizer = (req) => requireRole(req, 'organizer').then((user) => user.id);
  const attendee = (req) => requireRole(req, 'attendee').then((user) => user.id);

  registerAuthRoutes(router, services, guards);

  router.add('GET', '/api/events', async ({ query }) => ({
    body: { events: await events.search(query) },
  }));

  router.add('GET', '/api/events/:id', async ({ req, params }) => {
    const viewer = req.headers.authorization ? (await requireUser(req)).id : null;
    return { body: await events.get(viewer, params.id) };
  });

  router.add('POST', '/api/events', async ({ req, body }) => ({
    status: 201,
    body: { event: await events.create(await organizer(req), body) },
  }));

  router.add('PATCH', '/api/events/:id', async ({ req, params, body }) => ({
    body: { event: await events.update(await organizer(req), params.id, body) },
  }));

  router.add('POST', '/api/events/:id/tiers', async ({ req, params, body }) => ({
    status: 201,
    body: { tier: await events.addTier(await organizer(req), params.id, body) },
  }));

  router.add('PATCH', '/api/tiers/:id', async ({ req, params, body }) => ({
    body: { tier: await events.updateTier(await organizer(req), params.id, body) },
  }));

  router.add('POST', '/api/events/:id/publish', async ({ req, params }) => ({
    body: { event: await events.publish(await organizer(req), params.id) },
  }));

  router.add('POST', '/api/events/:id/unpublish', async ({ req, params }) => ({
    body: { event: await events.unpublish(await organizer(req), params.id) },
  }));

  router.add('GET', '/api/organizer/events', async ({ req }) => ({
    body: { events: await events.listOwn(await organizer(req)) },
  }));

  router.add('GET', '/api/events/:id/bookings', async ({ req, params }) => ({
    body: { bookings: await events.bookingsFor(await organizer(req), params.id) },
  }));

  router.add('GET', '/api/bookings', async ({ req }) => {
    const list = await bookings.list(await attendee(req));
    // Only a paid (or already used) booking has a ticket to show.
    return {
      body: {
        bookings: list.map((b) =>
          ['paid', 'checked_in'].includes(b.status) ? { ...b, ticketCode: checkin.codeFor(b) } : b,
        ),
      },
    };
  });

  const staffMember = (req) => requireRole(req, 'staff').then((user) => user.id);

  router.add('POST', '/api/events/:id/staff', async ({ req, params, body }) => ({
    status: 201,
    body: { staff: await checkin.assignStaff(await organizer(req), params.id, body) },
  }));

  router.add('GET', '/api/staff/events', async ({ req }) => ({
    body: { events: await checkin.eventsFor(await staffMember(req)) },
  }));

  router.add('POST', '/api/checkin', async ({ req, body }) => {
    limitCheckin(req.socket.remoteAddress);
    return { body: { admitted: await checkin.checkIn(await staffMember(req), body) } };
  });

  router.add('POST', '/api/bookings', async ({ req, body }) => ({
    status: 201,
    body: { booking: await bookings.book(await attendee(req), body) },
  }));

  router.add('GET', '/api/bookings/:reference', async ({ req, params }) => ({
    body: { booking: await bookings.get(await attendee(req), params.reference) },
  }));

  router.add('POST', '/api/bookings/:reference/pay', async ({ req, params, body }) => ({
    body: { booking: await bookings.pay(await attendee(req), params.reference, body) },
  }));

  router.add('GET', '/api/config', async () => ({
    body: { paystack: Boolean(paystack), categories: CATEGORIES },
  }));

  router.add('POST', '/api/bookings/:reference/paystack', async ({ req, params }) => {
    const user = await requireRole(req, 'attendee');
    if (!paystack) throw new DomainError('NOT_FOUND', 'Paystack is not configured');
    const booking = await bookings.requirePayable(user.id, params.reference);
    return {
      body: await paystack.start({
        bookingReference: booking.reference,
        email: user.email,
        amountCents: booking.amountCents,
      }),
    };
  });

  router.add('POST', '/api/bookings/:reference/cancel',async ({ req, params }) => ({
    body: { booking: await bookings.cancel(await attendee(req), params.reference) },
  }));

  router.add('GET', '/api/bookings/:reference/refund-quote', async ({ req, params }) => ({
    body: await bookings.refundQuote(await attendee(req), params.reference),
  }));

  router.add('GET', '/api/waitlist', async ({ req }) => ({
    body: { entries: await waitlist.list(await attendee(req)) },
  }));

  router.add('POST', '/api/waitlist', async ({ req, body }) => ({
    status: 201,
    body: { entry: await waitlist.join(await attendee(req), body) },
  }));

  router.add('POST', '/api/waitlist/:id/accept', async ({ req, params }) => ({
    status: 201,
    body: { booking: await waitlist.accept(await attendee(req), params.id) },
  }));
}
