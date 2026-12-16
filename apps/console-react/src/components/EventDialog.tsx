import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import { ArrowRight, Crosshair, Filter, X } from 'lucide-react';
import { fetchRunbook } from '@/api/client';
import { regionShort, serviceName } from '@/domain/catalog';
import { formatBytes, formatClock, formatLatency } from '@/domain/format';
import type { Runbook, StreamEvent } from '@/domain/types';
import { StatusBadge, statusLabel } from './ui/Badge';

export interface EventDialogProps {
  event: StreamEvent | null;
  related: readonly StreamEvent[];
  canPin: boolean;
  selectedService: string | null;
  selectedRegion: string | null;
  onClose: () => void;
  onFilterService: (id: string) => void;
  onFilterRegion: (id: string) => void;
  onPinFrame: (seq: number) => void;
  onOpenRelated: (event: StreamEvent) => void;
  /**
   * Called when the dialog closes so the opener can reclaim focus. Radix's
   * modal dialog only restores focus to a `Dialog.Trigger`, and this dialog is
   * opened programmatically from the event grid (no trigger).
   */
  onRestoreFocus?: () => void;
}

/**
 * Event drill-down on a Radix Dialog + Tabs. Focus trapping and Escape to
 * close are handled by Radix; `onRestoreFocus` returns focus to the event grid
 * on close. The runbook tab fetches from the mock API and falls back to the
 * bundled catalog when the worker is absent.
 */
