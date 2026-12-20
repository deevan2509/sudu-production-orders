import type { OrderStatus } from './status';

export type PriorityLevel = 'low' | 'medium' | 'high';

export interface Priority {
  /** 0–100, higher means "work on this first". */
  score: number;
  level: PriorityLevel;
}

/** A production order as the API returns it. */
export interface Order {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Calendar date, YYYY-MM-DD. */
  dueDate: string;
  /** ISO-8601 timestamps (UTC). */
  createdAt: string;
  updatedAt: string;
  priority: Priority;
}

export interface OrderPage {
  data: Order[];
  /** Opaque cursor for the next page, or null on the last page. */
  nextCursor: string | null;
}

export interface AuthUser {
  username: string;
  role: 'manager';
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  user: AuthUser;
}

/** Every non-2xx response uses this shape. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    /** Field name → message, for validation errors. */
    details?: Record<string, string>;
  };
}

export function formatOrderId(id: number): string {
  return `PO-${String(id).padStart(5, '0')}`;
}
