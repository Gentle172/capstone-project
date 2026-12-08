import { createTicketingApp } from './createTicketingApp.js';
import { openDatabase } from './db/connection.js';
import { createSqliteRepository } from './repositories/sqlite.js';
import { config } from './config.js';
import { createPaystackGateway } from './lib/paystackGateway.js';
import { addSampleEvents } from './db/sampleEvents.js';

const repo = createSqliteRepository(openDatabase(config.databasePath));
// A demo instance starts with an empty database, so give it something to show.
if (config.demo) await addSampleEvents(repo);

const server = createTicketingApp({
  repo,
  authSecret: config.authSecret,
  ticketSecret: config.ticketSecret,
  appUrl: config.appUrl,
  paystack: config.paystackSecretKey
    ? createPaystackGateway({ secretKey: config.paystackSecretKey, appUrl: config.appUrl })
    : null,
});

server.listen(config.port, () => {
  console.log(`Listening on http://localhost:${config.port}`);
});

// Release expired holds and pass on expired offers.
setInterval(() => server.runMaintenance().catch(console.error), 15_000);
