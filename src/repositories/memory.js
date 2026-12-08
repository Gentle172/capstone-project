// Data access only. Everything is copied on the way in and out, so a service
// cannot change stored data by accident, just as with a real database.
export function createMemoryRepository() {
  const events = new Map();
  const tiers = new Map();
  const bookings = new Map(); // keyed by reference

  const copy = (value) => (value ? { ...value } : null);
  const save = (map, key, value) => {
    map.set(key, { ...value });
    return { ...value };
  };

  return {
    async insertEvent(event) {
      return save(events, event.id, event);
    },
    async getEvent(id) {
      return copy(events.get(id));
    },
    async updateEvent(id, patch) {
      return save(events, id, { ...events.get(id), ...patch });
    },
    async listEvents() {
      return [...events.values()].map(copy);
    },

    async insertTier(tier) {
      return save(tiers, tier.id, tier);
    },
    async getTier(id) {
      return copy(tiers.get(id));
    },
    async saveTier(tier) {
      return save(tiers, tier.id, tier);
    },
    async listTiers(eventId) {
      return [...tiers.values()].filter((tier) => tier.eventId === eventId).map(copy);
    },

    // No await between the check and the change, so no other request can run.
    async reserveSeats(tierId, quantity) {
      const tier = tiers.get(tierId);
      if (!tier || tier.sold + quantity > tier.capacity) return false;
      tier.sold += quantity;
      return true;
    },
    async releaseSeats(tierId, quantity) {
      const tier = tiers.get(tierId);
      if (tier && tier.sold >= quantity) tier.sold -= quantity;
    },

    async insertBooking(booking) {
      return save(bookings, booking.reference, booking);
    },
    async getBooking(reference) {
      return copy(bookings.get(reference));
    },
    async updateBooking(reference, patch) {
      return save(bookings, reference, { ...bookings.get(reference), ...patch });
    },
  };
}
