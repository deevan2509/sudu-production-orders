import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { issuesToFieldErrors } from '@sudu/shared';
import type { z } from 'zod';

/** An expected failure that maps to a specific HTTP response. */
export class AppError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: string,
    message: string,
    readonly details?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (message: string, details?: Record<string, string>) =>
  new AppError(400, 'validation_error', message, details);

export const unauthorized = (message = 'Authentication required') =>
  new AppError(401, 'unauthorized', message);

export const notFound = (message: string) => new AppError(404, 'not_found', message);

export const conflict = (code: string, message: string) => new AppError(409, code, message);

/** Parses `input` with `schema`, or throws a 400 listing every invalid field. */
export function parseOrThrow<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw badRequest('Request validation failed', issuesToFieldErrors(result.error));
  }
  return result.data;
}
