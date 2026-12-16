import type { Role } from '@/permissions';

/* ------------------------------------------------------------------ orders */

export const ORDER_STATUSES = [
  'pending',
  'paid',
  'shipped',
  'completed',
  'refunded',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_PRIORITIES = ['low', 'medium', 'high'] as const;
export type OrderPriority = (typeof ORDER_PRIORITIES)[number];

export const ORDER_CATEGORIES = [
  'electronics',
  'apparel',
  'home',
  'beauty',
  'sports',
  'food',
] as const;
export type OrderCategory = (typeof ORDER_CATEGORIES)[number];

export const ORDER_REGIONS = ['east', 'south', 'north', 'west', 'central', 'overseas'] as const;
export type OrderRegion = (typeof ORDER_REGIONS)[number];

export const ORDER_CHANNELS = ['web', 'app', 'marketplace', 'retail'] as const;
export type OrderChannel = (typeof ORDER_CHANNELS)[number];

export const PAYMENT_METHODS = ['card', 'wallet', 'transfer', 'cod'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface Order {
  id: string;
  customer: string;
  product: string;
  category: OrderCategory;
  region: OrderRegion;
  channel: OrderChannel;
  /** Order total in CNY. */
  amount: number;
  status: OrderStatus;
  priority: OrderPriority;
  /** Epoch milliseconds. */
  createdAt: number;
  salesRep: string;
  /** 0–100; higher means riskier. */
  riskScore: number;
  paymentMethod: PaymentMethod;
  units: number;
}

export type BulkAction = 'export' | 'refund';

export interface BulkActionRequest {
  action: BulkAction;
  count: number;
  all?: boolean;
  ids?: string[];
}

export interface BulkActionResult {
  jobId: string;
  action: BulkAction;
  accepted: number;
  queuedAt: number;
}

/* --------------------------------------------------------------- approvals */

export const APPROVAL_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const REQUEST_TYPES = ['purchase', 'reimbursement', 'travel', 'software'] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];

export const DEPARTMENTS = [
  'engineering',
  'design',
  'marketing',
  'sales',
  'operations',
  'finance',
] as const;
export type DepartmentId = (typeof DEPARTMENTS)[number];

export const APPROVAL_PRIORITIES = ['low', 'normal', 'high'] as const;
export type ApprovalPriority = (typeof APPROVAL_PRIORITIES)[number];

export const CURRENCIES = ['CNY', 'USD', 'EUR'] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const AUDIT_ACTIONS = [
  'submitted',
  'approved',
  'rejected',
  'commented',
  'policy_check',
  'override',
  'created',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditActorRole = Role | 'system' | 'requester';

export interface AuditEvent {
  id: string;
  at: number;
  actor: string;
  role: AuditActorRole;
  action: AuditAction;
  comment?: string;
}

/** Values held by the schema-driven approval form: strings and booleans only. */
export type FormValue = string | boolean;
export type FormValues = Record<string, FormValue>;

export interface ApprovalRequest {
  id: string;
  title: string;
  requestType: RequestType;
  requester: string;
  department: DepartmentId;
  amount: number;
  currency: CurrencyCode;
  status: ApprovalStatus;
  priority: ApprovalPriority;
  submittedAt: number;
  updatedAt: number;
  values: FormValues;
  audit: AuditEvent[];
}

/** Wire payload for a decision: number fields may travel as numbers and are normalised server-side. */
export type DecisionFormValues = Record<string, string | number | boolean>;

export interface DecisionRequest {
  decision: 'approve' | 'reject';
  comment: string;
  override?: boolean;
  values?: DecisionFormValues;
}

export interface ApprovalDecisionResult {
  item: ApprovalRequest;
}

export interface ApprovalListResult {
  items: ApprovalRequest[];
}

export interface ApprovalDetailResult {
  item: ApprovalRequest;
}

/* --------------------------------------------------------------- dashboard */

export const DASHBOARD_RANGES = ['7d', '30d', '90d', '12m'] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];

export const KPI_IDS = ['gmv', 'orders', 'approvalTime', 'fulfillment'] as const;
export type KpiId = (typeof KPI_IDS)[number];

export type KpiUnit = 'currency' | 'count' | 'hours' | 'ratio';

export interface Kpi {
  id: KpiId;
  value: number;
  unit: KpiUnit;
  /** Relative change vs previous period (0.084 = +8.4%). */
  deltaPct: number;
  /** Small series used for the card sparkline. */
  trend: number[];
}

export interface TrendPoint {
  /** Epoch milliseconds used for the axis label. */
  ts: number;
  current: number;
  previous: number;
}

export interface BreakdownSlice {
  key: OrderCategory;
  value: number;
}

export interface DashboardPayload {
  range: DashboardRange;
  kpis: Kpi[];
  trend: TrendPoint[];
  breakdown: BreakdownSlice[];
  updatedAt: number;
}

/* ------------------------------------------------------------------ errors */

export interface ApiErrorBody {
  message: string;
  code?: string;
  details?: Record<string, unknown>;
}
