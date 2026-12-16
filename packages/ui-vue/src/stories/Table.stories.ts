import { computed, ref } from 'vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Badge from '../components/Badge.vue';
import Checkbox from '../components/Checkbox.vue';
import Table from '../components/Table.vue';
import TableTd from '../components/TableTd.vue';
import TableTh from '../components/TableTh.vue';
import TableTr from '../components/TableTr.vue';

interface Order {
  id: string;
  customer: string;
  amount: number;
  status: 'paid' | 'pending' | 'refund';
  createdAt: string;
}

const orders: Order[] = [
  { id: 'SO-2024-1187', customer: '星海科技', amount: 128400, status: 'paid', createdAt: '2024-05-12' },
  { id: 'SO-2024-1188', customer: '云图数据', amount: 54200, status: 'pending', createdAt: '2024-05-12' },
  { id: 'SO-2024-1189', customer: '极光零售', amount: 89900, status: 'refund', createdAt: '2024-05-11' },
  { id: 'SO-2024-1190', customer: '远景能源', amount: 312000, status: 'paid', createdAt: '2024-05-11' },
];

const statusMeta: Record<Order['status'], { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  paid: { label: '已支付', tone: 'success' },
  pending: { label: '待支付', tone: 'warning' },
  refund: { label: '退款中', tone: 'danger' },
};

const currency = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' });

const meta = {
  title: 'Display/Table',
  component: Table,
  subcomponents: { TableTh, TableTd, TableTr },
  tags: ['autodocs'],
  args: {
    density: 'default',
    stickyHeader: false,
    bordered: true,
    ariaLabel: '订单列表',
  },
  argTypes: {
    density: { control: 'inline-radio', options: ['compact', 'default', 'comfortable'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Table primitives. `Table` owns density and wrapper styling; `TableTh` / `TableTd` / `TableTr` provide alignment, numeric formatting, sorting affordances and row selection state. Applications keep full control over columns and data.',
      },
    },
  },
} satisfies Meta<typeof Table>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Badge, Table, TableTh, TableTd, TableTr },
    setup: () => ({ args, orders, statusMeta, currency }),
    template: `
      <div style="width:720px">
        <Table v-bind="args">
          <thead>
            <TableTr>
              <TableTh>订单号</TableTh>
              <TableTh>客户</TableTh>
              <TableTh numeric>金额</TableTh>
              <TableTh>状态</TableTh>
              <TableTh>创建日期</TableTh>
            </TableTr>
          </thead>
          <tbody>
            <TableTr v-for="order in orders" :key="order.id">
              <TableTd nowrap>{{ order.id }}</TableTd>
              <TableTd>{{ order.customer }}</TableTd>
              <TableTd numeric>{{ currency.format(order.amount) }}</TableTd>
              <TableTd>
                <Badge :tone="statusMeta[order.status].tone" variant="subtle" size="sm">
                  {{ statusMeta[order.status].label }}
                </Badge>
              </TableTd>
              <TableTd nowrap>{{ order.createdAt }}</TableTd>
            </TableTr>
          </tbody>
        </Table>
      </div>
    `,
  }),
};

