import type {
  ApprovalPriority,
  ApprovalRequest,
  ApprovalStatus,
  AuditAction,
  AuditEvent,
  CurrencyCode,
  DecisionFormValues,
  DepartmentId,
  FormValues,
  RequestType,
} from '@/api/types';
import { APPROVAL_SCHEMA } from '@/features/approvals/schema';
import { getDefaultValues } from '@/features/approvals/engine';
import type { Role } from '@/permissions';
import { DEMO_NOW } from './seed';

const HOUR_MS = 60 * 60 * 1000;
const BASE_VALUES = getDefaultValues(APPROVAL_SCHEMA);

interface SeedSpec {
  id: string;
  title: string;
  requestType: RequestType;
  requester: string;
  department: DepartmentId;
  costCenter: string;
  amount: number;
  currency?: CurrencyCode;
  status: ApprovalStatus;
  priority?: ApprovalPriority;
  urgency: 'low' | 'normal' | 'high';
  submittedAgoHours: number;
  vendor?: string;
  budgetCode?: string;
  travelDestination?: string;
  travelDays?: string;
  hasReceipts?: boolean;
  justification?: string;
  notify?: boolean;
  decidedBy?: { name: string; role: Role };
  decisionHoursAfter?: number;
  decisionComment?: string;
}

const PENDING_SPECS: SeedSpec[] = [
  {
    id: 'APR-2026-0120',
    title: 'Q1 analytics workstations',
    requestType: 'purchase',
    requester: 'Grace Tan',
    department: 'engineering',
    costCenter: 'ENG_DATA',
    amount: 48_600,
    status: 'pending',
    priority: 'high',
    urgency: 'normal',
    submittedAgoHours: 2,
    vendor: 'Northwind Systems',
    budgetCode: 'ENG-2048',
    hasReceipts: true,
    justification:
      'Replacing ten rendering workstations that fail GPU benchmarks for the Q1 analytics dashboards and model evaluation pipeline.',
    notify: true,
  },
  {
    id: 'APR-2026-0119',
    title: 'Design systems conference travel',
    requestType: 'travel',
    requester: 'Iris Park',
    department: 'design',
    costCenter: 'DES_CORE',
    amount: 6_800,
    status: 'pending',
    priority: 'normal',
    urgency: 'normal',
    submittedAgoHours: 5,
    travelDestination: 'Singapore',
    travelDays: '4',
  },
  {
    id: 'APR-2026-0118',
    title: 'Customer summit team offsite',
    requestType: 'reimbursement',
    requester: 'Diego Alvarez',
    department: 'sales',
    costCenter: 'SLS_ENTERPRISE',
    amount: 12_400,
    status: 'pending',
    priority: 'normal',
    urgency: 'normal',
    submittedAgoHours: 9,
    hasReceipts: true,
    justification:
      'Flights and accommodation for three account executives attending the annual customer summit in Shanghai.',
  },
  {
    id: 'APR-2026-0117',
    title: 'Figma organization renewal',
    requestType: 'software',
    requester: 'Nina Patel',
    department: 'design',
    costCenter: 'DES_RESEARCH',
    amount: 18_200,
    status: 'pending',
    priority: 'low',
    urgency: 'low',
    submittedAgoHours: 14,
    vendor: 'Figma Inc.',
    budgetCode: 'DES-3100',
    justification:
      'Annual renewal of 24 editor seats for the product design organisation; consolidates three overlapping team plans.',
  },
  {
    id: 'APR-2026-0116',
    title: 'Incident response tooling',
    requestType: 'purchase',
    requester: 'Omar Haddad',
    department: 'engineering',
    costCenter: 'ENG_SECURITY',
    amount: 26_500,
    status: 'pending',
    priority: 'normal',
    urgency: 'normal',
    submittedAgoHours: 20,
    vendor: 'Sentinel Labs',
    budgetCode: 'ENG-7741',
    hasReceipts: true,
    justification:
      'Annual license for incident response runbooks and on-call escalation tooling used by the security team.',
  },
  {
    id: 'APR-2026-0115',
    title: 'Brand campaign photography',
    requestType: 'purchase',
    requester: 'Chloe Martin',
    department: 'marketing',
    costCenter: 'MKT_BRAND',
    amount: 9_800,
    status: 'pending',
    priority: 'low',
    urgency: 'normal',
    submittedAgoHours: 27,
    vendor: 'Studio Northlight',
    hasReceipts: true,
  },
  {
    id: 'APR-2026-0114',
    title: 'Emergency data centre maintenance',
    requestType: 'purchase',
    requester: 'Ravi Menon',
    department: 'engineering',
    costCenter: 'ENG_PLATFORM',
    amount: 88_000,
    status: 'pending',
    priority: 'high',
    urgency: 'high',
    submittedAgoHours: 33,
    vendor: 'Helix Facilities',
    budgetCode: 'ENG-5520',
    hasReceipts: true,
    justification:
      'Unplanned replacement of two failing power distribution units in the primary data centre; the downtime window is scheduled for this weekend.',
    notify: true,
  },
  {
    // Intentionally missing budgetCode while the amount is above 10,000:
    // it demonstrates validation gating and the admin-only policy override.
    id: 'APR-2026-0113',
    title: 'Sales team laptops',
    requestType: 'purchase',
    requester: 'Sofia Rossi',
    department: 'sales',
    costCenter: 'SLS_SMB',
    amount: 23_200,
    status: 'pending',
    priority: 'normal',
    urgency: 'normal',
    submittedAgoHours: 40,
    vendor: 'Northwind Systems',
    hasReceipts: true,
    justification: 'Refresh of six laptops for new SMB account executives joining next month.',
  },
];

