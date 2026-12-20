import type { Order } from '@sudu/shared';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import OrderTable from '../OrderTable.vue';

const order = (overrides: Partial<Order>): Order => ({
  id: 1,
  productName: 'Hydraulic Pump HP-200',
  quantity: 1500,
  status: 'pending',
  dueDate: '2030-01-15',
  createdAt: '2029-12-01T00:00:00.000Z',
  updatedAt: '2029-12-01T00:00:00.000Z',
  priority: { score: 40, level: 'medium' },
  ...overrides,
});

const orders = [
  order({ id: 1 }),
  order({ id: 2, productName: 'Drive Shaft DS-40', status: 'in_progress', priority: { score: 91, level: 'high' } }),
  order({ id: 3, productName: 'Bearing Assembly BA-6', status: 'completed', priority: { score: 0, level: 'low' } }),
];

describe('OrderTable', () => {
  it('renders one row per order with every required column', () => {
    const wrapper = mount(OrderTable, { props: { orders, updatingIds: new Set<number>() } });

    const headers = wrapper.findAll('thead th').map((th) => th.text());
    expect(headers.slice(0, 5)).toEqual(['Order ID', 'Product', 'Quantity', 'Status', expect.stringContaining('Due date')]);

    const rows = wrapper.findAll('[data-testid="order-row"]');
    expect(rows).toHaveLength(3);
    const first = rows[0]!.text();
    expect(first).toContain('PO-00001');
    expect(first).toContain('Hydraulic Pump HP-200');
    expect(first).toContain('1,500');
    expect(first).toContain('Pending');
    expect(first).toContain('15 Jan 2030');
  });

  it('offers only the actions the lifecycle allows and emits the chosen status', async () => {
    const wrapper = mount(OrderTable, { props: { orders, updatingIds: new Set<number>() } });

    const buttonsFor = (id: string) =>
      wrapper.findAll('button').filter((b) => b.attributes('aria-label')?.endsWith(id));
    expect(buttonsFor('PO-00001').map((b) => b.text())).toEqual(['Start']);
    expect(buttonsFor('PO-00002').map((b) => b.text())).toEqual(['Pause', 'Complete']);
    expect(buttonsFor('PO-00003')).toHaveLength(0);

    await buttonsFor('PO-00001')[0]!.trigger('click');
    expect(wrapper.emitted('change-status')).toEqual([[1, 'in_progress']]);
  });

  it('disables actions for an order that is being updated', () => {
    const wrapper = mount(OrderTable, { props: { orders, updatingIds: new Set([2]) } });
    const pause = wrapper.find('button[aria-label="Pause order PO-00002"]');
    expect(pause.attributes('disabled')).toBeDefined();
  });

  it('sorts loaded rows by priority on request and reports it with aria-sort', async () => {
    const wrapper = mount(OrderTable, { props: { orders, updatingIds: new Set<number>() } });
    const priorityButton = wrapper.findAll('thead button').find((b) => b.text().startsWith('Priority'))!;
    await priorityButton.trigger('click');

    const firstRow = wrapper.findAll('[data-testid="order-row"]')[0]!;
    expect(firstRow.text()).toContain('Drive Shaft DS-40');
    expect(priorityButton.element.closest('th')!.getAttribute('aria-sort')).toBe('descending');
  });
});
