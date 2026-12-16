import { SERVICE_MAP } from './catalog';
import type { Alert, Frame, GroupAgg, ServiceDef, Thresholds } from './types';

/**
 * Alert rules. Every rule fires on the rising edge (previous bucket below the
 * threshold, current bucket at or above it) so a 12 s incident produces one
 * alert instead of one per 500 ms bucket. When the metric returns below the
 * warning threshold an `info` recovery alert closes the loop.
 */

export interface AlertContext {
  thresholds: Thresholds;
  /** Baseline events per second expected by the generator. */
  expectedRate: number;
  services: readonly ServiceDef[];
}

export function formatRatio(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

function serviceLabel(id: string): string {
  return SERVICE_MAP[id]?.name ?? id;
}

function errorRateAlert(frame: Frame, prev: Frame | null, ctx: AlertContext): Alert | null {
  const { errorRateWarn, errorRateCrit } = ctx.thresholds;
  const before = prev ? prev.errorRate : 0;
  const now = frame.errorRate;

  if (now >= errorRateCrit && before < errorRateCrit) {
    return {
      id: `error-rate:global:${frame.seq}`,
      ts: frame.t,
      frameSeq: frame.seq,
      severity: 'critical',
      rule: 'error-rate',
      title: `全局错误率 ${formatRatio(now)} 超过严重阈值`,
      detail: `${frame.count} 次请求中 ${frame.error} 次失败 · 阈值 ${formatRatio(errorRateCrit)}。`,
      service: null,
      region: null,
      value: now,
      unit: 'ratio',
    };
  }
  if (now >= errorRateWarn && before < errorRateWarn) {
    return {
      id: `error-rate:global:${frame.seq}`,
      ts: frame.t,
      frameSeq: frame.seq,
      severity: 'warning',
      rule: 'error-rate',
      title: `全局错误率 ${formatRatio(now)} 超过预警阈值`,
      detail: `${frame.count} 次请求中 ${frame.error} 次失败 · 阈值 ${formatRatio(errorRateWarn)}。`,
      service: null,
      region: null,
      value: now,
      unit: 'ratio',
    };
  }
  if (prev && before >= errorRateWarn && now < errorRateWarn) {
    return {
      id: `recovery:error-rate:${frame.seq}`,
      ts: frame.t,
      frameSeq: frame.seq,
      severity: 'info',
      rule: 'recovery',
      title: `全局错误率回落至 ${formatRatio(now)}`,
      detail: `已低于告警阈值 ${formatRatio(errorRateWarn)}。`,
      service: null,
      region: null,
      value: now,
      unit: 'ratio',
    };
  }
  return null;
}

function latencyAlert(frame: Frame, prev: Frame | null, ctx: AlertContext): Alert | null {
  const { p95WarnMs, p95CritMs } = ctx.thresholds;
  const before = prev ? prev.latency.p95 : 0;
  const now = frame.latency.p95;

  if (now >= p95CritMs && before < p95CritMs) {
    return {
      id: `latency:global:${frame.seq}`,
      ts: frame.t,
      frameSeq: frame.seq,
      severity: 'critical',
      rule: 'latency',
      title: `P95 延迟 ${Math.round(now)} ms 超过严重阈值`,
      detail: `阈值 ${p95CritMs} ms · 本桶均值 ${Math.round(frame.latency.avg)} ms。`,
      service: null,
      region: null,
      value: now,
      unit: 'ms',
    };
  }
  if (now >= p95WarnMs && before < p95WarnMs) {
    return {
      id: `latency:global:${frame.seq}`,
      ts: frame.t,
      frameSeq: frame.seq,
      severity: 'warning',
      rule: 'latency',
      title: `P95 延迟 ${Math.round(now)} ms 超过预警阈值`,
      detail: `阈值 ${p95WarnMs} ms · 本桶均值 ${Math.round(frame.latency.avg)} ms。`,
      service: null,
      region: null,
      value: now,
      unit: 'ms',
    };
  }
  if (prev && before >= p95WarnMs && now < p95WarnMs) {
    return {
      id: `recovery:latency:${frame.seq}`,
      ts: frame.t,
      frameSeq: frame.seq,
      severity: 'info',
      rule: 'recovery',
      title: `P95 延迟回落至 ${Math.round(now)} ms`,
      detail: `已低于预警阈值 ${p95WarnMs} ms。`,
      service: null,
      region: null,
      value: now,
      unit: 'ms',
    };
  }
  return null;
}

function serviceAlerts(frame: Frame, prev: Frame | null, ctx: AlertContext): Alert[] {
  const out: Alert[] = [];
  const { serviceErrorRateWarn, serviceErrorRateCrit, serviceMinCount } = ctx.thresholds;
  const ids = Object.keys(frame.services).sort();

  for (const id of ids) {
    const current: GroupAgg | undefined = frame.services[id];
    if (!current) continue;
    const beforeGroup: GroupAgg | undefined = prev?.services[id];
    const before = beforeGroup?.errorRate ?? 0;
    const label = serviceLabel(id);

    if (current.count >= serviceMinCount) {
      if (current.errorRate >= serviceErrorRateCrit && before < serviceErrorRateCrit) {
        out.push({
          id: `error-burst:${id}:${frame.seq}`,
          ts: frame.t,
          frameSeq: frame.seq,
          severity: 'critical',
          rule: 'error-burst',
          title: `${label} 错误率 ${formatRatio(current.errorRate)}`,
          detail: `该服务本桶 ${current.count} 次请求中 ${current.error} 次失败 · 阈值 ${formatRatio(serviceErrorRateCrit)}。`,
          service: id,
          region: null,
          value: current.errorRate,
          unit: 'ratio',
        });
        continue;
      }
      if (current.errorRate >= serviceErrorRateWarn && before < serviceErrorRateWarn) {
        out.push({
          id: `error-burst:${id}:${frame.seq}`,
          ts: frame.t,
          frameSeq: frame.seq,
          severity: 'warning',
          rule: 'error-burst',
          title: `${label} 错误率 ${formatRatio(current.errorRate)}`,
          detail: `该服务本桶 ${current.count} 次请求中 ${current.error} 次失败 · 阈值 ${formatRatio(serviceErrorRateWarn)}。`,
          service: id,
          region: null,
          value: current.errorRate,
          unit: 'ratio',
        });
        continue;
      }
    }

    if (prev && before >= serviceErrorRateWarn && current.errorRate < serviceErrorRateWarn) {
      out.push({
        id: `recovery:error-burst:${id}:${frame.seq}`,
        ts: frame.t,
        frameSeq: frame.seq,
        severity: 'info',
        rule: 'recovery',
        title: `${label} 错误率回落至 ${formatRatio(current.errorRate)}`,
        detail: `已低于预警阈值 ${formatRatio(serviceErrorRateWarn)}。`,
        service: id,
        region: null,
        value: current.errorRate,
        unit: 'ratio',
      });
    }
  }
  return out;
}

function throughputAlert(frame: Frame, prev: Frame | null, ctx: AlertContext): Alert | null {
  // Without a previous bucket there is no baseline to drop from.
  if (!prev) return null;
  const limit = ctx.expectedRate * (1 - ctx.thresholds.throughputDropRatio);
  const before = prev.throughput;
  const now = frame.throughput;

  if (now < limit && before >= limit) {
    const drop = ctx.expectedRate > 0 ? 1 - now / ctx.expectedRate : 0;
    return {
      id: `throughput-drop:global:${frame.seq}`,
      ts: frame.t,
      frameSeq: frame.seq,
      severity: 'warning',
      rule: 'throughput-drop',
      title: `吞吐跌至 ${Math.round(now)} 事件/秒`,
      detail: `基线 ${ctx.expectedRate} 事件/秒 · 跌幅 ${formatRatio(drop)} · 阈值 ${formatRatio(ctx.thresholds.throughputDropRatio)}。`,
      service: null,
      region: null,
      value: now,
      unit: 'rate',
    };
  }
  if (before < limit && now >= limit) {
    return {
      id: `recovery:throughput-drop:${frame.seq}`,
      ts: frame.t,
      frameSeq: frame.seq,
      severity: 'info',
      rule: 'recovery',
      title: `吞吐恢复至 ${Math.round(now)} 事件/秒`,
      detail: `已回到基线 ${ctx.expectedRate} 事件/秒 的容差范围内。`,
      service: null,
      region: null,
      value: now,
      unit: 'rate',
    };
  }
  return null;
}

/** Derive all alerts that fire when `frame` follows `prev`. */
export function deriveAlerts(
  frame: Frame,
  prev: Frame | null,
  ctx: AlertContext,
): Alert[] {
  const out: Alert[] = [];
  const errorAlert = errorRateAlert(frame, prev, ctx);
  if (errorAlert) out.push(errorAlert);
  const latency = latencyAlert(frame, prev, ctx);
  if (latency) out.push(latency);
  const throughput = throughputAlert(frame, prev, ctx);
  if (throughput) out.push(throughput);
  out.push(...serviceAlerts(frame, prev, ctx));
  return out;
}
