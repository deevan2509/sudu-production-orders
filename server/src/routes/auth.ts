import { Hono } from 'hono';
import { loginSchema } from '@sudu/shared';
import { login, type AuthConfig } from '../auth';
import { parseOrThrow } from '../errors';
import { readJson } from './readJson';
import type { AppEnv } from '../app';

export function authRoutes(config: AuthConfig) {
  return new Hono<AppEnv>().post('/login', async (c) => {
    const input = parseOrThrow(loginSchema, await readJson(c));
    return c.json(await login(config, input));
  });
}
