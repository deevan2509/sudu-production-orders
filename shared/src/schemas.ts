import { z } from 'zod';
import { addDaysIso, isValidIsoDate, todayIso } from './dates';
import { ORDER_STATUSES } from './status';

export const PRODUCT_NAME_MAX = 120;
export const MAX_QUANTITY = 1_000_000;
export const PAGE_SIZE_DEFAULT = 20;
export const PAGE_SIZE_MAX = 100;

/**
 * Earliest due date accepted. One day of slack in UTC so a manager east or west
 * of UTC can always pick their own local "today".
 */
export function earliestDueDate(now: Date = new Date()): string {
  return addDaysIso(todayIso(now), -1);
}

export const createOrderSchema = z.object({
  productName: z
    .string({ error: 'Product name is required' })
    .trim()
    .min(1, 'Product name is required')
    .max(PRODUCT_NAME_MAX, `Product name must be at most ${PRODUCT_NAME_MAX} characters`),
  quantity: z
    .number({
      error: (issue) =>
        issue.input === undefined || issue.input === '' || issue.input === null
          ? 'Quantity is required'
          : 'Quantity must be a number',
    })
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than 0')
    .max(MAX_QUANTITY, `Quantity must be at most ${MAX_QUANTITY.toLocaleString('en-US')}`),
  dueDate: z.string({ error: 'Due date is required' }).superRefine((value, ctx) => {
    if (value === '') {
      ctx.addIssue({ code: 'custom', message: 'Due date is required' });
    } else if (!isValidIsoDate(value)) {
      ctx.addIssue({ code: 'custom', message: 'Due date must be a valid date (YYYY-MM-DD)' });
    } else if (value < earliestDueDate()) {
      ctx.addIssue({ code: 'custom', message: 'Due date cannot be in the past' });
    }
  }),
});

export const updateStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, {
    error: `Status must be one of: ${ORDER_STATUSES.join(', ')}`,
  }),
});

const statusListMessage = `status must be a comma-separated list of: ${ORDER_STATUSES.join(', ')}`;

export const listOrdersQuerySchema = z.object({
  /** `?status=pending` or `?status=pending,in_progress`. Omitted = every status. */
  status: z
    .string()
    .transform((raw) => [...new Set(raw.split(',').map((s) => s.trim()))])
    .pipe(z.array(z.enum(ORDER_STATUSES, { error: statusListMessage })).min(1, statusListMessage))
    .optional(),
  limit: z.coerce
    .number({ error: 'limit must be a number' })
    .int('limit must be a whole number')
    .min(1, 'limit must be at least 1')
    .max(PAGE_SIZE_MAX, `limit must be at most ${PAGE_SIZE_MAX}`)
    .default(PAGE_SIZE_DEFAULT),
  cursor: z.string().max(200).optional(),
});

export const loginSchema = z.object({
  username: z.string({ error: 'Username is required' }).trim().min(1, 'Username is required').max(100),
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(200),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
export type LoginInput = z.infer<typeof loginSchema>;

/** Flattens zod issues into `{ field: firstMessage }` for API responses and form errors. */
export function issuesToFieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join('.') : '_';
    fields[key] ??= issue.message;
  }
  return fields;
}
