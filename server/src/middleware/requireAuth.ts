import { createMiddleware } from 'hono/factory';
import { authenticate, type AuthConfig } from '../auth';
import type { AppEnv } from '../app';

export const requireAuth = (config: AuthConfig) =>
  createMiddleware<AppEnv>(async (c, next) => {
    c.set('user', await authenticate(config, c.req.header('authorization')));
    await next();
  });
