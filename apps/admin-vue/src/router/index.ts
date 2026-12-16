import type { Pinia } from 'pinia';
import {
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
  type Router,
  type RouterHistory,
} from 'vue-router';
import { isPermission, type Permission } from '@/permissions';
import { useSessionStore } from '@/stores/session';

export interface AppRouteMeta {
  titleKey?: string;
  permission?: Permission;
}

/** Reads our typed fields out of vue-router's untyped RouteMeta record. */
export function readRouteMeta(meta: Record<PropertyKey, unknown>): AppRouteMeta {
  return {
    titleKey: typeof meta.titleKey === 'string' ? meta.titleKey : undefined,
    permission: isPermission(meta.permission) ? meta.permission : undefined,
  };
}

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/AdminLayout.vue'),
    children: [
      {
        path: '',
        name: 'dashboard',
        component: () => import('@/views/DashboardView.vue'),
        meta: { titleKey: 'nav.dashboard', permission: 'dashboard.view' },
      },
      {
        path: 'orders',
        name: 'orders',
        component: () => import('@/views/OrdersView.vue'),
        meta: { titleKey: 'nav.orders', permission: 'orders.view' },
      },
      {
        path: 'approvals',
        name: 'approvals',
        component: () => import('@/views/ApprovalsView.vue'),
        meta: { titleKey: 'nav.approvals', permission: 'approvals.view' },
      },
      {
        path: 'approvals/:id',
        name: 'approval-detail',
        component: () => import('@/views/ApprovalDetailView.vue'),
        props: true,
        meta: { titleKey: 'approvals.detail.breadcrumb', permission: 'approvals.view' },
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('@/views/SettingsView.vue'),
        meta: { titleKey: 'nav.settings', permission: 'settings.manage' },
      },
      {
        path: 'forbidden',
        name: 'forbidden',
        component: () => import('@/views/ForbiddenView.vue'),
        meta: { titleKey: 'forbidden.title' },
      },
      {
        path: ':pathMatch(.*)*',
        name: 'not-found',
        component: () => import('@/views/NotFoundView.vue'),
        meta: { titleKey: 'notFound.title' },
      },
    ],
  },
];

export type AccessDecision =
  | true
  | { name: 'forbidden'; query: { path: string; need: Permission } };

/**
 * Pure route-guard decision: returns a redirect when the target route declares a
 * permission the current session does not hold.
 */
export function resolveAccess(
  to: { meta: Record<PropertyKey, unknown>; fullPath: string },
  can: (permission: Permission) => boolean,
): AccessDecision {
  const meta = readRouteMeta(to.meta);
  if (!meta.permission || can(meta.permission)) return true;
  return { name: 'forbidden', query: { path: to.fullPath, need: meta.permission } };
}

export function createAppRouter(
  pinia: Pinia,
  history: RouterHistory = createWebHistory(),
): Router {
  const router = createRouter({
    history,
    routes,
    scrollBehavior: () => ({ top: 0 }),
  });

  router.beforeEach((to) => {
    const session = useSessionStore(pinia);
    return resolveAccess(to, (permission) => session.can(permission));
  });

  return router;
}
