// The same methods as memory.js, so the services do not change.
// Every value goes in through a ? placeholder, never by joining strings.
export function createSqliteRepository(db) {
  const one = (sql, ...values) => {
    const row = db.prepare(sql).get(...values);
    return row ? { ...row } : null;
  };
  const many = (sql, ...values) => db.prepare(sql).all(...values).map((row) => ({ ...row }));
  const run = (sql, ...values) => db.prepare(sql).run(...values);

  // There is no signup until Build 7, but foreign keys need a user row.
  const ensureUser = (id) => run('INSERT OR IGNORE INTO users (id) VALUES (?)', id);

  const repo = {
    async insertEvent(e) {
      ensureUser(e.organizerId);
      run(
        'INSERT INTO events (id, organizerId, title, city, venue, startsAt, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        e.id, e.organizerId, e.title, e.city, e.venue, e.startsAt, e.status,
      );
      return { ...e };
    },
    async getEvent(id) {
      return one('SELECT * FROM events WHERE id = ?', id);
    },
    async updateEvent(id, patch) {
      const e = { ...(await repo.getEvent(id)), ...patch };
      run(
        'UPDATE events SET title = ?, city = ?, venue = ?, startsAt = ?, status = ? WHERE id = ?',
        e.title, e.city, e.venue, e.startsAt, e.status, id,
      );
      return e;
    },
    async listEvents() {
      return many('SELECT * FROM events');
    },

    async insertTier(t) {
      run(
        'INSERT INTO ticket_tiers (id, eventId, name, priceCents, capacity, sold) VALUES (?, ?, ?, ?, ?, ?)',
        t.id, t.eventId, t.name, t.priceCents, t.capacity, t.sold,
      );
      return { ...t };
    },
    async getTier(id) {
      return one('SELECT * FROM ticket_tiers WHERE id = ?', id);
    },
    async saveTier(t) {
      run(
        'UPDATE ticket_tiers SET name = ?, priceCents = ?, capacity = ?, sold = ? WHERE id = ?',
        t.name, t.priceCents, t.capacity, t.sold, t.id,
      );
      return { ...t };
    },
    async listTiers(eventId) {
      return many('SELECT * FROM ticket_tiers WHERE eventId = ?', eventId);
    },

    // One statement checks and takes the seats, so nothing can slip in between.
    async reserveSeats(tierId, quantity) {
      const result = run(
        'UPDATE ticket_tiers SET sold = sold + ? WHERE id = ? AND sold + ? <= capacity',
        quantity, tierId, quantity,
      );
      return result.changes === 1;
    },
    async releaseSeats(tierId, quantity) {
      run('UPDATE ticket_tiers SET sold = sold - ? WHERE id = ? AND sold >= ?', quantity, tierId, quantity);
    },

    async insertBooking(b) {
      ensureUser(b.userId);
      run(
        'INSERT INTO bookings (id, reference, userId, tierId, quantity, amountCents, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        b.id, b.reference, b.userId, b.tierId, b.quantity, b.amountCents, b.status, b.createdAt,
      );
      return { ...b };
    },
    async getBooking(reference) {
      return one('SELECT * FROM bookings WHERE reference = ?', reference);
    },
    async updateBooking(reference, patch) {
      const b = { ...(await repo.getBooking(reference)), ...patch };
      run('UPDATE bookings SET status = ? WHERE reference = ?', b.status, reference);
      return b;
    },
  };
  return repo;
}
