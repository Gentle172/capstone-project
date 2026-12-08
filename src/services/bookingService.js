import { DomainError } from '../domain/errors.js';
import { newId, newReference } from '../domain/ids.js';
import { requireText, requireQuantity } from '../domain/validation.js';
import { assertTransition } from '../domain/bookingStateMachine.js';

export const HOLD_MINUTES = 10;

export function createBookingService(repo, gateway) {
  async function requireOwnBooking(userId, reference) {
    const booking = await repo.getBooking(reference);
    if (!booking) throw new DomainError('NOT_FOUND', 'Booking not found');
    if (booking.userId !== userId) throw new DomainError('FORBIDDEN', 'This is not your booking');
    return booking;
  }

  async function withDetails(booking) {
    const tier = await repo.getTier(booking.tierId);
    const { id, title, startsAt, venue, city } = await repo.getEvent(tier.eventId);
    return { ...booking, tierName: tier.name, event: { id, title, startsAt, venue, city } };
  }

  return {
    async book(userId, { tierId, quantity }) {
      requireQuantity(quantity);
      const tier = await repo.getTier(requireText(tierId, 'tierId'));
      const event = tier && (await repo.getEvent(tier.eventId));
      if (!event || event.status !== 'published') {
        throw new DomainError('NOT_FOUND', 'Ticket tier not found');
      }

      if (!(await repo.reserveSeats(tier.id, quantity))) {
        throw new DomainError('SOLD_OUT', `Not enough seats left in ${tier.name}`);
      }

      const now = Date.now();
      try {
        return await repo.insertBooking({
          id: newId(),
          reference: newReference(),
          userId,
          tierId: tier.id,
          quantity,
          amountCents: tier.priceCents * quantity,
          status: 'pending',
          createdAt: new Date(now).toISOString(),
          expiresAt: new Date(now + HOLD_MINUTES * 60_000).toISOString(),
        });
      } catch (error) {
        // Never keep seats for a booking that was not saved.
        await repo.releaseSeats(tier.id, quantity);
        throw error;
      }
    },

    get: requireOwnBooking,

    async list(userId) {
      return Promise.all((await repo.listBookingsByUser(userId)).map(withDetails));
    },

    async pay(userId, reference, { paymentToken }) {
      const booking = await requireOwnBooking(userId, reference);
      assertTransition(booking.status, 'paid');
      // Claim first, charge second: a double click cannot charge twice.
      if (!(await repo.claimPayment(reference, new Date().toISOString()))) {
        throw new DomainError('PAYMENT_IN_PROGRESS', 'This booking is already being paid for');
      }
      try {
        const payment = await gateway.charge({ amountCents: booking.amountCents, paymentToken });
        if (!payment.ok) {
          throw new DomainError('PAYMENT_DECLINED', 'The card was declined. You can try again');
        }
        await repo.transitionBooking(reference, 'pending', 'paid', { paymentRef: payment.transactionId });
        return repo.getBooking(reference);
      } finally {
        await repo.releasePayment(reference);
      }
    },

    async cancel(userId, reference) {
      const booking = await requireOwnBooking(userId, reference);
      assertTransition(booking.status, 'cancelled');
      if (booking.status !== 'pending') {
        throw new DomainError('INVALID_STATE', 'Only unpaid bookings can be cancelled for now');
      }
      // Only the request that actually changes the status releases the seats.
      if (!(await repo.transitionBooking(reference, 'pending', 'cancelled'))) {
        throw new DomainError('INVALID_TRANSITION', 'This booking has already changed');
      }
      await repo.releaseSeats(booking.tierId, booking.quantity);
      return repo.getBooking(reference);
    },
  };
}
