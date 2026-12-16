import { useMemo } from 'react';
import { Pause, Play, Radio } from 'lucide-react';
import { buildSparklineGeometry } from '@/charts/sparkline';
import { formatClock } from '@/domain/format';
import type { ResolvedCursor } from '@/domain/timeline';
import type { Alert, Frame } from '@/domain/types';

export interface TimelineScrubberProps {
  frames: readonly Frame[];
  cursor: ResolvedCursor;
  frameMs: number;
  alerts: readonly Alert[];
  onTogglePause: () => void;
  onScrub: (seq: number) => void;
  onResume: () => void;
}

/**
 * Timeline scrubber: an SVG overview of throughput across the whole frame
 * ring with alert markers and a cursor, overlaid by a transparent native
 * range input so mouse, touch and keyboard (arrows / Home / End / PageUp/Down)
 * all work without custom key handling.
 */
export function TimelineScrubber({
  frames,
  cursor,
  frameMs,
  alerts,
  onTogglePause,
  onScrub,
  onResume,
}: TimelineScrubberProps) {
  const hasFrames = frames.length > 0;
  const { minSeq, maxSeq } = cursor;
  const span = Math.max(1, maxSeq - minSeq);
  const cursorSeq = cursor.frame ? cursor.frame.seq : maxSeq;

  const values = useMemo(() => frames.map((frame) => frame.throughput), [frames]);
  const geometry = useMemo(() => buildSparklineGeometry(values, 1000, 44, 4), [values]);

  const marks = useMemo(() => {
    if (!hasFrames) return [];
    return alerts
      .filter(
        (alert): alert is Alert & { frameSeq: number } =>
          alert.severity !== 'info' &&
          alert.frameSeq !== null &&
          alert.frameSeq >= minSeq &&
          alert.frameSeq <= maxSeq,
      )
      .map((alert) => ({
        id: alert.id,
        severity: alert.severity,
        pct: ((alert.frameSeq - minSeq) / span) * 100,
      }));
  }, [alerts, hasFrames, minSeq, span, maxSeq]);

  const cursorPct = hasFrames ? ((cursorSeq - minSeq) / span) * 100 : 0;
  const firstTs = hasFrames ? (frames[0] as Frame).t : null;
  const lastTs = hasFrames ? (frames[frames.length - 1] as Frame).t : null;
  const bufferSeconds = ((frames.length * frameMs) / 1000).toFixed(0);
  const behindSeconds = ((cursor.behind * frameMs) / 1000).toFixed(1);

  return (
    <footer className="timeline" aria-label="时间线回放">
      <div className="timeline__mode">
        <button
          type="button"
          className={`btn btn--icon timeline__toggle${cursor.isLive ? '' : ' btn--primary'}`}
          onClick={onTogglePause}
          aria-label={cursor.isLive ? '暂停并冻结当前时刻' : '恢复实时流'}
          title={cursor.isLive ? '暂停并冻结当前时刻' : '恢复实时流'}
        >
          {cursor.isLive ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        </button>
        <span className="timeline__badge" data-mode={cursor.isLive ? 'live' : 'replay'}>
          <i className="timeline__dot" aria-hidden="true" />
          {cursor.isLive ? 'LIVE' : 'REPLAY'}
        </span>
      </div>

      <div className="timeline__track">
        <div className="timeline__overview">
          <svg
            className="timeline__svg"
            viewBox="0 0 1000 44"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <line x1="0" y1="41" x2="1000" y2="41" className="timeline__base" vectorEffect="non-scaling-stroke" />
            {geometry.area ? <path d={geometry.area} className="timeline__area" /> : null}
            {geometry.line ? (
              <path d={geometry.line} className="timeline__line" vectorEffect="non-scaling-stroke" />
            ) : null}
          </svg>
          {marks.map((mark) => (
            <span
              key={mark.id}
              className="timeline__mark"
              data-severity={mark.severity}
              style={{ left: `${Math.min(100, Math.max(0, mark.pct))}%` }}
              aria-hidden="true"
            />
          ))}
          <span className="timeline__cursor" style={{ left: `${cursorPct}%` }} aria-hidden="true" />
          <input
            type="range"
            className="timeline__range"
            min={hasFrames ? minSeq : 0}
            max={hasFrames ? maxSeq : 0}
            step={1}
            value={hasFrames ? cursorSeq : 0}
            disabled={frames.length < 2}
            onChange={(change) => onScrub(Number(change.target.value))}
            aria-label="时间线回放位置"
            aria-valuetext={
              hasFrames
                ? `${cursor.isLive ? '实时' : '回放'} ${formatClock((cursor.frame as Frame).t, true)}`
                : '等待数据'
            }
          />
        </div>
        <div className="timeline__meta">
          <span className="mono timeline__bound">{firstTs !== null ? formatClock(firstTs) : '--:--:--'}</span>
          <span className="timeline__status" data-mode={cursor.isLive ? 'live' : 'replay'}>
            {hasFrames ? (
              cursor.isLive ? (
                <>
                  实时跟随 · {formatClock((cursor.frame as Frame).t, true)} · 缓冲 {frames.length} 帧 / {bufferSeconds}s
                </>
              ) : (
                <>
                  回放 {formatClock((cursor.frame as Frame).t, true)} · 落后 {cursor.behind} 帧 / {behindSeconds}s ·
                  后台持续缓冲
                </>
              )
            ) : (
              '等待遥测帧…'
            )}
          </span>
          <span className="mono timeline__bound">{lastTs !== null ? formatClock(lastTs) : '--:--:--'}</span>
        </div>
      </div>

      <button
        type="button"
        className="btn btn--primary timeline__resume"
        onClick={onResume}
        disabled={cursor.isLive}
      >
        <Radio size={14} aria-hidden="true" /> 回到实时
      </button>
    </footer>
  );
}
