import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bell, LocateFixed } from 'lucide-react';
import { serviceName } from '@/domain/catalog';
import { formatClock, formatRelative } from '@/domain/format';
import { isSeqInWindow } from '@/domain/timeline';
import type { Alert } from '@/domain/types';
import { Panel } from './ui/Panel';
import { SeverityBadge } from './ui/Badge';

export interface AlertFeedProps {
  /** Newest-first alerts, already filtered by selection + replay cursor. */
  alerts: readonly Alert[];
  /** Cursor time used for relative stamps (head time while live). */
  now: number | null;
  minSeq: number;
  maxSeq: number;
  hasFrames: boolean;
  selectedService: string | null;
  onLocate: (frameSeq: number) => void;
  onFilterService: (id: string) => void;
}

export function AlertFeed({
  alerts,
  now,
  minSeq,
  maxSeq,
  hasFrames,
  selectedService,
  onLocate,
  onFilterService,
}: AlertFeedProps) {
  const reduce = useReducedMotion();
  const critical = alerts.filter((alert) => alert.severity === 'critical').length;
  const active = alerts.filter((alert) => alert.severity !== 'info').length;

  return (
    <Panel
      as="aside"
      title="告警流"
      tag="ALERTS"
      className="area-feed panel--feed"
      ariaLabel="告警流"
      actions={
        <div className="feed__summary" aria-label={`共 ${alerts.length} 条，其中 ${active} 条告警，${critical} 条严重`}>
          <span className="badge badge--count">{alerts.length}</span>
          {critical > 0 ? <span className="badge badge--severity badge--critical">{critical} 严重</span> : null}
        </div>
      }
    >
      {alerts.length === 0 ? (
        <div className="empty">
          <Bell size={20} aria-hidden="true" />
          <p>当前范围与时刻没有告警。告警规则在指标越过阈值时触发。</p>
        </div>
      ) : (
        <ol className="feed" aria-label="告警列表">
          <AnimatePresence initial={false}>
            {alerts.map((alert) => {
              const locatable =
                alert.frameSeq !== null && isSeqInWindow(alert.frameSeq, minSeq, maxSeq, hasFrames);
              const service = alert.service;
              return (
                <motion.li
                  key={alert.id}
                  className="feed__item"
                  data-severity={alert.severity}
                  initial={reduce ? false : { opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                >
                  <i className="feed__rail" aria-hidden="true" />
                  <div className="feed__main">
                    <div className="feed__top">
                      <SeverityBadge severity={alert.severity} />
                      <time
                        className="feed__time mono"
                        dateTime={new Date(alert.ts).toISOString()}
                        title={formatClock(alert.ts, true)}
                      >
                        {now !== null ? formatRelative(alert.ts, now) : formatClock(alert.ts)}
                      </time>
                    </div>
                    <p className="feed__title">{alert.title}</p>
                    <p className="feed__detail">{alert.detail}</p>
                    <div className="feed__actions">
                      {service ? (
                        <button
                          type="button"
                          className="tag-btn"
                          aria-pressed={selectedService === service}
                          onClick={() => onFilterService(service)}
                        >
                          {serviceName(service)}
                        </button>
                      ) : (
                        <span className="feed__scope">全局</span>
                      )}
                      {locatable && alert.frameSeq !== null ? (
                        <button
                          type="button"
                          className="feed__locate"
                          onClick={() => onLocate(alert.frameSeq as number)}
                        >
                          <LocateFixed size={12} aria-hidden="true" /> 定位到回放
                        </button>
                      ) : null}
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}
    </Panel>
  );
}
