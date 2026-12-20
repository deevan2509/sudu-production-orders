import { describe, expect, it } from 'vitest';
import { createTestContext } from './helpers';

describe('authentication', () => {
  it('rejects order requests without a token', async () => {
    const ctx = await createTestContext();
    const res = await ctx.call('/api/orders', { token: null });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: 'unauthorized', message: 'Authentication required' } });
  });

  it('rejects a tampered token', async () => {
    const ctx = await createTestContext();
    const [header, , signature] = ctx.token.split('.');
    const forgedPayload = btoa(JSON.stringify({ sub: 'attacker', role: 'manager', exp: 9999999999 })).replace(/=+$/, '');

    const res = await ctx.call('/api/orders', { token: `${header}.${forgedPayload}.${signature}` });
    expect(res.status).toBe(401);
  });

  it('rejects wrong credentials with 401 and a generic message', async () => {
    const ctx = await createTestContext();
    const res = await ctx.app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'manager', password: 'wrong' }),
    });

    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { message: string } }).error.message).toBe('Invalid username or password');
  });

  it('accepts a valid token', async () => {
    const ctx = await createTestContext();
    expect((await ctx.call('/api/orders')).status).toBe(200);
  });
});
