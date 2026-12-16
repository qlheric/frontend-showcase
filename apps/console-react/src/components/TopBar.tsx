import { Moon, Pause, Play, Rows3, Rows4, Sun } from 'lucide-react';
import { formatClock } from '@/domain/format';
import type { Theme } from '@/hooks/useTheme';
import type { StreamStatus } from '@/hooks/useEventStream';
import type { RowDensity } from './LiveTable';
import { Tip } from './ui/Tooltip';

export interface TopBarProps {
  status: StreamStatus;
  isLive: boolean;
  cursorTs: number | null;
  eventsPerSecond: number;
  frameMs: number;
  framesReceived: number;
  behindFrames: number;
  theme: Theme;
  density: RowDensity;
  errorMessage: string | null;
  onTogglePause: () => void;
  onToggleTheme: () => void;
  onToggleDensity: () => void;
}

export function BrandMark() {
  return (
    <span className="brand__mark" aria-hidden="true">
      <svg viewBox="0 0 28 28" width="26" height="26" fill="none" focusable="false">
        <path
          d="M2 15.5h5.2l2.4-8.6 4.1 14.6 2.9-10.2 1.9 4.2H26"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function TopBar({
  status,
  isLive,
  cursorTs,
  eventsPerSecond,
  frameMs,
  framesReceived,
  behindFrames,
  theme,
  density,
  errorMessage,
  onTogglePause,
  onToggleTheme,
  onToggleDensity,
}: TopBarProps) {
  const mode = isLive ? 'live' : 'replay';
  const statusText =
    status === 'error'
      ? `数据流异常${errorMessage ? `：${errorMessage}` : ''}`
      : status === 'streaming'
        ? `${Math.round(eventsPerSecond)} evt/s · ${frameMs} ms/帧 · 缓冲 ${framesReceived} 帧`
        : '正在连接事件流 Worker…';

  return (
    <header className="topbar">
      <div className="brand">
        <BrandMark />
        <div className="brand__text">
          <h1 className="brand__name">
            PULSE<span className="brand__slash">//</span>GRID
          </h1>
          <p className="brand__sub">边缘集群 · 实时数据指挥舱</p>
        </div>
      </div>

      <div className="topbar__status" role="group" aria-label="数据流状态">
        <span className="live-pill" data-mode={mode}>
          <i className="live-pill__dot" aria-hidden="true" />
          {isLive ? 'LIVE 实时流' : 'REPLAY 回放'}
        </span>
        <span className="topbar__clock mono" aria-label="当前数据时刻">
          {cursorTs !== null ? formatClock(cursorTs, true) : '--:--:--.---'}
        </span>
        <span className="topbar__spec mono" data-error={status === 'error' ? 'true' : undefined}>
          {statusText}
        </span>
        {!isLive && behindFrames > 0 ? (
          <span className="topbar__behind mono">落后 {behindFrames} 帧</span>
        ) : null}
      </div>

      <div className="topbar__actions">
        <Tip content={isLive ? '暂停实时流并冻结当前时刻（可拖动时间线回看）' : '恢复到实时流最新帧'}>
          <button
            type="button"
            className={`btn topbar__pause${isLive ? '' : ' btn--primary'}`}
            onClick={onTogglePause}
            aria-label={isLive ? '暂停实时流' : '恢复实时流'}
          >
            {isLive ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            <span className="topbar__pause-label">{isLive ? '暂停' : '继续'}</span>
          </button>
        </Tip>
        <Tip content={density === 'compact' ? '切换为舒适密度' : '切换为紧凑密度'}>
          <button
            type="button"
            className="btn btn--ghost btn--icon"
            onClick={onToggleDensity}
            aria-label={density === 'compact' ? '切换为舒适密度' : '切换为紧凑密度'}
            aria-pressed={density === 'compact'}
          >
            {density === 'compact' ? <Rows4 size={16} aria-hidden="true" /> : <Rows3 size={16} aria-hidden="true" />}
          </button>
        </Tip>
        <Tip content={theme === 'dark' ? '切换浅色主题' : '切换深色主题'}>
          <button
            type="button"
            className="btn btn--ghost btn--icon"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? '切换浅色主题' : '切换深色主题'}
          >
            {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>
        </Tip>
      </div>
    </header>
  );
}
