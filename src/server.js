import { createTicketingApp } from './createTicketingApp.js';
import { openDatabase } from './db/connection.js';
import { createSqliteRepository } from './repositories/sqlite.js';
import { config } from './config.js';
import { createPaystackGateway } from './lib/paystackGateway.js';

const repo = createSqliteRepository(openDatabase(config.databasePath));

const server = createTicketingApp({
  repo,
  authSecret: config.authSecret,
  ticketSecret: config.ticketSecret,
  paystack: config.paystackSecretKey
    ? createPaystackGateway({ secretKey: config.paystackSecretKey, appUrl: config.appUrl })
    : null,
});

server.listen(config.port, () => {
  console.log(`Listening on http://localhost:${config.port}`);
});

// Release expired holds and pass on expired offers.
setInterval(() => server.runMaintenance().catch(console.error), 15_000);
