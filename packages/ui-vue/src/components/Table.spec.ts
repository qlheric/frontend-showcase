import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import Table from './Table.vue';
import TableTh from './TableTh.vue';
import TableTd from './TableTd.vue';
import TableTr from './TableTr.vue';

const Harness = {
  components: { Table, TableTh, TableTd, TableTr },
  props: {
    sorted: { type: String as () => 'asc' | 'desc' | null, default: null },
  },
  template: `
    <Table density="compact" sticky-header aria-label="订单列表">
      <thead>
        <tr>
          <TableTh sortable :sorted="sorted" @sort="$emit('sort')">订单号</TableTh>
          <TableTh align="end" numeric>金额</TableTh>
        </tr>
      </thead>
      <tbody>
        <TableTr :selected="true">
          <TableTd>SO-1</TableTd>
          <TableTd align="end" numeric>128.00</TableTd>
        </TableTr>
      </tbody>
    </Table>
  `,
};

describe('UiTable', () => {
  it('renders a labelled table with density modifier', () => {
    const wrapper = mount(Harness);
    const table = wrapper.find('table');
    expect(table.attributes('aria-label')).toBe('订单列表');
    expect(table.classes()).toContain('ui-table--compact');
    expect(table.classes()).toContain('is-sticky');
  });

  it('renders header and body cells', () => {
    const wrapper = mount(Harness);
    expect(wrapper.findAll('th')).toHaveLength(2);
    expect(wrapper.findAll('td')).toHaveLength(2);
    expect(wrapper.find('tbody tr').attributes('data-selected')).toBe('true');
  });

  it('exposes aria-sort on sortable headers', () => {
    expect(mount(Harness, { props: { sorted: null } }).find('th').attributes('aria-sort')).toBe(
      'none',
    );
    expect(mount(Harness, { props: { sorted: 'asc' } }).find('th').attributes('aria-sort')).toBe(
      'ascending',
    );
    expect(mount(Harness, { props: { sorted: 'desc' } }).find('th').attributes('aria-sort')).toBe(
      'descending',
    );
  });

  it('emits sort when the header button is clicked', async () => {
    const wrapper = mount(Harness);
    await wrapper.find('th button').trigger('click');
    expect(wrapper.emitted('sort')).toHaveLength(1);
  });

  it('does not render a sort button for plain headers', () => {
    const wrapper = mount(Harness);
    expect(wrapper.findAll('th')[1]!.find('button').exists()).toBe(false);
    expect(wrapper.findAll('th')[1]!.attributes('aria-sort')).toBeUndefined();
  });

  it('emits row clicks only for clickable rows', async () => {
    const clickable = mount(TableTr, {
      props: { clickable: true },
      slots: { default: '<td>行</td>' },
    });
    await clickable.trigger('click');
    expect(clickable.emitted('click')).toHaveLength(1);

    const plain = mount(TableTr, { slots: { default: '<td>行</td>' } });
    await plain.trigger('click');
    expect(plain.emitted('click')).toBeUndefined();
  });

  it('supports colspan and nowrap cells', () => {
    const wrapper = mount(TableTd, { props: { colspan: 3, nowrap: true }, slots: { default: 'x' } });
    expect(wrapper.attributes('colspan')).toBe('3');
    expect(wrapper.classes()).toContain('is-nowrap');
  });

  it('supports row headers', () => {
    const wrapper = mount(TableTh, { props: { scope: 'row' }, slots: { default: '行头' } });
    expect(wrapper.attributes('scope')).toBe('row');
  });
});
