import { ref } from 'vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Button from '../components/Button.vue';
import Modal from '../components/Modal.vue';

const meta = {
  title: 'Overlay/Modal',
  component: Modal,
  tags: ['autodocs'],
  args: {
    open: false,
    title: '审批通过',
    description: '通过后订单将进入发货流程，操作会写入审计日志。',
    size: 'md',
    closeOnOverlayClick: true,
    showClose: true,
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg', 'xl'] },
  },
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Modal dialog built on Reka `DialogRoot` (modal, focus-trapped, portal-rendered). When no `description` is provided the dialog deliberately opts out of `aria-describedby` instead of pointing at a missing node.',
      },
    },
  },
} satisfies Meta<typeof Modal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Button, Modal },
    setup: () => {
      const open = ref(false);
      return { args, open };
    },
    template: `
      <div style="padding:var(--space-6)">
        <Button @click="open = true">打开对话框</Button>
        <Modal
          v-bind="args"
          :open="open"
          @update:open="open = $event"
        >
          <p style="margin:0;color:var(--color-text-secondary)">
            订单 <strong>#SO-2024-1187</strong> 的退款申请已审核完毕。
          </p>
          <template #footer>
            <Button variant="ghost" @click="open = false">取消</Button>
            <Button @click="open = false">确认通过</Button>
          </template>
        </Modal>
      </div>
    `,
  }),
};

export const Sizes: Story = {
  render: (args) => ({
    components: { Button, Modal },
    setup: () => {
      const open = ref(false);
      const size = ref<'sm' | 'md' | 'lg' | 'xl'>('md');
      const sizes = ['sm', 'md', 'lg', 'xl'] as const;
      return { args, open, size, sizes };
    },
    template: `
      <div style="padding:var(--space-6);display:flex;gap:var(--space-3)">
        <Button
          v-for="item in sizes"
          :key="item"
          variant="secondary"
          @click="size = item; open = true"
        >
          {{ item }}
        </Button>
        <Modal v-bind="args" :size="size" :open="open" @update:open="open = $event">
          <p style="margin:0">当前尺寸：{{ size }}</p>
          <template #footer>
            <Button @click="open = false">知道了</Button>
          </template>
        </Modal>
      </div>
    `,
  }),
};

export const WithoutDescription: Story = {
  args: { description: undefined, title: '仅标题' },
  render: (args) => ({
    components: { Button, Modal },
    setup: () => {
      const open = ref(false);
      return { args, open };
    },
    template: `
      <div style="padding:var(--space-6)">
        <Button @click="open = true">打开</Button>
        <Modal v-bind="args" :open="open" @update:open="open = $event">
          <p style="margin:0">没有描述时不会产生悬空的 aria-describedby。</p>
        </Modal>
      </div>
    `,
  }),
};

export const StickyOverlay: Story = {
  args: { closeOnOverlayClick: false, title: '不可误触关闭' },
  render: (args) => ({
    components: { Button, Modal },
    setup: () => {
      const open = ref(false);
      return { args, open };
    },
    template: `
      <div style="padding:var(--space-6)">
        <Button @click="open = true">打开</Button>
        <Modal v-bind="args" :open="open" @update:open="open = $event">
          <p style="margin:0">点击遮罩不会关闭，只能通过按钮或 Esc 关闭。</p>
          <template #footer>
            <Button @click="open = false">关闭</Button>
          </template>
        </Modal>
      </div>
    `,
  }),
};
