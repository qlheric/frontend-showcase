<script setup lang="ts">
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, RouterView, useRoute, type RouteLocationRaw } from 'vue-router';
import { UiBadge } from '@showcase/ui-vue';
import { useApprovalsQuery } from '@/api/queries';
import AppIcon from '@/components/AppIcon.vue';
import CommandPaletteHost from '@/components/CommandPaletteHost.vue';
import MockSettingsDrawer from '@/components/MockSettingsDrawer.vue';
import RoleSwitcher from '@/components/RoleSwitcher.vue';
import UserMenu from '@/components/UserMenu.vue';
import type { IconName } from '@/components/icons';
import { commandShortcutLabel } from '@/lib/platform';
import type { Permission } from '@/permissions';
import { readRouteMeta } from '@/router';
import { useMockStore } from '@/stores/mock';
import { useRecentStore } from '@/stores/recent';
import { useSessionStore } from '@/stores/session';
import { useUiStore } from '@/stores/ui';

interface NavItem {
  name: string;
  labelKey: string;
  icon: IconName;
  permission: Permission;
}

interface Crumb {
  label: string;
  to: RouteLocationRaw | null;
}

const TRACKED_ROUTES = ['dashboard', 'orders', 'approvals', 'settings'];

const { t } = useI18n();
const route = useRoute();
const ui = useUiStore();
const session = useSessionStore();
const mock = useMockStore();
const recent = useRecentStore();

const shortcut = commandShortcutLabel();

const NAV_ITEMS: readonly NavItem[] = [
  { name: 'dashboard', labelKey: 'nav.dashboard', icon: 'dashboard', permission: 'dashboard.view' },
  { name: 'orders', labelKey: 'nav.orders', icon: 'orders', permission: 'orders.view' },
  { name: 'approvals', labelKey: 'nav.approvals', icon: 'approvals', permission: 'approvals.view' },
  { name: 'settings', labelKey: 'nav.settings', icon: 'settings', permission: 'settings.manage' },
];

const visibleNav = computed(() => NAV_ITEMS.filter((item) => session.can(item.permission)));

const approvalsQuery = useApprovalsQuery();
const pendingCount = computed(
  () => (approvalsQuery.data.value?.items ?? []).filter((item) => item.status === 'pending').length,
);

function isNavActive(name: string): boolean {
  if (route.name === name) return true;
  return name === 'approvals' && route.name === 'approval-detail';
}

const breadcrumbs = computed<Crumb[]>(() => {
  const crumbs: Crumb[] = [];
  if (route.name === 'approval-detail') {
    crumbs.push({ label: t('nav.approvals'), to: { name: 'approvals' } });
  }
  for (const record of route.matched) {
    const meta = readRouteMeta(record.meta);
    if (!meta.titleKey) continue;
    const isCurrent = record.name === route.name;
    crumbs.push({
      label: t(meta.titleKey),
      to: isCurrent ? null : { name: String(record.name) },
    });
  }
  return crumbs;
});

