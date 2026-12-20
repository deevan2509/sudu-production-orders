/**
 * Order lifecycle. Kept in the shared package so the API (which enforces it)
 * and the dashboard (which only offers valid actions) can never disagree.
 */
export const ORDER_STATUSES = ['pending', 'in_progress', 'completed'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABELS: Readonly<Record<OrderStatus, string>> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
};

/**
 * Allowed transitions. "Completed" is terminal: reopening a finished order is a
 * separate business process (rework order), not a status flip.
 */
export const STATUS_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  pending: ['in_progress'],
  in_progress: ['pending', 'completed'],
  completed: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value);
}
