import type { CreateOrderInput, Order, OrderStatus } from '@sudu/shared';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { ordersApi } from '../api/orders';
import { ApiError } from '../api/http';

/** "open" (the default) hides completed work: what a manager acts on today. */
export type StatusFilter = 'open' | OrderStatus | 'all';

export const FILTER_STATUSES: Record<StatusFilter, readonly OrderStatus[]> = {
  open: ['pending', 'in_progress'],
  pending: ['pending'],
  in_progress: ['in_progress'],
  completed: ['completed'],
  all: [],
};

export const FILTER_LABELS: Record<StatusFilter, string> = {
  open: 'Open',
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  all: 'All',
};

const PAGE_SIZE = 20;

const byDueDate = (a: Order, b: Order) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id;

export const useOrdersStore = defineStore('orders', () => {
  const items = ref<Order[]>([]);
  const nextCursor = ref<string | null>(null);
  const filter = ref<StatusFilter>('open');
  const loading = ref(false);
  const loadingMore = ref(false);
  const error = ref<string | null>(null);
  const loaded = ref(false);
  /** Orders with a status change in flight (their buttons are disabled). */
  const updatingIds = ref<ReadonlySet<number>>(new Set());
  /** Most recently created order, highlighted in the table. */
  const lastCreatedId = ref<number | null>(null);

  const hasMore = computed(() => nextCursor.value !== null);

  // Ignores responses to requests that a newer one has replaced (fast filter clicks).
  let requestSeq = 0;

  async function fetchFirstPage() {
    const seq = ++requestSeq;
    loading.value = true;
    error.value = null;
    try {
      const page = await ordersApi.list({ statuses: FILTER_STATUSES[filter.value], limit: PAGE_SIZE });
      if (seq !== requestSeq) return;
      items.value = page.data;
      nextCursor.value = page.nextCursor;
      loaded.value = true;
    } catch (e) {
      if (seq === requestSeq) error.value = messageOf(e);
    } finally {
      if (seq === requestSeq) loading.value = false;
    }
  }

  async function loadMore() {
    if (!nextCursor.value || loadingMore.value) return;
    const seq = requestSeq;
    loadingMore.value = true;
    try {
      const page = await ordersApi.list({
        statuses: FILTER_STATUSES[filter.value],
        cursor: nextCursor.value,
        limit: PAGE_SIZE,
      });
      if (seq !== requestSeq) return;
      const seen = new Set(items.value.map((o) => o.id));
      items.value = [...items.value, ...page.data.filter((o) => !seen.has(o.id))];
      nextCursor.value = page.nextCursor;
    } finally {
      loadingMore.value = false;
    }
  }

  async function setFilter(next: StatusFilter) {
    if (filter.value === next && loaded.value) return;
    filter.value = next;
    await fetchFirstPage();
  }

  async function createOrder(input: CreateOrderInput): Promise<Order> {
    const order = await ordersApi.create(input);
    lastCreatedId.value = order.id;
    const statuses = FILTER_STATUSES[filter.value];
    const matchesFilter = statuses.length === 0 || statuses.includes(order.status);
    const last = items.value.at(-1);
    // Insert in place only if it falls inside the loaded window; otherwise paging reaches it.
    if (matchesFilter && (!hasMore.value || !last || byDueDate(order, last) < 0)) {
      items.value = [...items.value, order].sort(byDueDate);
    }
    return order;
  }

  /** Optimistic: the badge flips at once and rolls back if the server refuses. */
  async function changeStatus(id: number, status: OrderStatus): Promise<Order> {
    const index = items.value.findIndex((o) => o.id === id);
    const previous = items.value[index];
    if (!previous) throw new Error(`Order ${id} is not loaded`);

    replace({ ...previous, status });
    updatingIds.value = new Set(updatingIds.value).add(id);
    try {
      const updated = await ordersApi.updateStatus(id, status);
      replace(updated);
      return updated;
    } catch (e) {
      replace(previous);
      throw e;
    } finally {
      const next = new Set(updatingIds.value);
      next.delete(id);
      updatingIds.value = next;
    }
  }

  function replace(order: Order) {
    items.value = items.value.map((o) => (o.id === order.id ? order : o));
  }

  function reset() {
    requestSeq++;
    items.value = [];
    nextCursor.value = null;
    loaded.value = false;
    error.value = null;
    filter.value = 'open';
  }

  return {
    items,
    filter,
    loading,
    loadingMore,
    loaded,
    error,
    hasMore,
    updatingIds,
    lastCreatedId,
    fetchFirstPage,
    loadMore,
    setFilter,
    createOrder,
    changeStatus,
    reset,
  };
});

export function messageOf(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return 'Something went wrong. Please try again.';
}
