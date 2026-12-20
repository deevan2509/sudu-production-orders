import { addDaysIso, todayIso, type CreateOrderInput } from '@sudu/shared';
import { createApp } from '../src/app';
import type { AuthConfig } from '../src/auth';
import { runMigrations } from '../src/db/migrate';
import { createNodeSqliteDatabase } from '../src/db/nodeSqlite';
import { createSqlOrderRepository } from '../src/repositories/orderRepository';
import { createOrderService } from '../src/services/orderService';

export const TEST_AUTH: AuthConfig = {
  jwtSecret: 'test-secret-0123456789abcdef0123456789',
  demoUser: { username: 'manager', password: 'correct-horse' },
  tokenTtlSeconds: 3600,
};

/** A fresh app over an empty in-memory database, plus a valid bearer token. */
export async function createTestContext() {
  const db = createNodeSqliteDatabase(':memory:');
  await runMigrations(db);
  const app = createApp({ orders: createOrderService(createSqlOrderRepository(db)), auth: TEST_AUTH });

  const loginRes = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'manager', password: 'correct-horse' }),
  });
  const { token } = (await loginRes.json()) as { token: string };

  const call = (path: string, init: { method?: string; body?: unknown; token?: string | null } = {}) => {
    const headers: Record<string, string> = {};
    const bearer = init.token === undefined ? token : init.token;
    if (bearer) headers.authorization = `Bearer ${bearer}`;
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    return app.request(path, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  };

  const createOrder = async (overrides: Partial<CreateOrderInput> = {}) => {
    const res = await call('/api/orders', { method: 'POST', body: validOrder(overrides) });
    if (res.status !== 201) throw new Error(`createOrder failed: ${res.status} ${await res.text()}`);
    return (await res.json()) as { id: number; status: string; dueDate: string };
  };

  return { app, db, token, call, createOrder };
}

export function validOrder(overrides: Partial<CreateOrderInput> = {}): CreateOrderInput {
  return {
    productName: 'Hydraulic Pump HP-200',
    quantity: 250,
    dueDate: addDaysIso(todayIso(), 10),
    ...overrides,
  };
}
