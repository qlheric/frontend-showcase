import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Button from '../components/Button.vue';
import Tooltip from '../components/Tooltip.vue';

const meta = {
  title: 'Overlay/Tooltip',
  component: Tooltip,
  tags: ['autodocs'],
  args: {
    content: '复制订单号',
    side: 'top',
    align: 'center',
    delayDuration: 200,
    disabled: false,
  },
  argTypes: {
    side: { control: 'inline-radio', options: ['top', 'right', 'bottom', 'left'] },
    align: { control: 'inline-radio', options: ['start', 'center', 'end'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Tooltip wrapper. The default slot becomes the trigger (`as-child`), so the trigger keeps its own semantics — never wrap a tooltip around a non-interactive element.',
      },
    },
  },
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Button, Tooltip },
    setup: () => ({ args }),
    template: `
      <div style="padding:var(--space-8)">
        <Tooltip v-bind="args">
          <Button variant="secondary">复制</Button>
        </Tooltip>
      </div>
    `,
  }),
};

export const Sides: Story = {
  render: (args) => ({
    components: { Button, Tooltip },
    setup: () => ({ args }),
    template: `
      <div style="padding:var(--space-8);display:flex;gap:var(--space-4)">
        <Tooltip v-bind="args" side="top" content="上方"><Button variant="secondary">top</Button></Tooltip>
        <Tooltip v-bind="args" side="right" content="右侧"><Button variant="secondary">right</Button></Tooltip>
        <Tooltip v-bind="args" side="bottom" content="下方"><Button variant="secondary">bottom</Button></Tooltip>
        <Tooltip v-bind="args" side="left" content="左侧"><Button variant="secondary">left</Button></Tooltip>
      </div>
    `,
  }),
};

export const RichContent: Story = {
  render: (args) => ({
    components: { Button, Tooltip },
    setup: () => ({ args }),
    template: `
      <div style="padding:var(--space-8)">
        <Tooltip v-bind="args">
          <Button variant="secondary">快捷键</Button>
          <template #content>
            <span>打开命令面板 <kbd>⌘</kbd><kbd>K</kbd></span>
          </template>
        </Tooltip>
      </div>
    `,
  }),
};
