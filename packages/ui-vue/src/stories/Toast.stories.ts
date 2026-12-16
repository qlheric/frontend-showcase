import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Button from '../components/Button.vue';
import ToastViewport from '../components/ToastViewport.vue';
import { addToast, clearToasts } from '../composables/toast';
import type { ToastTone } from '../types';

const tones: ToastTone[] = ['neutral', 'success', 'warning', 'danger', 'info'];

const meta = {
  title: 'Overlay/Toast',
  component: ToastViewport,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Toast viewport plus the `addToast` / `dismissToast` / `clearToasts` queue. The queue is a module singleton with its own timers, so toasts survive route changes and pause while hovered or focused. `duration: 0` keeps a toast until it is dismissed.',
      },
    },
  },
} satisfies Meta<typeof ToastViewport>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: () => ({
    components: { Button, ToastViewport },
    setup: () => ({
      tones,
      notify: (tone: ToastTone) =>
        addToast({
          title: `通知（${tone}）`,
          description: '队列由模块级单例管理，悬停或聚焦时暂停计时。',
          tone,
        }),
      notifyWithAction: () =>
        addToast({
          title: '导出完成',
          description: 'orders-2024-05.csv 已生成。',
          tone: 'success',
          action: { label: '撤销', onClick: () => addToast({ title: '已撤销导出', tone: 'neutral' }) },
        }),
      sticky: () => addToast({ title: '常驻通知', description: 'duration: 0，需手动关闭。', duration: 0 }),
      clear: () => clearToasts(),
    }),
    template: `
      <div style="padding:var(--space-6);display:flex;flex-wrap:wrap;gap:var(--space-3)">
        <Button v-for="tone in tones" :key="tone" variant="secondary" @click="notify(tone)">
          {{ tone }}
        </Button>
        <Button variant="secondary" @click="notifyWithAction">带操作</Button>
        <Button variant="secondary" @click="sticky">常驻</Button>
        <Button variant="ghost" @click="clear">清空</Button>
        <ToastViewport />
      </div>
    `,
  }),
};
