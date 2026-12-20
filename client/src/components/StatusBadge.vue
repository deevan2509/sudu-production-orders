<script setup lang="ts">
import { STATUS_LABELS, type OrderStatus } from '@sudu/shared';

defineProps<{ status: OrderStatus }>();
</script>

<template>
  <!-- Colour is decoration only: the text label carries the meaning. -->
  <span class="badge" :class="`badge--${status}`">
    <span class="badge__dot" aria-hidden="true"></span>
    {{ STATUS_LABELS[status] }}
  </span>
</template>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
}
.badge__dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: currentColor;
}
.badge--pending {
  background: var(--status-pending-bg);
  color: var(--status-pending-fg);
}
.badge--in_progress {
  background: var(--status-progress-bg);
  color: var(--status-progress-fg);
}
.badge--completed {
  background: var(--status-done-bg);
  color: var(--status-done-fg);
}
</style>
