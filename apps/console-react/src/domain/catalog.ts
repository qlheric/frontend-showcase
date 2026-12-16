import type { RegionDef, Runbook, SeedAlert, ServiceDef, StreamConfig, Thresholds } from './types';

/** Deterministic seed used by the mock API, worker engine and E2E specs. */
export const DEFAULT_SEED = 20261217;

export const FRAME_MS = 500;
export const EVENTS_PER_SECOND = 160;
/** 600 frames = 5 minutes of 500 ms buckets. */
export const FRAME_CAPACITY = 600;
/** ~37 s of raw events at 160 events/s. */
export const EVENT_CAPACITY = 6000;
export const ALERT_CAPACITY = 160;

/** Fixed timestamp for the mock API payload so responses are deterministic. */
export const BOOTSTRAP_GENERATED_AT = Date.UTC(2026, 11, 17, 0, 0, 0);

/** Each bucket owns a disjoint id range so event ids stay unique and ordered. */
export const EVENTS_PER_SLOT = 4096;

export const SERVICES: readonly ServiceDef[] = [
  {
    id: 'gateway',
    name: 'API 网关',
    code: 'GW',
    paletteIndex: 1,
    weight: 30,
    baseLatencyMs: 38,
    endpoints: ['/v1/ingest', '/v1/query', '/v1/stream'],
  },
  {
    id: 'auth',
    name: '身份鉴权',
    code: 'AU',
    paletteIndex: 2,
    weight: 18,
    baseLatencyMs: 24,
    endpoints: ['/auth/token', '/auth/verify', '/auth/refresh'],
  },
  {
    id: 'ledger',
    name: '账本引擎',
    code: 'LG',
    paletteIndex: 3,
    weight: 16,
    baseLatencyMs: 62,
    endpoints: ['/ledger/commit', '/ledger/balance', '/ledger/reconcile'],
  },
  {
    id: 'search',
    name: '检索索引',
    code: 'SR',
    paletteIndex: 4,
    weight: 14,
    baseLatencyMs: 88,
    endpoints: ['/search/query', '/search/suggest', '/index/bulk'],
  },
  {
    id: 'notify',
    name: '消息通知',
    code: 'NT',
    paletteIndex: 5,
    weight: 12,
    baseLatencyMs: 46,
    endpoints: ['/notify/push', '/notify/email', '/notify/webhook'],
  },
  {
    id: 'ingest',
    name: '边缘采集',
    code: 'IN',
    paletteIndex: 6,
    weight: 10,
    baseLatencyMs: 31,
    endpoints: ['/edge/beat', '/edge/batch', '/edge/ack'],
  },
];

export const REGIONS: readonly RegionDef[] = [
  { id: 'east', name: '华东 · 上海', short: '华东', weight: 34, baseLatencyMs: 6 },
  { id: 'north', name: '华北 · 北京', short: '华北', weight: 24, baseLatencyMs: 8 },
  { id: 'south', name: '华南 · 深圳', short: '华南', weight: 20, baseLatencyMs: 11 },
  { id: 'sg', name: '新加坡', short: '新加坡', weight: 12, baseLatencyMs: 38 },
  { id: 'eu', name: '法兰克福', short: '法兰克福', weight: 10, baseLatencyMs: 52 },
];

export const THRESHOLDS: Thresholds = {
  errorRateWarn: 0.05,
  errorRateCrit: 0.12,
  p95WarnMs: 320,
  p95CritMs: 600,
  serviceErrorRateWarn: 0.18,
  serviceErrorRateCrit: 0.35,
  serviceMinCount: 6,
  throughputDropRatio: 0.35,
};

export const DEFAULT_STREAM_CONFIG: StreamConfig = {
  seed: DEFAULT_SEED,
  frameMs: FRAME_MS,
  eventsPerSecond: EVENTS_PER_SECOND,
  frameCapacity: FRAME_CAPACITY,
  eventCapacity: EVENT_CAPACITY,
  alertCapacity: ALERT_CAPACITY,
};

export const SERVICE_MAP: Record<string, ServiceDef> = Object.fromEntries(
  SERVICES.map((service) => [service.id, service]),
);

export const REGION_MAP: Record<string, RegionDef> = Object.fromEntries(
  REGIONS.map((region) => [region.id, region]),
);

export function serviceName(id: string): string {
  return SERVICE_MAP[id]?.name ?? id;
}

export function regionShort(id: string): string {
  return REGION_MAP[id]?.short ?? id;
}

export function serviceColorIndex(id: string): number {
  return SERVICE_MAP[id]?.paletteIndex ?? 1;
}

