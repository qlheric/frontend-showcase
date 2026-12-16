import { ref } from 'vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Field from '../components/Field.vue';
import RadioGroup from '../components/RadioGroup.vue';

const planOptions = [
  { value: 'starter', label: '基础版', description: '最多 5 个坐席，含工单与报表' },
  { value: 'pro', label: '专业版', description: '最多 50 个坐席，含审批流与审计日志' },
  { value: 'enterprise', label: '企业版', description: '不限坐席，支持私有化部署' },
];

const meta = {
  title: 'Forms/RadioGroup',
  component: RadioGroup,
  tags: ['autodocs'],
  args: {
    options: planOptions,
    orientation: 'vertical',
    disabled: false,
  },
  argTypes: {
    orientation: { control: 'inline-radio', options: ['vertical', 'horizontal'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Radio group built on Reka `RadioGroupRoot` with roving focus. Each option may carry a description; options are rendered as native labels so clicks and assistive tech stay in sync.',
      },
    },
  },
} satisfies Meta<typeof RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { RadioGroup },
    setup: () => {
      const value = ref('pro');
      return { args, value };
    },
    template: '<RadioGroup v-bind="args" v-model="value" aria-label="订阅方案" />',
  }),
};

export const Horizontal: Story = {
  args: { orientation: 'horizontal' },
  render: (args) => ({
    components: { RadioGroup },
    setup: () => {
      const value = ref('starter');
      return { args, value };
    },
    template: '<RadioGroup v-bind="args" v-model="value" aria-label="订阅方案" />',
  }),
};

export const Disabled: Story = {
  args: { disabled: true },
  render: (args) => ({
    components: { RadioGroup },
    setup: () => ({ args }),
    template: '<RadioGroup v-bind="args" model-value="pro" aria-label="订阅方案" />',
  }),
};

export const WithField: Story = {
  render: (args) => ({
    components: { Field, RadioGroup },
    setup: () => {
      const value = ref('pro');
      return { args, value };
    },
    template: `
      <div style="width:420px">
        <Field label="订阅方案" hint="可随时升级，差价按天折算">
          <RadioGroup v-bind="args" v-model="value" />
        </Field>
      </div>
    `,
  }),
};
