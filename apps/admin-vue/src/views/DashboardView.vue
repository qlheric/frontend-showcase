<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { UiButton, UiCard } from '@showcase/ui-vue';
import { useDashboardQuery } from '@/api/queries';
import {
  DASHBOARD_RANGES,
  ORDER_CATEGORIES,
  type DashboardRange,
  type Kpi,
  type OrderCategory,
} from '@/api/types';
import AppIcon from '@/components/AppIcon.vue';
import EChart from '@/components/EChart.vue';
import PageHeader from '@/components/PageHeader.vue';
import SegmentedControl from '@/components/SegmentedControl.vue';
import StateBlock from '@/components/StateBlock.vue';
import { buildBreakdownOption, buildTrendOption } from '@/features/dashboard/chartOptions';
import { useChartTheme } from '@/features/dashboard/chartTheme';
import { useFormatters } from '@/i18n/format';

const { t } = useI18n();
const fmt = useFormatters();
const chartTheme = useChartTheme();

const range = ref<DashboardRange>('30d');
const query = useDashboardQuery(range);

const data = computed(() => query.data.value);
const isInitialLoading = computed(() => query.isPending.value && !data.value);
const isError = computed(() => query.status.value === 'error');
const isEmpty = computed(
  () => !isInitialLoading.value && !isError.value && (data.value?.kpis.length ?? 0) === 0,
);

const rangeOptions = computed(() =>
  DASHBOARD_RANGES.map((value) => ({ value, label: t(`dashboard.range.${value}`) })),
);

const KPI_LABEL_KEYS: Record<Kpi['id'], string> = {
  gmv: 'dashboard.kpi.gmv',
  orders: 'dashboard.kpi.orders',
  approvalTime: 'dashboard.kpi.approvalTime',
  fulfillment: 'dashboard.kpi.fulfillment',
};

const categoryLabels = computed(
  () =>
    Object.fromEntries(
      ORDER_CATEGORIES.map((category) => [category, t(`orders.category.${category}`)]),
    ) as Record<OrderCategory, string>,
);

const trendLabels = computed(() => {
  const points = data.value?.trend ?? [];
  const format = range.value === '12m' ? 'month' : 'monthDay';
  return points.map((point) => fmt.dateTime(point.ts, format));
});

const trendOption = computed(() =>
  buildTrendOption({
    trend: data.value?.trend ?? [],
    labels: trendLabels.value,
    theme: chartTheme.value,
    formatValue: (value) => fmt.currency(value, 'CNY'),
    formatAxis: (value) => fmt.compact(value),
    seriesNames: {
      current: t('dashboard.trend.current'),
      previous: t('dashboard.trend.previous'),
    },
  }),
);

const breakdownSlices = computed(() => data.value?.breakdown ?? []);
const breakdownTotal = computed(() =>
  breakdownSlices.value.reduce((total, slice) => total + slice.value, 0),
);

const breakdownOption = computed(() =>
  buildBreakdownOption({
    slices: breakdownSlices.value,
    labels: categoryLabels.value,
    theme: chartTheme.value,
    formatValue: (value) => fmt.currency(value, 'CNY'),
  }),
);

const breakdownLegend = computed(() => {
  const total = breakdownTotal.value || 1;
  return breakdownSlices.value.map((slice, index) => ({
    key: slice.key,
    label: categoryLabels.value[slice.key],
    value: slice.value,
    share: slice.value / total,
    color: chartTheme.value.series[index % chartTheme.value.series.length],
  }));
});

function kpiValue(kpi: Kpi): string {
  switch (kpi.unit) {
    case 'currency':
      return fmt.currency(kpi.value, 'CNY');
    case 'count':
      return fmt.integer(kpi.value);
    case 'hours':
      return t('dashboard.kpi.hoursValue', { value: fmt.number(kpi.value) });
    case 'ratio':
      return fmt.percent(kpi.value);
  }
}