/** Runbooks served by the mock API (and used as client-side fallback). */
export const RUNBOOKS: Record<string, Runbook> = {
  gateway: {
    service: 'gateway',
    owner: '边缘平台组',
    oncall: '值班 · 陈屿',
    tier: 'T0',
    sla: '99.95% · P95 < 180 ms',
    summary: '所有南北向流量的统一入口，负责鉴权前置、限流与灰度路由。',
    steps: [
      '确认上游 Ingress 5xx 比例是否与网关一致，排除边缘节点故障。',
      '在灰度路由中把异常区域权重切换至备用集群。',
      '检查限流桶是否被突发流量击穿，必要时临时上调阈值并通知业务方。',
      '回滚最近 30 分钟内发布的路由规则并观察 5 分钟。',
    ],
    dependencies: ['auth', 'ledger', 'search'],
  },
  auth: {
    service: 'auth',
    owner: '账号安全组',
    oncall: '值班 · 林可',
    tier: 'T0',
    sla: '99.99% · P95 < 120 ms',
    summary: '签发与校验访问令牌，向网关提供低延迟鉴权决策。',
    steps: [
      '检查令牌签发密钥轮换任务是否在运行。',
      '观察 Redis 会话集群延迟，超过 50 ms 时切换本地缓存兜底。',
      '确认风控规则是否触发批量拒绝，必要时进入只读放行模式。',
    ],
    dependencies: ['gateway'],
  },
  ledger: {
    service: 'ledger',
    owner: '资金核心组',
    oncall: '值班 · 周牧',
    tier: 'T0',
    sla: '99.99% · P95 < 260 ms',
    summary: '处理记账、余额与对账，写路径强一致。',
    steps: [
      '核对主库复制延迟，超过 2 秒时暂停非关键写入。',
      '检查对账任务是否占用大量连接，必要时限流。',
      '与财务值班确认是否存在批量补账任务。',
    ],
    dependencies: ['auth'],
  },
  search: {
    service: 'search',
    owner: '检索体验组',
    oncall: '值班 · 苏禾',
    tier: 'T1',
    sla: '99.9% · P95 < 400 ms',
    summary: '维护倒排索引与联想服务，读多写少。',
    steps: [
      '确认索引重建任务是否在高峰时段运行。',
      '检查分片是否出现热点，必要时临时扩容副本。',
      '降级联想接口，只保留主搜索链路。',
    ],
    dependencies: ['gateway'],
  },
  notify: {
    service: 'notify',
    owner: '消息触达组',
    oncall: '值班 · 何田',
    tier: 'T2',
    sla: '99.9% · P95 < 2 s（异步）',
    summary: '推送、邮件与 Webhook 的异步触达通道。',
    steps: [
      '检查第三方通道回执错误码，切到备用通道。',
      '确认消息队列积压量，超过阈值时扩容消费者。',
      '对非关键营销消息执行降级丢弃。',
    ],
    dependencies: ['auth'],
  },
  ingest: {
    service: 'ingest',
    owner: '边缘平台组',
    oncall: '值班 · 陈屿',
    tier: 'T1',
    sla: '99.9% · P95 < 150 ms',
    summary: '接收边缘节点心跳与批量遥测上报。',
    steps: [
      '确认边缘节点在线率与上报批量大小是否异常。',
      '检查入口缓冲队列是否饱和，必要时开启批量合并。',
      '对离线节点执行剔除并触发补采任务。',
    ],
    dependencies: ['gateway'],
  },
};

export function buildRunbook(serviceId: string): Runbook {
  return (
    RUNBOOKS[serviceId] ?? {
      service: serviceId,
      owner: '平台值班',
      oncall: '值班 · 未分配',
      tier: 'T2',
      sla: '99.9% · 无明确 P95 目标',
      summary: '未登记的服务档案，请参考通用排查手册。',
      steps: ['确认实例健康检查', '查看最近发布记录', '联系平台值班'],
      dependencies: [],
    }
  );
}

/** Historical alerts returned by the mock API so the feed is never empty. */
export const SEED_ALERTS: readonly SeedAlert[] = [
  {
    id: 'seed:recovery:error-rate:0',
    agoMs: 214_000,
    severity: 'info',
    rule: 'recovery',
    title: '全局错误率回落至 1.8%',
    detail: '已低于告警阈值 5.0%，上一轮波动已结束。',
    service: null,
    region: null,
    value: 0.018,
    unit: 'ratio',
  },
  {
    id: 'seed:error-rate:global:0',
    agoMs: 268_000,
    severity: 'critical',
    rule: 'error-rate',
    title: '全局错误率 13.4% 超过严重阈值',
    detail: '500 次请求中 67 次失败 · 阈值 12.0%。',
    service: null,
    region: null,
    value: 0.134,
    unit: 'ratio',
  },
  {
    id: 'seed:error-burst:search:0',
    agoMs: 271_000,
    severity: 'warning',
    rule: 'error-burst',
    title: '检索索引 错误率 21.0%',
    detail: '该服务本桶 62 次请求中 13 次失败 · 阈值 18.0%。',
    service: 'search',
    region: null,
    value: 0.21,
    unit: 'ratio',
  },
  {
    id: 'seed:recovery:latency:0',
    agoMs: 402_000,
    severity: 'info',
    rule: 'recovery',
    title: 'P95 延迟回落至 196 ms',
    detail: '已低于预警阈值 320 ms。',
    service: null,
    region: null,
    value: 196,
    unit: 'ms',
  },
  {
    id: 'seed:latency:global:0',
    agoMs: 455_000,
    severity: 'warning',
    rule: 'latency',
    title: 'P95 延迟 388 ms 超过预警阈值',
    detail: '阈值 320 ms，主要受影响服务：账本引擎。',
    service: null,
    region: null,
    value: 388,
    unit: 'ms',
  },
];
