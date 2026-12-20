import type { ApiErrorBody } from '@sudu/shared';

/** A failed API call, carrying the server's error code and field errors. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface HttpHooks {
  getToken: () => string | null;
  onUnauthorized: () => void;
}

let hooks: HttpHooks = { getToken: () => null, onUnauthorized: () => {} };

/** Wired once by the auth store, so the HTTP layer doesn't import any store. */
export function configureHttp(next: HttpHooks): void {
  hooks = next;
}

export async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' };
  const token = hooks.getToken();
  if (token) headers.authorization = `Bearer ${token}`;
  if (init.body !== undefined) headers['content-type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, 'network_error', 'Cannot reach the server. Check your connection and try again.');
  }

  if (response.ok) return (await response.json()) as T;

  const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
  if (response.status === 401 && token) hooks.onUnauthorized();
  throw new ApiError(
    response.status,
    body?.error.code ?? 'http_error',
    body?.error.message ?? `Request failed (${response.status})`,
    body?.error.details,
  );
}
