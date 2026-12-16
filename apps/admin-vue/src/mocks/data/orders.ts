import type {
  Order,
  OrderCategory,
  OrderChannel,
  OrderPriority,
  OrderRegion,
  OrderStatus,
  PaymentMethod,
} from '@/api/types';
import {
  ORDER_CATEGORIES,
  ORDER_CHANNELS,
  ORDER_PRIORITIES,
  ORDER_REGIONS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
} from '@/api/types';
import { DAY_MS, DEMO_NOW, mulberry32 } from './seed';

export const ORDER_COUNT = 100_000;
export const ORDERS_SEED = 0x5eed042;
const ORDER_WINDOW_MS = 180 * DAY_MS;

const GIVEN_NAMES = [
  'Alex', 'Mia', 'Noah', 'Lina', 'Owen', 'Chloe', 'Ethan', 'Zoe', 'Lucas', 'Nora',
  'Kai', 'Ivy', 'Leo', 'Maya', 'Ryan', 'Ella', 'Hugo', 'Sara', 'Theo', 'Ava',
];
const FAMILY_NAMES = [
  'Chen', 'Zhou', 'Lin', 'Wang', 'Li', 'Zhang', 'Liu', 'Yang', 'Wu', 'Xu',
  'Sun', 'Ma', 'Hu', 'Guo', 'He', 'Gao', 'Luo', 'Zheng', 'Liang', 'Song',
];

/** Precomputed and shared across rows so 100k orders do not allocate 100k name strings. */
const CUSTOMERS: readonly string[] = Array.from({ length: 140 }, (_, index) => {
  const given = GIVEN_NAMES[index % GIVEN_NAMES.length]!;
  const family = FAMILY_NAMES[(index * 7 + Math.floor(index / 20)) % FAMILY_NAMES.length]!;
  return `${given} ${family}`;
});

const PRODUCTS: Readonly<Record<OrderCategory, readonly string[]>> = {
  electronics: ['AeroBook 14', 'Pulse Buds Pro', 'NovaCam 4K'],
  apparel: ['Linen Overshirt', 'Trail Runner Jacket', 'Everyday Tee 3-pack'],
  home: ['Ceramic Pour-Over Set', 'Linen Duvet Cover', 'Oak Side Table'],
  beauty: ['Vitamin C Serum', 'Hydrating Cleanser', 'Night Repair Cream'],
  sports: ['Trail Shoe 2', 'Yoga Mat Pro', 'Carbon Badminton Racket'],
  food: ['Single Origin Beans 500g', 'Matcha Starter Kit', 'Olive Oil Reserve 750ml'],
};

const CATEGORY_PRICE_RANGE: Readonly<Record<OrderCategory, readonly [number, number]>> = {
  electronics: [180, 6800],
  apparel: [79, 899],
  home: [59, 2400],
  beauty: [49, 680],
  sports: [39, 1900],
  food: [29, 420],
};

const SALES_REPS: readonly string[] = [
  'Priya Nair',
  'Daniel Kim',
  'Sofia Rossi',
  'Marcus Reed',
  'Hana Sato',
  'Liam Okafor',
  'Elena Petrova',
  'Tom Becker',
];

const STATUS_CUTOFFS: readonly (readonly [OrderStatus, number])[] = [
  ['pending', 0.08],
  ['paid', 0.3],
  ['shipped', 0.56],
  ['completed', 0.9],
  ['refunded', 0.96],
  ['cancelled', 1],
];

const PRIORITY_CUTOFFS: readonly (readonly [OrderPriority, number])[] = [
  ['low', 0.42],
  ['medium', 0.8],
  ['high', 1],
];

function pickWeighted<T>(value: number, cutoffs: readonly (readonly [T, number])[]): T {
  for (const [item, cutoff] of cutoffs) {
    if (value < cutoff) return item;
  }
  return cutoffs[cutoffs.length - 1]![0];
}

/**
 * Generates `count` deterministic orders. The same seed always yields the same
 * rows (including amounts and timestamps) so tests and screenshots are stable.
 */
export function generateOrders(count: number = ORDER_COUNT, seed: number = ORDERS_SEED): Order[] {
  const rng = mulberry32(seed);
  const orders: Order[] = Array.from({ length: count });

  for (let index = 0; index < count; index += 1) {
    const category = ORDER_CATEGORIES[Math.floor(rng() * ORDER_CATEGORIES.length)]!;
    const product = PRODUCTS[category][Math.floor(rng() * PRODUCTS[category].length)]!;
    const units = 1 + Math.floor(Math.pow(rng(), 1.8) * 5);
    const [minPrice, maxPrice] = CATEGORY_PRICE_RANGE[category];
    const unitPrice = minPrice + (maxPrice - minPrice) * Math.pow(rng(), 2.2);
    const amount = Math.round(unitPrice * units * 100) / 100;

    const status = pickWeighted(rng(), STATUS_CUTOFFS);
    const priority = pickWeighted(rng(), PRIORITY_CUTOFFS);
    const region: OrderRegion = ORDER_REGIONS[Math.floor(rng() * ORDER_REGIONS.length)]!;
    const channel: OrderChannel = ORDER_CHANNELS[Math.floor(rng() * ORDER_CHANNELS.length)]!;
    const paymentMethod: PaymentMethod = PAYMENT_METHODS[Math.floor(rng() * PAYMENT_METHODS.length)]!;
    const customer = CUSTOMERS[Math.floor(rng() * CUSTOMERS.length)]!;
    const salesRep = SALES_REPS[Math.floor(rng() * SALES_REPS.length)]!;
    const createdAt = DEMO_NOW - Math.floor(rng() * ORDER_WINDOW_MS);
    const riskScore = Math.round(rng() * 100);

    orders[index] = {
      id: `ORD-${2_400_001 + index}`,
      customer,
      product,
      category,
      region,
      channel,
      amount,
      status,
      priority,
      createdAt,
      salesRep,
      riskScore,
      paymentMethod,
      units,
    };
  }

  return orders;
}

let cachedOrders: Order[] | null = null;

export function getCachedOrders(): Order[] | null {
  return cachedOrders;
}

export function resetOrdersCache(): void {
  cachedOrders = null;
}

/**
 * Loads the 100k-row dataset once per session. Generation is synchronous but
 * yields one macrotask first so the loading state can paint.
 */
export async function loadOrders(count: number = ORDER_COUNT): Promise<Order[]> {
  if (count === ORDER_COUNT && cachedOrders) return cachedOrders;
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
  const rows = generateOrders(count);
  if (count === ORDER_COUNT) cachedOrders = rows;
  return rows;
}

export const ORDER_STATUS_KEYS = ORDER_STATUSES;
export const ORDER_PRIORITY_KEYS = ORDER_PRIORITIES;

const ORDER_ID_BASE = 2_400_001;

/** O(1) lookup for the generated id format (`ORD-2400001`), falling back to a scan. */
export function findOrderById(rows: readonly Order[], id: string): Order | undefined {
  const match = /^ORD-(\d+)$/.exec(id);
  if (match) {
    const index = Number(match[1]) - ORDER_ID_BASE;
    const candidate = index >= 0 && index < rows.length ? rows[index] : undefined;
    if (candidate && candidate.id === id) return candidate;
  }
  return rows.find((row) => row.id === id);
}
