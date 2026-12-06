// Runs the migration files (the SQL that builds the tables) in order, each file only once
import fs from 'node:fs';
import { pool, query, transaction } from './pool.js';

const folder = new URL('./migrations/', import.meta.url);
// The "migrations" table remembers which files already ran
await query('CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)');

for (const file of fs.readdirSync(folder).sort()) {
  const done = await query('SELECT 1 FROM migrations WHERE name = $1', [file]);
  if (done.length) continue; // Already ran before: skip it
  const sql = fs.readFileSync(new URL(file, folder), 'utf8');
  // Run the file and remember it, all in one transaction
  await transaction(async (run) => {
    await run(sql);
    await run('INSERT INTO migrations (name) VALUES ($1)', [file]);
  });
  console.log('Applied', file);
}
await pool.end();
