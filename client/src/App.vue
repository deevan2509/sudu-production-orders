<script setup lang="ts">
import { storeToRefs } from 'pinia';
import LoginForm from './components/LoginForm.vue';
import OrdersDashboard from './components/OrdersDashboard.vue';
import ToastRegion from './components/ToastRegion.vue';
import { useAuthStore } from './stores/auth';
import { useOrdersStore } from './stores/orders';

const auth = useAuthStore();
const orders = useOrdersStore();
const { isAuthenticated, user } = storeToRefs(auth);

function signOut() {
  orders.reset();
  auth.logout();
}
</script>

<template>
  <a class="skip-link" href="#main">Skip to content</a>

  <template v-if="isAuthenticated">
    <header class="topbar">
      <div class="topbar__inner">
        <div class="brand">
          <span class="brand__mark" aria-hidden="true">S</span>
          <span class="brand__name">SuDu <span class="brand__product">ERP</span></span>
        </div>
        <div class="topbar__user">
          <span class="topbar__who">Signed in as <strong>{{ user?.username }}</strong></span>
          <button type="button" class="btn btn--ghost btn--small" @click="signOut">Sign out</button>
        </div>
      </div>
    </header>

    <main id="main" class="page">
      <div class="page__head">
        <p class="eyebrow">Manufacturing</p>
        <h1 class="page__title">Production Order Dashboard</h1>
      </div>
      <OrdersDashboard />
    </main>
  </template>

  <LoginForm v-else />

  <ToastRegion />
</template>