function isPositiveDelta(kpi: Kpi): boolean {
  if (kpi.deltaPct === 0) return true;
  // For approval time, lower is better.
  return kpi.id === 'approvalTime' ? kpi.deltaPct < 0 : kpi.deltaPct > 0;
}

function deltaLabel(kpi: Kpi): string {
  const abs = fmt.percent(Math.abs(kpi.deltaPct));
  if (kpi.deltaPct > 0) return t('dashboard.kpi.deltaUp', { value: abs });
  if (kpi.deltaPct < 0) return t('dashboard.kpi.deltaDown', { value: abs });
  return t('dashboard.kpi.deltaFlat');
}

function sparklinePoints(values: number[]): string {
  if (values.length < 2) return '';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 28 - ((value - min) / span) * 24;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function refresh(): void {
  void query.refetch();
}

function handleKpiMove(event: MouseEvent): void {
  const el = event.currentTarget as HTMLElement | null;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const rx = ((y / rect.height) - 0.5) * -7;
  const ry = ((x / rect.width) - 0.5) * 7;
  el.style.setProperty('--mx', `${x}px`);
  el.style.setProperty('--my', `${y}px`);
  el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
  el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
}

function handleKpiLeave(event: MouseEvent): void {
  const el = event.currentTarget as HTMLElement | null;
  if (!el) return;
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
}
</script>

<template>
  <div class="page dashboard">
    <PageHeader :title="t('dashboard.title')" :subtitle="t('dashboard.subtitle')">
      <template #actions>
        <SegmentedControl
          v-model="range"
          :options="rangeOptions"
          :ariaLabel="t('dashboard.range.label')"
        />
        <UiButton
          variant="secondary"
          size="sm"
          :loading="query.isLoading.value && !isInitialLoading"
          @click="refresh"
        >
          <template #icon><AppIcon name="refresh" :size="15" /></template>
          {{ t('dashboard.refresh') }}
        </UiButton>
      </template>
    </PageHeader>

    <!-- Loading -->
    <div v-if="isInitialLoading" class="dashboard__loading" role="status" aria-busy="true">
      <span class="sr-only">{{ t('dashboard.loading') }}</span>
      <div class="kpi-grid" aria-hidden="true">
        <div v-for="index in 4" :key="index" class="kpi-card kpi-card--skeleton">
          <div class="skeleton kpi-skeleton__label" />
          <div class="skeleton kpi-skeleton__value" />
          <div class="skeleton kpi-skeleton__meta" />
        </div>
      </div>
      <div class="dashboard__charts" aria-hidden="true">
        <div class="skeleton dashboard__chart-skeleton" />
        <div class="skeleton dashboard__chart-skeleton" />
      </div>
    </div>

    <!-- Error -->
    <StateBlock
      v-else-if="isError"
      tone="error"
      :title="t('dashboard.errorTitle')"
      :description="t('dashboard.errorDesc')"
    >
      <UiButton variant="secondary" @click="refresh">
        <template #icon><AppIcon name="refresh" :size="15" /></template>
        {{ t('common.retry') }}
      </UiButton>
    </StateBlock>

    <!-- Empty -->
    <StateBlock
      v-else-if="isEmpty"
      tone="empty"
      :title="t('dashboard.emptyTitle')"
      :description="t('dashboard.emptyDesc')"
    />

    <!-- Content -->
    <template v-else-if="data">
      <section class="kpi-grid" :aria-label="t('dashboard.title')">
        <article
          v-for="kpi in data.kpis"
          :key="kpi.id"
          class="kpi-card"
          @mousemove="handleKpiMove"
          @mouseleave="handleKpiLeave"
        >
          <div class="kpi-card__top">
            <h2 class="kpi-card__label">{{ t(KPI_LABEL_KEYS[kpi.id]) }}</h2>
            <span
              class="kpi-delta"
              :class="isPositiveDelta(kpi) ? 'is-positive' : 'is-negative'"
              :aria-label="deltaLabel(kpi)"
              :title="deltaLabel(kpi)"
            >
              <AppIcon v-if="kpi.deltaPct !== 0" :name="kpi.deltaPct > 0 ? 'arrow-up' : 'arrow-down'" :size="12" />
              <span aria-hidden="true">{{ fmt.percent(Math.abs(kpi.deltaPct)) }}</span>
            </span>
          </div>
          <p class="kpi-card__value tabular">{{ kpiValue(kpi) }}</p>
          <div class="kpi-card__bottom">
            <svg
              class="kpi-spark"
              viewBox="0 0 100 32"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              <polyline
                v-if="sparklinePoints(kpi.trend)"
                :points="sparklinePoints(kpi.trend)"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                vector-effect="non-scaling-stroke"
              />
            </svg>
            <span class="kpi-card__hint">{{ deltaLabel(kpi) }}</span>
          </div>
        </article>
      </section>

      <div class="dashboard__charts">
        <UiCard class="chart-card" padding="md">
          <template #header>
            <div class="chart-card__header">
              <div>
                <h2 class="chart-card__title">{{ t('dashboard.trend.title') }}</h2>
                <p class="chart-card__subtitle">{{ t('dashboard.trend.subtitle') }}</p>
              </div>
              <ul class="chart-legend">
                <li class="chart-legend__item">
                  <span class="chart-legend__swatch chart-legend__swatch--solid" aria-hidden="true" />
                  {{ t('dashboard.trend.current') }}
                </li>
                <li class="chart-legend__item">
                  <span class="chart-legend__swatch chart-legend__swatch--dashed" aria-hidden="true" />
                  {{ t('dashboard.trend.previous') }}
                </li>
              </ul>
            </div>
          </template>
          <EChart
            :option="trendOption"
            :ariaLabel="t('dashboard.trend.aria')"
            height="288px"
          />
        </UiCard>

        <UiCard class="chart-card" padding="md">
          <template #header>
            <div class="chart-card__header">
              <div>
                <h2 class="chart-card__title">{{ t('dashboard.breakdown.title') }}</h2>
                <p class="chart-card__subtitle">{{ t('dashboard.breakdown.subtitle') }}</p>
              </div>
            </div>
          </template>
          <div v-if="breakdownSlices.length > 0" class="donut">
            <div class="donut__chart">
              <EChart
                :option="breakdownOption"
                :ariaLabel="t('dashboard.breakdown.aria')"
                height="212px"
              />
              <div class="donut__center" aria-hidden="true">
                <span class="donut__total">{{ fmt.compact(breakdownTotal) }}</span>
                <span class="donut__unit">CNY</span>
              </div>
            </div>
            <ul class="donut__legend">
              <li v-for="row in breakdownLegend" :key="row.key" class="donut__row">
                <span class="donut__dot" :style="{ backgroundColor: row.color }" aria-hidden="true" />
                <span class="donut__name">{{ row.label }}</span>
                <span class="donut__value tabular">{{ fmt.compact(row.value) }}</span>
                <span class="donut__share tabular">{{ fmt.percent(row.share) }}</span>
              </li>
            </ul>
          </div>
          <StateBlock v-else tone="empty" compact :title="t('state.emptyTitle')" />
        </UiCard>
      </div>

      <p class="dashboard__updated">
        <AppIcon name="clock" :size="14" />
        <span>{{ t('dashboard.updatedAt', { time: fmt.dateTime(data.updatedAt, 'time') }) }}</span>
      </p>
    </template>
  </div>
</template>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: var(--layout-section-gap);
  min-height: 100%;
}

