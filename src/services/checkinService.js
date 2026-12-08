import { DomainError } from '../domain/errors.js';
import { requireText } from '../domain/validation.js';
import { signTicket, verifyTicket } from '../lib/ticketToken.js';

export function createCheckinService(repo, secret, clock) {
  return {
    codeFor(booking) {
      return signTicket(booking.reference, secret, new Date(booking.createdAt));
    },

    async assignStaff(organizerId, eventId, { email }) {
      const event = await repo.getEvent(eventId);
      if (!event) throw new DomainError('NOT_FOUND', 'Event not found');
      if (event.organizerId !== organizerId) throw new DomainError('FORBIDDEN', 'This is not your event');
      const user = await repo.getUserByEmail(requireText(email, 'Email').toLowerCase());
      if (!user || user.role !== 'staff') {
        throw new DomainError('NOT_FOUND', 'No staff account has that email');
      }
      await repo.addStaff(eventId, user.id);
      return { email: user.email };
    },

    async eventsFor(staffId) {
      const events = await repo.listStaffEvents(staffId);
      return events.map(({ id, title, startsAt }) => ({ id, title, startsAt }));
    },

    async checkIn(staffId, { code, eventId }) {
      if (!(await repo.isStaff(requireText(eventId, 'eventId'), staffId))) {
        throw new DomainError('FORBIDDEN', 'You are not assigned to this event');
      }
      const { ref } = verifyTicket(code, secret);
      const booking = await repo.getBooking(ref);
      if (!booking) throw new DomainError('INVALID', 'This is not a valid ticket');
      const tier = await repo.getTier(booking.tierId);
      if (tier.eventId !== eventId) throw new DomainError('WRONG_EVENT', 'This ticket is for a different event');

      // One conditional update: of two scans at once, only one changes a row.
      const at = clock.now().toISOString();
      if (await repo.transitionBooking(ref, 'paid', 'checked_in', { checkedInAt: at })) {
        return { reference: ref, quantity: booking.quantity, tierName: tier.name, checkedInAt: at };
      }

      const current = await repo.getBooking(ref);
      if (current.status === 'checked_in') {
        throw new DomainError('DUPLICATE_SCAN', `Already used at ${current.checkedInAt}`, {
          checkedInAt: current.checkedInAt,
        });
      }
      throw new DomainError('TICKET_NOT_VALID', `This booking is ${current.status}`);
    },
  };
}
