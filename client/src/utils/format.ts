import { daysBetween } from '@sudu/shared';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const numberFormat = new Intl.NumberFormat('en-US');

export const formatQuantity = (n: number) => numberFormat.format(n);

export const formatDate = (iso: string) => dateFormat.format(new Date(`${iso}T00:00:00Z`));

/** The manager's own calendar date (not UTC), for the date picker minimum. */
export function localTodayIso(now = new Date()): string {
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

export type DueTone = 'overdue' | 'soon' | 'normal' | 'done';

export function dueHint(dueDate: string, completed: boolean, today = localTodayIso()): { text: string; tone: DueTone } {
  if (completed) return { text: 'Done', tone: 'done' };
  const days = daysBetween(today, dueDate);
  if (days < 0) return { text: `${-days} day${days === -1 ? '' : 's'} overdue`, tone: 'overdue' };
  if (days === 0) return { text: 'Due today', tone: 'soon' };
  if (days === 1) return { text: 'Due tomorrow', tone: 'soon' };
  return { text: `In ${days} days`, tone: days <= 7 ? 'soon' : 'normal' };
}
