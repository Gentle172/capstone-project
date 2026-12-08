import { DomainError } from '../domain/errors.js';
import { newId } from '../domain/ids.js';
import { requireText, requireQuantity } from '../domain/validation.js';

export function createWaitlistService(repo, bookings, seats, clock) {
  async function publicEntry(entry) {
    const tier = await repo.getTier(entry.tierId);
    const { id, title, startsAt } = await repo.getEvent(tier.eventId);
    return { ...entry, tierName: tier.name, event: { id, title, startsAt } };
  }

  return {
    async join(userId, { tierId, quantity = 1 }) {
      requireQuantity(quantity);
      const tier = await repo.getTier(requireText(tierId, 'tierId'));
      const event = tier && (await repo.getEvent(tier.eventId));
      if (!event || event.status !== 'published') {
        throw new DomainError('NOT_FOUND', 'Ticket tier not found');
      }
      if (tier.sold < tier.capacity) {
        throw new DomainError('NOT_SOLD_OUT', 'Seats are available, so book them instead');
      }
      const entry = {
        id: newId(), tierId, userId, quantity,
        status: 'waiting', createdAt: clock.now().toISOString(), offerExpiresAt: null,
      };
      if (!(await repo.insertWaitlist(entry))) {
        throw new DomainError('ALREADY_ON_WAITLIST', 'You are already on this waitlist');
      }
      // A seat may have been freed while we were joining.
      await seats.offerSpare(tierId);
      return publicEntry(await repo.getWaitlist(entry.id));
    },

    async list(userId) {
      const entries = await repo.listWaitlistByUser(userId);
      return Promise.all(entries.filter((e) => e.status !== 'accepted').map(publicEntry));
    },

    async accept(userId, entryId) {
      const entry = await repo.getWaitlist(entryId);
      if (!entry || entry.userId !== userId) throw new DomainError('NOT_FOUND', 'Offer not found');
      const late = entry.status === 'expired'
        || (entry.status === 'offered' && Date.parse(entry.offerExpiresAt) <= clock.now().getTime());
      if (late) throw new DomainError('OFFER_EXPIRED', 'This offer has expired');
      if (!(await repo.setWaitlistStatus(entryId, 'offered', 'accepted'))) {
        throw new DomainError('INVALID_STATE', 'There is no open offer to accept');
      }
      // The seats are already held, so only the booking is created.
      return bookings.createForHeldSeats(userId, entry.tierId, entry.quantity);
    },

    async expireOffers() {
      const expired = await repo.listExpiredOffers(clock.now().toISOString());
      for (const entry of expired) {
        if (await repo.setWaitlistStatus(entry.id, 'offered', 'expired')) {
          await seats.free(entry.tierId, entry.quantity);
        }
      }
      return expired.length;
    },
  };
}
