import { DEFAULT_TOKEN_TTL_SECONDS, type AuthConfig } from './auth';

export interface RawEnv {
  JWT_SECRET?: string;
  DEMO_USERNAME?: string;
  DEMO_PASSWORD?: string;
  TOKEN_TTL_SECONDS?: string;
}

const DEV_ONLY_SECRET = 'dev-only-secret-change-me-0123456789abcdef';

/**
 * Reads auth settings from the environment. Local dev may run without
 * JWT_SECRET; production (`requireSecret`) refuses to start without one.
 */
export function loadAuthConfig(env: RawEnv, { requireSecret }: { requireSecret: boolean }): AuthConfig {
  const secret = env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    if (requireSecret) throw new Error('JWT_SECRET must be set to at least 32 characters');
  }
  return {
    jwtSecret: secret && secret.length >= 32 ? secret : DEV_ONLY_SECRET,
    demoUser: {
      username: env.DEMO_USERNAME ?? 'manager',
      password: env.DEMO_PASSWORD ?? 'sudu-demo',
    },
    tokenTtlSeconds: Number(env.TOKEN_TTL_SECONDS) || DEFAULT_TOKEN_TTL_SECONDS,
  };
}
