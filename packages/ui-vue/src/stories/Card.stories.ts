import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Button from '../components/Button.vue';
import Card from '../components/Card.vue';

const meta = {
  title: 'Display/Card',
  component: Card,
  tags: ['autodocs'],
  args: {
    title: '今日概览',
    subtitle: '实时数据 · 每 30 秒刷新',
    padding: 'md',
    interactive: false,
    bordered: true,
  },
  argTypes: {
    padding: { control: 'inline-radio', options: ['none', 'sm', 'md', 'lg'] },
    as: { control: 'inline-radio', options: ['div', 'article', 'section'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Surface container with optional header/body/footer slots. `interactive` adds hover affordances for cards that act as links or buttons.',
      },
    },
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Card },
    setup: () => ({ args }),
    template: `
      <div style="width:360px">
        <Card v-bind="args">
          <p style="margin:0;color:var(--color-text-secondary)">
            支付成功 1,284 单，较昨日同期增长 12.4%。
          </p>
        </Card>
      </div>
    `,
  }),
};

export const WithFooter: Story = {
  render: (args) => ({
    components: { Button, Card },
    setup: () => ({ args }),
    template: `
      <div style="width:360px">
        <Card v-bind="args" title="异常告警" subtitle="过去 24 小时">
          <p style="margin:0;color:var(--color-text-secondary)">支付网关成功率低于阈值 3 次。</p>
          <template #footer>
            <Button variant="ghost" size="sm">忽略</Button>
            <Button size="sm">查看详情</Button>
          </template>
        </Card>
      </div>
    `,
  }),
};

export const CustomHeader: Story = {
  render: (args) => ({
    components: { Card },
    setup: () => ({ args }),
    template: `
      <div style="width:360px">
        <Card v-bind="args">
          <template #header>
            <div style="display:flex;align-items:center;justify-content:space-between">
              <strong>自定义头部</strong>
              <span style="color:var(--color-text-tertiary);font-size:var(--font-size-xs)">12:04</span>
            </div>
          </template>
          <p style="margin:0;color:var(--color-text-secondary)">头部可以完全自定义。</p>
        </Card>
      </div>
    `,
  }),
};

export const Interactive: Story = {
  args: { interactive: true, title: '可点击卡片', subtitle: '悬停查看反馈' },
  render: (args) => ({
    components: { Card },
    setup: () => ({ args }),
    template: `
      <div style="width:360px">
        <Card v-bind="args">
          <p style="margin:0;color:var(--color-text-secondary)">整卡可点击，常用于仪表盘跳转。</p>
        </Card>
      </div>
    `,
  }),
};