export function EventDialog(props: EventDialogProps) {
  const { event, onClose } = props;
  return (
    <Dialog.Root
      open={event !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog__overlay" />
        {event ? <EventDialogContent key={event.id} {...props} event={event} /> : null}
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function EventDialogContent({
  event,
  related,
  canPin,
  selectedService,
  selectedRegion,
  onClose,
  onFilterService,
  onFilterRegion,
  onPinFrame,
  onOpenRelated,
  onRestoreFocus,
}: EventDialogProps & { event: StreamEvent }) {
  const [runbook, setRunbook] = useState<Runbook | null>(null);
  const [runbookState, setRunbookState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    let alive = true;
    setRunbook(null);
    setRunbookState('loading');
    fetchRunbook(event.service, controller.signal)
      .then((data) => {
        if (!alive) return;
        setRunbook(data);
        setRunbookState('ready');
      })
      .catch(() => {
        if (!alive) return;
        setRunbookState('error');
      });
    return () => {
      alive = false;
      controller.abort();
    };
  }, [event.service]);

  return (
    <Dialog.Content
      className="dialog__content"
      aria-describedby="event-dialog-desc"
      onCloseAutoFocus={(focusEvent) => {
        // Suppress Radix's default close-focus handler (it only focuses the
        // `Dialog.Trigger`, which this programmatic dialog does not have) and
        // hand focus back to the event grid so keyboard navigation continues.
        focusEvent.preventDefault();
        onRestoreFocus?.();
      }}
    >
      <header className="dialog__head">
        <div className="dialog__heading">
          <p className="dialog__eyebrow mono">
            EVENT #{event.id} · FRAME {event.frameSeq}
          </p>
          <Dialog.Title className="dialog__title">
            {serviceName(event.service)} · <span className="mono">{event.endpoint}</span>
          </Dialog.Title>
        </div>
        <Dialog.Close asChild>
          <button type="button" className="btn btn--ghost btn--icon" aria-label="关闭详情">
            <X size={16} aria-hidden="true" />
          </button>
        </Dialog.Close>
      </header>

      <Dialog.Description id="event-dialog-desc" className="dialog__desc">
        {formatClock(event.ts, true)} 发生于 {regionShort(event.region)} 区域，状态为{statusLabel(event.status)}，延迟{' '}
        {formatLatency(event.latencyMs)}。
      </Dialog.Description>

      <Tabs.Root defaultValue="overview" className="tabs">
        <Tabs.List className="tabs__list" aria-label="事件详情分区">
          <Tabs.Trigger value="overview" className="tabs__trigger">
            事件
          </Tabs.Trigger>
          <Tabs.Trigger value="runbook" className="tabs__trigger">
            服务档案
          </Tabs.Trigger>
          <Tabs.Trigger value="related" className="tabs__trigger">
            同服务窗口 · {related.length}
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="overview" className="tabs__content">
          <dl className="detail-grid">
            <div>
              <dt>事件 ID</dt>
              <dd className="mono">{event.id}</dd>
            </div>
            <div>
              <dt>轨迹 ID</dt>
              <dd className="mono">{event.traceId}</dd>
            </div>
            <div>
              <dt>发生时刻</dt>
              <dd className="mono">{formatClock(event.ts, true)}</dd>
            </div>
            <div>
              <dt>所属帧</dt>
              <dd className="mono">#{event.frameSeq}</dd>
            </div>
            <div>
              <dt>服务</dt>
              <dd>{serviceName(event.service)}</dd>
            </div>
            <div>
              <dt>区域</dt>
              <dd>{regionShort(event.region)}</dd>
            </div>
            <div>
              <dt>接口</dt>
              <dd className="mono">{event.endpoint}</dd>
            </div>
            <div>
              <dt>状态</dt>
              <dd>
                <StatusBadge status={event.status} />
              </dd>
            </div>
            <div>
              <dt>延迟</dt>
              <dd className="mono">{formatLatency(event.latencyMs)}</dd>
            </div>
            <div>
              <dt>响应大小</dt>
              <dd className="mono">{formatBytes(event.bytes)}</dd>
            </div>
          </dl>
          <p className="dialog__note">按 Esc 关闭；关闭后可通过“筛选服务 / 区域”把该事件所在范围联动到全部面板。</p>
        </Tabs.Content>

        <Tabs.Content value="runbook" className="tabs__content">
          {runbookState === 'loading' ? (
            <p className="dialog__loading">正在读取服务档案…</p>
          ) : runbookState === 'error' || !runbook ? (
            <p className="dialog__loading">服务档案读取失败，请稍后重试。</p>
          ) : (
            <div className="runbook">
              <dl className="detail-grid">
                <div>
                  <dt>负责团队</dt>
                  <dd>{runbook.owner}</dd>
                </div>
                <div>
                  <dt>值班人</dt>
                  <dd>{runbook.oncall}</dd>
                </div>
                <div>
                  <dt>等级</dt>
                  <dd className="mono">{runbook.tier}</dd>
                </div>
                <div>
                  <dt>SLA</dt>
                  <dd className="mono">{runbook.sla}</dd>
                </div>
              </dl>
              <p className="runbook__summary">{runbook.summary}</p>
              <h3 className="runbook__heading">处置步骤</h3>
              <ol className="runbook__steps">
                {runbook.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {runbook.dependencies.length > 0 ? (
                <p className="runbook__deps">
                  上下游依赖：{runbook.dependencies.map((id) => serviceName(id)).join('、')}
                </p>
              ) : null}
            </div>
          )}
        </Tabs.Content>

        <Tabs.Content value="related" className="tabs__content">
          {related.length === 0 ? (
            <p className="dialog__loading">附近 3 秒内没有同服务的其它事件。</p>
          ) : (
            <ul className="related" aria-label="同服务窗口内的事件">
              {related.map((entry) => (
                <li key={entry.id}>
                  <button type="button" className="related__btn" onClick={() => onOpenRelated(entry)}>
                    <span className="mono">{formatClock(entry.ts, true)}</span>
                    <span className="truncate mono">{entry.endpoint}</span>
                    <StatusBadge status={entry.status} />
                    <span className="mono">{formatLatency(entry.latencyMs)}</span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Tabs.Content>
      </Tabs.Root>

      <footer className="dialog__foot">
        <button
          type="button"
          className="btn"
          aria-pressed={selectedService === event.service}
          onClick={() => {
            onFilterService(event.service);
            onClose();
          }}
        >
          <Filter size={14} aria-hidden="true" /> 筛选服务
        </button>
        <button
          type="button"
          className="btn"
          aria-pressed={selectedRegion === event.region}
          onClick={() => {
            onFilterRegion(event.region);
            onClose();
          }}
        >
          <Filter size={14} aria-hidden="true" /> 筛选区域
        </button>
        <span className="dialog__spacer" />
        <button
          type="button"
          className="btn btn--primary"
          disabled={!canPin}
          title={canPin ? undefined : '该帧已滚出当前回放窗口'}
          onClick={() => {
            onPinFrame(event.frameSeq);
            onClose();
          }}
        >
          <Crosshair size={14} aria-hidden="true" /> 定位到回放
        </button>
      </footer>
    </Dialog.Content>
  );
}