const DECIDED_SPECS: SeedSpec[] = [
  {
    id: 'APR-2026-0112',
    title: 'Customer success headset refresh',
    requestType: 'purchase',
    requester: 'Hana Sato',
    department: 'operations',
    costCenter: 'OPS_SUPPORT',
    amount: 7_400,
    status: 'approved',
    priority: 'normal',
    urgency: 'normal',
    submittedAgoHours: 48,
    vendor: 'Acme Voice',
    hasReceipts: true,
    decidedBy: { name: 'Alex Chen', role: 'admin' },
  },
  {
    id: 'APR-2026-0111',
    title: 'Growth analytics subscription',
    requestType: 'software',
    requester: 'Liam Okafor',
    department: 'marketing',
    costCenter: 'MKT_GROWTH',
    amount: 15_600,
    status: 'approved',
    priority: 'normal',
    urgency: 'normal',
    submittedAgoHours: 56,
    vendor: 'MetricLayer',
    budgetCode: 'MKT-2201',
    justification:
      'Twelve-month subscription for funnel analytics covering paid acquisition and lifecycle reporting.',
    decidedBy: { name: 'Alex Chen', role: 'admin' },
  },
  {
    id: 'APR-2026-0110',
    title: 'Quarterly finance close travel',
    requestType: 'travel',
    requester: 'Elena Petrova',
    department: 'finance',
    costCenter: 'FIN_CONTROL',
    amount: 5_200,
    status: 'approved',
    priority: 'normal',
    urgency: 'normal',
    submittedAgoHours: 70,
    travelDestination: 'Hong Kong',
    travelDays: '3',
    decidedBy: { name: 'Alex Chen', role: 'admin' },
  },
  {
    id: 'APR-2026-0109',
    title: 'Launch week team lunch',
    requestType: 'reimbursement',
    requester: 'Tom Becker',
    department: 'engineering',
    costCenter: 'ENG_PLATFORM',
    amount: 1_860,
    status: 'approved',
    priority: 'low',
    urgency: 'low',
    submittedAgoHours: 80,
    hasReceipts: true,
    decidedBy: { name: 'Mia Zhou', role: 'operator' },
    decisionHoursAfter: 4,
    decisionComment: 'Approved within the team morale budget.',
  },
  {
    id: 'APR-2026-0108',
    title: 'Ergonomic chairs for design studio',
    requestType: 'purchase',
    requester: 'Nina Patel',
    department: 'design',
    costCenter: 'DES_CORE',
    amount: 15_200,
    status: 'approved',
    priority: 'normal',
    urgency: 'normal',
    submittedAgoHours: 96,
    vendor: 'Herman & Co',
    budgetCode: 'DES-2048',
    hasReceipts: true,
    justification:
      'Eight ergonomic chairs for the design studio following the annual workspace assessment.',
    decidedBy: { name: 'Alex Chen', role: 'admin' },
  },
  {
    id: 'APR-2026-0107',
    title: 'On-call stipend pilot',
    requestType: 'reimbursement',
    requester: 'Priya Nair',
    department: 'operations',
    costCenter: 'OPS_FULFILL',
    amount: 6_400,
    status: 'approved',
    priority: 'normal',
    urgency: 'normal',
    submittedAgoHours: 110,
    hasReceipts: true,
    decidedBy: { name: 'Alex Chen', role: 'admin' },
  },
  {
    id: 'APR-2026-0106',
    title: 'Regional sales workshop',
    requestType: 'travel',
    requester: 'Diego Alvarez',
    department: 'sales',
    costCenter: 'SLS_ENTERPRISE',
    amount: 9_300,
    status: 'approved',
    priority: 'normal',
    urgency: 'normal',
    submittedAgoHours: 130,
    travelDestination: 'Chengdu',
    travelDays: '5',
    decidedBy: { name: 'Alex Chen', role: 'admin' },
  },
  {
    id: 'APR-2026-0105',
    title: 'Premium coffee subscription',
    requestType: 'purchase',
    requester: 'Chloe Martin',
    department: 'marketing',
    costCenter: 'MKT_BRAND',
    amount: 3_600,
    status: 'rejected',
    priority: 'low',
    urgency: 'normal',
    submittedAgoHours: 52,
    vendor: 'Bean & Co.',
    hasReceipts: true,
    decidedBy: { name: 'Alex Chen', role: 'admin' },
    decisionHoursAfter: 6,
    decisionComment: 'Not aligned with the Q4 budget freeze on office perks.',
  },
  {
    id: 'APR-2026-0104',
    title: 'Trade show sponsorship',
    requestType: 'purchase',
    requester: 'Liam Okafor',
    department: 'marketing',
    costCenter: 'MKT_GROWTH',
    amount: 46_000,
    status: 'rejected',
    priority: 'high',
    urgency: 'normal',
    submittedAgoHours: 62,
    vendor: 'Expo Group',
    budgetCode: 'MKT-3001',
    hasReceipts: true,
    justification:
      'Platinum sponsorship of the regional e-commerce trade show to increase enterprise leads.',
    decidedBy: { name: 'Alex Chen', role: 'admin' },
    decisionHoursAfter: 8,
    decisionComment:
      'Sponsorship package exceeds the approved marketing plan; resubmit with a smaller tier.',
  },
  {
    id: 'APR-2026-0103',
    title: 'Standing desks for support',
    requestType: 'purchase',
    requester: 'Hana Sato',
    department: 'operations',
    costCenter: 'OPS_SUPPORT',
    amount: 8_100,
    status: 'rejected',
    priority: 'low',
    urgency: 'normal',
    submittedAgoHours: 88,
    vendor: 'Ergo Works',
    hasReceipts: true,
    decidedBy: { name: 'Alex Chen', role: 'admin' },
    decisionHoursAfter: 5,
    decisionComment: 'Existing furniture stock should be used first.',
  },
  {
    id: 'APR-2026-0102',
    title: 'Duplicate cloud monitoring renewal',
    requestType: 'software',
    requester: 'Ravi Menon',
    department: 'engineering',
    costCenter: 'ENG_DATA',
    amount: 32_000,
    status: 'rejected',
    priority: 'normal',
    urgency: 'normal',
    submittedAgoHours: 104,
    vendor: 'MetricLayer',
    budgetCode: 'ENG-4410',
    justification: 'Renewal of observability seats ahead of the platform migration.',
    decidedBy: { name: 'Alex Chen', role: 'admin' },
    decisionHoursAfter: 7,
    decisionComment: 'Duplicate of an approved renewal; close and track under APR-2026-0091.',
  },
  {
    id: 'APR-2026-0101',
    title: 'Conference ticket for contractor',
    requestType: 'travel',
    requester: 'Iris Park',
    department: 'design',
    costCenter: 'DES_RESEARCH',
    amount: 2_400,
    status: 'rejected',
    priority: 'low',
    urgency: 'normal',
    submittedAgoHours: 120,
    travelDestination: 'Tokyo',
    travelDays: '2',
    decidedBy: { name: 'Alex Chen', role: 'admin' },
    decisionHoursAfter: 9,
    decisionComment: 'Contractor travel must be requested by the agency of record.',
  },
];

