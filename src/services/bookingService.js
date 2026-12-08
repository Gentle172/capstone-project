import { DomainError } from '../domain/errors.js';
import { newId, newReference } from '../domain/ids.js';
import { requireText, requireQuantity } from '../domain/validation.js';
import { assertTransition } from '../domain/bookingStateMachine.js';
import { calculateRefund } from '../domain/refundPolicy.js';
import { categoryOf } from '../domain/categories.js';
import { systemClock } from '../lib/clock.js';
import { createSeatService } from './seatService.js';

export const HOLD_MINUTES = 10;
// A payment that has been "in progress" this long is treated as abandoned.
const STALE_PAYMENT_MS = 2 * 60_000;

export function createBookingService(repo, gateway, clock = systemClock, seats = createSeatService(repo, clock)) {
  const now = () => clock.now().getTime();
  const holdExpired = (booking) =>
    booking.cancelReason === 'expired' || (booking.status === 'pending' && Date.parse(booking.expiresAt) <= now());

  async function requireOwnBooking(userId, reference) {
    const booking = await repo.getBooking(reference);
    if (!booking) throw new DomainError('NOT_FOUND', 'Booking not found');
    if (booking.userId !== userId) throw new DomainError('FORBIDDEN', 'This is not your booking');
    return booking;
  }

  // The booking, only if it can still be paid for.
  async function requirePayable(userId, reference) {
    const booking = await requireOwnBooking(userId, reference);
    if (holdExpired(booking)) {
      throw new DomainError('BOOKING_EXPIRED', 'The hold on these seats has expired');
    }
    assertTransition(booking.status, 'paid');
    return booking;
  }

  async function eventOf(booking) {
    const tier = await repo.getTier(booking.tierId);
    return { tier, event: await repo.getEvent(tier.eventId) };
  }

  async function withDetails(booking) {
    const { tier, event } = await eventOf(booking);
    const { id, title, startsAt, venue, city } = event;
    return { ...booking, tierName: tier.name, event: { id, title, startsAt, venue, city, category: categoryOf(event) } };
  }

  // The seats must already be held when this is called.
  async function createForHeldSeats(userId, tierId, quantity) {
    const tier = await repo.getTier(tierId);
    try {
      return await repo.insertBooking({
        id: newId(),
        reference: newReference(),
        userId,
        tierId,
        quantity,
        amountCents: tier.priceCents * quantity,
        status: 'pending',
        createdAt: clock.now().toISOString(),
        expiresAt: new Date(now() + HOLD_MINUTES * 60_000).toISOString(),
      });
    } catch (error) {
      // Never keep seats for a booking that was not saved.
      await seats.free(tierId, quantity);
      throw error;
    }
  }

  async function refundQuote(userId, reference) {
    const booking = await requireOwnBooking(userId, reference);
    assertTransition(booking.status, 'cancelled');
    if (booking.status === 'pending') return { refundCents: 0, paid: false };
    const { event } = await eventOf(booking);
    return {
      refundCents: calculateRefund({ amountCents: booking.amountCents, startsAt: event.startsAt, now: clock.now() }),
      paid: true,
    };
  }

  return {
    createForHeldSeats,
    refundQuote,
    get: requireOwnBooking,

    async book(userId, { tierId, quantity }) {
      requireQuantity(quantity);
      const tier = await repo.getTier(requireText(tierId, 'tierId'));
      const event = tier && (await repo.getEvent(tier.eventId));
      if (!event || event.status !== 'published') {
        throw new DomainError('NOT_FOUND', 'Ticket tier not found');
      }
      if (Date.parse(event.startsAt) <= now()) {
        throw new DomainError('EVENT_STARTED', 'The event has already started');
      }
      if (!(await repo.reserveSeats(tier.id, quantity))) {
        throw new DomainError('SOLD_OUT', `Not enough seats left in ${tier.name}`);
      }
      return createForHeldSeats(userId, tier.id, quantity);
    },

    async list(userId) {
      return Promise.all((await repo.listBookingsByUser(userId)).map(withDetails));
    },

    requirePayable,

    async pay(userId, reference, { paymentToken }) {
      const booking = await requirePayable(userId, reference);
      // Claim first, charge second: a double click cannot charge twice.
      if (!(await repo.claimPayment(reference, clock.now().toISOString()))) {
        throw new DomainError('PAYMENT_IN_PROGRESS', 'This booking is already being paid for');
      }
      try {
        const payment = await gateway.charge({
          bookingReference: reference,
          amountCents: booking.amountCents,
          paymentToken,
        });
        if (!payment.ok) {
          throw new DomainError('PAYMENT_DECLINED', 'The card was declined. You can try again');
        }
        const paid = await repo.transitionBooking(reference, 'pending', 'paid', {
          paymentRef: payment.transactionId,
        });
        if (!paid) {
          // Cancelled while we were charging: give the money straight back.
          await gateway.refund({ transactionId: payment.transactionId, amountCents: booking.amountCents });
          throw new DomainError('BOOKING_EXPIRED', 'The booking was cancelled, so you were not charged');
        }
        return repo.getBooking(reference);
      } finally {
        await repo.releasePayment(reference);
      }
    },

    async cancel(userId, reference) {
      const booking = await requireOwnBooking(userId, reference);
      const { refundCents } = await refundQuote(userId, reference);
      const next = refundCents > 0 ? 'refunded' : 'cancelled';
      assertTransition(booking.status, next);

      // Compare-and-set: only one request can win, so one refund and one release.
      if (!(await repo.transitionBooking(reference, booking.status, next, { refundCents }))) {
        throw new DomainError('INVALID_TRANSITION', 'This booking has already changed');
      }
      if (refundCents > 0) {
        try {
          await gateway.refund({ transactionId: booking.paymentRef, amountCents: refundCents });
        } catch {
          await repo.transitionBooking(reference, next, 'paid', { refundCents: null });
          throw new DomainError('REFUND_FAILED', 'The refund did not go through. Please try again');
        }
      }
      await seats.free(booking.tierId, booking.quantity);
      return repo.getBooking(reference);
    },

    async expireHolds() {
      const expired = await repo.listExpiredHolds(
        clock.now().toISOString(),
        new Date(now() - STALE_PAYMENT_MS).toISOString(),
      );
      let count = 0;
      for (const booking of expired) {
        if (await repo.transitionBooking(booking.reference, 'pending', 'cancelled', { cancelReason: 'expired' })) {
          await seats.free(booking.tierId, booking.quantity);
          count += 1;
        }
      }
      return count;
    },
  };
}
