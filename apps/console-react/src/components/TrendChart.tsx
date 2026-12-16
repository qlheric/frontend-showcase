import { useMemo } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { useReducedMotion } from 'motion/react';
import { buildTrendOption } from '@/charts/options';
import { useChartPalette } from '@/charts/useChartPalette';
import type { Selection } from '@/domain/linkage';
import { METRICS, type ChartMetric, type ServiceTrendModel } from '@/domain/selectors';
import { ChartPanel, type ChartClick } from './ChartPanel';
import { Panel } from './ui/Panel';

export interface TrendChartProps {
  model: ServiceTrendModel;
  metric: ChartMetric;
  selection: Selection;
  onMetricChange: (metric: ChartMetric) => void;
  onToggleService: (id: string) => void;
}

/** Service trend lines; click a line to toggle that service in the cross-filter. */
export function TrendChart({ model, metric, selection, onMetricChange, onToggleService }: TrendChartProps) {
  const palette = useChartPalette();
  const reduce = useReducedMotion();
  const option = useMemo(
    () => buildTrendOption(model, palette, selection, !reduce),
    [model, palette, selection, reduce],
  );

  const metricLabel = METRICS.find((entry) => entry.id === metric)?.label ?? metric;
  const selectedName = selection.service
    ? model.series.find((entry) => entry.id === selection.service)?.name
    : null;

  const handleClick = (event: ChartClick): void => {
    if (event.componentType !== 'series') return;
    const id = event.seriesId ?? event.name;
    if (id && model.series.some((entry) => entry.id === id)) onToggleService(id);
  };

  return (
    <Panel
      title="服务趋势"
      tag="TREND · 50s"
      className="area-trend panel--trend"
      ariaLabel="服务趋势"
      actions={
        <Tabs.Root
          value={metric}
          onValueChange={(value) => onMetricChange(value as ChartMetric)}
          className="metric-tabs"
        >
          <Tabs.List className="tabs__list tabs__list--compact" aria-label="趋势指标">
            {METRICS.map((entry) => (
              <Tabs.Trigger key={entry.id} value={entry.id} className="tabs__trigger" title={entry.hint}>
                {entry.label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs.Root>
      }
    >
      <ChartPanel
        option={option}
        ariaLabel={`服务${metricLabel}趋势图：${model.series.length} 个服务，最近 ${model.times.length} 个时间点${
          selectedName ? `，已聚焦 ${selectedName}` : ''
        }。点击折线可筛选服务；键盘用户可在上方“服务”筛选条中操作。`}
        onClick={handleClick}
      />
    </Panel>
  );
}
