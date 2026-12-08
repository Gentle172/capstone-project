// 7 days or more: 100%. 2 days or more: 50%. Under 2 days: nothing.
// An exact boundary belongs to the better tier.
import { DomainError } from './errors.js';

const DAY = 86_400_000;

export function calculateRefund({ amountCents, startsAt, now }) {
  const remaining = Date.parse(startsAt) - now.getTime();
  if (remaining <= 0) throw new DomainError('EVENT_STARTED', 'The event has already started');
  if (remaining >= 7 * DAY) return amountCents;
  if (remaining >= 2 * DAY) return Math.floor(amountCents / 2);
  return 0;
}
