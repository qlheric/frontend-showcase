import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { KpiDatum } from '@/domain/selectors';
import { expectNoAxeViolations } from '@/test/axe';
import { KpiStrip } from './KpiStrip';
import { TooltipProvider } from './ui/Tooltip';

const ITEMS: KpiDatum[] = [
  {
    id: 'throughput',
    label: '吞吐量',
    hint: '吞吐说明',
    value: 158.4,
    display: '158',
    unit: '事件/秒',
    delta: 0.021,
    deltaUnit: 'pct',
    tone: 'neutral',
    trend: [150, 152, 158],
    footnote: '基线 160',
  },
  {
    id: 'errorRate',
    label: '错误率',
    hint: '错误率说明',
    value: 0.1512,
    display: '15.12',
    unit: '%',
    delta: 3.5,
    deltaUnit: 'pp',
    tone: 'danger',
    trend: [0.01, 0.02, 0.15],
    footnote: '阈值 5.0%',
  },
  {
    id: 'p95',
    label: 'P95 延迟',
    hint: '延迟说明',
    value: 410,
    display: '410',
    unit: 'ms',
    delta: -0.04,
    deltaUnit: 'pct',
    tone: 'warning',
    trend: [380, 400, 410],
    footnote: '阈值 320 ms',
  },
  {
    id: 'alerts',
    label: '近 60 秒告警',
    hint: '告警说明',
    value: 2,
    display: '2',
    unit: '条',
    delta: null,
    deltaUnit: 'pct',
    tone: 'danger',
    trend: [0, 1, 1, 0],
    footnote: '1 条严重',
  },
];

function renderStrip() {
  return render(
    <TooltipProvider>
      <KpiStrip items={ITEMS} />
    </TooltipProvider>,
  );
}

describe('KpiStrip', () => {
  it('renders one tile per KPI with value, unit and delta', () => {
    const { container } = renderStrip();
    expect(screen.getByRole('region', { name: '关键指标' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(4);

    expect(screen.getByText('158')).toBeInTheDocument();
    expect(screen.getByText('事件/秒')).toBeInTheDocument();
    expect(screen.getByText('+2.1%')).toBeInTheDocument();
    expect(screen.getByText('+3.50pp')).toBeInTheDocument();
    expect(screen.getByText('−4.0%')).toBeInTheDocument();
    expect(screen.getByText('1 条严重')).toBeInTheDocument();

    expect(container.querySelector('[data-kpi="throughput"]')).toHaveAttribute('data-tone', 'neutral');
    expect(container.querySelector('[data-kpi="errorRate"]')).toHaveAttribute('data-tone', 'danger');
    expect(container.querySelector('[data-kpi="p95"]')).toHaveAttribute('data-tone', 'warning');
  });

  it('renders sparkline paths for every tile', () => {
    const { container } = renderStrip();
    expect(container.querySelectorAll('.sparkline')).toHaveLength(4);
    expect(container.querySelectorAll('.sparkline__line')).toHaveLength(4);
    expect(container.querySelectorAll('.sparkline__area')).toHaveLength(4);
  });

  it('exposes an accessible info button with a tooltip per tile', async () => {
    const user = userEvent.setup();
    renderStrip();
    const info = screen.getByRole('button', { name: '错误率说明' });
    expect(info).toBeInTheDocument();
    await user.hover(info);
    // Tooltip opens after the provider delay; it should at least not throw and can appear asynchronously.
    expect(await screen.findByText('错误率说明')).toBeInTheDocument();
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = renderStrip();
    await expectNoAxeViolations(container);
  });
});
