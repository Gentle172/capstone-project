// The same methods as memory.js, so the services do not change.
// Every value goes in through a ? placeholder, never by joining strings.
export function createSqliteRepository(db) {
  const one = (sql, ...values) => {
    const row = db.prepare(sql).get(...values);
    return row ? { ...row } : null;
  };
  const many = (sql, ...values) => db.prepare(sql).all(...values).map((row) => ({ ...row }));
  const run = (sql, ...values) => db.prepare(sql).run(...values);
  const changedOne = (sql, ...values) => run(sql, ...values).changes === 1;

  // Scripts and tests may use ids that never signed up.
  const ensureUser = (id) => run('INSERT OR IGNORE INTO users (id) VALUES (?)', id);

  const repo = {
    async insertUser(u) {
      return changedOne(
        'INSERT OR IGNORE INTO users (id, email, passwordHash, role) VALUES (?, ?, ?, ?)',
        u.id, u.email, u.passwordHash, u.role,
      );
    },
    async getUserById(id) {
      return one('SELECT * FROM users WHERE id = ?', id);
    },
    async setPassword(id, passwordHash) {
      run('UPDATE users SET passwordHash = ? WHERE id = ?', passwordHash, id);
    },
    async getUserByEmail(email) {
      return one('SELECT * FROM users WHERE email = ?', email);
    },

    async insertEvent(e) {
      ensureUser(e.organizerId);
      run(
        'INSERT INTO events (id, organizerId, title, city, venue, startsAt, category, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        e.id, e.organizerId, e.title, e.city, e.venue, e.startsAt, e.category ?? '', e.status,
      );
      return { ...e };
    },
    async getEvent(id) {
      return one('SELECT * FROM events WHERE id = ?', id);
    },
    async updateEvent(id, patch) {
      const e = { ...(await repo.getEvent(id)), ...patch };
      run(
        'UPDATE events SET title = ?, city = ?, venue = ?, startsAt = ?, category = ?, status = ? WHERE id = ?',
        e.title, e.city, e.venue, e.startsAt, e.category ?? '', e.status, id,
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
    // "sold" is left alone: only reserveSeats and releaseSeats may change it.
    async updateTier(id, { name, priceCents, capacity }) {
      return changedOne(
        'UPDATE ticket_tiers SET name = ?, priceCents = ?, capacity = ? WHERE id = ? AND sold <= ?',
        name, priceCents, capacity, id, capacity,
      );
    },
    async listTiers(eventId) {
      return many('SELECT * FROM ticket_tiers WHERE eventId = ?', eventId);
    },

    // One statement checks and takes the seats, so nothing can slip in between.
    async reserveSeats(tierId, quantity) {
      return changedOne(
        'UPDATE ticket_tiers SET sold = sold + ? WHERE id = ? AND sold + ? <= capacity',
        quantity, tierId, quantity,
      );
    },
    async releaseSeats(tierId, quantity) {
      run('UPDATE ticket_tiers SET sold = sold - ? WHERE id = ? AND sold >= ?', quantity, tierId, quantity);
    },

    async insertBooking(b) {
      ensureUser(b.userId);
      run(
        'INSERT INTO bookings (id, reference, userId, tierId, quantity, amountCents, status, createdAt, expiresAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        b.id, b.reference, b.userId, b.tierId, b.quantity, b.amountCents, b.status, b.createdAt, b.expiresAt,
      );
      return repo.getBooking(b.reference);
    },
    async getBooking(reference) {
      return one('SELECT * FROM bookings WHERE reference = ?', reference);
    },
    async listBookingsByUser(userId) {
      return many('SELECT * FROM bookings WHERE userId = ? ORDER BY createdAt DESC', userId);
    },
    async listBookingsByEvent(eventId) {
      return many(
        'SELECT b.* FROM bookings b JOIN ticket_tiers t ON t.id = b.tierId WHERE t.eventId = ? ORDER BY b.createdAt',
        eventId,
      );
    },
    // Compare-and-set: only succeeds if the booking is still in "from".
    async transitionBooking(reference, from, to, patch = {}) {
      const b = { ...(await repo.getBooking(reference)), ...patch };
      return changedOne(
        'UPDATE bookings SET status = ?, paymentRef = ?, refundCents = ?, cancelReason = ?, checkedInAt = ? WHERE reference = ? AND status = ?',
        to, b.paymentRef ?? null, b.refundCents ?? null, b.cancelReason ?? null, b.checkedInAt ?? null,
        reference, from,
      );
    },
    // Only one payment attempt at a time may hold a booking.
    async claimPayment(reference, at) {
      return changedOne(
        "UPDATE bookings SET paymentStartedAt = ? WHERE reference = ? AND status = 'pending' AND paymentStartedAt IS NULL",
        at, reference,
      );
    },
    async releasePayment(reference) {
      run('UPDATE bookings SET paymentStartedAt = NULL WHERE reference = ?', reference);
    },
    async listExpiredHolds(now, stalePayment) {
      return many(
        "SELECT * FROM bookings WHERE status = 'pending' AND expiresAt <= ? AND (paymentStartedAt IS NULL OR paymentStartedAt <= ?)",
        now, stalePayment,
      );
    },

    async addStaff(eventId, userId) {
      run('INSERT OR IGNORE INTO event_staff (eventId, userId) VALUES (?, ?)', eventId, userId);
    },
    async isStaff(eventId, userId) {
      return Boolean(one('SELECT 1 AS yes FROM event_staff WHERE eventId = ? AND userId = ?', eventId, userId));
    },
    async listStaffEvents(userId) {
      return many(
        'SELECT e.* FROM events e JOIN event_staff s ON s.eventId = e.id WHERE s.userId = ? ORDER BY e.startsAt',
        userId,
      );
    },

    async insertWaitlist(w) {
      ensureUser(w.userId);
      return changedOne(
        'INSERT OR IGNORE INTO waitlist (id, tierId, userId, quantity, status, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
        w.id, w.tierId, w.userId, w.quantity, w.status, w.createdAt,
      );
    },
    async getWaitlist(id) {
      return one('SELECT * FROM waitlist WHERE id = ?', id);
    },
    async listWaitlistByUser(userId) {
      return many('SELECT * FROM waitlist WHERE userId = ? ORDER BY createdAt', userId);
    },
    async setWaitlistStatus(id, from, to) {
      return changedOne('UPDATE waitlist SET status = ? WHERE id = ? AND status = ?', to, id, from);
    },
    async listExpiredOffers(now) {
      return many("SELECT * FROM waitlist WHERE status = 'offered' AND offerExpiresAt <= ?", now);
    },
    // Release, then hold for the front of the line, all in one transaction
    // with no await, so no buyer can slip in between.
    async releaseAndOffer(tierId, quantity, offerExpiresAt) {
      const offered = [];
      db.exec('BEGIN IMMEDIATE');
      try {
        run('UPDATE ticket_tiers SET sold = sold - ? WHERE id = ? AND sold >= ?', quantity, tierId, quantity);
        for (;;) {
          const head = one(
            "SELECT * FROM waitlist WHERE tierId = ? AND status = 'waiting' ORDER BY createdAt, rowid LIMIT 1",
            tierId,
          );
          const held = head && changedOne(
            'UPDATE ticket_tiers SET sold = sold + ? WHERE id = ? AND sold + ? <= capacity',
            head.quantity, tierId, head.quantity,
          );
          if (!held) break; // strictly first come, first served
          run("UPDATE waitlist SET status = 'offered', offerExpiresAt = ? WHERE id = ?", offerExpiresAt, head.id);
          offered.push(head.id);
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return offered;
    },
  };
  return repo;
}
