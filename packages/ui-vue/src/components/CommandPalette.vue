<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue';
import { DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle, VisuallyHidden } from 'reka-ui';
import { uiLabels } from '../labels';
import type { CommandItem } from '../types';

const props = defineProps<{
  open: boolean;
  items: CommandItem[];
  placeholder?: string;
  emptyText?: string;
  ariaLabel?: string;
}>();

const placeholder = computed(() => props.placeholder ?? uiLabels.commandPlaceholder);
const emptyText = computed(() => props.emptyText ?? uiLabels.commandEmpty);
const ariaLabel = computed(() => props.ariaLabel ?? uiLabels.commandAriaLabel);

const emit = defineEmits<{
  'update:open': [value: boolean];
  select: [item: CommandItem];
}>();

const query = ref('');
const activeIndex = ref(0);
const listId = useId();
const inputRef = ref<HTMLInputElement | null>(null);
const optionRefs = ref<HTMLElement[]>([]);

const filtered = computed(() => {
  const keyword = query.value.trim().toLowerCase();
  return props.items.filter((item) => {
    if (item.disabled) return false;
    if (!keyword) return true;
    const haystack = [item.label, item.description ?? '', ...(item.keywords ?? [])]
      .join(' ')
      .toLowerCase();
    return haystack.includes(keyword);
  });
});

type Row =
  | { kind: 'group'; key: string; label: string }
  | { kind: 'item'; key: string; item: CommandItem; index: number };

const rows = computed<Row[]>(() => {
  const grouped = new Map<string, CommandItem[]>();
  for (const item of filtered.value) {
    const key = item.group ?? '';
    const bucket = grouped.get(key);
    if (bucket) bucket.push(item);
    else grouped.set(key, [item]);
  }

  const out: Row[] = [];
  let index = 0;
  for (const [group, items] of grouped) {
    if (group) out.push({ kind: 'group', key: `group-${group}`, label: group });
    for (const item of items) {
      out.push({ kind: 'item', key: item.id, item, index: index++ });
    }
  }
  return out;
});

const activeId = computed(() =>
  filtered.value.length > 0 ? `${listId}-option-${activeIndex.value}` : undefined,
);

watch(
  () => props.open,
  async (open) => {
    if (!open) return;
    query.value = '';
    activeIndex.value = 0;
    optionRefs.value = [];
    await nextTick();
    inputRef.value?.focus();
  },
);

watch(filtered, () => {
  activeIndex.value = 0;
  optionRefs.value = [];
});

function scrollActiveIntoView() {
  void nextTick(() => {
    optionRefs.value[activeIndex.value]?.scrollIntoView({ block: 'nearest' });
  });
}

function move(delta: number) {
  const count = filtered.value.length;
  if (count === 0) return;
  activeIndex.value = (activeIndex.value + delta + count) % count;
  scrollActiveIntoView();
}

function select(item: CommandItem) {
  if (item.disabled) return;
  emit('select', item);
  emit('update:open', false);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    move(1);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    move(-1);
  } else if (event.key === 'Enter') {
    event.preventDefault();
    const item = filtered.value[activeIndex.value];
    if (item) select(item);
  } else if (event.key === 'Home') {
    event.preventDefault();
    activeIndex.value = 0;
    scrollActiveIntoView();
  } else if (event.key === 'End') {
    event.preventDefault();
    activeIndex.value = Math.max(0, filtered.value.length - 1);
    scrollActiveIntoView();
  }
}

function setOptionRef(el: unknown, index: number) {
  if (el instanceof HTMLElement) optionRefs.value[index] = el;
}
</script>

