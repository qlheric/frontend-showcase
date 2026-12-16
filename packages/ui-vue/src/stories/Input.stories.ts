import { ref } from 'vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Field from '../components/Field.vue';
import Input from '../components/Input.vue';

const meta = {
  title: 'Forms/Input',
  component: Input,
  subcomponents: { Field },
  tags: ['autodocs'],
  args: {
    type: 'text',
    size: 'md',
    placeholder: '搜索订单号',
    disabled: false,
    readonly: false,
    invalid: false,
  },
  argTypes: {
    type: {
      control: 'select',
      options: ['text', 'email', 'password', 'search', 'number', 'tel', 'url'],
    },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Text input. Inside `<UiField>` it inherits the field id, `aria-describedby` and invalid state, so labels, hints and errors stay associated without manual wiring.',
      },
    },
  },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Input },
    setup: () => {
      const value = ref('');
      return { args, value };
    },
    template: '<div style="width:320px"><Input v-bind="args" v-model="value" /></div>',
  }),
};

export const Sizes: Story = {
  render: (args) => ({
    components: { Input },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;flex-direction:column;gap:var(--space-3);width:320px">
        <Input v-bind="args" size="sm" placeholder="小" />
        <Input v-bind="args" size="md" placeholder="中" />
        <Input v-bind="args" size="lg" placeholder="大" />
      </div>
    `,
  }),
};

export const States: Story = {
  render: (args) => ({
    components: { Input },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;flex-direction:column;gap:var(--space-3);width:320px">
        <Input v-bind="args" model-value="只读内容" readonly />
        <Input v-bind="args" model-value="禁用内容" disabled />
        <Input v-bind="args" model-value="格式不正确" invalid />
      </div>
    `,
  }),
};

export const WithField: Story = {
  render: (args) => ({
    components: { Field, Input },
    setup: () => {
      const value = ref('showcase@company.com');
      return { args, value };
    },
    template: `
      <div style="display:flex;flex-direction:column;gap:var(--space-5);width:360px">
        <Field label="联系邮箱" hint="用于接收审批通知" required>
          <Input v-bind="args" v-model="value" type="email" autocomplete="email" />
        </Field>
        <Field label="客户名称" error="名称不能为空">
          <Input v-bind="args" model-value="" />
        </Field>
        <Field label="内部备注" label-hidden>
          <Input v-bind="args" placeholder="仅内部可见" />
        </Field>
      </div>
    `,
  }),
};
