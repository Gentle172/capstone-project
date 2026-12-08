// A signed token: anyone can read it, nobody can change it without the secret.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { DomainError } from '../domain/errors.js';

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const signature = (data, secret) => createHmac('sha256', secret).update(data).digest('base64url');

export function signToken(payload, secret, { ttlSeconds = 8 * 3600, now = Date.now() } = {}) {
  const exp = Math.floor(now / 1000) + ttlSeconds;
  const data = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ ...payload, exp })}`;
  return `${data}.${signature(data, secret)}`;
}

export function verifyToken(token, secret, { now = Date.now() } = {}) {
  const bad = new DomainError('UNAUTHENTICATED', 'Please log in again');
  const parts = String(token ?? '').split('.');
  if (parts.length !== 3) throw bad;

  const given = Buffer.from(parts[2]);
  const expected = Buffer.from(signature(`${parts[0]}.${parts[1]}`, secret));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw bad;

  const header = JSON.parse(Buffer.from(parts[0], 'base64url'));
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url'));
  if (header.alg !== 'HS256' || !(payload.exp > now / 1000)) throw bad;
  return payload;
}
