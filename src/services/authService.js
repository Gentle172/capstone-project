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
  const checkPassword = (password) => {
    if (typeof password !== 'string' || password.length < 8 || password.length > 200) {
      throw new DomainError('VALIDATION', 'Password must be at least 8 characters');
    }
  };
  // A reset link is signed with the current password hash mixed in, so it stops
  // working once used, and it can never pass as a login token.
  const resetKey = (user) => `${secret}:reset:${user.passwordHash}`;

  return {
    async signup({ email, password, role = 'attendee' }) {
      const address = normalise(email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
        throw new DomainError('VALIDATION', 'Enter a valid email address');
      }
      checkPassword(password);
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

    // Returns null for an unknown email. The caller must answer the same either way.
    async requestReset({ email }) {
      const user = await repo.getUserByEmail(normalise(email));
      if (!user) return null;
      return { email: user.email, token: signToken({ sub: user.id }, resetKey(user), { ttlSeconds: 15 * 60 }) };
    },

    async resetPassword({ token, password }) {
      checkPassword(password);
      let user;
      try {
        // Read who it claims to be, then verify with that person's key.
        const { sub } = JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url'));
        user = await repo.getUserById(sub);
        verifyToken(token, resetKey(user));
      } catch {
        throw new DomainError('INVALID', 'This reset link is invalid or has expired');
      }
      await repo.setPassword(user.id, await hashPassword(password));
    },

    // The role is read from the database, never trusted from the browser.
    async userFor(token) {
      const user = await repo.getUserById(verifyToken(token, secret).sub);
      if (!user) throw new DomainError('UNAUTHENTICATED', 'Please log in again');
      return publicUser(user);
    },
  };
}
