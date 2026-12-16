import { ref } from 'vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Button from '../components/Button.vue';
import CommandPalette from '../components/CommandPalette.vue';
import type { CommandItem } from '../types';

const items: CommandItem[] = [
  { id: 'new-order', label: '新建订单', group: '操作', shortcut: ['⌘', 'N'], keywords: ['create', 'order'] },
  { id: 'export', label: '导出当前列表', group: '操作', shortcut: ['⌘', 'E'], keywords: ['csv', 'download'] },
  { id: 'approve', label: '批量审批通过', group: '审批', description: '对选中的 12 条申请执行' },
  { id: 'reject', label: '批量驳回', group: '审批', description: '需要填写驳回原因' },
  { id: 'theme', label: '切换深浅色主题', group: '偏好', keywords: ['dark', 'light'] },
  { id: 'docs', label: '打开组件文档', group: '帮助', description: 'Storybook' },
  { id: 'archived', label: '查看归档订单', group: '操作', disabled: true },
];

const meta = {
  title: 'Overlay/CommandPalette',
  component: CommandPalette,
  tags: ['autodocs'],
  args: {
    open: false,
    items,
    placeholder: '搜索命令…',
    emptyText: '没有匹配的命令',
    ariaLabel: '命令面板',
  },
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Command palette with a Reka dialog shell and a self-owned list implementation, so filtering, grouping, arrow-key navigation, Enter selection and empty states are deterministic and testable. Disabled items are filtered out.',
      },
    },
  },
} satisfies Meta<typeof CommandPalette>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Button, CommandPalette },
    setup: () => {
      const open = ref(false);
      const lastAction = ref('尚未执行任何命令');
      return { args, open, lastAction };
    },
    template: `
      <div style="padding:var(--space-6);display:flex;flex-direction:column;gap:var(--space-4);align-items:flex-start">
        <Button @click="open = true">打开命令面板</Button>
        <p style="margin:0;color:var(--color-text-tertiary);font-size:var(--font-size-sm)">
          最近执行：{{ lastAction }}
        </p>
        <CommandPalette
          v-bind="args"
          :open="open"
          @update:open="open = $event"
          @select="(item) => { lastAction = item.label; open = false }"
        />
      </div>
    `,
  }),
};

export const Empty: Story = {
  args: { items: [] },
  render: (args) => ({
    components: { Button, CommandPalette },
    setup: () => {
      const open = ref(true);
      return { args, open };
    },
    template: `
      <div style="padding:var(--space-6)">
        <Button @click="open = true">打开命令面板</Button>
        <CommandPalette v-bind="args" :open="open" @update:open="open = $event" />
      </div>
    `,
  }),
};
