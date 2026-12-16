<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { UiBadge, UiButton, UiDrawer, type Tone } from '@showcase/ui-vue';
import AppIcon from './AppIcon.vue';
import PermissionButton from './PermissionButton.vue';
import type { Order, OrderStatus } from '@/api/types';
import { useFormatters } from '@/i18n/format';

interface DetailRow {
  key: string;
  labelKey: string;
  value: string;
  mono?: boolean;
  tabular?: boolean;
  wide?: boolean;
}

const props = withDefaults(
  defineProps<{
    open: boolean;
    order: Order | null;
    refunding?: boolean;
  }>(),
  { refunding: false },
);

const emit = defineEmits<{
  'update:open': [value: boolean];
  refund: [order: Order];
}>();

const { t } = useI18n();
const fmt = useFormatters();

const STATUS_TONE: Record<OrderStatus, Tone> = {
  pending: 'warning',
  paid: 'info',
  shipped: 'brand',
  completed: 'success',
  refunded: 'danger',
  cancelled: 'neutral',
};

const PRIORITY_TONE: Record<Order['priority'], Tone> = {
  low: 'neutral',
  medium: 'info',
  high: 'danger',
};

const STEPS = ['created', 'paid', 'shipped', 'completed'] as const;

const order = computed(() => props.order);

const riskLevel = computed<{ key: 'low' | 'medium' | 'high'; tone: Tone }>(() => {
  const score = order.value?.riskScore ?? 0;
  if (score < 34) return { key: 'low', tone: 'success' };
  if (score < 67) return { key: 'medium', tone: 'warning' };
  return { key: 'high', tone: 'danger' };
});

const reachedStep = computed(() => {
  switch (order.value?.status) {
    case 'pending':
      return 0;
    case 'paid':
      return 1;
    case 'shipped':
      return 2;
    case 'completed':
      return 3;
    case 'refunded':
      return 1;
    case 'cancelled':
      return 0;
    default:
      return 0;
  }
});

const isTerminated = computed(
  () => order.value?.status === 'refunded' || order.value?.status === 'cancelled',
);

const refundDisabled = computed(
  () => !order.value || order.value.status === 'refunded' || order.value.status === 'cancelled',
);

const unitPrice = computed(() => {
  if (!order.value) return 0;
  return order.value.amount / Math.max(1, order.value.units);
});

const detailRows = computed<DetailRow[]>(() => {
  const current = order.value;
  if (!current) return [];
  return [
    {
      key: 'orderId',
      labelKey: 'orders.drawer.fields.orderId',
      value: current.id,
      mono: true,
      wide: true,
    },
    { key: 'customer', labelKey: 'orders.drawer.fields.customer', value: current.customer },
    { key: 'salesRep', labelKey: 'orders.drawer.fields.salesRep', value: current.salesRep },
    {
      key: 'category',
      labelKey: 'orders.drawer.fields.category',
      value: t(`orders.category.${current.category}`),
    },
    {
      key: 'region',
      labelKey: 'orders.drawer.fields.region',
      value: t(`orders.region.${current.region}`),
    },
    {
      key: 'channel',
      labelKey: 'orders.drawer.fields.channel',
      value: t(`orders.channel.${current.channel}`),
    },
    {
      key: 'payment',
      labelKey: 'orders.drawer.fields.payment',
      value: t(`orders.payment.${current.paymentMethod}`),
    },
    {
      key: 'units',
      labelKey: 'orders.drawer.fields.units',
      value: fmt.integer(current.units),
      tabular: true,
    },
    {
      key: 'unitPrice',
      labelKey: 'orders.drawer.fields.unitPrice',
      value: fmt.currency(unitPrice.value, 'CNY'),
      tabular: true,
    },
    {
      key: 'createdAt',
      labelKey: 'orders.drawer.fields.createdAt',
      value: fmt.dateTime(current.createdAt, 'medium'),
      wide: true,
    },
  ];
});

function onOpenChange(value: boolean): void {
  emit('update:open', value);
}
</script>

