import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, Ref } from 'react';
import { observeElementRect, useVirtualizer } from '@tanstack/react-virtual';
import { Inbox } from 'lucide-react';
import { regionShort, serviceColorIndex, serviceName } from '@/domain/catalog';
import { formatBytes, formatClock, formatLatency } from '@/domain/format';
import { nextActiveIndex } from '@/domain/navigation';
import type { StreamEvent } from '@/domain/types';
import { Panel } from './ui/Panel';
import { StatusBadge } from './ui/Badge';

export type RowDensity = 'comfortable' | 'compact';

/** Must match `--row-h` in the stylesheet for each density. */
export const ROW_HEIGHT: Record<RowDensity, number> = {
  comfortable: 36,
  compact: 28,
};

const COLUMNS: ReadonlyArray<{ key: string; label: string; className: string }> = [
  { key: 'time', label: '时间', className: 'col col--time' },
  { key: 'service', label: '服务', className: 'col col--service' },
  { key: 'region', label: '区域', className: 'col col--region' },
  { key: 'endpoint', label: '接口', className: 'col col--endpoint' },
  { key: 'status', label: '状态', className: 'col col--status' },
  { key: 'latency', label: '延迟', className: 'col col--latency' },
  { key: 'bytes', label: '大小', className: 'col col--bytes' },
];

export interface LiveTableHandle {
  /** Return DOM focus to the grid so keyboard navigation can continue. */
  focusGrid: () => void;
}

export interface LiveTableProps {
  /** Newest-first events, already filtered by selection + replay cursor. */
  events: readonly StreamEvent[];
  density: RowDensity;
  paused: boolean;
  hasFilter: boolean;
  onOpenEvent: (event: StreamEvent) => void;
  onClearFilter: () => void;
  ref?: Ref<LiveTableHandle>;
}

/**
 * Virtualized live event grid. Rows update at the frame cadence; keyboard
 * navigation uses `aria-activedescendant` so focus never leaves the grid while
 * the active row changes.
 */
export function LiveTable({
  events,
  density,
  paused,
  hasFilter,
  onOpenEvent,
  onClearFilter,
  ref,
}: LiveTableProps) {
  const rowHeight = ROW_HEIGHT[density];
  const gridRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      focusGrid: () => {
        const grid = gridRef.current;
        if (grid && grid.isConnected) grid.focus({ preventScroll: true });
      },
    }),
    [],
  );

  const activeIndex = useMemo(
    () => (activeId === null ? -1 : events.findIndex((event) => event.id === activeId)),
    [events, activeId],
  );
  const activeEvent = activeIndex >= 0 ? events[activeIndex] ?? null : null;

  const virtualizer = useVirtualizer({
    count: events.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    getItemKey: (index) => events[index]?.id ?? index,
    overscan: 8,
    initialRect: { width: 800, height: 360 },
    observeElementRect: (instance, callback) =>
      observeElementRect(instance, (rect) => {
        // A zero-height measurement means the container is hidden (or the DOM
        // has no layout, e.g. happy-dom). Keep the initial rect in that case
        // so a viewport's worth of rows still renders.
        if (rect.height <= 0) return;
        callback(rect);
      }),
  });

  useEffect(() => {
    virtualizer.measure();
  }, [rowHeight, virtualizer]);

  const handleKeyDown = useCallback(
    (keyboard: KeyboardEvent<HTMLDivElement>) => {
      if (events.length === 0) return;
      const viewportHeight = scrollRef.current?.clientHeight || 360;
      const pageSize = Math.max(1, Math.floor(viewportHeight / rowHeight) - 1);
      const next = nextActiveIndex(activeIndex, keyboard.key, events.length, pageSize);

      if (next !== null) {
        keyboard.preventDefault();
        const target = events[next];
        if (target) {
          setActiveId(target.id);
          virtualizer.scrollToIndex(next, { align: 'auto' });
        }
        return;
      }

      if (keyboard.key === 'Enter' || keyboard.key === ' ') {
        if (activeEvent) {
          keyboard.preventDefault();
          onOpenEvent(activeEvent);
        }
      }
    },
    [activeEvent, activeIndex, events, onOpenEvent, rowHeight, virtualizer],
  );

  const items = virtualizer.getVirtualItems();

  return (
    <Panel
      title="实时事件流"
      tag="EVENT STREAM"
      className="area-table panel--table"
      ariaLabel="实时事件流"
      actions={
        <div className="table-meta">
          <span className="table-meta__count mono">{events.length} 条</span>
          <span className="table-meta__hint">
            <kbd>↑</kbd>
            <kbd>↓</kbd> 选择 · <kbd>Enter</kbd> 详情
          </span>
        </div>
      }
    >
      {events.length === 0 ? (
        <div className="empty">
          <Inbox size={20} aria-hidden="true" />
          <p>
            {paused
              ? '回放时刻之前没有符合筛选的事件（明细缓冲约 37 秒）。'
              : hasFilter
                ? '当前筛选下暂无事件。'
                : '正在等待遥测事件…'}
          </p>
          {hasFilter ? (
            <button type="button" className="btn btn--sm" onClick={onClearFilter}>
              清除筛选
            </button>
          ) : null}
        </div>
      ) : (
        <div
          ref={gridRef}
          className="table"
          role="grid"
          aria-label="实时事件流"
          aria-colcount={COLUMNS.length}
          aria-rowcount={events.length + 1}
          aria-activedescendant={activeEvent ? `event-row-${activeEvent.id}` : undefined}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          style={{ ['--row-h' as string]: `${rowHeight}px` }}
        >
          <div className="table__head" role="row" aria-rowindex={1}>
            {COLUMNS.map((column) => (
              <span key={column.key} role="columnheader" className={column.className}>
                {column.label}
              </span>
            ))}
          </div>
          <div className="table__scroll" ref={scrollRef}>
            <div className="table__body" style={{ height: virtualizer.getTotalSize() }}>
              {items.map((item) => {
                const event = events[item.index];
                if (!event) return null;
                const active = event.id === activeId;
                return (
                  <div
                    key={item.key}
                    id={`event-row-${event.id}`}
                    role="row"
                    aria-rowindex={item.index + 2}
                    aria-selected={active}
                    className={`table__row${active ? ' is-active' : ''}`}
                    style={{ transform: `translateY(${item.start}px)`, height: rowHeight }}
                    onClick={() => {
                      setActiveId(event.id);
                      onOpenEvent(event);
                    }}
                  >
                    <span role="gridcell" className="col col--time mono">
                      {formatClock(event.ts, true)}
                    </span>
                    <span role="gridcell" className="col col--service">
                      <i
                        className="table__dot"
                        style={{ background: `var(--color-chart-${serviceColorIndex(event.service)})` }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{serviceName(event.service)}</span>
                    </span>
                    <span role="gridcell" className="col col--region">
                      {regionShort(event.region)}
                    </span>
                    <span role="gridcell" className="col col--endpoint mono truncate">
                      {event.endpoint}
                    </span>
                    <span role="gridcell" className="col col--status">
                      <StatusBadge status={event.status} />
                    </span>
                    <span role="gridcell" className="col col--latency mono">
                      {formatLatency(event.latencyMs)}
                    </span>
                    <span role="gridcell" className="col col--bytes mono">
                      {formatBytes(event.bytes)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
