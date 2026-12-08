// At most "max" attempts per key in each window. Kept in memory.
import { DomainError } from '../domain/errors.js';

export function createRateLimiter({ max, windowMs = 60_000, now = Date.now }) {
  const hits = new Map();

  return function check(key) {
    const time = now();
    let entry = hits.get(key);
    if (!entry || time >= entry.resetAt) {
      if (hits.size > 10_000) hits.clear(); // never grow without limit
      entry = { count: 0, resetAt: time + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      throw new DomainError('RATE_LIMITED', 'Too many attempts. Wait a minute and try again');
    }
  };
}
