import { useMemo } from 'react';
import { useReducedMotion } from 'motion/react';
import { buildServiceOption } from '@/charts/options';
import { useChartPalette } from '@/charts/useChartPalette';
import type { ServiceBar } from '@/domain/selectors';
import { ChartPanel, type ChartClick } from './ChartPanel';
import { Panel } from './ui/Panel';

export interface ServiceHealthChartProps {
  bars: readonly ServiceBar[];
  onToggleService: (id: string) => void;
}

/** Stacked service health rows; click a row to toggle that service. */
export function ServiceHealthChart({ bars, onToggleService }: ServiceHealthChartProps) {
  const palette = useChartPalette();
  const reduce = useReducedMotion();
  const option = useMemo(() => buildServiceOption(bars, palette, !reduce), [bars, palette, reduce]);

  const handleClick = (event: ChartClick): void => {
    if (event.componentType !== 'series' || typeof event.dataIndex !== 'number') return;
    const bar = bars[event.dataIndex];
    if (bar) onToggleService(bar.id);
  };

  const selected = bars.find((bar) => bar.selected);
  const summary = bars
    .map((bar) => `${bar.name} 错误率 ${(bar.errorRate * 100).toFixed(1)}%`)
    .join('，');

  return (
    <Panel
      title="服务健康构成"
      tag="SERVICE · MIX"
      className="area-service panel--service"
      ariaLabel="服务健康构成"
      actions={
        <div className="chart-legend" aria-hidden="true">
          <span>
            <i style={{ background: 'var(--color-chart-1)' }} />正常
          </span>
          <span>
            <i style={{ background: 'var(--color-solid-warning-bg)' }} />降级
          </span>
          <span>
            <i style={{ background: 'var(--color-solid-danger-bg)' }} />错误
          </span>
        </div>
      }
    >
      <ChartPanel
        option={option}
        ariaLabel={`服务健康构成堆叠条：${summary}${selected ? `。已聚焦 ${selected.name}` : ''}。点击行可筛选服务；键盘用户可在上方“服务”筛选条中操作。`}
        onClick={handleClick}
      />
    </Panel>
  );
}
