import { DatabaseSync } from 'node:sqlite';
import type { SqlDatabase, SqlValue } from './types';

/**
 * Adapter over Node's built-in SQLite (no native add-on to compile).
 * Used for local development and tests; `:memory:` gives each test a clean DB.
 */
export function createNodeSqliteDatabase(filename = ':memory:'): SqlDatabase {
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys = ON;');
  if (filename !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');

  const args = (params: readonly SqlValue[]) => params as SqlValue[];

  return {
    async all<T>(sql: string, params: readonly SqlValue[] = []) {
      return db.prepare(sql).all(...args(params)) as T[];
    },
    async first<T>(sql: string, params: readonly SqlValue[] = []) {
      return (db.prepare(sql).get(...args(params)) as T | undefined) ?? null;
    },
    async run(sql: string, params: readonly SqlValue[] = []) {
      const result = db.prepare(sql).run(...args(params));
      return { changes: Number(result.changes) };
    },
    async exec(sql: string) {
      db.exec(sql);
    },
  };
}
