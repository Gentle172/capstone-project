import { fileURLToPath } from 'node:url';

// Secrets live in .env, which Git ignores. Real environment variables win.
try {
  process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

// Vercel's code folder is read-only. Only /tmp can be written, and it is wiped
// whenever Vercel replaces the instance, so a deploy there is a demo.
const onVercel = Boolean(process.env.VERCEL);
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const config = {
  demo: onVercel,
  port: Number(process.env.PORT) || 3000,
  databasePath:
    process.env.DATABASE_PATH ||
    (onVercel ? '/tmp/ticketing.db' : fileURLToPath(new URL('../data/ticketing.db', import.meta.url))),
  authSecret: process.env.AUTH_SECRET,
  ticketSecret: process.env.TICKET_SECRET,
  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY,
  appUrl:
    process.env.APP_URL ||
    (vercelUrl ? `https://${vercelUrl}` : `http://localhost:${Number(process.env.PORT) || 3000}`),
};