watch(
  () => route.fullPath,
  () => {
    const meta = readRouteMeta(route.meta);
    if (meta.permission && !session.can(meta.permission)) return;
    if (typeof route.name === 'string' && TRACKED_ROUTES.includes(route.name)) {
      recent.remember('route', route.name, route.fullPath);
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="app-shell" :class="{ 'is-collapsed': ui.sidebarCollapsed }">
    <a class="skip-link" href="#main-content">{{ t('common.skipToContent') }}</a>

    <aside class="app-sidebar" :aria-label="t('shell.primaryNavigation')">
      <div class="app-brand">
        <span class="app-brand__mark" aria-hidden="true">
          <AppIcon name="sparkles" :size="18" />
        </span>
        <span class="app-brand__text">
          <span class="app-brand__name">{{ t('common.appName') }}</span>
          <span class="app-brand__tag">{{ t('shell.workspace') }}</span>
        </span>
      </div>

      <nav class="app-nav" :aria-label="t('nav.primary')">
        <RouterLink
          v-for="item in visibleNav"
          :key="item.name"
          :to="{ name: item.name }"
          class="app-nav__item"
          :class="{ 'is-active': isNavActive(item.name) }"
          :aria-current="isNavActive(item.name) ? 'page' : undefined"
          :title="ui.sidebarCollapsed ? t(item.labelKey) : undefined"
        >
          <AppIcon :name="item.icon" :size="18" />
          <span class="app-nav__label">{{ t(item.labelKey) }}</span>
          <span v-if="item.name === 'orders'" class="app-nav__badge mono">100k</span>
          <UiBadge
            v-else-if="item.name === 'approvals' && pendingCount > 0"
            tone="brand"
            size="sm"
            class="app-nav__badge"
          >
            {{ pendingCount }}
          </UiBadge>
        </RouterLink>
      </nav>

      <div class="app-sidebar__footer">
        <button
          type="button"
          class="mock-chip"
          :aria-label="t('shell.openMockSettings')"
          :title="t('shell.openMockSettings')"
          @click="ui.openMockDrawer()"
        >
          <span class="mock-chip__dot" aria-hidden="true" />
          <span class="mock-chip__text">
            <span class="mock-chip__title">Sandbox</span>
            <span class="mock-chip__meta mono">{{ mock.latencyMs }}ms</span>
          </span>
        </button>
      </div>
    </aside>

    <div class="app-body">
      <header class="app-topbar">
        <div class="app-topbar__left">
          <button
            type="button"
            class="icon-button"
            :aria-label="ui.sidebarCollapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')"
            :aria-expanded="!ui.sidebarCollapsed"
            :title="ui.sidebarCollapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')"
            @click="ui.toggleSidebar()"
          >
            <AppIcon name="sidebar" />
          </button>

          <nav class="app-breadcrumb" :aria-label="t('shell.breadcrumb')">
            <ol class="app-breadcrumb__list">
              <li v-for="(crumb, index) in breadcrumbs" :key="`${crumb.label}-${index}`" class="app-breadcrumb__item">
                <AppIcon v-if="index > 0" name="chevron-right" :size="13" class="app-breadcrumb__sep" />
                <RouterLink v-if="crumb.to" :to="crumb.to" class="app-breadcrumb__link">
                  {{ crumb.label }}
                </RouterLink>
                <span v-else class="app-breadcrumb__current" aria-current="page">{{ crumb.label }}</span>
              </li>
            </ol>
          </nav>
        </div>

        <div class="app-topbar__right">
          <button
            type="button"
            class="search-trigger"
            :aria-label="t('shell.searchShortcut', { shortcut })"
            :title="t('shell.searchShortcut', { shortcut })"
            @click="ui.openCommandPalette()"
          >
            <AppIcon name="search" :size="16" />
            <span class="search-trigger__text">{{ t('shell.searchTrigger') }}</span>
            <span class="app-kbd search-trigger__kbd" aria-hidden="true">{{ shortcut }}</span>
          </button>

          <RoleSwitcher />

          <button
            type="button"
            class="icon-button"
            :aria-label="ui.theme === 'dark' ? t('theme.switchToLight') : t('theme.switchToDark')"
            :title="ui.theme === 'dark' ? t('theme.switchToLight') : t('theme.switchToDark')"
            @click="ui.toggleTheme()"
          >
            <AppIcon :name="ui.theme === 'dark' ? 'sun' : 'moon'" />
          </button>

          <button
            type="button"
            class="icon-button locale-button"
            :aria-label="t('locale.switch')"
            :title="t('locale.switch')"
            @click="ui.toggleLocale()"
          >
            <AppIcon name="globe" />
            <span class="locale-button__label" aria-hidden="true">{{ t(`locale.short.${ui.locale}`) }}</span>
          </button>

          <UserMenu />
        </div>
      </header>

      <main id="main-content" class="app-content" tabindex="-1">
        <RouterView v-slot="{ Component, route: viewRoute }">
          <Transition name="route-fade" mode="out-in">
            <component :is="Component" :key="viewRoute.path" />
          </Transition>
        </RouterView>
      </main>
    </div>

    <CommandPaletteHost />
    <MockSettingsDrawer />
  </div>
</template>

<style scoped>
.app-shell {
  display: grid;
  grid-template-columns: var(--layout-sidebar-width) minmax(0, 1fr);
  height: 100dvh;
  background:
    radial-gradient(56% 52% at 88% 4%, color-mix(in srgb, var(--color-brand-500) 14%, transparent), transparent 72%),
    radial-gradient(48% 48% at 14% 96%, color-mix(in srgb, var(--color-chart-2) 12%, transparent), transparent 74%),
    var(--color-bg-canvas);
  color: var(--color-text-primary);
  transition: grid-template-columns var(--motion-duration-normal) var(--motion-easing-emphasized);
}

.app-shell.is-collapsed {
  grid-template-columns: 64px minmax(0, 1fr);
}

.skip-link {
  position: fixed;
  top: -64px;
  left: var(--space-4);
  z-index: var(--z-tooltip);
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  background-color: var(--color-action-primary-bg);
  color: var(--color-action-primary-text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  text-decoration: none;
  transition: top var(--motion-duration-fast) var(--motion-easing-standard);
}

.skip-link:focus {
  top: var(--space-3);
}

/* ------------------------------------------------------------- sidebar */

.app-sidebar {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
  min-height: 0;
  padding: var(--space-4) var(--space-3);
  background-color: var(--color-bg-surface);
  border-inline-end: 1px solid var(--color-border-subtle);
  overflow: hidden;
}

.app-brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-1) var(--space-2);
  min-height: 40px;
}

.app-brand__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, var(--color-brand-500), var(--color-brand-300));
  color: var(--color-neutral-0);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--color-brand-300) 40%, transparent);
}

