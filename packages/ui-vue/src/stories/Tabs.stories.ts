import { ref } from 'vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Tabs from '../components/Tabs.vue';

const items = [
  { value: 'overview', label: '概览' },
  { value: 'detail', label: '明细', badge: 3 },
  { value: 'audit', label: '审计日志' },
  { value: 'disabled', label: '已归档', disabled: true },
];

const meta = {
  title: 'Display/Tabs',
  component: Tabs,
  tags: ['autodocs'],
  args: {
    items,
    orientation: 'horizontal',
    ariaLabel: '订单视图',
  },
  argTypes: {
    orientation: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Tabs built on Reka `TabsRoot` with roving focus and automatic activation. Panels are rendered from the `panel-<value>` slot; unselected panels stay mounted but hidden.',
      },
    },
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Tabs },
    setup: () => {
      const active = ref('overview');
      return { args, active };
    },
    template: `
      <div style="width:480px">
        <Tabs v-bind="args" v-model="active">
          <template #panel-overview><p style="margin:0">概览内容</p></template>
          <template #panel-detail><p style="margin:0">明细内容（含 3 条待处理）</p></template>
          <template #panel-audit><p style="margin:0">审计日志内容</p></template>
        </Tabs>
      </div>
    `,
  }),
};

export const Vertical: Story = {
  args: { orientation: 'vertical' },
  render: (args) => ({
    components: { Tabs },
    setup: () => {
      const active = ref('overview');
      return { args, active };
    },
    template: `
      <div style="width:560px">
        <Tabs v-bind="args" v-model="active">
          <template #panel-overview><p style="margin:0">概览内容</p></template>
          <template #panel-detail><p style="margin:0">明细内容</p></template>
          <template #panel-audit><p style="margin:0">审计日志内容</p></template>
        </Tabs>
      </div>
    `,
  }),
};

export const DefaultSlotPanels: Story = {
  render: (args) => ({
    components: { Tabs },
    setup: () => {
      const active = ref('overview');
      return { args, active };
    },
    template: '<div style="width:480px"><Tabs v-bind="args" v-model="active" /></div>',
  }),
};
