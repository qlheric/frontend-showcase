<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter, type RouteLocationRaw } from 'vue-router';
import { addToast, UiCommandPalette, type CommandItem } from '@showcase/ui-vue';
import { useRefreshAllQueries } from '@/api/queries';
import { useRoleSwitch } from '@/composables/useRoleSwitch';
import { oppositeLocale } from '@/i18n';
import { resetApprovalsDb } from '@/mocks/data/approvals';
import { ROLES, type Permission } from '@/permissions';
import { useRecentStore } from '@/stores/recent';
import { useSessionStore } from '@/stores/session';
import { useUiStore } from '@/stores/ui';

const NAV_TARGETS: Record<string, RouteLocationRaw> = {
  dashboard: { name: 'dashboard' },
  orders: { name: 'orders' },
  approvals: { name: 'approvals' },
  settings: { name: 'settings' },
};

const NAV_PERMISSIONS: Record<string, Permission> = {
  dashboard: 'dashboard.view',
  orders: 'orders.view',
  approvals: 'approvals.view',
  settings: 'settings.manage',
};

const { t } = useI18n();
const router = useRouter();
const ui = useUiStore();
const session = useSessionStore();
const recentStore = useRecentStore();
const refreshAll = useRefreshAllQueries();
const { switchRole } = useRoleSwitch();

const open = computed<boolean>({
  get: () => ui.commandPaletteOpen,
  set: (value) => {
    if (value) ui.openCommandPalette();
    else ui.closeCommandPalette();
  },
});

const items = computed<CommandItem[]>(() => {
  const list: CommandItem[] = [];

  for (const navId of Object.keys(NAV_TARGETS)) {
    const permission = NAV_PERMISSIONS[navId];
    if (permission && !session.can(permission)) continue;
    list.push({
      id: `nav:${navId}`,
      label: t(`nav.${navId}`),
      description: t(`nav.descriptions.${navId}`),
      group: t('command.groups.navigate'),
      keywords: [navId],
    });
  }

  const actionGroup = t('command.groups.actions');
  list.push({
    id: 'action:toggle-theme',
    label: t(ui.theme === 'dark' ? 'theme.switchToLight' : 'theme.switchToDark'),
    description: t('command.actions.toggleTheme'),
    group: actionGroup,
    keywords: ['theme', 'dark', 'light', '主题'],
  });
  list.push({
    id: 'action:switch-locale',
    label: t('command.actions.switchLocale'),
    description: t(`locale.${oppositeLocale(ui.locale)}`),
    group: actionGroup,
    keywords: ['language', 'locale', '语言'],
  });
  for (const role of ROLES) {
    if (role === session.role) continue;
    list.push({
      id: `action:role-${role}`,
      label: t('command.actions.switchRoleTo', { role: t(`roles.${role}`) }),
      description: t(`roles.descriptions.${role}`),
      group: actionGroup,
      keywords: ['role', role],
    });
  }
  list.push({
    id: 'action:open-mock',
    label: t('command.actions.openMock'),
    description: t('mock.title'),
    group: actionGroup,
    keywords: ['mock', 'latency', 'failure', 'empty'],
  });
  list.push({
    id: 'action:reset-data',
    label: t('command.actions.resetData'),
    description: t('settings.dataTitle'),
    group: actionGroup,
    keywords: ['reset', 'seed', 'data'],
  });

  const recentGroup = t('command.groups.recent');
  for (const recent of recentStore.items) {
    if (recent.kind === 'route') {
      const permission = NAV_PERMISSIONS[recent.refId];
      if (permission && !session.can(permission)) continue;
      list.push({
        id: `recent:${recent.id}`,
        label: t(`nav.${recent.refId}`),
        description: t('command.recent.route'),
        group: recentGroup,
        keywords: [recent.refId],
      });
    } else if (recent.kind === 'approval') {
      if (!session.can('approvals.view')) continue;
      list.push({
        id: `recent:${recent.id}`,
        label: t('command.recent.approval', { id: recent.refId }),
        description: t('approvals.detail.breadcrumb'),
        group: recentGroup,
        keywords: [recent.refId],
      });
    } else {
      if (!session.can('orders.view')) continue;
      list.push({
        id: `recent:${recent.id}`,
        label: t('command.recent.order', { id: recent.refId }),
        description: t('orders.title'),
        group: recentGroup,
        keywords: [recent.refId],
      });
    }
  }

  return list;
});

function onSelect(item: CommandItem): void {
  const separator = item.id.indexOf(':');
  const kind = item.id.slice(0, separator);
  const key = item.id.slice(separator + 1);

  if (kind === 'nav') {
    const target = NAV_TARGETS[key];
    if (target) void router.push(target);
    return;
  }

  if (kind === 'recent') {
    const recent = recentStore.items.find((entry) => entry.id === key);
    if (recent) void router.push(recent.to);
    return;
  }

  if (key === 'toggle-theme') {
    ui.toggleTheme();
  } else if (key === 'switch-locale') {
    ui.toggleLocale();
  } else if (key === 'open-mock') {
    ui.openMockDrawer();
  } else if (key === 'reset-data') {
    resetApprovalsDb();
    void refreshAll();
    addToast({ title: t('mock.resetDataDone'), tone: 'success' });
  } else if (key.startsWith('role-')) {
    switchRole(key.slice('role-'.length));
  }
}

function onGlobalKeydown(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    ui.toggleCommandPalette();
  }
}

onMounted(() => window.addEventListener('keydown', onGlobalKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKeydown));
</script>

<template>
  <UiCommandPalette
    v-model:open="open"
    :items="items"
    :placeholder="t('command.placeholder')"
    :empty-text="t('command.empty')"
    :ariaLabel="t('command.title')"
    @select="onSelect"
  />
</template>
