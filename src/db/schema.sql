-- The database refuses bad data even if the code has a bug.
CREATE TABLE IF NOT EXISTS users (
  id           TEXT PRIMARY KEY,
  email        TEXT UNIQUE,
  passwordHash TEXT,
  role         TEXT CHECK (role IN ('attendee', 'organizer', 'staff'))
);

CREATE TABLE IF NOT EXISTS events (
  id          TEXT PRIMARY KEY,
  organizerId TEXT NOT NULL REFERENCES users (id),
  title       TEXT NOT NULL,
  city        TEXT NOT NULL,
  venue       TEXT NOT NULL DEFAULT '',
  startsAt    TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL CHECK (status IN ('draft', 'published'))
);

CREATE TABLE IF NOT EXISTS ticket_tiers (
  id         TEXT PRIMARY KEY,
  eventId    TEXT NOT NULL REFERENCES events (id),
  name       TEXT NOT NULL,
  priceCents INTEGER NOT NULL CHECK (priceCents >= 0),
  capacity   INTEGER NOT NULL CHECK (capacity >= 1),
  sold       INTEGER NOT NULL DEFAULT 0,
  CHECK (sold >= 0 AND sold <= capacity)
);

CREATE TABLE IF NOT EXISTS bookings (
  id               TEXT PRIMARY KEY,
  reference        TEXT NOT NULL UNIQUE,
  userId           TEXT NOT NULL REFERENCES users (id),
  tierId           TEXT NOT NULL REFERENCES ticket_tiers (id),
  quantity         INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  amountCents      INTEGER NOT NULL CHECK (amountCents >= 0),
  status           TEXT NOT NULL
                   CHECK (status IN ('pending', 'paid', 'cancelled', 'refunded', 'checked_in')),
  createdAt        TEXT NOT NULL,
  expiresAt        TEXT NOT NULL,
  paymentStartedAt TEXT,
  paymentRef       TEXT,
  refundCents      INTEGER,
  cancelReason     TEXT,
  checkedInAt      TEXT
);

CREATE TABLE IF NOT EXISTS waitlist (
  id             TEXT PRIMARY KEY,
  tierId         TEXT NOT NULL REFERENCES ticket_tiers (id),
  userId         TEXT NOT NULL REFERENCES users (id),
  quantity       INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  status         TEXT NOT NULL CHECK (status IN ('waiting', 'offered', 'accepted', 'expired')),
  createdAt      TEXT NOT NULL,
  offerExpiresAt TEXT
);

CREATE TABLE IF NOT EXISTS event_staff (
  eventId TEXT NOT NULL REFERENCES events (id),
  userId  TEXT NOT NULL REFERENCES users (id),
  PRIMARY KEY (eventId, userId)
);

-- One live place in line per person per tier.
CREATE UNIQUE INDEX IF NOT EXISTS one_place_in_line
  ON waitlist (tierId, userId) WHERE status IN ('waiting', 'offered');
