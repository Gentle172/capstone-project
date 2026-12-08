// Data access only. Everything is copied on the way in and out, so a service
// cannot change stored data by accident, just as with a real database.
// Methods that check and change do so without an await in between.
export function createMemoryRepository() {
  const users = new Map();
  const events = new Map();
  const tiers = new Map();
  const bookings = new Map(); // keyed by reference
  const waitlist = new Map();
  const staff = new Set();

  const copy = (value) => (value ? { ...value } : null);
  const save = (map, key, value) => {
    map.set(key, { ...value });
    return { ...value };
  };
  const where = (map, test) => [...map.values()].filter(test).map(copy);

  return {
    async insertUser(user) {
      if (where(users, (u) => u.email === user.email).length) return false;
      save(users, user.id, user);
      return true;
    },
    async getUserById(id) {
      return copy(users.get(id));
    },
    async setPassword(id, passwordHash) {
      users.get(id).passwordHash = passwordHash;
    },
    async getUserByEmail(email) {
      return where(users, (u) => u.email === email)[0] ?? null;
    },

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
      return where(events, () => true);
    },

    async insertTier(tier) {
      return save(tiers, tier.id, tier);
    },
    async getTier(id) {
      return copy(tiers.get(id));
    },
    async updateTier(id, { name, priceCents, capacity }) {
      const tier = tiers.get(id);
      if (!tier || tier.sold > capacity) return false;
      Object.assign(tier, { name, priceCents, capacity });
      return true;
    },
    async listTiers(eventId) {
      return where(tiers, (t) => t.eventId === eventId);
    },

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
    async listBookingsByUser(userId) {
      return where(bookings, (b) => b.userId === userId).reverse();
    },
    async listBookingsByEvent(eventId) {
      return where(bookings, (b) => tiers.get(b.tierId)?.eventId === eventId);
    },
    async transitionBooking(reference, from, to, patch = {}) {
      const booking = bookings.get(reference);
      if (!booking || booking.status !== from) return false;
      Object.assign(booking, patch, { status: to });
      return true;
    },
    async claimPayment(reference, at) {
      const booking = bookings.get(reference);
      if (!booking || booking.status !== 'pending' || booking.paymentStartedAt) return false;
      booking.paymentStartedAt = at;
      return true;
    },
    async releasePayment(reference) {
      const booking = bookings.get(reference);
      if (booking) booking.paymentStartedAt = null;
    },
    async listExpiredHolds(now, stalePayment) {
      return where(bookings, (b) =>
        b.status === 'pending' && b.expiresAt <= now
        && (!b.paymentStartedAt || b.paymentStartedAt <= stalePayment));
    },

    async addStaff(eventId, userId) {
      staff.add(`${eventId}:${userId}`);
    },
    async isStaff(eventId, userId) {
      return staff.has(`${eventId}:${userId}`);
    },
    async listStaffEvents(userId) {
      return where(events, (e) => staff.has(`${e.id}:${userId}`));
    },

    async insertWaitlist(entry) {
      const live = where(waitlist, (w) =>
        w.tierId === entry.tierId && w.userId === entry.userId && ['waiting', 'offered'].includes(w.status));
      if (live.length) return false;
      save(waitlist, entry.id, entry);
      return true;
    },
    async getWaitlist(id) {
      return copy(waitlist.get(id));
    },
    async listWaitlistByUser(userId) {
      return where(waitlist, (w) => w.userId === userId);
    },
    async setWaitlistStatus(id, from, to) {
      const entry = waitlist.get(id);
      if (!entry || entry.status !== from) return false;
      entry.status = to;
      return true;
    },
    async listExpiredOffers(now) {
      return where(waitlist, (w) => w.status === 'offered' && w.offerExpiresAt <= now);
    },
    async releaseAndOffer(tierId, quantity, offerExpiresAt) {
      const tier = tiers.get(tierId);
      if (tier.sold >= quantity) tier.sold -= quantity;
      const offered = [];
      // A Map keeps insertion order, which is the order people joined.
      for (const entry of waitlist.values()) {
        if (entry.tierId !== tierId || entry.status !== 'waiting') continue;
        if (tier.sold + entry.quantity > tier.capacity) break;
        tier.sold += entry.quantity;
        Object.assign(entry, { status: 'offered', offerExpiresAt });
        offered.push(entry.id);
      }
      return offered;
    },
  };
}
