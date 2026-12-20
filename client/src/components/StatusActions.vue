<script setup lang="ts">
import { formatOrderId, STATUS_TRANSITIONS, type Order, type OrderStatus } from '@sudu/shared';
import { computed } from 'vue';

const props = defineProps<{ order: Order; busy: boolean }>();
const emit = defineEmits<{ change: [id: number, status: OrderStatus] }>();

// Buttons come from the shared lifecycle, so the UI never offers a move the API would refuse.
const ACTION_LABELS: Record<OrderStatus, string> = {
  pending: 'Pause',
  in_progress: 'Start',
  completed: 'Complete',
};

const actions = computed(() =>
  STATUS_TRANSITIONS[props.order.status].map((to) => ({
    to,
    label: ACTION_LABELS[to],
    ariaLabel: `${ACTION_LABELS[to]} order ${formatOrderId(props.order.id)}`,
  })),
);
</script>

<template>
  <div class="actions">
    <button
      v-for="action in actions"
      :key="action.to"
      type="button"
      class="btn btn--small"
      :class="action.to === 'completed' ? 'btn--success' : 'btn--secondary'"
      :aria-label="action.ariaLabel"
      :disabled="busy"
      @click="emit('change', order.id, action.to)"
    >
      {{ action.label }}
    </button>
    <span v-if="actions.length === 0" class="actions__none">No actions</span>
  </div>
</template>

<style scoped>
.actions {
  display: flex;
  gap: 0.4rem;
  flex-wrap: nowrap;
  white-space: nowrap;
}
.actions__none {
  color: var(--muted);
  font-size: 0.8125rem;
}
</style>
