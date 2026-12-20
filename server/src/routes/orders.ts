import { Hono } from 'hono';
import { createOrderSchema, listOrdersQuerySchema, updateStatusSchema } from '@sudu/shared';
import { badRequest, parseOrThrow } from '../errors';
import { readJson } from './readJson';
import type { OrderService } from '../services/orderService';
import type { AppEnv } from '../app';

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) throw badRequest('Request validation failed', { id: 'id must be a positive integer' });
  return id;
}

/** HTTP layer only: parse, call the service, shape the response. */
export function orderRoutes(service: OrderService) {
  return new Hono<AppEnv>()
    .get('/', async (c) => {
      const query = parseOrThrow(listOrdersQuerySchema, c.req.query());
      return c.json(await service.list(query));
    })
    .post('/', async (c) => {
      const input = parseOrThrow(createOrderSchema, await readJson(c));
      const order = await service.create(input);
      c.header('Location', `/api/orders/${order.id}`);
      return c.json(order, 201);
    })
    .patch('/:id', async (c) => {
      const id = parseId(c.req.param('id'));
      const { status } = parseOrThrow(updateStatusSchema, await readJson(c));
      return c.json(await service.updateStatus(id, status));
    });
}
