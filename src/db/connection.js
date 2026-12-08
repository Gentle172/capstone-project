import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

export function openDatabase(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  // SQLite ignores foreign keys unless each connection turns them on.
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(schema);
  // A database made before categories existed gets the column added.
  const columns = db.prepare('PRAGMA table_info(events)').all();
  if (!columns.some((column) => column.name === 'category')) {
    db.exec("ALTER TABLE events ADD COLUMN category TEXT NOT NULL DEFAULT ''");
  }
  return db;
}
