// Run with: npm run seed   (adds any sample events that are not there yet)
import { openDatabase } from '../src/db/connection.js';
import { createSqliteRepository } from '../src/repositories/sqlite.js';
import { addSampleEvents } from '../src/db/sampleEvents.js';
import { config } from '../src/config.js';

const added = await addSampleEvents(createSqliteRepository(openDatabase(config.databasePath)));
console.log(`Added ${added} events to ${config.databasePath}`);
