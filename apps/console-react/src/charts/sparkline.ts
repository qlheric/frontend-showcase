/** Pure SVG path builder for KPI sparklines and the timeline overview strip. */

export interface SparklineGeometry {
  line: string;
  area: string;
}

export function buildSparklineGeometry(
  values: readonly number[],
  width: number,
  height: number,
  padding = 2,
): SparklineGeometry {
  const count = values.length;
  if (count === 0 || width <= 0 || height <= 0) return { line: '', area: '' };

  const pad = Math.min(padding, width / 4, height / 4);
  const innerWidth = Math.max(1, width - pad * 2);
  const innerHeight = Math.max(1, height - pad * 2);

  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const span = max - min;

  const xAt = (index: number): number =>
    count === 1 ? pad + innerWidth / 2 : pad + (index / (count - 1)) * innerWidth;
  const yAt = (value: number): number =>
    span <= 0 ? pad + innerHeight / 2 : pad + (1 - (value - min) / span) * innerHeight;

  const parts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const x = xAt(i).toFixed(2);
    const y = yAt(values[i] as number).toFixed(2);
    parts.push(`${i === 0 ? 'M' : 'L'}${x} ${y}`);
  }
  const line = parts.join(' ');

  let area: string;
  if (count === 1) {
    const x = xAt(0).toFixed(2);
    const y = yAt(values[0] as number).toFixed(2);
    area = `M${x} ${y} L${x} ${(pad + innerHeight).toFixed(2)} Z`;
  } else {
    const baseY = (pad + innerHeight).toFixed(2);
    const firstX = xAt(0).toFixed(2);
    const lastX = xAt(count - 1).toFixed(2);
    area = `${line} L${lastX} ${baseY} L${firstX} ${baseY} Z`;
  }

  return { line, area };
}
