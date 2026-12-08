import { DomainError } from '../domain/errors.js';
import { buildEvent, buildTier } from '../domain/builders.js';
import { searchEvents, summarizeEvent } from '../domain/eventSearch.js';

export function createEventService(repo) {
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

    async addTier(userId, eventId, data) {
      await requireOwnEvent(userId, eventId);
      return repo.insertTier(buildTier(eventId, data));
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
      return { event, tiers: await repo.listTiers(eventId) };
    },

    async search(query) {
      const published = (await repo.listEvents()).filter((event) => event.status === 'published');
      const summaries = await Promise.all(
        published.map(async (event) => summarizeEvent(event, await repo.listTiers(event.id))),
      );
      const { q, city, from, to, maxPriceCents, onlyAvailable, sort } = query;
      return searchEvents(
        summaries,
        {
          q,
          city,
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
