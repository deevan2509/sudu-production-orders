import { addDaysIso, todayIso, type Order, type OrderPage } from '@sudu/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, validOrder } from './helpers';

type Ctx = Awaited<ReturnType<typeof createTestContext>>;
let ctx: Ctx;

beforeEach(async () => {
  ctx = await createTestContext();
});

describe('POST /api/orders', () => {
  it('creates a pending order and returns it with a priority score', async () => {
    const input = validOrder({ productName: '  Gearbox Housing GH-7  ', quantity: 1200 });
    const res = await ctx.call('/api/orders', { method: 'POST', body: input });

    expect(res.status).toBe(201);
    const order = (await res.json()) as Order;
    expect(order).toMatchObject({
      id: 1,
      productName: 'Gearbox Housing GH-7', // trimmed
      quantity: 1200,
      status: 'pending',
      dueDate: input.dueDate,
    });
    expect(order.priority.score).toBeGreaterThan(0);
    expect(res.headers.get('location')).toBe('/api/orders/1');

    // and it is persisted
    const list = (await (await ctx.call('/api/orders')).json()) as OrderPage;
    expect(list.data.map((o) => o.id)).toEqual([1]);
  });

  it.each([
    ['quantity is negative', { quantity: -5 }, 'quantity'],
    ['quantity is zero', { quantity: 0 }, 'quantity'],
    ['quantity is not a whole number', { quantity: 2.5 }, 'quantity'],
    ['quantity is a string', { quantity: '10' }, 'quantity'],
    ['product name is blank', { productName: '   ' }, 'productName'],
    ['product name is too long', { productName: 'x'.repeat(121) }, 'productName'],
    ['due date does not exist', { dueDate: '2027-02-30' }, 'dueDate'],
    ['due date is not ISO', { dueDate: '12/01/2027' }, 'dueDate'],
    ['due date is in the past', { dueDate: addDaysIso(todayIso(), -3) }, 'dueDate'],
  ])('rejects the order when %s', async (_case, overrides, field) => {
    const res = await ctx.call('/api/orders', { method: 'POST', body: { ...validOrder(), ...overrides } });

    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: { code: string; details: Record<string, string> } };
    expect(body.error.code).toBe('validation_error');
    expect(body.error.details).toHaveProperty(field);

    const list = (await (await ctx.call('/api/orders')).json()) as OrderPage;
    expect(list.data).toHaveLength(0);
  });

  it('reports every invalid field at once', async () => {
    const res = await ctx.call('/api/orders', { method: 'POST', body: {} });
    const body = (await res.json()) as { error: { details: Record<string, string> } };
    expect(Object.keys(body.error.details).sort()).toEqual(['dueDate', 'productName', 'quantity']);
  });

  it('rejects malformed JSON and wrong content type', async () => {
    const malformed = await ctx.app.request('/api/orders', {
      method: 'POST',
      headers: { authorization: `Bearer ${ctx.token}`, 'content-type': 'application/json' },
      body: '{"productName":',
    });
    expect(malformed.status).toBe(400);
    expect(((await malformed.json()) as { error: { code: string } }).error.code).toBe('invalid_json');

    const wrongType = await ctx.app.request('/api/orders', {
      method: 'POST',
      headers: { authorization: `Bearer ${ctx.token}`, 'content-type': 'text/plain' },
      body: 'hello',
    });
    expect(wrongType.status).toBe(415);
  });
});

describe('GET /api/orders', () => {
  it('lists orders by due date and pages through them with a cursor', async () => {
    const today = todayIso();
    for (const days of [5, 1, 9, 1, 3]) await ctx.createOrder({ dueDate: addDaysIso(today, days) });

    const page1 = (await (await ctx.call('/api/orders?limit=2')).json()) as OrderPage;
    expect(page1.data.map((o) => o.id)).toEqual([2, 4]); // both due in 1 day, tie broken by id
    expect(page1.nextCursor).toEqual(expect.any(String));

    const page2 = (await (await ctx.call(`/api/orders?limit=2&cursor=${page1.nextCursor}`)).json()) as OrderPage;
    expect(page2.data.map((o) => o.id)).toEqual([5, 1]);

    const page3 = (await (await ctx.call(`/api/orders?limit=2&cursor=${page2.nextCursor}`)).json()) as OrderPage;
    expect(page3.data.map((o) => o.id)).toEqual([3]);
    expect(page3.nextCursor).toBeNull();
  });

  it('filters by status', async () => {
    const a = await ctx.createOrder();
    await ctx.createOrder();
    await ctx.call(`/api/orders/${a.id}`, { method: 'PATCH', body: { status: 'in_progress' } });

    const page = (await (await ctx.call('/api/orders?status=in_progress')).json()) as OrderPage;
    expect(page.data.map((o) => o.id)).toEqual([a.id]);
  });

  it('filters by several statuses at once (open orders)', async () => {
    const a = await ctx.createOrder();
    const b = await ctx.createOrder();
    const c = await ctx.createOrder();
    await ctx.call(`/api/orders/${b.id}`, { method: 'PATCH', body: { status: 'in_progress' } });
    await ctx.call(`/api/orders/${c.id}`, { method: 'PATCH', body: { status: 'in_progress' } });
    await ctx.call(`/api/orders/${c.id}`, { method: 'PATCH', body: { status: 'completed' } });

    const page = (await (await ctx.call('/api/orders?status=pending,in_progress')).json()) as OrderPage;
    expect(page.data.map((o) => o.id)).toEqual([a.id, b.id]);
  });

  it.each([
    ['limit too large', '?limit=1000'],
    ['unknown status', '?status=shipped'],
    ['one unknown status in a list', '?status=pending,shipped'],
    ['garbage cursor', '?cursor=not-a-cursor'],
  ])('returns 400 for %s', async (_case, query) => {
    const res = await ctx.call(`/api/orders${query}`);
    expect(res.status).toBe(400);
  });
});

describe('PATCH /api/orders/:id', () => {
  it('moves an order through its lifecycle', async () => {
    const { id } = await ctx.createOrder();

    const started = await ctx.call(`/api/orders/${id}`, { method: 'PATCH', body: { status: 'in_progress' } });
    expect(started.status).toBe(200);
    expect(((await started.json()) as Order).status).toBe('in_progress');

    const paused = await ctx.call(`/api/orders/${id}`, { method: 'PATCH', body: { status: 'pending' } });
    expect(((await paused.json()) as Order).status).toBe('pending');

    await ctx.call(`/api/orders/${id}`, { method: 'PATCH', body: { status: 'in_progress' } });
    const done = await ctx.call(`/api/orders/${id}`, { method: 'PATCH', body: { status: 'completed' } });
    const completed = (await done.json()) as Order;
    expect(completed.status).toBe('completed');
    expect(completed.priority).toEqual({ score: 0, level: 'low' });
  });

  it('returns 409 for a transition the lifecycle does not allow', async () => {
    const { id } = await ctx.createOrder();
    const res = await ctx.call(`/api/orders/${id}`, { method: 'PATCH', body: { status: 'completed' } });

    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('invalid_status_transition');
  });

  it('returns 404 for an unknown order and 400 for bad input', async () => {
    expect((await ctx.call('/api/orders/999', { method: 'PATCH', body: { status: 'in_progress' } })).status).toBe(404);
    expect((await ctx.call('/api/orders/abc', { method: 'PATCH', body: { status: 'in_progress' } })).status).toBe(400);

    const { id } = await ctx.createOrder();
    expect((await ctx.call(`/api/orders/${id}`, { method: 'PATCH', body: { status: 'shipped' } })).status).toBe(400);
  });
});