<template>
  <UiDrawer
    :open="props.open"
    :title="t('orders.drawer.title')"
    :description="order ? t('orders.drawer.subtitle', { id: order.id }) : undefined"
    size="md"
    :ariaLabel="t('orders.drawer.title')"
    @update:open="onOpenChange"
  >
    <div v-if="order" class="order-detail">
      <div class="order-detail__hero">
        <div class="order-detail__hero-main">
          <p class="order-detail__amount tabular">{{ fmt.currency(order.amount, 'CNY') }}</p>
          <p class="order-detail__product">{{ order.product }}</p>
        </div>
        <div class="order-detail__badges">
          <UiBadge :tone="STATUS_TONE[order.status]" dot>
            {{ t(`orders.status.${order.status}`) }}
          </UiBadge>
          <UiBadge :tone="PRIORITY_TONE[order.priority]" variant="outline">
            {{ t(`orders.priority.${order.priority}`) }}
          </UiBadge>
        </div>
      </div>

      <section class="order-detail__section">
        <div class="order-detail__section-head">
          <h3 class="order-detail__section-title">{{ t('orders.drawer.risk.label') }}</h3>
          <UiBadge :tone="riskLevel.tone" size="sm">{{ t(`orders.drawer.risk.${riskLevel.key}`) }}</UiBadge>
        </div>
        <div
          class="risk-meter"
          role="meter"
          :aria-valuenow="order.riskScore"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="t('orders.drawer.fields.riskScore')"
        >
          <span
            class="risk-meter__fill"
            :class="`is-${riskLevel.key}`"
            :style="{ width: `${order.riskScore}%` }"
          />
        </div>
        <p class="order-detail__risk-value tabular">
          {{ t('orders.drawer.fields.riskScore') }} · {{ fmt.integer(order.riskScore) }} / 100
        </p>
      </section>

      <section class="order-detail__section">
        <h3 class="order-detail__section-title">{{ t('orders.drawer.progress.title') }}</h3>
        <div v-if="isTerminated" class="order-detail__terminated">
          <UiBadge :tone="STATUS_TONE[order.status]" dot>
            {{ t(`orders.drawer.progress.${order.status}`) }}
          </UiBadge>
        </div>
        <ol v-else class="order-steps">
          <li
            v-for="(step, index) in STEPS"
            :key="step"
            class="order-step"
            :class="{ 'is-done': index < reachedStep, 'is-current': index === reachedStep }"
          >
            <span class="order-step__dot" aria-hidden="true">
              <AppIcon v-if="index <= reachedStep" name="check" :size="11" />
            </span>
            <span class="order-step__label">{{ t(`orders.drawer.progress.${step}`) }}</span>
          </li>
        </ol>
      </section>

      <section class="order-detail__section">
        <h3 class="order-detail__section-title">{{ t('orders.drawer.fields.orderId') }} / {{ t('orders.drawer.fields.customer') }}</h3>
        <dl class="order-detail__grid">
          <div
            v-for="row in detailRows"
            :key="row.key"
            class="order-detail__field"
            :class="{ 'is-wide': row.wide }"
          >
            <dt class="order-detail__label">{{ t(row.labelKey) }}</dt>
            <dd class="order-detail__value" :class="{ mono: row.mono, tabular: row.tabular }">
              {{ row.value }}
            </dd>
          </div>
        </dl>
      </section>
    </div>

    <template #footer>
      <UiButton variant="secondary" @click="onOpenChange(false)">{{ t('common.close') }}</UiButton>
      <PermissionButton
        permission="orders.refund"
        variant="danger"
        :disabled="refundDisabled"
        :loading="props.refunding"
        @click="order && emit('refund', order)"
      >
        <template #icon><AppIcon name="refresh" :size="15" /></template>
        {{ t('orders.drawer.actions.refund') }}
      </PermissionButton>
    </template>
  </UiDrawer>
</template>

<style scoped>
.order-detail {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.order-detail__hero {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--color-brand-500) 14%, var(--color-bg-raised)),
    var(--color-bg-raised)
  );
}

.order-detail__hero-main {
  min-width: 0;
}

.order-detail__amount {
  margin: 0;
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-semibold);
  letter-spacing: -0.02em;
  color: var(--color-text-primary);
}

.order-detail__product {
  margin: var(--space-1) 0 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

.order-detail__badges {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.order-detail__section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.order-detail__section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.order-detail__section-title {
  margin: 0;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-secondary);
  letter-spacing: 0.01em;
}

.risk-meter {
  height: 8px;
  border-radius: var(--radius-full);
  background-color: var(--color-bg-sunken);
  overflow: hidden;
}

.risk-meter__fill {
  display: block;
  height: 100%;
  border-radius: var(--radius-full);
  transition: width var(--motion-duration-slow) var(--motion-easing-emphasized);
}

.risk-meter__fill.is-low {
  background-color: var(--color-solid-success-bg);
}

.risk-meter__fill.is-medium {
  background-color: var(--color-solid-warning-bg);
}

.risk-meter__fill.is-high {
  background-color: var(--color-solid-danger-bg);
}

.order-detail__risk-value {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}

.order-steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.order-step {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}

.order-step::before {
  content: '';
  position: absolute;
  top: 9px;
  left: 22px;
  right: -8px;
  height: 2px;
  background-color: var(--color-border-subtle);
}

.order-step:last-child::before {
  display: none;
}

.order-step.is-done::before,
.order-step.is-current::before {
  background-color: var(--color-brand-500);
}

.order-step__dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: 2px solid var(--color-border-default);
  border-radius: var(--radius-full);
  background-color: var(--color-bg-surface);
  color: var(--color-neutral-0);
  z-index: 1;
}

.order-step.is-done .order-step__dot,
.order-step.is-current .order-step__dot {
  border-color: var(--color-brand-500);
  background-color: var(--color-brand-500);
}

.order-step.is-current .order-step__label {
  color: var(--color-text-primary);
  font-weight: var(--font-weight-medium);
}

.order-detail__terminated {
  display: flex;
}

.order-detail__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3) var(--space-4);
  margin: 0;
  padding: var(--space-4);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-sunken);
}

.order-detail__field {
  min-width: 0;
}

.order-detail__field.is-wide {
  grid-column: 1 / -1;
}

.order-detail__label {
  margin: 0 0 2px;
  font-size: 11px;
  color: var(--color-text-tertiary);
  letter-spacing: 0.02em;
}

.order-detail__value {
  margin: 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
  overflow-wrap: anywhere;
}
</style>
