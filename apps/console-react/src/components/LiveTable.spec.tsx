import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { makeEvent } from '@/test/factories';
import type { StreamEvent } from '@/domain/types';
import { LiveTable } from './LiveTable';

function makeEvents(count: number): StreamEvent[] {
  return Array.from({ length: count }, (_, index) =>
    makeEvent({
      id: 5000 - index,
      ts: 2_000_000 - index * 100,
      frameSeq: 10,
      service: index % 2 === 0 ? 'gateway' : 'ledger',
      region: index % 3 === 0 ? 'eu' : 'east',
      endpoint: index % 2 === 0 ? '/v1/query' : '/ledger/commit',
      status: index % 7 === 0 ? 'error' : index % 5 === 0 ? 'degraded' : 'ok',
      latencyMs: 40 + index * 3.5,
      bytes: 1024 * (index + 1),
    }),
  );
}

function setup(overrides: Partial<Parameters<typeof LiveTable>[0]> = {}) {
  const props: Parameters<typeof LiveTable>[0] = {
    events: makeEvents(40),
    density: 'comfortable',
    paused: false,
    hasFilter: false,
    onOpenEvent: vi.fn(),
    onClearFilter: vi.fn(),
    ...overrides,
  };
  return { ...render(<LiveTable {...props} />), props };
}

describe('LiveTable', () => {
  it('renders a virtualized grid with newest-first rows', () => {
    const { container } = setup();
    const grid = screen.getByRole('grid', { name: '实时事件流' });
    expect(grid).toHaveAttribute('aria-rowcount', '41');
    expect(grid).toHaveAttribute('aria-colcount', '7');
    expect(screen.getByRole('columnheader', { name: '时间' })).toBeInTheDocument();

    const rows = screen.getAllByRole('row');
    // header + a viewport's worth of virtual rows (fewer than the 40 total)
    expect(rows.length).toBeGreaterThan(2);
    expect(rows.length).toBeLessThan(41);

    const first = container.querySelector('#event-row-5000');
    expect(first).not.toBeNull();
    expect(grid).not.toHaveAttribute('aria-activedescendant');
  });

  it('supports arrow-key navigation and Enter to open the detail dialog', async () => {
    const user = userEvent.setup();
    const { props } = setup();
    const grid = screen.getByRole('grid', { name: '实时事件流' });
    grid.focus();

    await user.keyboard('{ArrowDown}');
    expect(grid).toHaveAttribute('aria-activedescendant', 'event-row-5000');
    expect(screen.getByRole('row', { selected: true })).toHaveAttribute('id', 'event-row-5000');

    await user.keyboard('{ArrowDown}');
    expect(grid).toHaveAttribute('aria-activedescendant', 'event-row-4999');

    await user.keyboard('{ArrowUp}');
    expect(grid).toHaveAttribute('aria-activedescendant', 'event-row-5000');

    await user.keyboard('{End}');
    expect(grid).toHaveAttribute('aria-activedescendant', 'event-row-4961');

    await user.keyboard('{Home}');
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Enter}');
    expect(props.onOpenEvent).toHaveBeenCalledTimes(1);
    expect(props.onOpenEvent).toHaveBeenCalledWith(props.events[1]);
  });

  it('opens the detail dialog when a row is clicked', async () => {
    const user = userEvent.setup();
    const { props } = setup();
    const row = document.querySelector('#event-row-5000') as HTMLElement;
    await user.click(row);
    expect(props.onOpenEvent).toHaveBeenCalledWith(props.events[0]);
    expect(row).toHaveClass('is-active');
  });

  it('shows a contextual empty state', async () => {
    const user = userEvent.setup();
    const { props } = setup({ events: [], hasFilter: true });
    expect(screen.getByText(/当前筛选下暂无事件/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '清除筛选' }));
    expect(props.onClearFilter).toHaveBeenCalledTimes(1);
  });

  it('explains the replay gap when there are no events at the cursor', () => {
    setup({ events: [], paused: true, hasFilter: false });
    expect(screen.getByText(/回放时刻之前没有符合筛选的事件/)).toBeInTheDocument();
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = setup();
    await expectNoAxeViolations(container);
  });
});