.dashboard__loading {
  display: flex;
  flex-direction: column;
  gap: var(--layout-section-gap);
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-4);
}

.kpi-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--card-padding);
  border: 1px solid var(--card-border);
  border-radius: var(--radius-xl);
  background:
    radial-gradient(220px circle at var(--mx, 50%) var(--my, 0%), color-mix(in srgb, var(--color-brand-400) 18%, transparent), transparent 72%),
    color-mix(in srgb, var(--card-bg) 92%, transparent);
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, var(--color-brand-400) 24%, transparent),
    0 16px 32px -24px color-mix(in srgb, var(--color-brand-500) 40%, transparent);
  transform: perspective(900px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
  transition:
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    transform 180ms cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow var(--motion-duration-fast) var(--motion-easing-standard);
}

.kpi-card::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 2px;
  background: linear-gradient(90deg, var(--color-brand-400), var(--color-chart-2), transparent 88%);
  opacity: 0.72;
}

.kpi-card:hover {
  border-color: var(--color-border-brand);
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, var(--color-brand-400) 38%, transparent),
    0 20px 36px -22px color-mix(in srgb, var(--color-brand-500) 56%, transparent);
}

.kpi-card--skeleton {
  min-height: 148px;
}

.kpi-skeleton__label {
  width: 45%;
  height: 12px;
}

