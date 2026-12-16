import { ref } from 'vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Button from '../components/Button.vue';
import Drawer from '../components/Drawer.vue';

const meta = {
  title: 'Overlay/Drawer',
  component: Drawer,
  tags: ['autodocs'],
  args: {
    open: false,
    title: '订单详情',
    description: 'SO-2024-1187 · 华东大区',
    side: 'right',
    size: 'md',
    closeOnOverlayClick: true,
    showClose: true,
  },
  argTypes: {
    side: { control: 'inline-radio', options: ['right', 'left', 'bottom'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg', 'xl'] },
  },
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Slide-over panel sharing the dialog shell with `Modal`. Use it for detail inspection and secondary forms that should keep the list context visible behind the overlay.',
      },
    },
  },
} satisfies Meta<typeof Drawer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Button, Drawer },
    setup: () => {
      const open = ref(false);
      return { args, open };
    },
    template: `
      <div style="padding:var(--space-6)">
        <Button @click="open = true">打开抽屉</Button>
        <Drawer v-bind="args" :open="open" @update:open="open = $event">
          <div style="display:flex;flex-direction:column;gap:var(--space-4)">
            <p style="margin:0">客户：星海科技</p>
            <p style="margin:0">金额：¥ 128,400.00</p>
            <p style="margin:0">状态：待发货</p>
          </div>
          <template #footer>
            <Button variant="ghost" @click="open = false">关闭</Button>
            <Button @click="open = false">标记已发货</Button>
          </template>
        </Drawer>
      </div>
    `,
  }),
};

export const Sides: Story = {
  render: (args) => ({
    components: { Button, Drawer },
    setup: () => {
      const open = ref(false);
      const side = ref<'right' | 'left' | 'bottom'>('right');
      const sides = ['right', 'left', 'bottom'] as const;
      return { args, open, side, sides };
    },
    template: `
      <div style="padding:var(--space-6);display:flex;gap:var(--space-3)">
        <Button
          v-for="item in sides"
          :key="item"
          variant="secondary"
          @click="side = item; open = true"
        >
          {{ item }}
        </Button>
        <Drawer v-bind="args" :side="side" :open="open" @update:open="open = $event">
          <p style="margin:0">当前方向：{{ side }}</p>
          <template #footer>
            <Button @click="open = false">关闭</Button>
          </template>
        </Drawer>
      </div>
    `,
  }),
};
