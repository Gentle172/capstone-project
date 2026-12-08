// How a valid event and tier are made. Used by the terminal demo and the API.
import { newId } from './ids.js';
import { requireText, requireWholeNumber, requireDate } from './validation.js';
import { requireCategory } from './categories.js';

export function buildEvent({ title, city, venue, startsAt, category, organizerId }) {
  return {
    id: newId(),
    organizerId: requireText(organizerId, 'organizerId'),
    title: requireText(title, 'Title'),
    city: requireText(city, 'City'),
    venue: String(venue ?? '').trim(),
    category: requireCategory(category),
    startsAt: requireDate(startsAt, 'startsAt').toISOString(),
    status: 'draft',
  };
}

export function buildTier(eventId, { name, priceCents, capacity }) {
  return {
    id: newId(),
    eventId,
    name: requireText(name, 'Tier name'),
    // Money is ALWAYS whole cents. 0.1 + 0.2 !== 0.3 in floating point.
    priceCents: requireWholeNumber(priceCents, 'priceCents', 0),
    capacity: requireWholeNumber(capacity, 'capacity', 1),
    sold: 0,
  };
}
