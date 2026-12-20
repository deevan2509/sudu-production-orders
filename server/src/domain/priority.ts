import { daysBetween, type OrderStatus, type Priority, type PriorityLevel } from '@sudu/shared';

/**
 * Mock "AI" priority score: a transparent heuristic standing in for a model.
 * Closer due date and larger quantity mean higher priority. Urgency dominates,
 * because a late order costs more than a big one.
 *
 * The function is pure (today is passed in), so the score is easy to test and
 * a trained model can later replace it behind the same signature.
 */
export const PRIORITY_WEIGHTS = { urgency: 0.65, volume: 0.35 } as const;

/** Orders due this many days out or later get zero urgency. */
export const URGENCY_HORIZON_DAYS = 30;
/** Quantities at or above this get the full volume score (log scale). */
export const VOLUME_CEILING = 10_000;

export interface PriorityInput {
  quantity: number;
  dueDate: string;
  status: OrderStatus;
}

export function computePriority(order: PriorityInput, today: string): Priority {
  if (order.status === 'completed') return { score: 0, level: 'low' };

  const daysLeft = daysBetween(today, order.dueDate);
  const urgency = daysLeft <= 0 ? 1 : Math.max(0, 1 - daysLeft / URGENCY_HORIZON_DAYS);
  // Log scale: going from 10 to 100 units matters as much as from 1,000 to 10,000.
  const volume = Math.min(1, Math.log10(Math.max(1, order.quantity)) / Math.log10(VOLUME_CEILING));

  const score = Math.round(100 * (PRIORITY_WEIGHTS.urgency * urgency + PRIORITY_WEIGHTS.volume * volume));
  return { score, level: levelFor(score) };
}

function levelFor(score: number): PriorityLevel {
  if (score >= 70) return 'high';
  if (score >= 40) return 'medium';
  return 'low';
}
