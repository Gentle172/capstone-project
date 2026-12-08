import { fileURLToPath } from 'node:url';

export const config = {
  port: Number(process.env.PORT) || 3000,
  databasePath:
    process.env.DATABASE_PATH || fileURLToPath(new URL('../data/ticketing.db', import.meta.url)),
};
