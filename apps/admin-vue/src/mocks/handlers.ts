import { delay, http, HttpResponse } from 'msw';
import {
  DASHBOARD_RANGES,
  type ApprovalDecisionResult,
  type ApprovalDetailResult,
  type ApprovalListResult,
  type ApprovalStatus,
  type BulkActionRequest,
  type BulkActionResult,
  type DashboardRange,
  type DecisionRequest,
} from '@/api/types';
import { isRole, ROLE_USERS, roleHasPermission, type Permission, type Role } from '@/permissions';
import { applyDecision, findApproval, listApprovals } from './data/approvals';
import { buildDashboardPayload } from './data/dashboard';
import { getMockConfig, nextRequestCount } from './runtime';
import { hashString } from './data/seed';

const APPROVAL_STATUS_VALUES: readonly ApprovalStatus[] = ['pending', 'approved', 'rejected'];

function jsonError(status: number, message: string, code?: string): Response {
  return HttpResponse.json({ message, ...(code ? { code } : {}) }, { status });
}

/** Applies the runtime latency + failure switches to every handler. */
export async function simulate(request: Request): Promise<Response | null> {
  const config = getMockConfig();

  if (config.latencyMs > 0) {
    const jitter = config.latencyMs >= 200 ? hashString(request.url) % 60 : 0;
    await delay(config.latencyMs + jitter);
  }

  const count = nextRequestCount();
  if (
    config.failureMode === 'always' ||
    (config.failureMode === 'periodic' && count % 3 === 0)
  ) {
    return jsonError(503, 'Simulated upstream failure', 'MOCK_FAILURE');
  }

  return null;
}

function readRole(request: Request): Role | null {
  const header = request.headers.get('x-role');
  return isRole(header) ? header : null;
}

function requirePermission(request: Request, permission: Permission): Response | null {
  const role = readRole(request);
  if (!role) return jsonError(401, 'Missing or invalid X-Role header', 'ROLE_REQUIRED');
  if (!roleHasPermission(role, permission)) {
    return jsonError(403, `Role "${role}" lacks permission "${permission}"`, 'FORBIDDEN');
  }
  return null;
}

async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

let jobSeq = 0;

export const handlers = [
  http.get('/api/dashboard', async ({ request }) => {
    const fail = await simulate(request);
    if (fail) return fail;

    const rangeParam = new URL(request.url).searchParams.get('range') ?? '30d';
    if (!(DASHBOARD_RANGES as readonly string[]).includes(rangeParam)) {
      return jsonError(400, `Unknown dashboard range: ${rangeParam}`, 'INVALID_RANGE');
    }

    const payload = buildDashboardPayload(rangeParam as DashboardRange, getMockConfig().empty);
    return HttpResponse.json(payload);
  }),

  http.get('/api/approvals', async ({ request }) => {
    const fail = await simulate(request);
    if (fail) return fail;

    const statusParam = new URL(request.url).searchParams.get('status');
    if (statusParam && !(APPROVAL_STATUS_VALUES as readonly string[]).includes(statusParam)) {
      return jsonError(400, `Unknown approval status: ${statusParam}`, 'INVALID_STATUS');
    }

    const items = getMockConfig().empty
      ? []
      : listApprovals(statusParam ? (statusParam as ApprovalStatus) : undefined);
    const body: ApprovalListResult = { items };
    return HttpResponse.json(body);
  }),

  http.get('/api/approvals/:id', async ({ request, params }) => {
    const fail = await simulate(request);
    if (fail) return fail;

    const id = String(params.id);
    const item = findApproval(id);
    if (!item) return jsonError(404, `Approval ${id} not found`, 'NOT_FOUND');

    const body: ApprovalDetailResult = { item };
    return HttpResponse.json(body);
  }),

  http.post('/api/approvals/:id/decision', async ({ request, params }) => {
    const fail = await simulate(request);
    if (fail) return fail;

    const body = await readJson<Partial<DecisionRequest>>(request);
    if (!body || (body.decision !== 'approve' && body.decision !== 'reject')) {
      return jsonError(400, 'Body must include decision: "approve" | "reject"', 'INVALID_BODY');
    }

    const override = body.override === true;
    const permission: Permission =
      body.decision === 'approve'
        ? override
          ? 'approvals.override'
          : 'approvals.approve'
        : 'approvals.reject';
    const denied = requirePermission(request, permission);
    if (denied) return denied;

    const role = readRole(request)!;
    const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
    if ((body.decision === 'reject' || override) && comment.length < 4) {
      return jsonError(
        400,
        'A comment of at least 4 characters is required for rejections and overrides',
        'COMMENT_REQUIRED',
      );
    }

    const values =
      body.values && typeof body.values === 'object' ? body.values : undefined;

    const outcome = applyDecision(String(params.id), {
      decision: body.decision,
      comment,
      override,
      values,
      actor: ROLE_USERS[role].name,
      role,
    });

    if (!outcome.ok) return jsonError(outcome.status, outcome.message, outcome.code);

    const payload: ApprovalDecisionResult = { item: outcome.item };
    return HttpResponse.json(payload);
  }),

  http.post('/api/orders/bulk-actions', async ({ request }) => {
    const fail = await simulate(request);
    if (fail) return fail;

    const body = await readJson<Partial<BulkActionRequest>>(request);
    if (!body || (body.action !== 'export' && body.action !== 'refund')) {
      return jsonError(400, 'Body must include action: "export" | "refund"', 'INVALID_BODY');
    }

    const permission: Permission = body.action === 'export' ? 'orders.export' : 'orders.refund';
    const denied = requirePermission(request, permission);
    if (denied) return denied;

    const count = typeof body.count === 'number' && Number.isFinite(body.count) ? body.count : 0;
    if (!Number.isInteger(count) || count <= 0) {
      return jsonError(400, 'Bulk actions require a positive row count', 'INVALID_COUNT');
    }

    jobSeq += 1;
    const payload: BulkActionResult = {
      jobId: `JOB-${Date.now().toString(36).toUpperCase()}-${jobSeq}`,
      action: body.action,
      accepted: count,
      queuedAt: Date.now(),
    };
    return HttpResponse.json(payload);
  }),

  // Catch-all so unresolved /api/* requests never leak to the network.
  http.all('/api/*', () => jsonError(404, 'Mock endpoint not found', 'NOT_FOUND')),
];
