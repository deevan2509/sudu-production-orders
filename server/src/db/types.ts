export type SqlValue = string | number | null;

/**
 * The small slice of a SQL driver the repositories need. Two adapters implement
 * it: node:sqlite (local dev and tests) and Cloudflare D1 (production). Moving to
 * PostgreSQL means writing a third adapter, not touching the business logic.
 */
export interface SqlDatabase {
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  run(sql: string, params?: readonly SqlValue[]): Promise<{ changes: number }>;
  /** Runs one or more statements with no parameters (migrations, seeds). */
  exec(sql: string): Promise<void>;
}
