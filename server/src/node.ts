import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { serve } from '@hono/node-server';
import { todayIso } from '@sudu/shared';
import { createApp } from './app';
import { loadAuthConfig } from './config';
import { runMigrations } from './db/migrate';
import { createNodeSqliteDatabase } from './db/nodeSqlite';
import { seedIfEmpty } from './db/seed';
import { createSqlOrderRepository } from './repositories/orderRepository';
import { createOrderService } from './services/orderService';

// Local development entry point: Node + a SQLite file.
const dbFile = process.env.DB_FILE ?? 'data/orders.db';
mkdirSync(dirname(dbFile), { recursive: true });

const db = createNodeSqliteDatabase(dbFile);
const migrated = await runMigrations(db);
if (migrated.length) console.log(`Applied migrations: ${migrated.join(', ')}`);
const seeded = await seedIfEmpty(db, todayIso());
if (seeded) console.log(`Seeded ${seeded} demo orders`);

const auth = loadAuthConfig(process.env, { requireSecret: process.env.NODE_ENV === 'production' });
const app = createApp({
  orders: createOrderService(createSqlOrderRepository(db)),
  auth,
  corsOrigin: process.env.CORS_ORIGIN,
});

const port = Number(process.env.PORT) || 8787;
serve({ fetch: app.fetch, port }, () => {
  console.log(`API listening on http://localhost:${port} (login: ${auth.demoUser.username})`);
});
