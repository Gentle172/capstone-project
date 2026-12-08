import { createTicketingApp } from './createTicketingApp.js';
import { createMemoryRepository } from './repositories/memory.js';
import { config } from './config.js';

createTicketingApp({ repo: createMemoryRepository() }).listen(config.port, () => {
  console.log(`Listening on http://localhost:${config.port}`);
});
