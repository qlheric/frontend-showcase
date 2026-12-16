import { apiGet, apiPost } from './client';
import type {
  ApprovalDecisionResult,
  ApprovalDetailResult,
  ApprovalListResult,
  BulkActionRequest,
  BulkActionResult,
  DashboardPayload,
  DashboardRange,
  DecisionRequest,
} from './types';

export function fetchDashboard(range: DashboardRange): Promise<DashboardPayload> {
  return apiGet<DashboardPayload>('/api/dashboard', { range });
}

export function fetchApprovals(): Promise<ApprovalListResult> {
  return apiGet<ApprovalListResult>('/api/approvals');
}

export function fetchApproval(id: string): Promise<ApprovalDetailResult> {
  return apiGet<ApprovalDetailResult>(`/api/approvals/${encodeURIComponent(id)}`);
}

export function submitDecision(id: string, body: DecisionRequest): Promise<ApprovalDecisionResult> {
  return apiPost<ApprovalDecisionResult>(`/api/approvals/${encodeURIComponent(id)}/decision`, body);
}

export function submitBulkAction(body: BulkActionRequest): Promise<BulkActionResult> {
  return apiPost<BulkActionResult>('/api/orders/bulk-actions', body);
}
