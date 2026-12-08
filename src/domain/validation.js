// Input checks shared by every layer that accepts data from outside.
import { DomainError } from './errors.js';

export const MAX_TICKETS_PER_BOOKING = 10;

export function requireText(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new DomainError('VALIDATION', `${field} is required`);
  }
  return value.trim();
}

export function requireWholeNumber(value, field, min) {
  if (!Number.isSafeInteger(value) || value < min) {
    throw new DomainError('VALIDATION', `${field} must be a whole number of at least ${min}`);
  }
  return value;
}

export function requireQuantity(value) {
  if (!Number.isInteger(value) || value < 1 || value > MAX_TICKETS_PER_BOOKING) {
    throw new DomainError('VALIDATION', `quantity must be between 1 and ${MAX_TICKETS_PER_BOOKING}`);
  }
  return value;
}

// new Date('2026-02-30') silently becomes 2 March, so the calendar day is
// checked separately before the full value is parsed.
export function requireDate(value, field) {
  const text = requireText(value, field);
  const bad = new DomainError('VALIDATION', `${field} must be a real date`);
  const match = /^(\d{4})-(\d{2})-(\d{2})(T.*)?$/.exec(text);
  if (!match) throw bad;

  const [year, month, day] = [match[1], match[2], match[3]].map(Number);
  const calendar = new Date(Date.UTC(year, month - 1, day));
  if (calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day) throw bad;

  const date = new Date(text);
  if (Number.isNaN(date.getTime())) throw bad;
  return date;
}