export const SortableAndSelectable: Story = {
  render: (args) => ({
    components: { Checkbox, Table, TableTh, TableTd, TableTr },
    setup: () => {
      const sortKey = ref<'amount' | 'createdAt'>('createdAt');
      const sortDir = ref<'asc' | 'desc'>('desc');
      const selected = ref<string[]>([]);

      const rows = computed(() =>
        [...orders].sort((a, b) => {
          const left = a[sortKey.value];
          const right = b[sortKey.value];
          const result = left < right ? -1 : left > right ? 1 : 0;
          return sortDir.value === 'asc' ? result : -result;
        }),
      );

      const allSelected = computed(() => selected.value.length === orders.length);
      const indeterminate = computed(
        () => selected.value.length > 0 && selected.value.length < orders.length,
      );

      function toggleSort(key: 'amount' | 'createdAt') {
        if (sortKey.value === key) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
        else {
          sortKey.value = key;
          sortDir.value = 'asc';
        }
      }

      function toggleAll(value: boolean | 'indeterminate') {
        selected.value = value === true ? orders.map((order) => order.id) : [];
      }

      function toggleRow(id: string, value: boolean | 'indeterminate') {
        selected.value =
          value === true
            ? [...selected.value, id]
            : selected.value.filter((item) => item !== id);
      }

      return {
        args,
        rows,
        selected,
        allSelected,
        indeterminate,
        sortKey,
        sortDir,
        currency,
        toggleSort,
        toggleAll,
        toggleRow,
      };
    },
    template: `
      <div style="width:720px;display:flex;flex-direction:column;gap:var(--space-3)">
        <p style="margin:0;color:var(--color-text-tertiary);font-size:var(--font-size-sm)">
          已选择 {{ selected.length }} / {{ rows.length }} 行
        </p>
        <Table v-bind="args">
          <thead>
            <TableTr>
              <TableTh width="44px">
                <Checkbox
                  :model-value="allSelected ? true : indeterminate ? 'indeterminate' : false"
                  aria-label="全选"
                  @update:model-value="toggleAll"
                />
              </TableTh>
              <TableTh>订单号</TableTh>
              <TableTh>客户</TableTh>
              <TableTh
                numeric
                sortable
                :sorted="sortKey === 'amount' ? sortDir : null"
                @sort="toggleSort('amount')"
              >
                金额
              </TableTh>
              <TableTh
                sortable
                :sorted="sortKey === 'createdAt' ? sortDir : null"
                @sort="toggleSort('createdAt')"
              >
                创建日期
              </TableTh>
            </TableTr>
          </thead>
          <tbody>
            <TableTr
              v-for="order in rows"
              :key="order.id"
              clickable
              :selected="selected.includes(order.id)"
            >
              <TableTd>
                <Checkbox
                  :model-value="selected.includes(order.id)"
                  :aria-label="'选择 ' + order.id"
                  @update:model-value="(value) => toggleRow(order.id, value)"
                />
              </TableTd>
              <TableTd nowrap>{{ order.id }}</TableTd>
              <TableTd>{{ order.customer }}</TableTd>
              <TableTd numeric>{{ currency.format(order.amount) }}</TableTd>
              <TableTd nowrap>{{ order.createdAt }}</TableTd>
            </TableTr>
          </tbody>
        </Table>
      </div>
    `,
  }),
};

export const Densities: Story = {
  render: (args) => ({
    components: { Table, TableTh, TableTd, TableTr },
    setup: () => ({ args, orders, currency }),
    template: `
      <div style="width:720px;display:flex;flex-direction:column;gap:var(--space-5)">
        <Table v-bind="args" density="compact" aria-label="紧凑">
          <thead>
            <TableTr><TableTh>订单号</TableTh><TableTh>客户</TableTh><TableTh numeric>金额</TableTh></TableTr>
          </thead>
          <tbody>
            <TableTr v-for="order in orders" :key="'c-' + order.id">
              <TableTd nowrap>{{ order.id }}</TableTd>
              <TableTd>{{ order.customer }}</TableTd>
              <TableTd numeric>{{ currency.format(order.amount) }}</TableTd>
            </TableTr>
          </tbody>
        </Table>
        <Table v-bind="args" density="comfortable" aria-label="宽松">
          <thead>
            <TableTr><TableTh>订单号</TableTh><TableTh>客户</TableTh><TableTh numeric>金额</TableTh></TableTr>
          </thead>
          <tbody>
            <TableTr v-for="order in orders" :key="'w-' + order.id">
              <TableTd nowrap>{{ order.id }}</TableTd>
              <TableTd>{{ order.customer }}</TableTd>
              <TableTd numeric>{{ currency.format(order.amount) }}</TableTd>
            </TableTr>
          </tbody>
        </Table>
      </div>
    `,
  }),
};
