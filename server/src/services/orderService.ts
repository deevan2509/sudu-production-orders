import {
  canTransition,
  STATUS_LABELS,
  todayIso,
  type CreateOrderInput,
  type ListOrdersQuery,
  type Order,
  type OrderPage,
  type OrderStatus,
} from '@sudu/shared';
import { decodeCursor, encodeCursor } from '../domain/cursor';
import { computePriority } from '../domain/priority';
import { conflict, notFound } from '../errors';
import type { OrderRecord, OrderRepository } from '../repositories/orderRepository';

export interface OrderService {
  list(query: ListOrdersQuery): Promise<OrderPage>;
  create(input: CreateOrderInput): Promise<Order>;
  updateStatus(id: number, status: OrderStatus): Promise<Order>;
}

/**
 * Business rules for production orders. Knows nothing about HTTP or SQL, so
 * the same service could sit behind a queue consumer or a gRPC handler.
 */
export function createOrderService(repo: OrderRepository, clock: () => Date = () => new Date()): OrderService {
  const toOrder = (record: OrderRecord): Order => ({
    ...record,
    priority: computePriority(record, todayIso(clock())),
  });

  return {
    async list({ status, limit, cursor }) {
      // Fetch one extra row to know whether another page exists.
      const rows = await repo.list({
        statuses: status,
        limit: limit + 1,
        after: cursor ? decodeCursor(cursor) : undefined,
      });
      const page = rows.slice(0, limit);
      const last = page.at(-1);
      return {
        data: page.map(toOrder),
        nextCursor: rows.length > limit && last ? encodeCursor(last) : null,
      };
    },

    async create(input) {
      return toOrder(await repo.create(input));
    },

    async updateStatus(id, status) {
      const current = await repo.findById(id);
      if (!current) throw notFound(`Order ${id} not found`);
      if (current.status === status) return toOrder(current);

      if (!canTransition(current.status, status)) {
        throw conflict(
          'invalid_status_transition',
          `Cannot move an order from ${STATUS_LABELS[current.status]} to ${STATUS_LABELS[status]}`,
        );
      }
      const updated = await repo.updateStatus(id, current.status, status);
      if (!updated) {
        throw conflict('concurrent_update', 'The order was changed by someone else. Refresh and try again.');
      }
      return toOrder(updated);
    },
  };
}
