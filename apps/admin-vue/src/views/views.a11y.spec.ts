import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type Component, type Plugin } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import type { DashboardRange } from '@/api/types';
import { createTestPinia, setTestLocale, testPlugins } from '@/test/utils';
import { expectNoSeriousA11yViolations } from '@/test/a11y';
import { resetApprovalsDb } from '@/mocks/data/approvals';
import { useSessionStore } from '@/stores/session';
import { useUiStore } from '@/stores/ui';
import ApprovalDetailView from './ApprovalDetailView.vue';
import ApprovalsView from './ApprovalsView.vue';
import DashboardView from './DashboardView.vue';
import ForbiddenView from './ForbiddenView.vue';
import NotFoundView from './NotFoundView.vue';
import OrdersView from './OrdersView.vue';
import SettingsView from './SettingsView.vue';

vi.mock('@/api/endpoints', async () => {
  const approvals = await import('@/mocks/data/approvals');
  const dashboard = await import('@/mocks/data/dashboard');
  return {
    fetchDashboard: vi.fn(async (range: DashboardRange) =>
      dashboard.buildDashboardPayload(range, false),
    ),
    fetchApprovals: vi.fn(async () => ({ items: approvals.listApprovals() })),
    fetchApproval: vi.fn(async (id: string) => {
      const item = approvals.findApproval(id);
      if (!item) throw new Error(`Approval ${id} not found`);
      return { item };
    }),
    submitDecision: vi.fn(async () => {
      throw new Error('submitDecision is not exercised by accessibility tests');
    }),
    submitBulkAction: vi.fn(async () => {
      throw new Error('submitBulkAction is not exercised by accessibility tests');
    }),
  };
});

// Keep the grid fast: the view itself is unchanged, only the dataset size shrinks.
vi.mock('@/mocks/data/orders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/mocks/data/orders')>();
  return {
    ...actual,
    loadOrders: vi.fn(async () => actual.generateOrders(160)),
  };
});

const Dummy = defineComponent({ render: () => h('div') });
const mounted: VueWrapper[] = [];

function createTestRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'dashboard', component: Dummy },
      { path: '/orders', name: 'orders', component: Dummy },
      { path: '/approvals', name: 'approvals', component: Dummy },
      { path: '/approvals/:id', name: 'approval-detail', component: Dummy, props: true },
      { path: '/settings', name: 'settings', component: Dummy },
      { path: '/forbidden', name: 'forbidden', component: Dummy },
      { path: '/:pathMatch(.*)*', name: 'not-found', component: Dummy },
    ],
  });
}

async function harness(path: string): Promise<{ plugins: Plugin[]; router: Router; pinia: ReturnType<typeof createTestPinia> }> {
  const pinia = createTestPinia();
  const router = createTestRouter();
  await router.push(path);
  await router.isReady();
  const plugins: Plugin[] = [...testPlugins(pinia), router];
  return { plugins, router, pinia };
}

function mountView(component: Component, plugins: Plugin[]): VueWrapper {
  const wrapper = mount(component as Component, {
    global: { plugins },
    attachTo: document.body,
  }) as unknown as VueWrapper;
  mounted.push(wrapper);
  return wrapper;
}

/**
 * TanStack Virtual measures its scroll element through `clientWidth/clientHeight`
 * (not `getBoundingClientRect`). happy-dom reports 0, so stub a realistic viewport.
 */
function stubViewportSize(): void {
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(640);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1200);
}

beforeEach(() => {
  localStorage.clear();
  setTestLocale('en-US');
  resetApprovalsDb();
});

afterEach(() => {
  while (mounted.length > 0) mounted.pop()?.unmount();
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('view accessibility (axe-core)', () => {
  it('dashboard has no serious or critical violations once data is loaded', async () => {
    const { plugins } = await harness('/');
    const wrapper = mountView(DashboardView, plugins);

    await vi.waitFor(() => {
      expect(wrapper.find('.kpi-grid .kpi-card').exists()).toBe(true);
      expect(wrapper.findAll('.kpi-grid .kpi-card')).toHaveLength(4);
    });
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('orders virtualized grid has no serious or critical violations', async () => {
    stubViewportSize();
    const { plugins } = await harness('/orders');
    const wrapper = mountView(OrdersView, plugins);

    await vi.waitFor(() => {
      expect(wrapper.find('[role="grid"]').exists()).toBe(true);
      expect(wrapper.findAll('[role="grid"] [role="row"]').length).toBeGreaterThan(1);
    });
    expect(wrapper.findAll('[role="gridcell"]').length).toBeGreaterThan(0);

    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('approvals list has no serious or critical violations once rows render', async () => {
    const { plugins } = await harness('/approvals');
    const wrapper = mountView(ApprovalsView, plugins);

    await vi.waitFor(() => {
      expect(wrapper.findAll('.approvals-table tbody tr').length).toBeGreaterThan(0);
    });
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('approval detail (pending, invalid, admin override visible) has no serious or critical violations', async () => {
    const { plugins } = await harness('/approvals/APR-2026-0113');
    const wrapper = mountView(
      defineComponent({
        render: () => h(ApprovalDetailView, { id: 'APR-2026-0113' }),
      }),
      plugins,
    );

    await vi.waitFor(() => {
      expect(wrapper.find('.detail-head').exists()).toBe(true);
      expect(wrapper.find('#approval-form-title').exists()).toBe(true);
    });
    await nextTick();
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('settings permission matrix has no serious or critical violations', async () => {
    const { plugins, pinia } = await harness('/settings');
    useSessionStore(pinia).setRole('admin');
    const wrapper = mountView(SettingsView, plugins);

    await vi.waitFor(() => {
      expect(wrapper.findAll('.matrix-table tbody tr').length).toBeGreaterThan(0);
    });
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('forbidden page has no serious or critical violations', async () => {
    const { plugins, pinia } = await harness('/forbidden?path=%2Fsettings&need=settings.manage');
    useSessionStore(pinia).setRole('auditor');
    useUiStore(pinia);
    const wrapper = mountView(ForbiddenView, plugins);

    await nextTick();
    expect(wrapper.find('.status-page__inner').exists()).toBe(true);
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('not-found page has no serious or critical violations', async () => {
    const { plugins } = await harness('/does-not-exist');
    const wrapper = mountView(NotFoundView, plugins);

    await nextTick();
    expect(wrapper.find('.status-page__inner').exists()).toBe(true);
    await expectNoSeriousA11yViolations(wrapper.element);
  });
});
