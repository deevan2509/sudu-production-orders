import type { AuthUser, LoginInput } from '@sudu/shared';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { configureHttp } from '../api/http';
import { authApi } from '../api/orders';

const STORAGE_KEY = 'sudu.session';

interface Session {
  token: string;
  expiresAt: string;
  user: AuthUser;
}

function readSession(): Session | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as Session | null;
    return session && Date.parse(session.expiresAt) > Date.now() ? session : null;
  } catch {
    return null;
  }
}

export const useAuthStore = defineStore('auth', () => {
  // sessionStorage: the login ends with the tab. Fits a shared shop-floor PC.
  const session = ref<Session | null>(readSession());
  const sessionExpired = ref(false);

  const isAuthenticated = computed(() => session.value !== null);
  const user = computed(() => session.value?.user ?? null);

  function persist(next: Session | null) {
    session.value = next;
    if (next) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else sessionStorage.removeItem(STORAGE_KEY);
  }

  async function login(input: LoginInput) {
    persist(await authApi.login(input));
    sessionExpired.value = false;
  }

  function logout({ expired = false } = {}) {
    persist(null);
    sessionExpired.value = expired;
  }

  configureHttp({
    getToken: () => session.value?.token ?? null,
    onUnauthorized: () => logout({ expired: true }),
  });

  return { user, isAuthenticated, sessionExpired, login, logout };
});
