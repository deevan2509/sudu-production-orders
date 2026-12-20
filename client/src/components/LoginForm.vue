<script setup lang="ts">
import { issuesToFieldErrors, loginSchema } from '@sudu/shared';
import { reactive, ref } from 'vue';
import { messageOf } from '../stores/orders';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
const form = reactive({ username: '', password: '' });
const errors = ref<Record<string, string>>({});
const formError = ref<string | null>(null);
const submitting = ref(false);

async function submit() {
  formError.value = null;
  const parsed = loginSchema.safeParse(form);
  if (!parsed.success) {
    errors.value = issuesToFieldErrors(parsed.error);
    return;
  }
  errors.value = {};
  submitting.value = true;
  try {
    await auth.login(parsed.data);
  } catch (e) {
    formError.value = messageOf(e);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <main id="main" class="login">
    <form class="card login__card" novalidate aria-labelledby="login-title" @submit.prevent="submit">
      <div>
        <p class="eyebrow">SuDu ERP</p>
        <h1 id="login-title" class="login__title">Sign in to Production Orders</h1>
      </div>

      <p v-if="auth.sessionExpired" class="notice" role="status">Your session ended. Please sign in again.</p>

      <div class="field">
        <label for="login-username">Username</label>
        <input
          id="login-username"
          v-model="form.username"
          type="text"
          autocomplete="username"
          :aria-invalid="!!errors.username"
          :aria-describedby="errors.username ? 'login-username-error' : undefined"
        />
        <p v-if="errors.username" id="login-username-error" class="field__error">{{ errors.username }}</p>
      </div>
      <div class="field">
        <label for="login-password">Password</label>
        <input
          id="login-password"
          v-model="form.password"
          type="password"
          autocomplete="current-password"
          :aria-invalid="!!errors.password"
          :aria-describedby="errors.password ? 'login-password-error' : undefined"
        />
        <p v-if="errors.password" id="login-password-error" class="field__error">{{ errors.password }}</p>
      </div>

      <p v-if="formError" class="field__error" role="alert">{{ formError }}</p>

      <button type="submit" class="btn btn--primary btn--block" :disabled="submitting">
        {{ submitting ? 'Signing in…' : 'Sign in' }}
      </button>

      <p class="login__demo">Demo account: <code>manager</code> / <code>sudu-demo</code></p>
    </form>
  </main>
</template>

<style scoped>
.login {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 1.5rem;
}
.login__card {
  width: min(24rem, 100%);
  display: grid;
  gap: 1rem;
}
.login__title {
  margin: 0.25rem 0 0;
  font-size: 1.375rem;
  line-height: 1.25;
}
.login__demo {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--muted);
  text-align: center;
}
.notice {
  margin: 0;
  padding: 0.625rem 0.75rem;
  border-radius: var(--radius-sm);
  background: var(--status-pending-bg);
  color: var(--status-pending-fg);
  font-size: 0.875rem;
}
</style>
