import { DomainError } from '../domain/errors.js';
import { buildEvent, buildTier } from '../domain/builders.js';
import { searchEvents, summarizeEvent } from '../domain/eventSearch.js';
import { categoryOf } from '../domain/categories.js';

export function createEventService(repo, seats) {
  async function requireEvent(id) {
    const event = await repo.getEvent(id);
    if (!event) throw new DomainError('NOT_FOUND', 'Event not found');
    return event;
  }

  async function requireOwnEvent(userId, id) {
    const event = await requireEvent(id);
    if (event.organizerId !== userId) throw new DomainError('FORBIDDEN', 'This is not your event');
    return event;
  }

  return {
    async create(userId, data) {
      return repo.insertEvent(buildEvent({ ...data, organizerId: userId }));
    },

    async update(userId, eventId, changes) {
      const current = await requireOwnEvent(userId, eventId);
      // Re-run the creation rules on the merged result.
      const { title, city, venue, startsAt, category } = buildEvent({ ...current, ...changes, organizerId: userId });
      return repo.updateEvent(eventId, { title, city, venue, startsAt, category });
    },

    async addTier(userId, eventId, data) {
      await requireOwnEvent(userId, eventId);
      return repo.insertTier(buildTier(eventId, data));
    },

    async updateTier(userId, tierId, changes) {
      const tier = await repo.getTier(tierId);
      if (!tier) throw new DomainError('NOT_FOUND', 'Ticket tier not found');
      await requireOwnEvent(userId, tier.eventId);
      const next = buildTier(tier.eventId, { ...tier, ...changes });
      if (!(await repo.updateTier(tierId, next))) {
        throw new DomainError('INVALID_STATE', 'Capacity cannot go below the seats already sold');
      }
      // Extra capacity goes to the waitlist first.
      await seats?.offerSpare(tierId);
      return repo.getTier(tierId);
    },

    async publish(userId, eventId) {
      await requireOwnEvent(userId, eventId);
      if ((await repo.listTiers(eventId)).length === 0) {
        throw new DomainError('INVALID_STATE', 'Add a ticket tier before publishing');
      }
      return repo.updateEvent(eventId, { status: 'published' });
    },

    async unpublish(userId, eventId) {
      await requireOwnEvent(userId, eventId);
      return repo.updateEvent(eventId, { status: 'draft' });
    },

    async get(userId, eventId) {
      const event = await requireEvent(eventId);
      // A draft does not exist as far as anyone but its organizer can tell.
      if (event.status !== 'published' && event.organizerId !== userId) {
        throw new DomainError('NOT_FOUND', 'Event not found');
      }
      return { event: { ...event, category: categoryOf(event) }, tiers: await repo.listTiers(eventId) };
    },

    async listOwn(userId) {
      const own = (await repo.listEvents()).filter((event) => event.organizerId === userId);
      return Promise.all(
        own.map(async (event) => ({ ...event, category: categoryOf(event), tiers: await repo.listTiers(event.id) })),
      );
    },

    async bookingsFor(userId, eventId) {
      await requireOwnEvent(userId, eventId);
      const list = await repo.listBookingsByEvent(eventId);
      return list.map(({ reference, tierId, quantity, amountCents, status, createdAt }) => ({
        reference, tierId, quantity, amountCents, status, createdAt,
      }));
    },

    async search(query) {
      const published = (await repo.listEvents()).filter((event) => event.status === 'published');
      const summaries = await Promise.all(
        published.map(async (event) => summarizeEvent(event, await repo.listTiers(event.id))),
      );
      const { q, city, category, from, to, maxPriceCents, onlyAvailable, sort } = query;
      return searchEvents(
        summaries,
        {
          q,
          city,
          category,
          from,
          to,
          // Query strings are text; the rule expects a number.
          maxPriceCents: maxPriceCents ? Number(maxPriceCents) : undefined,
          onlyAvailable: onlyAvailable === 'true',
        },
        sort || 'date',
      );
    },
  };
}
