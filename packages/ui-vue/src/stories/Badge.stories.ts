import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Badge from '../components/Badge.vue';

const meta = {
  title: 'Display/Badge',
  component: Badge,
  tags: ['autodocs'],
  args: {
    tone: 'neutral',
    variant: 'subtle',
    size: 'md',
    dot: false,
  },
  argTypes: {
    tone: {
      control: 'select',
      options: ['neutral', 'brand', 'success', 'warning', 'danger', 'info'],
    },
    variant: { control: 'inline-radio', options: ['subtle', 'solid', 'outline'] },
    size: { control: 'inline-radio', options: ['sm', 'md'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Status badge. `subtle` for inline table cells, `solid` for high-emphasis states, `outline` for dense toolbars. `dot` renders a decorative status dot that is hidden from assistive tech.',
      },
    },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Badge },
    setup: () => ({ args }),
    template: '<Badge v-bind="args">待审核</Badge>',
  }),
};

export const Tones: Story = {
  render: (args) => ({
    components: { Badge },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;flex-wrap:wrap;gap:var(--space-2)">
        <Badge v-bind="args" tone="neutral">中性</Badge>
        <Badge v-bind="args" tone="brand">品牌</Badge>
        <Badge v-bind="args" tone="success">成功</Badge>
        <Badge v-bind="args" tone="warning">警告</Badge>
        <Badge v-bind="args" tone="danger">危险</Badge>
        <Badge v-bind="args" tone="info">信息</Badge>
      </div>
    `,
  }),
};

export const Variants: Story = {
  render: (args) => ({
    components: { Badge },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;flex-direction:column;gap:var(--space-3)">
        <div style="display:flex;gap:var(--space-2)">
          <Badge v-bind="args" variant="subtle" tone="success">subtle</Badge>
          <Badge v-bind="args" variant="solid" tone="success">solid</Badge>
          <Badge v-bind="args" variant="outline" tone="success">outline</Badge>
        </div>
        <div style="display:flex;gap:var(--space-2)">
          <Badge v-bind="args" variant="subtle" tone="danger" size="sm">small</Badge>
          <Badge v-bind="args" variant="solid" tone="danger" size="sm">small</Badge>
          <Badge v-bind="args" variant="outline" tone="danger" size="sm">small</Badge>
        </div>
      </div>
    `,
  }),
};

export const WithDot: Story = {
  render: (args) => ({
    components: { Badge },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;gap:var(--space-2)">
        <Badge v-bind="args" tone="success" dot>在线</Badge>
        <Badge v-bind="args" tone="warning" dot>降级</Badge>
        <Badge v-bind="args" tone="danger" dot>离线</Badge>
      </div>
    `,
  }),
};
