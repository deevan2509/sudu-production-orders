import { addDaysIso, type OrderStatus } from '@sudu/shared';
import type { SqlDatabase } from './types';

export interface SeedOrder {
  productName: string;
  quantity: number;
  status: OrderStatus;
  dueDate: string;
}

const PRODUCTS = [
  'Hydraulic Pump HP-200',
  'Steel Mounting Bracket SB-14',
  'Gearbox Housing GH-7',
  'Conveyor Roller CR-50',
  'Aluminium Heat Sink AH-3',
  'PCB Control Board CB-12',
  'Injection Moulded Cap IM-22',
  'Stainless Valve Body SV-9',
  'Drive Shaft DS-40',
  'Bearing Assembly BA-6',
  'Motor Coupling MC-18',
  'Sheet Metal Panel SP-31',
] as const;

const STATUS_CYCLE: readonly OrderStatus[] = ['pending', 'in_progress', 'pending', 'completed', 'in_progress'];

/**
 * Deterministic demo data: a spread of products, quantities, statuses and due
 * dates around `today`, including a few overdue orders so priority is visible.
 */
export function buildSeedOrders(today: string, count = 60): SeedOrder[] {
  return Array.from({ length: count }, (_, i) => {
    const status = STATUS_CYCLE[i % STATUS_CYCLE.length]!;
    // Completed orders sit in the past; open ones from 3 days overdue to ~6 weeks out.
    const offset = status === 'completed' ? -((i % 20) + 1) : ((i * 7) % 48) - 3;
    return {
      productName: PRODUCTS[i % PRODUCTS.length]!,
      quantity: [25, 120, 480, 1500, 60, 3000, 250, 8000, 10, 750][i % 10]!,
      status,
      dueDate: addDaysIso(today, offset),
    };
  });
}

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

/** One INSERT statement per order, for `wrangler d1 execute --file`. */
export function seedSql(orders: readonly SeedOrder[]): string {
  return orders
    .map(
      (o) =>
        `INSERT INTO orders (product_name, quantity, status, due_date) VALUES (${quote(o.productName)}, ${o.quantity}, ${quote(o.status)}, ${quote(o.dueDate)});`,
    )
    .join('\n');
}

export async function seedIfEmpty(db: SqlDatabase, today: string): Promise<number> {
  const row = await db.first<{ count: number }>('SELECT COUNT(*) AS count FROM orders');
  if (row && row.count > 0) return 0;
  const orders = buildSeedOrders(today);
  await db.exec(`BEGIN;\n${seedSql(orders)}\nCOMMIT;`);
  return orders.length;
}
