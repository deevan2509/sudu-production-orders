import { addDaysIso, todayIso, type Order } from '@sudu/shared';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useOrdersStore } from '../../stores/orders';
import OrderForm from '../OrderForm.vue';

describe('OrderForm', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('shows field errors and does not call the API when input is invalid', async () => {
    const store = useOrdersStore();
    const create = vi.spyOn(store, 'createOrder');
    const wrapper = mount(OrderForm, { attachTo: document.body });

    await wrapper.find('#order-quantity').setValue('-3');
    await wrapper.find('form').trigger('submit');

    expect(create).not.toHaveBeenCalled();
    expect(wrapper.find('#order-productName-error').text()).toBe('Product name is required');
    expect(wrapper.find('#order-quantity-error').text()).toBe('Quantity must be greater than 0');
    expect(wrapper.find('#order-dueDate').attributes('aria-invalid')).toBe('true');
    // Errors are linked to their inputs for screen readers.
    expect(wrapper.find('#order-quantity').attributes('aria-describedby')).toContain('order-quantity-error');
    wrapper.unmount();
  });

  it('submits a valid order through the store', async () => {
    const store = useOrdersStore();
    const dueDate = addDaysIso(todayIso(), 5);
    const create = vi.spyOn(store, 'createOrder').mockResolvedValue({ id: 7, productName: 'Drive Shaft DS-40' } as Order);
    const wrapper = mount(OrderForm);

    await wrapper.find('#order-productName').setValue('Drive Shaft DS-40');
    await wrapper.find('#order-quantity').setValue('40');
    await wrapper.find('#order-dueDate').setValue(dueDate);
    await wrapper.find('form').trigger('submit');

    expect(create).toHaveBeenCalledWith({ productName: 'Drive Shaft DS-40', quantity: 40, dueDate });
  });
});