function buildValues(spec: SeedSpec): FormValues {
  return {
    ...BASE_VALUES,
    requestTitle: spec.title,
    requestType: spec.requestType,
    department: spec.department,
    costCenter: spec.costCenter,
    urgency: spec.urgency,
    vendor: spec.vendor ?? '',
    amount: String(spec.amount),
    currency: spec.currency ?? 'CNY',
    budgetCode: spec.budgetCode ?? '',
    travelDestination: spec.travelDestination ?? '',
    travelDays: spec.travelDays ?? '',
    hasReceipts: spec.hasReceipts ?? false,
    justification: spec.justification ?? '',
    complianceAck: true,
    notifyStakeholders: spec.notify ?? false,
  };
}

function buildApproval(spec: SeedSpec): ApprovalRequest {
  const submittedAt = DEMO_NOW - spec.submittedAgoHours * HOUR_MS;
  const audit: AuditEvent[] = [
    {
      id: `${spec.id}-evt-1`,
      at: submittedAt,
      actor: spec.requester,
      role: 'requester',
      action: 'submitted',
    },
  ];

  let updatedAt = submittedAt;

  if (spec.status !== 'pending') {
    const decisionAt = submittedAt + (spec.decisionHoursAfter ?? 5) * HOUR_MS;
    const actor = spec.decidedBy ?? { name: 'Alex Chen', role: 'admin' as Role };
    const action: AuditAction = spec.status === 'approved' ? 'approved' : 'rejected';
    audit.push(
      {
        id: `${spec.id}-evt-2`,
        at: submittedAt + 25 * 60 * 1000,
        actor: 'Policy Engine',
        role: 'system',
        action: 'policy_check',
      },
      {
        id: `${spec.id}-evt-3`,
        at: decisionAt,
        actor: actor.name,
        role: actor.role,
        action,
        ...(spec.decisionComment ? { comment: spec.decisionComment } : {}),
      },
    );
    updatedAt = decisionAt;
  }

  return {
    id: spec.id,
    title: spec.title,
    requestType: spec.requestType,
    requester: spec.requester,
    department: spec.department,
    amount: spec.amount,
    currency: spec.currency ?? 'CNY',
    status: spec.status,
    priority: spec.priority ?? 'normal',
    submittedAt,
    updatedAt,
    values: buildValues(spec),
    audit,
  };
}

