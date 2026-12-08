// What a ticket QR code holds: the booking reference and when it was issued,
// signed so it cannot be edited or invented. No name or email.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { DomainError } from '../domain/errors.js';

const sign = (body, secret) => createHmac('sha256', secret).update(body).digest('base64url');

export function signTicket(reference, secret, now = new Date()) {
  const body = Buffer.from(JSON.stringify({ ref: reference, iat: Math.floor(now.getTime() / 1000) })).toString('base64url');
  return `${body}.${sign(body, secret)}`;
}

export function verifyTicket(code, secret) {
  const invalid = new DomainError('INVALID', 'This is not a valid ticket');
  const [body, signature, extra] = String(code ?? '').trim().split('.');
  if (!body || !signature || extra !== undefined) throw invalid;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(body, secret));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw invalid;
  return JSON.parse(Buffer.from(body, 'base64url'));
}
