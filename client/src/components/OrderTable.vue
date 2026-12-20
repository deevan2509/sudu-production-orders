<script setup lang="ts">
import { formatOrderId, type Order, type OrderStatus } from '@sudu/shared';
import { computed, ref } from 'vue';
import { dueHint, formatDate, formatQuantity } from '../utils/format';
import PriorityPill from './PriorityPill.vue';
import StatusActions from './StatusActions.vue';
import StatusBadge from './StatusBadge.vue';

const props = defineProps<{
  orders: Order[];
  updatingIds: ReadonlySet<number>;
  highlightId?: number | null;
}>();
const emit = defineEmits<{ 'change-status': [id: number, status: OrderStatus] }>();

type SortKey = 'dueDate' | 'priority';
const sortKey = ref<SortKey>('dueDate');

// The server pages by due date; priority sorting reorders the rows already loaded.
const rows = computed(() => {
  const list = [...props.orders];
  if (sortKey.value === 'priority') list.sort((a, b) => b.priority.score - a.priority.score || a.id - b.id);
  return list.map((order) => ({
    order,
    displayId: formatOrderId(order.id),
    due: dueHint(order.dueDate, order.status === 'completed'),
  }));
});

const ariaSort = (key: SortKey) => (sortKey.value === key ? (key === 'priority' ? 'descending' : 'ascending') : 'none');
const caption = computed(() =>
  sortKey.value === 'priority' ? 'Production orders, highest priority first' : 'Production orders, earliest due date first',
);
</script>

<template>
  <div class="table-wrap">
    <table class="orders">
      <caption class="visually-hidden">{{ caption }}</caption>
      <thead>
        <tr>
          <th scope="col">Order ID</th>
          <th scope="col">Product</th>
          <th scope="col" class="num">Quantity</th>
          <th scope="col">Status</th>
          <th scope="col" :aria-sort="ariaSort('dueDate')">
            <button type="button" class="sort" @click="sortKey = 'dueDate'">
              Due date <span aria-hidden="true">{{ sortKey === 'dueDate' ? '↑' : '↕' }}</span>
            </button>
          </th>
          <th scope="col" :aria-sort="ariaSort('priority')">
            <button type="button" class="sort" @click="sortKey = 'priority'">
              Priority <span aria-hidden="true">{{ sortKey === 'priority' ? '↓' : '↕' }}</span>
            </button>
          </th>
          <th scope="col"><span class="visually-hidden">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="{ order, displayId, due } in rows"
          :key="order.id"
          :class="{ 'is-new': order.id === highlightId, 'is-done': order.status === 'completed' }"
          data-testid="order-row"
        >
          <td data-label="Order ID" class="mono">{{ displayId }}</td>
          <th scope="row" data-label="Product" class="product">{{ order.productName }}</th>
          <td data-label="Quantity" class="num">{{ formatQuantity(order.quantity) }}</td>
          <td data-label="Status"><StatusBadge :status="order.status" /></td>
          <td data-label="Due date">
            <time :datetime="order.dueDate">{{ formatDate(order.dueDate) }}</time>
            <span class="due" :class="`due--${due.tone}`">{{ due.text }}</span>
          </td>
          <td data-label="Priority"><PriorityPill :priority="order.priority" /></td>
          <td data-label="Actions" class="cell-actions">
            <StatusActions
              :order="order"
              :busy="updatingIds.has(order.id)"
              @change="(id, status) => emit('change-status', id, status)"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.table-wrap {
  overflow-x: auto;
}
.orders {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9375rem;
}
th,
td {
  padding: 0.75rem 0.875rem;
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid var(--line);
}
thead th {
  position: sticky;
  top: 0;
  background: var(--surface-sunken);
  color: var(--muted);
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  white-space: nowrap;
}
tbody tr:hover {
  background: var(--row-hover);
}
.product {
  font-weight: 600;
  color: var(--ink);
}
.num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.mono {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--muted);
  white-space: nowrap;
}
time {
  display: block;
  white-space: nowrap;
}
.due {
  font-size: 0.75rem;
  font-weight: 500;
}
.due--overdue {
  color: var(--danger);
  font-weight: 700;
}
.due--soon {
  color: var(--priority-medium);
}
.due--normal,
.due--done {
  color: var(--muted);
}
.is-done .product,
.is-done time {
  color: var(--muted);
}
.is-new {
  animation: flash 2.4s ease-out;
}
@keyframes flash {
  from {
    background: var(--highlight);
  }
}
@media (prefers-reduced-motion: reduce) {
  .is-new {
    animation: none;
    background: var(--highlight);
  }
}
.sort {
  all: unset;
  cursor: pointer;
  display: inline-flex;
  gap: 0.25rem;
  border-radius: 4px;
}
.sort:hover {
  color: var(--ink);
}
.sort:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

/* Narrow screens: each row becomes a card; data-label supplies the column name. */
@media (max-width: 760px) {
  .table-wrap {
    overflow: visible;
  }
  .orders,
  .orders tbody,
  .orders tr,
  .orders td,
  .orders tbody th {
    display: block;
  }
  .orders thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .orders tr {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.25rem 1rem;
    padding: 1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    margin-bottom: 0.75rem;
    background: var(--surface);
  }
  .orders td,
  .orders tbody th {
    border: 0;
    padding: 0.25rem 0;
  }
  .orders td::before {
    content: attr(data-label);
    display: block;
    font-size: 0.6875rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--muted);
    margin-bottom: 0.125rem;
  }
  .orders .product {
    grid-column: 1 / -1;
    grid-row: 1;
    font-size: 1rem;
  }
  .orders .mono {
    grid-column: 1 / -1;
  }
  .orders .num {
    text-align: left;
  }
  .orders .cell-actions {
    grid-column: 1 / -1;
    padding-top: 0.5rem;
  }
  .orders .cell-actions::before {
    display: none;
  }
}
</style>
