<script setup lang="ts">
import { FILTER_LABELS, type StatusFilter } from '../stores/orders';

defineProps<{ modelValue: StatusFilter }>();
const emit = defineEmits<{ 'update:modelValue': [value: StatusFilter] }>();

const ORDER: StatusFilter[] = ['open', 'pending', 'in_progress', 'completed', 'all'];
const options = ORDER.map((value) => ({ value, label: FILTER_LABELS[value] }));
</script>

<template>
  <!-- Toggle buttons (aria-pressed) instead of tabs: they filter one table, not switch panels. -->
  <div class="filter" role="group" aria-label="Filter orders by status">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="filter__chip"
      :aria-pressed="modelValue === option.value"
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.filter {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}
.filter__chip {
  min-height: 2.25rem;
  padding: 0 0.875rem;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
}
.filter__chip:hover {
  border-color: var(--accent);
}
.filter__chip[aria-pressed='true'] {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--on-accent);
}
</style>
