import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SqlDatabase } from './types';

export const MIGRATIONS_DIR = fileURLToPath(new URL('../../migrations', import.meta.url));

/**
 * Minimal migration runner for local SQLite. Applies each `migrations/*.sql`
 * file once, in name order, and records it, the same way `wrangler d1
 * migrations apply` does on Cloudflare.
 */
export async function runMigrations(db: SqlDatabase, dir = MIGRATIONS_DIR): Promise<string[]> {
  await db.exec(
    `CREATE TABLE IF NOT EXISTS _migrations (
       name TEXT PRIMARY KEY,
       applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
     )`,
  );
  const applied = new Set(
    (await db.all<{ name: string }>('SELECT name FROM _migrations')).map((row) => row.name),
  );
  const files = (await readdir(dir)).filter((file) => file.endsWith('.sql')).sort();
  const newlyApplied: string[] = [];

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(join(dir, file), 'utf8');
    await db.exec(`BEGIN;\n${sql}\nCOMMIT;`);
    await db.run('INSERT INTO _migrations (name) VALUES (?)', [file]);
    newlyApplied.push(file);
  }
  return newlyApplied;
}
