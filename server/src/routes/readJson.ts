import type { Context } from 'hono';
import { AppError } from '../errors';

export async function readJson(c: Context): Promise<unknown> {
  if (!c.req.header('content-type')?.includes('application/json')) {
    throw new AppError(415, 'unsupported_media_type', 'Content-Type must be application/json');
  }
  try {
    return await c.req.json();
  } catch {
    throw new AppError(400, 'invalid_json', 'Request body is not valid JSON');
  }
}
