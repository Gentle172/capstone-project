import { DomainError } from '../domain/errors.js';
import { newId, newReference } from '../domain/ids.js';
import { requireText, requireQuantity } from '../domain/validation.js';
import { assertTransition } from '../domain/bookingStateMachine.js';

export function createBookingService(repo, gateway) {
  async function requireOwnBooking(userId, reference) {
    const booking = await repo.getBooking(reference);
    if (!booking) throw new DomainError('NOT_FOUND', 'Booking not found');
    if (booking.userId !== userId) throw new DomainError('FORBIDDEN', 'This is not your booking');
    return booking;
  }

  return {
    async book(userId, { tierId, quantity }) {
      requireQuantity(quantity);
      const tier = await repo.getTier(requireText(tierId, 'tierId'));
      const event = tier && (await repo.getEvent(tier.eventId));
      if (!event || event.status !== 'published') {
        throw new DomainError('NOT_FOUND', 'Ticket tier not found');
      }

      // Read, check, then save. Build 5 shows why this is not safe.
      if (tier.capacity - tier.sold < quantity) {
        throw new DomainError('SOLD_OUT', `Not enough seats left in ${tier.name}`);
      }
      await repo.saveTier({ ...tier, sold: tier.sold + quantity });

      return repo.insertBooking({
        id: newId(),
        reference: newReference(),
        userId,
        tierId: tier.id,
        quantity,
        amountCents: tier.priceCents * quantity,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
    },

    get: requireOwnBooking,

    async pay(userId, reference, { paymentToken }) {
      const booking = await requireOwnBooking(userId, reference);
      assertTransition(booking.status, 'paid');
      const payment = await gateway.charge({ amountCents: booking.amountCents, paymentToken });
      if (!payment.ok) {
        throw new DomainError('PAYMENT_DECLINED', 'The card was declined. You can try again');
      }
      return repo.updateBooking(reference, { status: 'paid' });
    },

    async cancel(userId, reference) {
      const booking = await requireOwnBooking(userId, reference);
      assertTransition(booking.status, 'cancelled');
      if (booking.status !== 'pending') {
        throw new DomainError('INVALID_STATE', 'Only unpaid bookings can be cancelled for now');
      }
      const tier = await repo.getTier(booking.tierId);
      await repo.saveTier({ ...tier, sold: tier.sold - booking.quantity });
      return repo.updateBooking(reference, { status: 'cancelled' });
    },
  };
}
