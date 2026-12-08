import { fileURLToPath } from 'node:url';

// Secrets live in .env, which Git ignores. Real environment variables win.
try {
  process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  databasePath:
    process.env.DATABASE_PATH || fileURLToPath(new URL('../data/ticketing.db', import.meta.url)),
  authSecret: process.env.AUTH_SECRET,
  ticketSecret: process.env.TICKET_SECRET,
  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY,
  appUrl: process.env.APP_URL || `http://localhost:${Number(process.env.PORT) || 3000}`,
};
