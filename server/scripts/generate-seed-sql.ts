import { mkdir, writeFile } from 'node:fs/promises';
import { todayIso } from '@sudu/shared';
import { buildSeedOrders, seedSql } from '../src/db/seed';

// Writes seed/seed.sql for `wrangler d1 execute --remote --file seed/seed.sql`.
const outDir = new URL('../seed/', import.meta.url);
await mkdir(outDir, { recursive: true });
const orders = buildSeedOrders(todayIso());
await writeFile(new URL('seed.sql', outDir), `${seedSql(orders)}\n`, 'utf8');
console.log(`Wrote ${orders.length} orders to seed/seed.sql`);
