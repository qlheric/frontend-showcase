import { useMemo } from 'react';
import { useReducedMotion } from 'motion/react';
import { buildRegionOption } from '@/charts/options';
import { useChartPalette } from '@/charts/useChartPalette';
import type { Selection } from '@/domain/linkage';
import type { RegionBar } from '@/domain/selectors';
import { ChartPanel, type ChartClick } from './ChartPanel';
import { Panel } from './ui/Panel';

export interface RegionChartProps {
  bars: readonly RegionBar[];
  selection: Selection;
  onToggleRegion: (id: string) => void;
}

/** Region P95 bars; click a bar to toggle that region in the cross-filter. */
export function RegionChart({ bars, selection, onToggleRegion }: RegionChartProps) {
  const palette = useChartPalette();
  const reduce = useReducedMotion();
  const option = useMemo(() => buildRegionOption(bars, palette, !reduce), [bars, palette, reduce]);

  const handleClick = (event: ChartClick): void => {
    if (event.componentType !== 'series' || typeof event.dataIndex !== 'number') return;
    const bar = bars[event.dataIndex];
    if (bar) onToggleRegion(bar.id);
  };

  const selected = bars.find((bar) => bar.selected);
  const summary = bars.map((bar) => `${bar.short} ${Math.round(bar.p95)} 毫秒`).join('，');

  return (
    <Panel
      title="区域延迟"
      tag="REGION · P95"
      className="area-region panel--region"
      ariaLabel="区域延迟"
      actions={
        <span className="panel__meta">
          {selected ? `聚焦 ${selected.short}` : '点击柱条筛选区域'}
        </span>
      }
    >
      <ChartPanel
        option={option}
        ariaLabel={`区域 P95 延迟柱状图：${summary}${selection.service ? '（已按服务筛选）' : ''}。点击柱条可筛选区域；键盘用户可在上方“区域”筛选条中操作。`}
        onClick={handleClick}
      />
    </Panel>
  );
}
