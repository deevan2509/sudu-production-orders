<script setup lang="ts">
import type { Priority } from '@sudu/shared';
import { computed } from 'vue';

const props = defineProps<{ priority: Priority }>();

const label = computed(() => ({ high: 'High', medium: 'Medium', low: 'Low' })[props.priority.level]);
</script>

<template>
  <span
    class="priority"
    :class="`priority--${priority.level}`"
    :title="`Priority score ${priority.score} of 100, from due date and quantity`"
  >
    <span class="priority__bar" aria-hidden="true">
      <span class="priority__fill" :style="{ width: `${priority.score}%` }"></span>
    </span>
    <span class="priority__text">
      <span class="priority__score">{{ priority.score }}</span>
      <span class="priority__level">{{ label }}</span>
    </span>
  </span>
</template>

<style scoped>
.priority {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 7.5rem;
}
.priority__bar {
  flex: 0 0 3rem;
  height: 0.375rem;
  border-radius: 999px;
  background: var(--line);
  overflow: hidden;
}
.priority__fill {
  display: block;
  height: 100%;
  background: currentColor;
}
.priority__text {
  display: inline-flex;
  align-items: baseline;
  gap: 0.35rem;
}
.priority__score {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}
.priority__level {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.priority--high {
  color: var(--priority-high);
}
.priority--medium {
  color: var(--priority-medium);
}
.priority--low {
  color: var(--priority-low);
}
</style>
