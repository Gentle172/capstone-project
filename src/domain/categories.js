// Event categories. An organizer may pick one; otherwise the name decides.
import { DomainError } from './errors.js';

export const CATEGORIES = Object.freeze([
  'Tech', 'Music', 'Business', 'Arts & design', 'Food & drink', 'Sports', 'Community',
]);

// First match wins, so the more specific words come first.
const KEYWORDS = [
  ['Tech', /\b(tech|developer|dev|code|coding|hackathon|data|ai|software|cloud|web3?)\b/i],
  ['Music', /\b(music|jazz|concert|dj|band|afrobeats?|choir|gig|rave)\b/i],
  ['Arts & design', /\b(art|arts|design|gallery|film|theatre|fashion|poetry|photo\w*|exhibition)\b/i],
  ['Business', /\b(business|founders?|startup|invest\w*|marketing|career|leadership|summit|conference)\b/i],
  ['Food & drink', /\b(food|dinner|brunch|breakfast|lunch|wine|coffee|tasting|chef)\b/i],
  ['Sports', /\b(sports?|run|marathon|football|basketball|yoga|fitness|chess|race)\b/i],
  // "Festival" alone usually means music, but "Food Festival" must not.
  ['Music', /\bfestival\b/i],
];

export function inferCategory(title) {
  return KEYWORDS.find(([, words]) => words.test(String(title)))?.[0] ?? 'Community';
}

// An event saved before categories existed has none, so work one out.
export const categoryOf = (event) => event.category || inferCategory(event.title);

export function requireCategory(value) {
  const text = String(value ?? '').trim();
  if (text && !CATEGORIES.includes(text)) {
    throw new DomainError('VALIDATION', `Category must be one of: ${CATEGORIES.join(', ')}`);
  }
  return text;
}
