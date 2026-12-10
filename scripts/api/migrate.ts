/**
 * Wendet db/migrations/*.sql in Reihenfolge an (je Datei eine Transaktion, Buchführung in
 * schema_migrations). Aufruf: DATABASE_URL=… node --import ./scripts/einvoice/register.mjs scripts/api/migrate.ts
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL fehlt');
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query('create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())');
  const done = new Set((await client.query<{ version: string }>('select version from schema_migrations')).rows.map((r) => r.version));
  const dir = join(process.cwd(), 'db/migrations');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) {
      console.log(`bereits angewendet: ${file}`);
      continue;
    }
    await client.query('begin');
    try {
      await client.query(readFileSync(join(dir, file), 'utf8'));
      await client.query('insert into schema_migrations (version) values ($1)', [file]);
      await client.query('commit');
      console.log(`angewendet: ${file}`);
    } catch (e) {
      await client.query('rollback');
      throw e;
    }
  }
} finally {
  await client.end();
}
