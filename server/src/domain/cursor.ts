import { isValidIsoDate } from '@sudu/shared';
import { badRequest } from '../errors';

/** Position of the last row on a page, in the list's sort order (due_date, id). */
export interface OrderCursor {
  dueDate: string;
  id: number;
}

/**
 * Cursors are opaque base64url strings so clients cannot depend on their shape
 * and the sort key can change later without breaking anyone.
 */
export function encodeCursor(cursor: OrderCursor): string {
  return btoa(JSON.stringify([cursor.dueDate, cursor.id]))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

export function decodeCursor(raw: string): OrderCursor {
  try {
    const json = atob(raw.replaceAll('-', '+').replaceAll('_', '/'));
    const value: unknown = JSON.parse(json);
    if (
      Array.isArray(value) &&
      value.length === 2 &&
      typeof value[0] === 'string' &&
      isValidIsoDate(value[0]) &&
      Number.isSafeInteger(value[1]) &&
      value[1] > 0
    ) {
      return { dueDate: value[0], id: value[1] };
    }
  } catch {
    // fall through to the 400 below
  }
  throw badRequest('Request validation failed', { cursor: 'cursor is invalid' });
}
