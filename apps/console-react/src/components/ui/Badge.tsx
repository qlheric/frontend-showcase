import type { EventStatus, Severity } from '@/domain/types';

const STATUS_LABEL: Record<EventStatus, string> = {
  ok: '正常',
  degraded: '降级',
  error: '错误',
};

export function StatusBadge({ status }: { status: EventStatus }) {
  return (
    <span className={`badge badge--status badge--${status}`}>
      <i className="badge__dot" aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

const SEVERITY_LABEL: Record<Severity, string> = {
  info: '恢复',
  warning: '预警',
  critical: '严重',
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <span className={`badge badge--severity badge--${severity}`}>{SEVERITY_LABEL[severity]}</span>;
}

export function statusLabel(status: EventStatus): string {
  return STATUS_LABEL[status];
}
