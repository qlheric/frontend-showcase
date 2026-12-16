import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Button from '../components/Button.vue';

const meta = {
  title: 'Components/Button',
  component: Button,
  tags: ['autodocs'],
  args: {
    variant: 'primary',
    size: 'md',
    disabled: false,
    loading: false,
    block: false,
  },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['primary', 'secondary', 'ghost', 'danger'],
    },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    type: { control: 'inline-radio', options: ['button', 'submit', 'reset'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Token-driven button. Renders an `<a>` when `href` is set, keeps `aria-busy` while loading and swallows clicks in both the disabled and loading states.',
      },
    },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Button },
    setup: () => ({ args }),
    template: '<Button v-bind="args">保存更改</Button>',
  }),
};

export const Variants: Story = {
  render: (args) => ({
    components: { Button },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;flex-wrap:wrap;gap:var(--space-3);align-items:center">
        <Button v-bind="args" variant="primary">主要</Button>
        <Button v-bind="args" variant="secondary">次要</Button>
        <Button v-bind="args" variant="ghost">幽灵</Button>
        <Button v-bind="args" variant="danger">危险</Button>
      </div>
    `,
  }),
};

export const Sizes: Story = {
  render: (args) => ({
    components: { Button },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;gap:var(--space-3);align-items:center">
        <Button v-bind="args" size="sm">小</Button>
        <Button v-bind="args" size="md">中</Button>
        <Button v-bind="args" size="lg">大</Button>
      </div>
    `,
  }),
};

export const States: Story = {
  render: (args) => ({
    components: { Button },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;flex-wrap:wrap;gap:var(--space-3);align-items:center">
        <Button v-bind="args" loading>加载中</Button>
        <Button v-bind="args" disabled>禁用</Button>
        <Button v-bind="args" icon-only aria-label="设置">⚙</Button>
        <Button v-bind="args" href="https://example.com" target="_blank" rel="noreferrer">链接按钮</Button>
      </div>
    `,
  }),
};

export const Block: Story = {
  args: { block: true },
  render: (args) => ({
    components: { Button },
    setup: () => ({ args }),
    template: '<div style="width:320px"><Button v-bind="args">占满整行</Button></div>',
  }),
};
