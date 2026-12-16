import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { makeAlert } from '@/test/factories';
import type { Alert } from '@/domain/types';
import { AlertFeed } from './AlertFeed';

function makeFeedAlerts(): Alert[] {
  return [
    makeAlert({
      id: 'critical-recent',
      ts: 1_000_000,
      frameSeq: 12,
      severity: 'critical',
      title: '账本引擎 错误率 41.0%',
      detail: '30 次请求中 12 次失败。',
      service: 'ledger',
    }),
    makeAlert({
      id: 'warning-old',
      ts: 950_000,
      frameSeq: 900,
      severity: 'warning',
      title: 'P95 延迟 360 ms 超过预警阈值',
      detail: '阈值 320 ms。',
      service: null,
    }),
    makeAlert({
      id: 'seed-recovery',
      ts: 900_000,
      frameSeq: null,
      severity: 'info',
      rule: 'recovery',
      title: '全局错误率回落至 1.8%',
      detail: '已低于告警阈值。',
      service: null,
    }),
  ];
}

function setup(overrides: Partial<Parameters<typeof AlertFeed>[0]> = {}) {
  const props: Parameters<typeof AlertFeed>[0] = {
    alerts: makeFeedAlerts(),
    now: 1_000_500,
    minSeq: 10,
    maxSeq: 14,
    hasFrames: true,
    selectedService: null,
    onLocate: vi.fn(),
    onFilterService: vi.fn(),
    ...overrides,
  };
  return { ...render(<AlertFeed {...props} />), props };
}

describe('AlertFeed', () => {
  it('renders alerts with severity badges, summaries and relative time', () => {
    setup();
    const list = screen.getByRole('list', { name: '告警列表' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(screen.getByText('账本引擎 错误率 41.0%')).toBeInTheDocument();
    expect(screen.getByText('严重')).toBeInTheDocument();
    expect(screen.getByText('恢复')).toBeInTheDocument();
    expect(screen.getByText('刚刚')).toBeInTheDocument();
    expect(screen.getByLabelText(/共 3 条/)).toBeInTheDocument();
  });

  it('only offers "定位到回放" for alerts whose frame is still in the ring', async () => {
    const user = userEvent.setup();
    const { props } = setup();
    const locateButtons = screen.getAllByRole('button', { name: /定位到回放/ });
    expect(locateButtons).toHaveLength(1);

    await user.click(locateButtons[0]!);
    expect(props.onLocate).toHaveBeenCalledWith(12);
  });

  it('toggles the service filter from a service tag', async () => {
    const user = userEvent.setup();
    const { props } = setup();
    const tag = screen.getByRole('button', { name: '账本引擎' });
    expect(tag).toHaveAttribute('aria-pressed', 'false');
    await user.click(tag);
    expect(props.onFilterService).toHaveBeenCalledWith('ledger');
  });

  it('marks the active service tag as pressed', () => {
    setup({ selectedService: 'ledger' });
    expect(screen.getByRole('button', { name: '账本引擎' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows an empty state when there are no alerts', () => {
    setup({ alerts: [] });
    expect(screen.getByText(/当前范围与时刻没有告警/)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '告警列表' })).not.toBeInTheDocument();
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = setup();
    await expectNoAxeViolations(container);
  });
});
