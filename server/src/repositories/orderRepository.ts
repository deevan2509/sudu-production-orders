import type { OrderStatus } from '@sudu/shared';
import type { SqlDatabase, SqlValue } from '../db/types';
import type { OrderCursor } from '../domain/cursor';

/** An order as stored, before derived fields (priority) are added. */
export interface OrderRecord {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface NewOrder {
  productName: string;
  quantity: number;
  dueDate: string;
}

export interface ListOrdersParams {
  statuses?: readonly OrderStatus[];
  limit: number;
  after?: OrderCursor;
}

export interface OrderRepository {
  /** Orders by (dueDate, id) ascending, starting after `after`. */
  list(params: ListOrdersParams): Promise<OrderRecord[]>;
  findById(id: number): Promise<OrderRecord | null>;
  create(order: NewOrder): Promise<OrderRecord>;
  /**
   * Compare-and-set: only updates if the order is still in `from`. Returns null
   * when another request changed it first, so a stale view can't break the lifecycle.
   */
  updateStatus(id: number, from: OrderStatus, to: OrderStatus): Promise<OrderRecord | null>;
}

const COLUMNS = `id, product_name AS productName, quantity, status, due_date AS dueDate,
  created_at AS createdAt, updated_at AS updatedAt`;

export function createSqlOrderRepository(db: SqlDatabase): OrderRepository {
  return {
    async list({ statuses, limit, after }) {
      const where: string[] = [];
      const params: SqlValue[] = [];
      if (statuses?.length) {
        where.push(`status IN (${statuses.map(() => '?').join(', ')})`);
        params.push(...statuses);
      }
      if (after) {
        // Keyset pagination: cost stays the same on page 1 and page 1,000.
        where.push('(due_date > ? OR (due_date = ? AND id > ?))');
        params.push(after.dueDate, after.dueDate, after.id);
      }
      params.push(limit);
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      return db.all<OrderRecord>(
        `SELECT ${COLUMNS} FROM orders ${whereSql} ORDER BY due_date ASC, id ASC LIMIT ?`,
        params,
      );
    },

    async findById(id) {
      return db.first<OrderRecord>(`SELECT ${COLUMNS} FROM orders WHERE id = ?`, [id]);
    },

    async create({ productName, quantity, dueDate }) {
      const row = await db.first<OrderRecord>(
        `INSERT INTO orders (product_name, quantity, due_date) VALUES (?, ?, ?) RETURNING ${COLUMNS}`,
        [productName, quantity, dueDate],
      );
      if (!row) throw new Error('Insert returned no row');
      return row;
    },

    async updateStatus(id, from, to) {
      return db.first<OrderRecord>(
        `UPDATE orders
            SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE id = ? AND status = ?
          RETURNING ${COLUMNS}`,
        [to, id, from],
      );
    },
  };
}
