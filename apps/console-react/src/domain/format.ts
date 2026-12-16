/** Pure formatting helpers shared by the UI and the option builders. */

function pad(value: number, length = 2): string {
  return Math.floor(Math.abs(value)).toString().padStart(length, '0');
}

/** Local wall-clock time, `HH:mm:ss` or `HH:mm:ss.SSS`. */
export function formatClock(ts: number, millis = false): string {
  const date = new Date(ts);
  const base = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return millis ? `${base}.${pad(date.getMilliseconds(), 3)}` : base;
}

/** Short axis label, `mm:ss`. */
export function formatAxisTime(ts: number): string {
  const date = new Date(ts);
  return `${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** Human relative time between `ts` and `now`. */
export function formatRelative(ts: number, now: number): string {
  const diff = now - ts;
  if (diff < -1500) return '即将';
  if (diff < 1500) return '刚刚';
  const seconds = Math.round(diff / 1000);
  if (seconds < 60) return `${seconds} 秒前`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  return `${hours} 小时前`;
}

export function formatPercent(ratio: number, digits = 1): string {
  return `${(ratio * 100).toFixed(digits)}%`;
}

export function formatNumber(value: number, digits = 0): string {
  return value.toFixed(digits).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatRate(eventsPerSecond: number): string {
  return Math.round(eventsPerSecond).toString();
}

export function formatLatency(ms: number): string {
  if (ms < 1) return '<1 ms';
  return `${Math.round(ms)} ms`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Relative change as a signed percentage, e.g. `+4.2%`. */
export function formatSignedPercent(ratio: number, digits = 1): string {
  const sign = ratio > 0 ? '+' : ratio < 0 ? '−' : '±';
  return `${sign}${Math.abs(ratio * 100).toFixed(digits)}%`;
}

/** Absolute change in percentage points, e.g. `+1.4pp`. */
export function formatSignedPoints(points: number, digits = 2): string {
  const sign = points > 0 ? '+' : points < 0 ? '−' : '±';
  return `${sign}${Math.abs(points).toFixed(digits)}pp`;
}
