import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface Toast {
  id: number;
  kind: 'success' | 'error';
  message: string;
}

export const useToastStore = defineStore('toasts', () => {
  const toasts = ref<Toast[]>([]);
  let nextId = 1;

  function dismiss(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function push(kind: Toast['kind'], message: string) {
    const id = nextId++;
    toasts.value = [...toasts.value.slice(-2), { id, kind, message }];
    // Errors stay longer: people need time to read what went wrong.
    setTimeout(() => dismiss(id), kind === 'error' ? 8000 : 4000);
  }

  return {
    toasts,
    dismiss,
    success: (message: string) => push('success', message),
    error: (message: string) => push('error', message),
  };
});