.app-brand__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}

.app-brand__name {
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-semibold);
  letter-spacing: 0.01em;
  color: var(--color-text-primary);
  white-space: nowrap;
}

.app-brand__tag {
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
  white-space: nowrap;
}

.app-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

.app-nav__item {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: 38px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  text-decoration: none;
  transition:
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    color var(--motion-duration-fast) var(--motion-easing-standard);
}

.app-nav__item:hover {
  background-color: var(--color-action-ghost-bg-hover);
  color: var(--color-text-primary);
}

.app-nav__item.is-active {
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
}

.app-nav__item.is-active::before {
  content: '';
  position: absolute;
  left: -12px;
  top: 8px;
  bottom: 8px;
  width: 3px;
  border-radius: 0 var(--radius-full) var(--radius-full) 0;
  background-color: var(--color-brand-400);
}

.app-nav__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-nav__badge {
  flex: 0 0 auto;
}

.app-nav__item .app-nav__badge.mono {
  padding: 1px 6px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-full);
  font-size: 10px;
  color: var(--color-text-tertiary);
}

.app-sidebar__footer {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: auto;
}

.mock-chip {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  padding: 6px 10px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-full);
  background-color: color-mix(in srgb, var(--color-bg-raised) 64%, transparent);
  color: var(--color-text-secondary);
  text-align: left;
  cursor: pointer;
  transition:
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    background-color var(--motion-duration-fast) var(--motion-easing-standard);
}

.mock-chip:hover {
  border-color: var(--color-border-brand);
  background-color: var(--color-bg-raised);
  color: var(--color-text-primary);
}

.mock-chip__dot {
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  border-radius: var(--radius-full);
  background-color: var(--color-brand-400);
  box-shadow: 0 0 8px var(--color-brand-400);
}

.mock-chip__text {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
}

.mock-chip__title {
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-primary);
}

.mock-chip__meta {
  font-size: 11px;
  color: var(--color-text-tertiary);
  white-space: nowrap;
}

