import { ref } from 'vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Checkbox from '../components/Checkbox.vue';

const meta = {
  title: 'Forms/Checkbox',
  component: Checkbox,
  tags: ['autodocs'],
  args: {
    label: '同意服务条款',
    description: '',
    disabled: false,
    modelValue: false,
  },
  parameters: {
    docs: {
      description: {
        component:
          'Checkbox with an optional label/description pair. Supports the tri-state `indeterminate` value used by table header "select all" controls.',
      },
    },
  },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Checkbox },
    setup: () => {
      const checked = ref(false);
      return { args, checked };
    },
    template: '<Checkbox v-bind="args" v-model="checked" />',
  }),
};

export const States: Story = {
  render: (args) => ({
    components: { Checkbox },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;flex-direction:column;gap:var(--space-3)">
        <Checkbox v-bind="args" :model-value="true" label="已勾选" />
        <Checkbox v-bind="args" :model-value="false" label="未勾选" />
        <Checkbox v-bind="args" model-value="indeterminate" label="部分选中" />
        <Checkbox v-bind="args" :model-value="true" label="禁用" disabled />
      </div>
    `,
  }),
};

export const WithDescription: Story = {
  render: (args) => ({
    components: { Checkbox },
    setup: () => {
      const checked = ref(true);
      return { args, checked };
    },
    template: `
      <Checkbox
        v-bind="args"
        v-model="checked"
        label="每周运营周报"
        description="每周一 09:00 发送至企业邮箱，可随时取消"
      />
    `,
  }),
};
