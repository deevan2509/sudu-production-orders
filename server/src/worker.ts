import { createApp } from './app';
import { loadAuthConfig, type RawEnv } from './config';
import { createD1Database, type D1Database } from './db/d1';
import { createSqlOrderRepository } from './repositories/orderRepository';
import { createOrderService } from './services/orderService';

// Cloudflare Workers entry point. Static assets (the built dashboard) are served
// by Cloudflare before this runs. Only /api/* reaches the Worker (see wrangler.jsonc).
export interface Env extends RawEnv {
  DB: D1Database;
}

let app: ReturnType<typeof createApp> | undefined;

export default {
  fetch(request: Request, env: Env, ctx: unknown) {
    // Bindings are fixed for the life of an isolate, so build the app once.
    app ??= createApp({
      orders: createOrderService(createSqlOrderRepository(createD1Database(env.DB))),
      auth: loadAuthConfig(env, { requireSecret: true }),
    });
    return app.fetch(request, env, ctx as never);
  },
};