<template>
  <DialogRoot :open="props.open" modal @update:open="emit('update:open', $event)">
    <DialogPortal>
      <DialogOverlay class="ui-command__overlay" />
      <DialogContent class="ui-command__content" :aria-describedby="undefined">
        <VisuallyHidden>
          <DialogTitle>{{ ariaLabel }}</DialogTitle>
        </VisuallyHidden>

        <div class="ui-command__search">
          <span class="ui-command__search-icon" aria-hidden="true">⌕</span>
          <input
            ref="inputRef"
            v-model="query"
            class="ui-command__input"
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded="true"
            :aria-controls="listId"
            :aria-activedescendant="activeId"
            :aria-label="ariaLabel"
            :placeholder="placeholder"
            @keydown="onKeydown"
          />
        </div>

        <div :id="listId" class="ui-command__list" role="listbox" :aria-label="ariaLabel">
          <template v-for="row in rows" :key="row.key">
            <p v-if="row.kind === 'group'" class="ui-command__group">{{ row.label }}</p>
            <div
              v-else
              :id="`${listId}-option-${row.index}`"
              :ref="(el) => setOptionRef(el, row.index)"
              class="ui-command__item"
              :class="{ 'is-active': row.index === activeIndex }"
              role="option"
              :aria-selected="row.index === activeIndex"
              @mouseenter="activeIndex = row.index"
              @click="select(row.item)"
            >
              <span class="ui-command__item-main">
                <span class="ui-command__item-label">{{ row.item.label }}</span>
                <span v-if="row.item.description" class="ui-command__item-description">
                  {{ row.item.description }}
                </span>
              </span>
              <span v-if="row.item.shortcut?.length" class="ui-command__shortcut" aria-hidden="true">
                <kbd v-for="key in row.item.shortcut" :key="key">{{ key }}</kbd>
              </span>
            </div>
          </template>

          <p v-if="rows.length === 0" class="ui-command__empty">{{ emptyText }}</p>
        </div>

        <footer class="ui-command__footer" aria-hidden="true">
          <span><kbd>↑</kbd><kbd>↓</kbd> {{ uiLabels.commandHintMove }}</span>
          <span><kbd>Enter</kbd> {{ uiLabels.commandHintSelect }}</span>
          <span><kbd>Esc</kbd> {{ uiLabels.commandHintClose }}</span>
        </footer>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
.ui-command__overlay {
  position: fixed;
  inset: 0;
  z-index: var(--z-overlay);
  background-color: var(--modal-overlay);
  animation: ui-command-fade var(--motion-duration-normal) var(--motion-easing-standard);
}

.ui-command__content {
  position: fixed;
  top: 12vh;
  left: 50%;
  transform: translateX(-50%);
  z-index: var(--z-modal);
  display: flex;
  flex-direction: column;
  width: min(92vw, 560px);
  max-height: min(70dvh, 560px);
  background-color: var(--command-bg);
  border: 1px solid var(--command-border);
  border-radius: var(--command-radius);
  box-shadow: var(--command-shadow);
  overflow: hidden;
  outline: none;
  animation: ui-command-pop var(--motion-duration-normal) var(--motion-easing-emphasized);
}

.ui-command__search {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border-subtle);
}

.ui-command__search-icon {
  color: var(--color-text-tertiary);
  font-size: var(--font-size-lg);
}

.ui-command__input {
  flex: 1 1 auto;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
}

.ui-command__input::placeholder {
  color: var(--color-text-tertiary);
}

.ui-command__list {
  flex: 1 1 auto;
  min-height: 0;
  padding: var(--space-2);
  overflow-y: auto;
}

.ui-command__group {
  margin: var(--space-2) var(--space-2) var(--space-1);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-tertiary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.ui-command__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  min-height: var(--command-item-height);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  cursor: pointer;
}

.ui-command__item.is-active {
  background-color: var(--command-item-active-bg);
  color: var(--command-item-active-text);
}

.ui-command__item-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ui-command__item-label {
  font-size: var(--font-size-sm);
  color: inherit;
}

.ui-command__item-description {
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}

.ui-command__shortcut {
  display: inline-flex;
  gap: 4px;
  flex: 0 0 auto;
}

.ui-command__footer {
  display: flex;
  gap: var(--space-4);
  padding: var(--space-2) var(--space-4);
  border-top: 1px solid var(--color-border-subtle);
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}

kbd {
  display: inline-block;
  min-width: 18px;
  padding: 1px 5px;
  margin-inline-end: 2px;
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-sunken);
  font-family: var(--font-family-mono);
  font-size: 11px;
  text-align: center;
}

.ui-command__empty {
  margin: 0;
  padding: var(--space-6) var(--space-3);
  text-align: center;
  font-size: var(--font-size-sm);
  color: var(--color-text-tertiary);
}

@keyframes ui-command-fade {
  from {
    opacity: 0;
  }
}

@keyframes ui-command-pop {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(-8px) scale(0.98);
  }
}
</style>
