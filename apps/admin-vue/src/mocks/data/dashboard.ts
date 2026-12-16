import type {
  BreakdownSlice,
  DashboardPayload,
  DashboardRange,
  Kpi,
  TrendPoint,
} from '@/api/types';
import { ORDER_CATEGORIES } from '@/api/types';
import { hashString, mulberry32 } from './seed';

const RANGE_SEED: Record<DashboardRange, number> = {
  '7d': 7_001,
  '30d': 30_002,
  '90d': 90_003,
  '12m': 120_004,
};

/** Base value per bucket for each range. */
const RANGE_BASE: Record<DashboardRange, number> = {
  '7d': 372_000,
  '30d': 358_000,
  '90d': 2_540_000,
  '12m': 10_800_000,
};

function buildTimestamps(range: DashboardRange): number[] {
  const year = 2026;
  const month = 11; // December
  const day = 15;
  switch (range) {
    case '7d':
      return Array.from({ length: 7 }, (_, index) => Date.UTC(year, month, day - (6 - index)));
    case '30d':
      return Array.from({ length: 30 }, (_, index) => Date.UTC(year, month, day - (29 - index)));
    case '90d':
      return Array.from({ length: 13 }, (_, index) => Date.UTC(year, month, day - (12 - index) * 7));
    case '12m':
      return Array.from({ length: 12 }, (_, index) => Date.UTC(year, month - (11 - index), 1));
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function tail(values: number[], count = 8): number[] {
  if (values.length <= count) return [...values];
  return values.slice(values.length - count);
}

function sparkSeries(center: number, spread: number, rng: () => number): number[] {
  return Array.from({ length: 8 }, (_, index) =>
    round2(center * (1 + spread * Math.sin(index * 1.1 + 0.4) + (rng() - 0.5) * spread * 0.6)),
  );
}

/**
 * Deterministic dashboard payload for a range. `empty` returns the shape an
 * empty dataset would produce so the UI empty state can be exercised.
 */
export function buildDashboardPayload(range: DashboardRange, empty = false): DashboardPayload {
  const updatedAt = Date.now();
  if (empty) {
    return { range, kpis: [], trend: [], breakdown: [], updatedAt };
  }

  const rng = mulberry32(hashString(`dashboard:${range}:${RANGE_SEED[range]}`));
  const stamps = buildTimestamps(range);
  const base = RANGE_BASE[range];

  const trend: TrendPoint[] = stamps.map((ts, index) => {
    const seasonal = 1 + 0.09 * Math.sin(index * 0.9 + 0.5) + 0.04 * Math.cos(index * 0.55);
    const drift = 1 + 0.006 * index;
    const current = Math.round(base * seasonal * drift * (0.9 + rng() * 0.2));
    const previous = Math.round(
      base * (0.86 + 0.1 * Math.sin(index * 0.8 + 1.2)) * (0.92 + rng() * 0.14),
    );
    return { ts, current, previous };
  });

  const currentValues = trend.map((point) => point.current);
  const previousValues = trend.map((point) => point.previous);
  const gmv = currentValues.reduce((total, value) => total + value, 0);
  const previousGmv = previousValues.reduce((total, value) => total + value, 0);

  const orders = Math.round(gmv / (380 + rng() * 80));
  const previousOrders = Math.round(previousGmv / (390 + rng() * 60));

  const approvalTime = round2(16 + rng() * 6);
  const previousApprovalTime = round2(19 + rng() * 7);

  const fulfillment = round4(0.915 + rng() * 0.06);
  const previousFulfillment = round4(fulfillment - (0.005 + rng() * 0.03));

  const kpis: Kpi[] = [
    {
      id: 'gmv',
      value: gmv,
      unit: 'currency',
      deltaPct: round4((gmv - previousGmv) / previousGmv),
      trend: tail(currentValues),
    },
    {
      id: 'orders',
      value: orders,
      unit: 'count',
      deltaPct: round4((orders - previousOrders) / previousOrders),
      trend: tail(currentValues.map((value) => Math.round(value / 420))),
    },
    {
      id: 'approvalTime',
      value: approvalTime,
      unit: 'hours',
      deltaPct: round4((approvalTime - previousApprovalTime) / previousApprovalTime),
      trend: sparkSeries(approvalTime, 0.12, rng),
    },
    {
      id: 'fulfillment',
      value: fulfillment,
      unit: 'ratio',
      deltaPct: round4((fulfillment - previousFulfillment) / previousFulfillment),
      trend: sparkSeries(fulfillment, 0.018, rng),
    },
  ];

  const weights = ORDER_CATEGORIES.map(() => 0.6 + rng());
  const totalWeight = weights.reduce((total, weight) => total + weight, 0);
  const breakdown: BreakdownSlice[] = ORDER_CATEGORIES.map((key, index) => ({
    key,
    value: Math.round(gmv * (weights[index]! / totalWeight)),
  }));

  return { range, kpis, trend, breakdown, updatedAt };
}
