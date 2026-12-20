import type { SqlDatabase, SqlValue } from './types';

/**
 * Structural subset of Cloudflare's D1Database. Declared here instead of pulling
 * in @cloudflare/workers-types, whose globals clash with @types/node.
 */
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = unknown>(): Promise<{ results: T[] }>;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<{ meta: { changes?: number } }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  exec(query: string): Promise<unknown>;
}

export function createD1Database(d1: D1Database): SqlDatabase {
  const statement = (sql: string, params: readonly SqlValue[]) => d1.prepare(sql).bind(...params);

  return {
    async all<T>(sql: string, params: readonly SqlValue[] = []) {
      const { results } = await statement(sql, params).all<T>();
      return results;
    },
    async first<T>(sql: string, params: readonly SqlValue[] = []) {
      return (await statement(sql, params).first<T>()) ?? null;
    },
    async run(sql: string, params: readonly SqlValue[] = []) {
      const { meta } = await statement(sql, params).run();
      return { changes: meta.changes ?? 0 };
    },
    async exec(sql: string) {
      await d1.exec(sql);
    },
  };
}
