import { sign, verify } from 'hono/jwt';
import type { AuthUser, LoginInput, LoginResponse } from '@sudu/shared';
import { unauthorized } from './errors';

export interface AuthConfig {
  jwtSecret: string;
  /** Single seeded manager account. A real deployment uses the company IdP (SSO). */
  demoUser: { username: string; password: string };
  tokenTtlSeconds: number;
}

export const DEFAULT_TOKEN_TTL_SECONDS = 8 * 60 * 60; // one shift

const encoder = new TextEncoder();

/** Compares in time independent of where the strings differ. */
function timingSafeEqual(a: string, b: string): boolean {
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
}

export async function login(config: AuthConfig, input: LoginInput, now = Date.now()): Promise<LoginResponse> {
  const userOk = timingSafeEqual(input.username, config.demoUser.username);
  const passOk = timingSafeEqual(input.password, config.demoUser.password);
  if (!(userOk && passOk)) throw unauthorized('Invalid username or password');

  const user: AuthUser = { username: config.demoUser.username, role: 'manager' };
  const exp = Math.floor(now / 1000) + config.tokenTtlSeconds;
  const token = await sign({ sub: user.username, role: user.role, exp }, config.jwtSecret, 'HS256');
  return { token, expiresAt: new Date(exp * 1000).toISOString(), user };
}

/** Returns the user in a valid bearer token, or throws 401. */
export async function authenticate(config: AuthConfig, authorization: string | undefined): Promise<AuthUser> {
  const match = authorization?.match(/^Bearer\s+(\S+)$/i);
  if (!match?.[1]) throw unauthorized();
  try {
    const payload = await verify(match[1], config.jwtSecret, 'HS256');
    if (typeof payload.sub !== 'string' || payload.role !== 'manager') throw new Error('bad claims');
    return { username: payload.sub, role: 'manager' };
  } catch {
    throw unauthorized('Invalid or expired token');
  }
}