.kpi-skeleton__value {
  width: 72%;
  height: 30px;
}

.kpi-skeleton__meta {
  width: 55%;
  height: 28px;
  margin-top: auto;
}

.kpi-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.kpi-card__label {
  margin: 0;
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-tertiary);
  letter-spacing: 0.02em;
}

.kpi-delta {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 7px;
  border-radius: var(--radius-full);
  font-size: 11px;
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.kpi-delta.is-positive {
  background-color: var(--color-feedback-success-bg);
  color: var(--color-feedback-success-text);
}

.kpi-delta.is-negative {
  background-color: var(--color-feedback-danger-bg);
  color: var(--color-feedback-danger-text);
}

.kpi-card__value {
  margin: 0;
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-semibold);
  letter-spacing: -0.02em;
  line-height: var(--font-line-height-tight);
  color: var(--color-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kpi-card__bottom {
  display: flex;
  align-items: flex-end;
  gap: var(--space-3);
  margin-top: auto;
}

.kpi-spark {
  flex: 1 1 auto;
  height: 30px;
  min-width: 0;
  color: var(--color-chart-1);
  opacity: 0.9;
}

.kpi-card__hint {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--color-text-tertiary);
  white-space: nowrap;
}

.dashboard__charts {
  display: grid;
  grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr);
  gap: var(--layout-section-gap);
}

.dashboard__chart-skeleton {
  height: 352px;
  border-radius: var(--card-radius);
}

.chart-card {
  min-width: 0;
}

.chart-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  width: 100%;
}

.chart-card__title {
  margin: 0;
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}

.chart-card__subtitle {
  margin: 2px 0 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}

.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.chart-legend__item {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
}

.chart-legend__swatch {
  display: inline-block;
  width: 18px;
  height: 0;
  border-top: 2.5px solid var(--color-chart-1);
}

.chart-legend__swatch--dashed {
  border-top-style: dashed;
  border-top-color: var(--color-chart-6);
}

.donut {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.donut__chart {
  position: relative;
}

.donut__center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  pointer-events: none;
}

.donut__total {
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-semibold);
  letter-spacing: -0.02em;
  color: var(--color-text-primary);
  font-variant-numeric: tabular-nums;
}

.donut__unit {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--color-text-tertiary);
}

.donut__legend {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2) var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.donut__row {
  display: grid;
  grid-template-columns: 8px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-size-xs);
}

.donut__dot {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-full);
}

.donut__name {
  color: var(--color-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.donut__value {
  color: var(--color-text-primary);
  font-weight: var(--font-weight-medium);
}

.donut__share {
  color: var(--color-text-tertiary);
  min-width: 44px;
  text-align: right;
}

.dashboard__updated {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}

@media (max-width: 1180px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dashboard__charts {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 560px) {
  .kpi-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
