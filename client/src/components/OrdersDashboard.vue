<script setup lang="ts">
import { formatOrderId, STATUS_LABELS, type OrderStatus } from '@sudu/shared';
import { storeToRefs } from 'pinia';
import { computed, onMounted } from 'vue';
import { FILTER_LABELS, messageOf, useOrdersStore, type StatusFilter as Filter } from '../stores/orders';
import { useToastStore } from '../stores/toasts';
import OrderForm from './OrderForm.vue';
import OrderTable from './OrderTable.vue';
import StatusFilter from './StatusFilter.vue';

const orders = useOrdersStore();
const toasts = useToastStore();
const { items, filter, loading, loadingMore, loaded, error, hasMore, updatingIds, lastCreatedId } = storeToRefs(orders);

onMounted(() => {
  if (!loaded.value) orders.fetchFirstPage();
});

const filterModel = computed({
  get: () => filter.value,
  set: (value: Filter) => void orders.setFilter(value),
});

const scopeLabel = computed(() => (filter.value === 'all' ? 'orders' : `${FILTER_LABELS[filter.value].toLowerCase()} orders`));

const summary = computed(() => {
  const count = items.value.length;
  return `Showing ${count} ${scopeLabel.value}, earliest due first${hasMore.value ? ' · more available' : ''}`;
});

async function onChangeStatus(id: number, status: OrderStatus) {
  try {
    const order = await orders.changeStatus(id, status);
    toasts.success(`${formatOrderId(order.id)} is now ${STATUS_LABELS[order.status]}`);
  } catch (e) {
    toasts.error(`${formatOrderId(id)}: ${messageOf(e)}`);
  }
}

async function onLoadMore() {
  try {
    await orders.loadMore();
  } catch (e) {
    toasts.error(messageOf(e));
  }
}
</script>

<template>
  <div class="dashboard">
    <aside class="dashboard__side" aria-label="Create order">
      <OrderForm />
    </aside>

    <section class="card dashboard__main" aria-labelledby="orders-title">
      <header class="orders-head">
        <div>
          <h2 id="orders-title" class="card__title">Production orders</h2>
          <p class="orders-head__summary" aria-live="polite">{{ loaded ? summary : '' }}</p>
        </div>
        <StatusFilter v-model="filterModel" />
      </header>

      <div v-if="loading && !items.length" class="state" role="status">Loading orders…</div>

      <div v-else-if="error" class="state state--error" role="alert">
        <p>Could not load orders: {{ error }}</p>
        <button type="button" class="btn btn--secondary" @click="orders.fetchFirstPage()">Try again</button>
      </div>

      <div v-else-if="loaded && !items.length" class="state">
        <p v-if="filter === 'all'">No production orders yet. Create the first one with the form.</p>
        <p v-else>No {{ scopeLabel }}.</p>
      </div>

      <template v-else-if="items.length">
        <div :aria-busy="loading" :class="{ 'is-refreshing': loading }">
          <OrderTable
            :orders="items"
            :updating-ids="updatingIds"
            :highlight-id="lastCreatedId"
            @change-status="onChangeStatus"
          />
        </div>
        <div v-if="hasMore" class="load-more">
          <button type="button" class="btn btn--secondary" :disabled="loadingMore" @click="onLoadMore">
            {{ loadingMore ? 'Loading…' : 'Load more orders' }}
          </button>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.dashboard {
  display: grid;
  grid-template-columns: minmax(18rem, 22rem) minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}
.dashboard__side {
  position: sticky;
  top: 1.5rem;
  container-type: inline-size;
}
/* The seven-column table needs ~900px; below that the form moves on top. */
@media (max-width: 1200px) {
  .dashboard {
    grid-template-columns: 1fr;
  }
  .dashboard__side {
    position: static;
  }
}
.dashboard__main {
  padding: 0;
  overflow: hidden;
}
.orders-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.25rem 1.25rem 1rem;
}
.orders-head__summary {
  margin: 0.25rem 0 0;
  min-height: 1.25rem;
  font-size: 0.875rem;
  color: var(--muted);
}
.state {
  padding: 3rem 1.25rem;
  text-align: center;
  color: var(--muted);
}
.state p {
  margin: 0 0 1rem;
}
.state--error {
  color: var(--danger);
}
.is-refreshing {
  opacity: 0.6;
  transition: opacity 0.15s;
}
.load-more {
  display: flex;
  justify-content: center;
  padding: 1rem;
}
@media (max-width: 760px) {
  .dashboard__main {
    background: transparent;
    border: 0;
    box-shadow: none;
  }
  .orders-head {
    padding: 0 0 1rem;
  }
}
</style>
