<script setup lang="ts">
import { createOrderSchema, formatOrderId, issuesToFieldErrors, PRODUCT_NAME_MAX } from '@sudu/shared';
import { reactive, ref, useTemplateRef } from 'vue';
import { ApiError } from '../api/http';
import { messageOf, useOrdersStore } from '../stores/orders';
import { useToastStore } from '../stores/toasts';
import { localTodayIso } from '../utils/format';

type Field = 'productName' | 'quantity' | 'dueDate';

const orders = useOrdersStore();
const toasts = useToastStore();

const form = reactive({ productName: '', quantity: '' as number | '', dueDate: '' });
const errors = ref<Partial<Record<Field, string>>>({});
const formError = ref<string | null>(null);
const submitting = ref(false);
const productInput = useTemplateRef<HTMLInputElement>('productInput');
const minDate = localTodayIso();

const FIELD_ORDER: Field[] = ['productName', 'quantity', 'dueDate'];

function focusFirstError() {
  const first = FIELD_ORDER.find((f) => errors.value[f]);
  if (first) document.getElementById(`order-${first}`)?.focus();
}

async function submit() {
  formError.value = null;
  // Same zod schema the API uses: one definition of "valid order".
  const parsed = createOrderSchema.safeParse(form);
  if (!parsed.success) {
    errors.value = issuesToFieldErrors(parsed.error);
    focusFirstError();
    return;
  }
  errors.value = {};
  submitting.value = true;
  try {
    const order = await orders.createOrder(parsed.data);
    toasts.success(`Order ${formatOrderId(order.id)} created for ${order.productName}`);
    Object.assign(form, { productName: '', quantity: '', dueDate: '' });
    productInput.value?.focus();
  } catch (e) {
    if (e instanceof ApiError && e.status === 400 && Object.keys(e.details).length) {
      errors.value = e.details;
      focusFirstError();
    } else {
      formError.value = messageOf(e);
    }
  } finally {
    submitting.value = false;
  }
}

const describedBy = (field: Field, hint?: string) =>
  [hint, errors.value[field] ? `order-${field}-error` : null].filter(Boolean).join(' ') || undefined;
</script>

<template>
  <form class="card order-form" novalidate aria-labelledby="new-order-title" @submit.prevent="submit">
    <h2 id="new-order-title" class="card__title">New production order</h2>

    <div class="field">
      <label for="order-productName">Product name</label>
      <input
        id="order-productName"
        ref="productInput"
        v-model="form.productName"
        type="text"
        autocomplete="off"
        :maxlength="PRODUCT_NAME_MAX"
        :aria-invalid="!!errors.productName"
        :aria-describedby="describedBy('productName')"
        required
      />
      <p v-if="errors.productName" id="order-productName-error" class="field__error">{{ errors.productName }}</p>
    </div>

    <div class="field-row">
      <div class="field">
        <label for="order-quantity">Quantity</label>
        <input
          id="order-quantity"
          v-model.number="form.quantity"
          type="number"
          inputmode="numeric"
          min="1"
          step="1"
          :aria-invalid="!!errors.quantity"
          :aria-describedby="describedBy('quantity', 'order-quantity-hint')"
          required
        />
        <p id="order-quantity-hint" class="field__hint">Units, whole number</p>
        <p v-if="errors.quantity" id="order-quantity-error" class="field__error">{{ errors.quantity }}</p>
      </div>

      <div class="field">
        <label for="order-dueDate">Due date</label>
        <input
          id="order-dueDate"
          v-model="form.dueDate"
          type="date"
          :min="minDate"
          :aria-invalid="!!errors.dueDate"
          :aria-describedby="describedBy('dueDate')"
          required
        />
        <p v-if="errors.dueDate" id="order-dueDate-error" class="field__error">{{ errors.dueDate }}</p>
      </div>
    </div>

    <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>

    <button type="submit" class="btn btn--primary btn--block" :disabled="submitting">
      {{ submitting ? 'Creating…' : 'Create order' }}
    </button>
  </form>
</template>

<style scoped>
.order-form {
  display: grid;
  gap: 1rem;
}
.field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}
@media (max-width: 420px) {
  .field-row {
    grid-template-columns: 1fr;
  }
}
/* Full-width (stacked layout): one row, so the order list stays near the top. */
@container (min-width: 44rem) {
  .order-form {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) auto;
    align-items: start;
    column-gap: 0.75rem;
  }
  .card__title,
  .form-error {
    grid-column: 1 / -1;
  }
  .field-row {
    display: contents;
  }
  .order-form > .btn {
    width: auto;
    margin-top: 1.6rem;
  }
}
.form-error {
  margin: 0;
  padding: 0.625rem 0.75rem;
  border-radius: var(--radius-sm);
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 0.875rem;
}
</style>
