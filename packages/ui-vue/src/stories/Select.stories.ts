import { ref } from 'vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Field from '../components/Field.vue';
import Select from '../components/Select.vue';

const statusOptions = [
  { value: 'paid', label: '已支付' },
  { value: 'refund', label: '退款中', disabled: true },
  { value: 'closed', label: '已关闭' },
];

const meta = {
  title: 'Forms/Select',
  component: Select,
  tags: ['autodocs'],
  args: {
    options: statusOptions,
    placeholder: '请选择',
    size: 'md',
    disabled: false,
    invalid: false,
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Single-select built on Reka `SelectRoot`. The trigger renders the selected label from `options` (so it stays correct while the list is closed) and takes its accessible name from `ariaLabel`, `ariaLabelledby` or the surrounding `<UiField>` label.',
      },
    },
  },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Select },
    setup: () => {
      const value = ref<string | null>('paid');
      return { args, value };
    },
    template: '<div style="width:260px"><Select v-bind="args" v-model="value" aria-label="订单状态" /></div>',
  }),
};

export const Empty: Story = {
  render: (args) => ({
    components: { Select },
    setup: () => {
      const value = ref<string | null>(null);
      return { args, value };
    },
    template: '<div style="width:260px"><Select v-bind="args" v-model="value" aria-label="订单状态" /></div>',
  }),
};

export const States: Story = {
  render: (args) => ({
    components: { Select },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;flex-direction:column;gap:var(--space-3);width:260px">
        <Select v-bind="args" model-value="closed" aria-label="订单状态" />
        <Select v-bind="args" model-value="closed" disabled aria-label="订单状态" />
        <Select v-bind="args" model-value="" invalid aria-label="订单状态" />
      </div>
    `,
  }),
};

export const WithField: Story = {
  render: (args) => ({
    components: { Field, Select },
    setup: () => {
      const value = ref<string | null>(null);
      return { args, value };
    },
    template: `
      <div style="width:320px">
        <Field label="订单状态" hint="审批通过后不可修改" required>
          <Select v-bind="args" v-model="value" />
        </Field>
      </div>
    `,
  }),
};