function createSeedApprovals(): ApprovalRequest[] {
  return [...PENDING_SPECS, ...DECIDED_SPECS].map(buildApproval);
}

let db: ApprovalRequest[] | null = null;
let eventSeq = 0;

function ensureDb(): ApprovalRequest[] {
  if (!db) db = createSeedApprovals();
  return db;
}

function cloneApproval(item: ApprovalRequest): ApprovalRequest {
  return JSON.parse(JSON.stringify(item)) as ApprovalRequest;
}

export function resetApprovalsDb(): void {
  db = null;
  eventSeq = 0;
}

export function listApprovals(status?: ApprovalStatus): ApprovalRequest[] {
  const items = ensureDb();
  const filtered = status ? items.filter((item) => item.status === status) : items;
  return filtered
    .slice()
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .map(cloneApproval);
}

export function findApproval(id: string): ApprovalRequest | undefined {
  const item = ensureDb().find((entry) => entry.id === id);
  return item ? cloneApproval(item) : undefined;
}

export interface DecisionInput {
  decision: 'approve' | 'reject';
  comment: string;
  override?: boolean;
  values?: DecisionFormValues;
  actor: string;
  role: Role;
}

/** Stored form values only ever hold strings/booleans (number fields travel as numbers). */
function normalizeDecisionValues(values: DecisionFormValues): FormValues {
  const normalized: FormValues = {};
  for (const [key, value] of Object.entries(values)) {
    normalized[key] = typeof value === 'boolean' ? value : String(value);
  }
  return normalized;
}

export type DecisionOutcome =
  | { ok: true; item: ApprovalRequest }
  | { ok: false; status: 400 | 404 | 409; code: string; message: string };

export function applyDecision(id: string, input: DecisionInput): DecisionOutcome {
  const item = ensureDb().find((entry) => entry.id === id);
  if (!item) {
    return { ok: false, status: 404, code: 'NOT_FOUND', message: 'Approval request not found' };
  }
  if (item.status !== 'pending') {
    return {
      ok: false,
      status: 409,
      code: 'ALREADY_DECIDED',
      message: 'Approval request has already been decided',
    };
  }

  const comment = input.comment.trim();
  if (input.decision === 'reject' && comment.length < 4) {
    return {
      ok: false,
      status: 400,
      code: 'COMMENT_REQUIRED',
      message: 'A rejection reason of at least 4 characters is required',
    };
  }

  const now = Date.now();
  eventSeq += 1;

  if (input.values) {
    item.values = normalizeDecisionValues(input.values);
  }

  item.status = input.decision === 'approve' ? 'approved' : 'rejected';
  item.updatedAt = now;
  item.audit.push({
    id: `${item.id}-evt-${item.audit.length + eventSeq}`,
    at: now,
    actor: input.actor,
    role: input.role,
    action:
      input.decision === 'approve' ? (input.override ? 'override' : 'approved') : 'rejected',
    ...(comment ? { comment } : {}),
  });

  return { ok: true, item: cloneApproval(item) };
}
