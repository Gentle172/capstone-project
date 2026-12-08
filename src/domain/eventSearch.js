// Pure functions: events in, a new list out. Nothing here changes its input.
import { DomainError } from './errors.js';
import { mergeSort } from './sorting.js';
import { requireDate, requireWholeNumber } from './validation.js';
import { categoryOf } from './categories.js';

export function summarizeEvent(event, tiers) {
  const prices = tiers.map((tier) => tier.priceCents);
  return {
    id: event.id,
    title: event.title,
    city: event.city,
    venue: event.venue,
    startsAt: event.startsAt,
    category: categoryOf(event),
    status: event.status,
    minPriceCents: prices.length ? Math.min(...prices) : null,
    seatsLeft: tiers.reduce((total, tier) => total + tier.capacity - tier.sold, 0),
  };
}

const present = (value) => value !== undefined && value !== null && value !== '';

function upperBound(to) {
  const date = requireDate(to, 'to');
  // A date with no time means "up to the end of that day".
  if (!to.includes('T')) date.setUTCHours(23, 59, 59, 999);
  return date.getTime();
}

export function filterEvents(summaries, criteria = {}) {
  const { q, city, category, from, to, maxPriceCents, onlyAvailable } = criteria;
  const needle = present(q) ? String(q).trim().toLowerCase() : null;
  const wantedCity = present(city) ? String(city).trim().toLowerCase() : null;
  const after = present(from) ? requireDate(from, 'from').getTime() : null;
  const before = present(to) ? upperBound(to) : null;
  const maxPrice = present(maxPriceCents)
    ? requireWholeNumber(maxPriceCents, 'maxPriceCents', 0)
    : null;

  return summaries.filter((event) => {
    const starts = Date.parse(event.startsAt);
    if (needle && !`${event.title}\n${event.venue}`.toLowerCase().includes(needle)) return false;
    if (wantedCity && event.city.toLowerCase() !== wantedCity) return false;
    if (present(category) && event.category !== category) return false;
    if (after !== null && starts < after) return false;
    if (before !== null && starts > before) return false;
    if (maxPrice !== null && (event.minPriceCents === null || event.minPriceCents > maxPrice)) return false;
    if (onlyAvailable && event.seatsLeft <= 0) return false;
    return true;
  });
}

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const tieBreak = (a, b) => byText(a.title, b.title) || byText(a.id, b.id);

const COMPARATORS = {
  date: (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
  price: (a, b) => {
    if (a.minPriceCents === b.minPriceCents) return 0;
    if (a.minPriceCents === null) return 1;
    if (b.minPriceCents === null) return -1;
    return a.minPriceCents - b.minPriceCents;
  },
  availability: (a, b) => b.seatsLeft - a.seatsLeft,
};

export function sortEvents(summaries, sortBy = 'date') {
  if (!Object.hasOwn(COMPARATORS, sortBy)) {
    throw new DomainError('VALIDATION', 'sort must be date, price or availability');
  }
  const compare = COMPARATORS[sortBy];
  return mergeSort(summaries, (a, b) => compare(a, b) || tieBreak(a, b));
}

export function searchEvents(summaries, criteria = {}, sortBy = 'date') {
  return sortEvents(filterEvents(summaries, criteria), sortBy);
}