.app-sidebar__note {
  margin: 0;
  padding: 0 var(--space-2);
  font-size: 11px;
  line-height: 1.4;
  color: var(--color-text-tertiary);
}

/* -------------------------------------------------------------- topbar */

.app-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.app-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  flex: 0 0 auto;
  height: var(--layout-header-height);
  padding: 0 var(--space-5);
  background-color: var(--color-bg-surface);
  border-bottom: 1px solid var(--color-border-subtle);
}

.app-topbar__left {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.app-topbar__right {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex: 0 0 auto;
}

.app-breadcrumb {
  min-width: 0;
}

.app-breadcrumb__list {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
  min-width: 0;
}

.app-breadcrumb__item {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;
  font-size: var(--font-size-sm);
}

.app-breadcrumb__sep {
  color: var(--color-text-tertiary);
}

.app-breadcrumb__link {
  color: var(--color-text-tertiary);
  text-decoration: none;
  white-space: nowrap;
}

.app-breadcrumb__link:hover {
  color: var(--color-text-primary);
}

.app-breadcrumb__current {
  color: var(--color-text-primary);
  font-weight: var(--font-weight-medium);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  height: 34px;
  width: 250px;
  padding: 0 var(--space-2) 0 var(--space-3);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-sunken);
  color: var(--color-text-tertiary);
  font-size: var(--font-size-sm);
  cursor: pointer;
  transition:
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    color var(--motion-duration-fast) var(--motion-easing-standard);
}

.search-trigger:hover {
  border-color: var(--color-border-default);
  color: var(--color-text-secondary);
}

.search-trigger__text {
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
}

.search-trigger__kbd {
  flex: 0 0 auto;
}

.locale-button {
  width: auto;
  gap: 5px;
  padding: 0 var(--space-2);
}

.locale-button__label {
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  letter-spacing: 0.02em;
}

.app-content {
  flex: 1 1 auto;
  min-height: 0;
  padding: var(--layout-page-padding);
  overflow: auto;
  outline: none;
}

/* ------------------------------------------ collapsed / tablet layouts */

.app-shell.is-collapsed .app-brand {
  justify-content: center;
  padding-inline: 0;
}

.app-shell.is-collapsed .app-brand__text,
.app-shell.is-collapsed .mock-chip__text,
.app-shell.is-collapsed .app-sidebar__note {
  display: none;
}

/* Icon-only navigation must keep its accessible name: hiding the label with
   `display: none` would leave the link with no name at all. */
.app-shell.is-collapsed .app-nav__label,
.app-shell.is-collapsed .app-nav__badge {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  border: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.app-shell.is-collapsed .app-nav__item {
  justify-content: center;
  padding-inline: 0;
}

.app-shell.is-collapsed .mock-chip {
  justify-content: center;
}

@media (max-width: 1120px) {
  .app-shell {
    grid-template-columns: 64px minmax(0, 1fr);
  }

  .app-sidebar {
    padding-inline: var(--space-2);
  }

  .app-brand {
    justify-content: center;
    padding-inline: 0;
  }

  .app-brand__text,
  .mock-chip__text,
  .app-sidebar__note {
    display: none;
  }

  /* Same accessible-name rule as the collapsed sidebar (see above). */
  .app-nav__label,
  .app-nav__badge {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    border: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .app-nav__item {
    justify-content: center;
    padding-inline: 0;
  }

  .mock-chip {
    justify-content: center;
  }

  .app-breadcrumb {
    display: none;
  }

  .search-trigger {
    width: 34px;
    padding: 0;
    justify-content: center;
  }

  .search-trigger__text,
  .search-trigger__kbd {
    display: none;
  }
}

@media (max-width: 720px) {
  .app-topbar {
    padding: 0 var(--space-3);
    gap: var(--space-2);
  }

  .app-content {
    padding: var(--space-4);
  }

  .locale-button__label {
    display: none;
  }
}
</style>
