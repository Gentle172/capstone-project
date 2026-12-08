import { DomainError } from '../domain/errors.js';

export function createGuards(auth) {
  async function requireUser(req) {
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new DomainError('UNAUTHENTICATED', 'Please log in');
    }
    return auth.userFor(token);
  }

  async function requireRole(req, ...roles) {
    const user = await requireUser(req);
    if (!roles.includes(user.role)) {
      throw new DomainError('FORBIDDEN', `Only ${roles.join(' or ')} accounts can do this`);
    }
    return user;
  }

  return { requireUser, requireRole };
}
