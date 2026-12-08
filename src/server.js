import { createTicketingApp } from './createTicketingApp.js';
import { openDatabase } from './db/connection.js';
import { createSqliteRepository } from './repositories/sqlite.js';
import { config } from './config.js';

const repo = createSqliteRepository(openDatabase(config.databasePath));

createTicketingApp({ repo, authSecret: config.authSecret }).listen(config.port, () => {
  console.log(`Listening on http://localhost:${config.port}`);
});
