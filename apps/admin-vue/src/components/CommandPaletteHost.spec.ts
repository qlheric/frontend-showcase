import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { i18n } from '@/i18n';
import { useRecentStore } from '@/stores/recent';
import { useSessionStore } from '@/stores/session';
import { useUiStore } from '@/stores/ui';
import { createTestPinia, setTestLocale, testPlugins } from '@/test/utils';
import CommandPaletteHost from './CommandPaletteHost.vue';

const Dummy = defineComponent({ render: () => h('div') });
const t = i18n.global.t;

let pinia: ReturnType<typeof createTestPinia>;
let router: Router;
let wrapper: VueWrapper | null = null;

function createHostRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'dashboard', component: Dummy },
      { path: '/orders', name: 'orders', component: Dummy },
      { path: '/approvals', name: 'approvals', component: Dummy },
      { path: '/approvals/:id', name: 'approval-detail', component: Dummy },
      { path: '/settings', name: 'settings', component: Dummy },
    ],
  });
}

async function mountHost(): Promise<VueWrapper> {
  wrapper = mount(CommandPaletteHost, {
    global: { plugins: [...testPlugins(pinia), router] },
    attachTo: document.body,
  });
  await nextTick();
  return wrapper;
}

function pressK(init: KeyboardEventInit = {}): void {
  window.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'k', bubbles: true, cancelable: true, ...init }),
  );
}

function optionLabels(): string[] {
  return [...document.querySelectorAll('.ui-command__item-label')].map(
    (node) => node.textContent?.trim() ?? '',
  );
}

function optionByLabel(label: string): HTMLElement {
  const match = [...document.querySelectorAll<HTMLElement>('.ui-command__item')].find(
    (node) => node.querySelector('.ui-command__item-label')?.textContent?.trim() === label,
  );
  if (!match) throw new Error(`No command option labelled "${label}" — found: ${optionLabels().join(', ')}`);
  return match;
}

async function openPalette(): Promise<void> {
  useUiStore(pinia).openCommandPalette();
  await nextTick();
  await nextTick();
}

beforeEach(async () => {
  localStorage.clear();
  setTestLocale('en-US');
  pinia = createTestPinia();
  router = createHostRouter();
  await router.push('/');
  await router.isReady();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = '';
});

describe('CommandPaletteHost', () => {
  it('toggles the palette with Ctrl+K and Meta+K and ignores other combinations', async () => {
    const ui = useUiStore(pinia);
    await mountHost();

    pressK({ ctrlKey: true });
    await nextTick();
    expect(ui.commandPaletteOpen).toBe(true);

    pressK({ ctrlKey: true });
    await nextTick();
    expect(ui.commandPaletteOpen).toBe(false);

    pressK({ metaKey: true });
    await nextTick();
    expect(ui.commandPaletteOpen).toBe(true);

    pressK({ ctrlKey: true, altKey: true });
    pressK();
    pressK({ key: 'j', ctrlKey: true });
    await nextTick();
    expect(ui.commandPaletteOpen).toBe(true);

    pressK({ metaKey: true, key: 'K' });
    await nextTick();
    expect(ui.commandPaletteOpen).toBe(false);
  });

  it('lists navigation and quick actions for the permission of the current role', async () => {
    const session = useSessionStore(pinia);
    await mountHost();
    await openPalette();

    expect(document.querySelector('.ui-command__input')).not.toBeNull();
    expect(optionLabels()).toEqual(
      expect.arrayContaining([
        t('nav.dashboard'),
        t('nav.orders'),
        t('nav.approvals'),
        t('nav.settings'),
        t('theme.switchToLight'),
        t('command.actions.openMock'),
      ]),
    );

    session.setRole('auditor');
    await nextTick();
    await nextTick();
    expect(optionLabels()).toEqual(
      expect.arrayContaining([t('nav.dashboard'), t('nav.orders'), t('nav.approvals')]),
    );
    expect(optionLabels()).not.toContain(t('nav.settings'));
  });

  it('navigates through search + Enter and closes the palette', async () => {
    const ui = useUiStore(pinia);
    await mountHost();
    await openPalette();

    const input = document.querySelector<HTMLInputElement>('.ui-command__input');
    expect(input).not.toBeNull();
    input!.value = 'orders';
    input!.dispatchEvent(new Event('input', { bubbles: true }));
    await nextTick();

    expect(optionLabels()).toContain(t('nav.orders'));
    expect(optionLabels()).not.toContain(t('nav.settings'));

    input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await flushPromises();
    await nextTick();

    expect(router.currentRoute.value.name).toBe('orders');
    expect(ui.commandPaletteOpen).toBe(false);
  });

  it('navigates to a selected page and runs quick actions', async () => {
    const ui = useUiStore(pinia);
    const session = useSessionStore(pinia);
    await mountHost();
    await openPalette();

    optionByLabel(t('nav.approvals')).click();
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('approvals');
    expect(ui.commandPaletteOpen).toBe(false);

    await openPalette();
    optionByLabel(t('theme.switchToLight')).click();
    await nextTick();
    expect(ui.theme).toBe('light');
    expect(ui.commandPaletteOpen).toBe(false);

    await openPalette();
    optionByLabel(t('command.actions.openMock')).click();
    await nextTick();
    expect(ui.mockDrawerOpen).toBe(true);

    ui.closeMockDrawer();
    await openPalette();
    optionByLabel(t('command.actions.switchRoleTo', { role: t('roles.auditor') })).click();
    await flushPromises();
    expect(session.role).toBe('auditor');
  });

  it('opens recent items and routes to the remembered target', async () => {
    const ui = useUiStore(pinia);
    useRecentStore(pinia).remember('approval', 'APR-2026-0113', '/approvals/APR-2026-0113');
    await mountHost();
    await openPalette();

    const label = t('command.recent.approval', { id: 'APR-2026-0113' });
    expect(optionLabels()).toContain(label);
    optionByLabel(label).click();
    await flushPromises();
    await nextTick();

    expect(router.currentRoute.value.fullPath).toBe('/approvals/APR-2026-0113');
    expect(ui.commandPaletteOpen).toBe(false);
  });

  it('removes the global listener when unmounted', async () => {
    const ui = useUiStore(pinia);
    const host = await mountHost();
    host.unmount();
    wrapper = null;

    pressK({ ctrlKey: true });
    await nextTick();
    expect(ui.commandPaletteOpen).toBe(false);
  });
});
