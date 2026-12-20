<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useToastStore } from '../stores/toasts';

const store = useToastStore();
const { toasts } = storeToRefs(store);
const successes = computed(() => toasts.value.filter((t) => t.kind === 'success'));
const failures = computed(() => toasts.value.filter((t) => t.kind === 'error'));
</script>

<template>
  <!-- Live regions exist from page load, so screen readers announce what is added later. -->
  <div class="toasts">
    <div role="status" aria-live="polite">
      <div v-for="toast in successes" :key="toast.id" class="toast toast--success">
        <span>{{ toast.message }}</span>
        <button type="button" class="toast__close" aria-label="Dismiss notification" @click="store.dismiss(toast.id)">×</button>
      </div>
    </div>
    <div role="alert" aria-live="assertive">
      <div v-for="toast in failures" :key="toast.id" class="toast toast--error">
        <span>{{ toast.message }}</span>
        <button type="button" class="toast__close" aria-label="Dismiss notification" @click="store.dismiss(toast.id)">×</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  z-index: 10;
  display: grid;
  gap: 0.5rem;
  width: min(24rem, calc(100vw - 2rem));
}
.toasts > div {
  display: grid;
  gap: 0.5rem;
}
.toast {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem 0.875rem;
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-lg);
  font-size: 0.875rem;
  background: var(--ink);
  color: var(--surface);
}
.toast--error {
  background: var(--danger);
}
.toast__close {
  all: unset;
  cursor: pointer;
  font-size: 1.125rem;
  line-height: 1;
  padding: 0 0.25rem;
  border-radius: 4px;
}
.toast__close:focus-visible {
  outline: 2px solid currentColor;
}
</style>
