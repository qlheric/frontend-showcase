import { createPinia, setActivePinia } from 'pinia';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { useRoleSwitch } from '@/composables/useRoleSwitch';
import { i18n } from '@/i18n';
import { useSessionStore } from '@/stores/session';
import { createAppRouter, readRouteMeta, resolveAccess, routes } from './index';

let pinia: ReturnType<typeof createPinia>;
let router: Router;

beforeEach(() => {
  localStorage.clear();
  i18n.global.locale.value = 'en-US';
  pinia = createPinia();
  setActivePinia(pinia);
});

describe('route metadata', () => {
  it('extracts typed title and permission fields and ignores invalid values', () => {
    expect(readRouteMeta({ titleKey: 'nav.settings', permission: 'settings.manage' })).toEqual({
      titleKey: 'nav.settings',
      permission: 'settings.manage',
    });
    expect(readRouteMeta({ titleKey: 42, permission: 'not.a.permission' })).toEqual({
      titleKey: undefined,
      permission: undefined,
    });
    expect(readRouteMeta({})).toEqual({ titleKey: undefined, permission: undefined });
  });

  it('declares lazy routes with guards metadata for every primary page', () => {
    const layout = routes[0];
    const children = layout?.children ?? [];
    const byName = new Map(children.map((route) => [route.name, route]));
    expect(byName.get('dashboard')?.meta).toMatchObject({ permission: 'dashboard.view' });
    expect(byName.get('orders')?.meta).toMatchObject({ permission: 'orders.view' });
    expect(byName.get('approvals')?.meta).toMatchObject({ permission: 'approvals.view' });
    expect(byName.get('approval-detail')?.meta).toMatchObject({ permission: 'approvals.view' });
    expect(byName.get('approval-detail')?.props).toBe(true);
    expect(byName.get('settings')?.meta).toMatchObject({ permission: 'settings.manage' });
    expect(byName.get('not-found')).toBeDefined();
    for (const child of children) {
      expect(typeof child.component).toBe('function');
    }
  });
});

describe('resolveAccess', () => {
  const can = (granted: readonly string[]) => (permission: string) => granted.includes(permission);

  it('allows routes without a permission requirement', () => {
    expect(resolveAccess({ meta: {}, fullPath: '/forbidden' }, can([]))).toBe(true);
  });

  it('allows a permitted route', () => {
    expect(
      resolveAccess(
        { meta: { permission: 'settings.manage' }, fullPath: '/settings' },
        can(['settings.manage']),
      ),
    ).toBe(true);
  });

  it('redirects to forbidden and preserves path plus missing permission', () => {
    expect(
      resolveAccess(
        { meta: { permission: 'settings.manage' }, fullPath: '/settings?tab=roles' },
        can(['dashboard.view', 'orders.view']),
      ),
    ).toEqual({
      name: 'forbidden',
      query: { path: '/settings?tab=roles', need: 'settings.manage' },
    });
  });
});

describe('router guard', () => {
  it('redirects restricted routes for the current role and allows them for admin', async () => {
    router = createAppRouter(pinia, createMemoryHistory());
    useSessionStore(pinia).setRole('auditor');

    await router.push('/settings');
    expect(router.currentRoute.value.name).toBe('forbidden');
    expect(router.currentRoute.value.query).toMatchObject({ path: '/settings', need: 'settings.manage' });

    useSessionStore(pinia).setRole('admin');
    await router.push('/settings');
    expect(router.currentRoute.value.name).toBe('settings');

    await router.push('/orders');
    expect(router.currentRoute.value.name).toBe('orders');
  });

  it('resolves unknown paths to the 404 route', async () => {
    router = createAppRouter(pinia, createMemoryHistory());
    await router.push('/missing-page');
    expect(router.currentRoute.value.name).toBe('not-found');
  });
});

describe('useRoleSwitch', () => {
  function createHostRouter(): Router {
    const Dummy = defineComponent({ render: () => h('div') });
    return createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'dashboard', component: Dummy },
        {
          path: '/settings',
          name: 'settings',
          component: Dummy,
          meta: { permission: 'settings.manage' },
        },
        { path: '/forbidden', name: 'forbidden', component: Dummy },
      ],
    });
  }

  it('redirects to forbidden when the new role loses access to the current page', async () => {
    const hostRouter = createHostRouter();
    const session = useSessionStore(pinia);
    session.setRole('admin');
    await hostRouter.push('/settings');
    await hostRouter.isReady();

    const Host = defineComponent({
      setup() {
        const { switchRole } = useRoleSwitch();
        return () => h('button', { onClick: () => switchRole('auditor') }, 'switch');
      },
    });
    const wrapper = mount(Host, {
      global: { plugins: [pinia, i18n, hostRouter] },
    });

    await wrapper.find('button').trigger('click');
    await flushPromises();

    expect(session.role).toBe('auditor');
    expect(hostRouter.currentRoute.value.name).toBe('forbidden');
    expect(hostRouter.currentRoute.value.query).toMatchObject({
      path: '/settings',
      need: 'settings.manage',
    });
    wrapper.unmount();
  });

  it('stays put and ignores no-op or invalid role switches', async () => {
    const hostRouter = createHostRouter();
    const session = useSessionStore(pinia);
    session.setRole('operator');
    await hostRouter.push('/');
    await hostRouter.isReady();

    const Host = defineComponent({
      setup() {
        const { switchRole } = useRoleSwitch();
        return () => h('button', { onClick: () => switchRole('demo') }, 'switch');
      },
    });
    const wrapper = mount(Host, {
      global: { plugins: [pinia, i18n, hostRouter] },
    });

    await wrapper.find('button').trigger('click');
    await flushPromises();
    expect(session.role).toBe('operator');
    expect(hostRouter.currentRoute.value.name).toBe('dashboard');
    wrapper.unmount();
  });
});
