import { useMutation, useQuery, useQueryCache } from '@pinia/colada';
import { toValue, type MaybeRefOrGetter } from 'vue';
import { loadOrders } from '@/mocks/data/orders';
import {
  fetchApproval,
  fetchApprovals,
  fetchDashboard,
  submitBulkAction,
  submitDecision,
} from './endpoints';
import type { BulkActionRequest, DashboardRange, DecisionRequest } from './types';

export function useDashboardQuery(range: MaybeRefOrGetter<DashboardRange>) {
  return useQuery({
    key: () => ['dashboard', toValue(range)],
    query: () => fetchDashboard(toValue(range)),
    staleTime: 15_000,
  });
}

export function useApprovalsQuery() {
  return useQuery({
    key: ['approvals'],
    query: () => fetchApprovals(),
    staleTime: 10_000,
  });
}

export function useApprovalQuery(id: MaybeRefOrGetter<string>) {
  return useQuery({
    key: () => ['approvals', 'detail', toValue(id)],
    query: () => fetchApproval(toValue(id)),
    enabled: () => toValue(id).length > 0,
    staleTime: 5_000,
  });
}

/** 100k-row dataset is generated once client-side and memoised for the session. */
export function useOrdersDatasetQuery() {
  return useQuery({
    key: ['orders', 'dataset'],
    query: () => loadOrders(),
    staleTime: Infinity,
    gcTime: false,
  });
}

export function useDecisionMutation() {
  const queryCache = useQueryCache();
  return useMutation({
    mutation: (variables: { id: string; body: DecisionRequest }) =>
      submitDecision(variables.id, variables.body),
    onSuccess: () => {
      void queryCache.invalidateQueries({ key: ['approvals'] });
      void queryCache.invalidateQueries({ key: ['dashboard'] });
    },
  });
}

export function useBulkActionMutation() {
  return useMutation({
    mutation: (body: BulkActionRequest) => submitBulkAction(body),
  });
}

/** Refetches every cached query — used after changing mock switches or resetting mock data. */
export function useRefreshAllQueries() {
  const queryCache = useQueryCache();
  return () => queryCache.invalidateQueries();
}
