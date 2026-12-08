import { DomainError } from '../domain/errors.js';
import { newId } from '../domain/ids.js';
import { requireText } from '../domain/validation.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { signToken, verifyToken } from '../lib/token.js';

const ROLES = ['attendee', 'organizer', 'staff'];

export function createAuthService(repo, secret) {
  // Checked when the email is unknown, so both failures take as long.
  const decoy = hashPassword('not-a-real-password');

  const publicUser = ({ id, email, role }) => ({ id, email, role });
  const session = (user) => ({ user: publicUser(user), token: signToken({ sub: user.id }, secret) });
  const normalise = (email) => requireText(email, 'Email').toLowerCase();

  return {
    async signup({ email, password, role = 'attendee' }) {
      const address = normalise(email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
        throw new DomainError('VALIDATION', 'Enter a valid email address');
      }
      if (typeof password !== 'string' || password.length < 8 || password.length > 200) {
        throw new DomainError('VALIDATION', 'Password must be at least 8 characters');
      }
      if (!ROLES.includes(role)) throw new DomainError('VALIDATION', 'Unknown role');

      const user = { id: newId(), email: address, role, passwordHash: await hashPassword(password) };
      if (!(await repo.insertUser(user))) {
        throw new DomainError('EMAIL_TAKEN', 'That email is already registered');
      }
      return session(user);
    },

    async login({ email, password }) {
      const user = await repo.getUserByEmail(normalise(email));
      const matches = await verifyPassword(String(password ?? ''), user?.passwordHash ?? (await decoy));
      if (!user || !matches) {
        throw new DomainError('INVALID_CREDENTIALS', 'Wrong email or password');
      }
      return session(user);
    },

    // The role is read from the database, never trusted from the browser.
    async userFor(token) {
      const user = await repo.getUserById(verifyToken(token, secret).sub);
      if (!user) throw new DomainError('UNAUTHENTICATED', 'Please log in again');
      return publicUser(user);
    },
  };
}
