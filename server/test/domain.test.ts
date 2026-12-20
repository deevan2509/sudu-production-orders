import { canTransition } from '@sudu/shared';
import { describe, expect, it } from 'vitest';
import { decodeCursor, encodeCursor } from '../src/domain/cursor';
import { computePriority } from '../src/domain/priority';

const TODAY = '2027-03-01';

describe('computePriority', () => {
  it('ranks a closer due date higher at the same quantity', () => {
    const soon = computePriority({ quantity: 100, dueDate: '2027-03-03', status: 'pending' }, TODAY);
    const later = computePriority({ quantity: 100, dueDate: '2027-03-25', status: 'pending' }, TODAY);
    expect(soon.score).toBeGreaterThan(later.score);
  });

  it('ranks a larger quantity higher at the same due date', () => {
    const big = computePriority({ quantity: 5000, dueDate: '2027-03-10', status: 'pending' }, TODAY);
    const small = computePriority({ quantity: 5, dueDate: '2027-03-10', status: 'pending' }, TODAY);
    expect(big.score).toBeGreaterThan(small.score);
  });

  it('gives full urgency to overdue orders and caps at 100', () => {
    expect(computePriority({ quantity: 50_000, dueDate: '2027-02-01', status: 'in_progress' }, TODAY)).toEqual({
      score: 100,
      level: 'high',
    });
  });

  it('scores completed orders as zero', () => {
    expect(computePriority({ quantity: 9000, dueDate: TODAY, status: 'completed' }, TODAY)).toEqual({
      score: 0,
      level: 'low',
    });
  });

  it('maps scores to levels', () => {
    expect(computePriority({ quantity: 1, dueDate: '2027-06-01', status: 'pending' }, TODAY).level).toBe('low');
    expect(computePriority({ quantity: 1, dueDate: TODAY, status: 'pending' }, TODAY).level).toBe('medium');
    expect(computePriority({ quantity: 1000, dueDate: '2027-03-02', status: 'pending' }, TODAY).level).toBe('high');
  });
});

describe('status lifecycle', () => {
  it('allows toggling between Pending and In Progress and finishing from In Progress', () => {
    expect(canTransition('pending', 'in_progress')).toBe(true);
    expect(canTransition('in_progress', 'pending')).toBe(true);
    expect(canTransition('in_progress', 'completed')).toBe(true);
  });

  it('forbids skipping work or reopening completed orders', () => {
    expect(canTransition('pending', 'completed')).toBe(false);
    expect(canTransition('completed', 'pending')).toBe(false);
    expect(canTransition('completed', 'in_progress')).toBe(false);
  });
});

describe('cursor', () => {
  it('round-trips and rejects tampering', () => {
    const cursor = { dueDate: '2027-03-01', id: 42 };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
    expect(() => decodeCursor(encodeCursor({ dueDate: '2027-13-45', id: 1 }))).toThrow();
    expect(() => decodeCursor('%%%')).toThrow();
  });
});
