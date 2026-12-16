<script setup lang="ts">
import { computed, nextTick, ref, type ComponentPublicInstance } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { onClickOutside } from '@vueuse/core';
import { UiAvatar, UiBadge } from '@showcase/ui-vue';
import AppIcon from './AppIcon.vue';
import type { IconName } from './icons';
import { useSessionStore } from '@/stores/session';
import { useUiStore } from '@/stores/ui';

interface MenuEntry {
  id: string;
  labelKey: string;
  icon: IconName;
  run: () => void;
}

const { t } = useI18n();
const router = useRouter();
const session = useSessionStore();
const ui = useUiStore();

const rootRef = ref<HTMLElement | null>(null);
const triggerRef = ref<HTMLButtonElement | null>(null);
const itemRefs = ref<HTMLButtonElement[]>([]);
const open = ref(false);

onClickOutside(rootRef, () => {
  open.value = false;
});

const entries = computed<MenuEntry[]>(() => {
  const list: MenuEntry[] = [];
  if (session.can('settings.manage')) {
    list.push({
      id: 'settings',
      labelKey: 'nav.settings',
      icon: 'settings',
      run: () => {
        close();
        void router.push({ name: 'settings' });
      },
    });
  }
  list.push({
    id: 'mock',
    labelKey: 'shell.openMockSettings',
    icon: 'terminal',
    run: () => {
      close();
      ui.openMockDrawer();
    },
  });
  return list;
});

function toggle(): void {
  open.value = !open.value;
  if (open.value) {
    void nextTick(() => itemRefs.value[0]?.focus());
  }
}

function close(restoreFocus = false): void {
  open.value = false;
  if (restoreFocus) triggerRef.value?.focus();
}

function setItemRef(el: Element | ComponentPublicInstance | null, index: number): void {
  if (el instanceof HTMLButtonElement) itemRefs.value[index] = el;
}

function onTriggerKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open.value) toggle();
    }
  }
}

function onMenuKeydown(event: KeyboardEvent): void {
  const items = itemRefs.value.filter(Boolean);
  const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
  if (event.key === 'Escape') {
    event.preventDefault();
    close(true);
    return;
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    items[(currentIndex + 1 + items.length) % items.length]?.focus();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    items[(currentIndex - 1 + items.length) % items.length]?.focus();
  } else if (event.key === 'Home') {
    event.preventDefault();
    items[0]?.focus();
  } else if (event.key === 'End') {
    event.preventDefault();
    items[items.length - 1]?.focus();
  }
}
</script>

<template>
  <div ref="rootRef" class="user-menu">
    <button
      ref="triggerRef"
      type="button"
      class="user-menu__trigger"
      :aria-label="t('shell.userMenu')"
      aria-haspopup="menu"
      :aria-expanded="open"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <UiAvatar :fallback="session.user.initials" size="sm" />
      <span class="user-menu__name">{{ session.user.name }}</span>
      <AppIcon name="chevron-down" :size="14" class="user-menu__caret" />
    </button>

    <div
      v-if="open"
      class="user-menu__panel"
      role="menu"
      :aria-label="t('shell.account')"
      @keydown="onMenuKeydown"
    >
      <div class="user-menu__identity">
        <UiAvatar :fallback="session.user.initials" size="md" />
        <div class="user-menu__identity-text">
          <p class="user-menu__identity-name">{{ session.user.name }}</p>
          <p class="user-menu__identity-email">{{ session.user.email }}</p>
          <div class="user-menu__identity-role">
            <UiBadge tone="brand" size="sm">{{ t(`roles.${session.role}`) }}</UiBadge>
            <span>{{ t(`roles.titles.${session.role}`) }}</span>
          </div>
        </div>
      </div>
      <div class="user-menu__divider" role="separator" />
      <button
        v-for="(entry, index) in entries"
        :key="entry.id"
        :ref="(el) => setItemRef(el as Element | ComponentPublicInstance | null, index)"
        type="button"
        role="menuitem"
        class="user-menu__item"
        @click="entry.run()"
      >
        <AppIcon :name="entry.icon" :size="16" />
        <span>{{ t(entry.labelKey) }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.user-menu {
  position: relative;
  flex: 0 0 auto;
}

.user-menu__trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  height: 34px;
  padding: 0 var(--space-2) 0 var(--space-1);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-full);
  background-color: var(--color-bg-raised);
  color: var(--color-text-primary);
  cursor: pointer;
  transition:
    background-color var(--motion-duration-fast) var(--motion-easing-standard),
    border-color var(--motion-duration-fast) var(--motion-easing-standard);
}

.user-menu__trigger:hover {
  background-color: var(--color-action-secondary-bg-hover);
  border-color: var(--color-border-default);
}

.user-menu__name {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-menu__caret {
  color: var(--color-text-tertiary);
}

.user-menu__panel {
  position: absolute;
  top: calc(100% + var(--space-2));
  right: 0;
  z-index: var(--z-dropdown);
  width: 272px;
  padding: var(--space-2);
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-raised);
  box-shadow: var(--shadow-lg);
}

.user-menu__identity {
  display: flex;
  gap: var(--space-3);
  padding: var(--space-2);
}

.user-menu__identity-text {
  min-width: 0;
}

.user-menu__identity-name {
  margin: 0;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}

.user-menu__identity-email {
  margin: 2px 0 var(--space-2);
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
  overflow-wrap: anywhere;
}

.user-menu__identity-role {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
}

.user-menu__divider {
  height: 1px;
  margin: var(--space-1) 0;
  background-color: var(--color-border-subtle);
}

.user-menu__item {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  min-height: 34px;
  padding: 0 var(--space-2);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  text-align: left;
  cursor: pointer;
}

.user-menu__item:hover,
.user-menu__item:focus-visible {
  background-color: var(--color-action-ghost-bg-hover);
  color: var(--color-text-primary);
}

@media (max-width: 860px) {
  .user-menu__name {
    display: none;
  }

  .user-menu__panel {
    right: -4px;
  }
}
</style>
