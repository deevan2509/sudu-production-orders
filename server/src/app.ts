import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import type { ApiErrorBody, AuthUser } from '@sudu/shared';
import type { AuthConfig } from './auth';
import { AppError } from './errors';
import { requireAuth } from './middleware/requireAuth';
import { authRoutes } from './routes/auth';
import { orderRoutes } from './routes/orders';
import type { OrderService } from './services/orderService';

export type AppEnv = { Variables: { user: AuthUser } };

export interface AppDeps {
  orders: OrderService;
  auth: AuthConfig;
  /** Only needed when the dashboard is served from another origin. */
  corsOrigin?: string;
}

const errorBody = (code: string, message: string, details?: Record<string, string>): ApiErrorBody => ({
  error: details ? { code, message, details } : { code, message },
});

/**
 * Builds the HTTP app from its dependencies. The runtime entry points
 * (src/node.ts, src/worker.ts) only decide which database and config to inject.
 */
export function createApp({ orders, auth, corsOrigin }: AppDeps) {
  const app = new Hono<AppEnv>();

  app.use('/api/*', secureHeaders());
  if (corsOrigin) app.use('/api/*', cors({ origin: corsOrigin, allowMethods: ['GET', 'POST', 'PATCH'] }));
  app.use(
    '/api/*',
    bodyLimit({
      maxSize: 16 * 1024,
      onError: (c) => c.json(errorBody('payload_too_large', 'Request body is too large'), 413),
    }),
  );

  app.get('/api/health', (c) => c.json({ status: 'ok' }));
  app.route('/api/auth', authRoutes(auth));

  app.use('/api/orders', requireAuth(auth));
  app.use('/api/orders/*', requireAuth(auth));
  app.route('/api/orders', orderRoutes(orders));

  app.notFound((c) => c.json(errorBody('not_found', `No route for ${c.req.method} ${c.req.path}`), 404));

  app.onError((err, c) => {
    if (err instanceof AppError) {
      return c.json(errorBody(err.code, err.message, err.details), err.status);
    }
    if (err instanceof HTTPException) {
      return c.json(errorBody('http_error', err.message), err.status);
    }
    // Unexpected: log the detail, never leak it to the client.
    console.error('Unhandled error', err);
    return c.json(errorBody('internal_error', 'Something went wrong'), 500);
  });

  return app;
}
