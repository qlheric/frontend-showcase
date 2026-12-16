import type { Frame } from './types';

/**
 * Timeline / replay state. The stream keeps buffering while pinned; `pinnedSeq
 * === null` means "follow the live head". Pinning freezes the cursor on a frame
 * so every panel can show what the system looked like at that moment.
 */

export interface TimelineState {
  pinnedSeq: number | null;
}

export const initialTimeline: TimelineState = { pinnedSeq: null };

export type TimelineAction =
  | { type: 'pin'; seq: number }
  | { type: 'step'; delta: number; min: number; max: number }
  | { type: 'resume' };

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function timelineReducer(state: TimelineState, action: TimelineAction): TimelineState {
  switch (action.type) {
    case 'pin':
      return { pinnedSeq: Math.round(action.seq) };
    case 'step': {
      if (action.max < action.min) return state;
      const base = state.pinnedSeq ?? action.max;
      const next = clamp(base + action.delta, action.min, action.max);
      return { pinnedSeq: next };
    }
    case 'resume':
      return state.pinnedSeq === null ? state : { pinnedSeq: null };
    default:
      return state;
  }
}

export interface ResolvedCursor {
  /** Index into the frames array, -1 when there are no frames. */
  index: number;
  frame: Frame | null;
  /** True while following the live head. */
  isLive: boolean;
  /** Effective pinned seq after clamping to the ring window. */
  pinnedSeq: number | null;
  /** Frames between the cursor and the live head. */
  behind: number;
  /** Sequence bounds currently retained in the ring. */
  minSeq: number;
  maxSeq: number;
  /** True when the requested pin fell out of the ring and was clamped. */
  clamped: boolean;
}

const EMPTY_CURSOR: ResolvedCursor = {
  index: -1,
  frame: null,
  isLive: true,
  pinnedSeq: null,
  behind: 0,
  minSeq: 0,
  maxSeq: 0,
  clamped: false,
};

/** Binary search for a frame seq in an ascending array. Returns -1 if absent. */
export function findFrameIndex(frames: readonly Frame[], seq: number): number {
  let low = 0;
  let high = frames.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const value = frames[mid]?.seq ?? 0;
    if (value === seq) return mid;
    if (value < seq) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}

export function resolveCursor(frames: readonly Frame[], state: TimelineState): ResolvedCursor {
  const length = frames.length;
  if (length === 0) return EMPTY_CURSOR;

  const first = frames[0] as Frame;
  const last = frames[length - 1] as Frame;

  if (state.pinnedSeq === null) {
    return {
      index: length - 1,
      frame: last,
      isLive: true,
      pinnedSeq: null,
      behind: 0,
      minSeq: first.seq,
      maxSeq: last.seq,
      clamped: false,
    };
  }

  const clamped = state.pinnedSeq < first.seq || state.pinnedSeq > last.seq;
  const target = clamp(state.pinnedSeq, first.seq, last.seq);
  let index = findFrameIndex(frames, target);
  if (index < 0) {
    // Ring may theoretically hold a gap; fall back to the closest earlier frame.
    index = 0;
    for (let i = length - 1; i >= 0; i -= 1) {
      if ((frames[i] as Frame).seq <= target) {
        index = i;
        break;
      }
    }
  }
  const frame = frames[index] as Frame;
  return {
    index,
    frame,
    isLive: false,
    pinnedSeq: frame.seq,
    behind: Math.max(0, last.seq - frame.seq),
    minSeq: first.seq,
    maxSeq: last.seq,
    clamped: clamped && frame.seq !== state.pinnedSeq,
  };
}

/** Sequence number for stepping `delta` frames from the resolved cursor. */
export function stepCursor(cursor: ResolvedCursor, delta: number): number | null {
  if (!cursor.frame) return null;
  return clamp(cursor.frame.seq + delta, cursor.minSeq, cursor.maxSeq);
}

/** Whether a frame seq is still inside the retained ring window. */
export function isSeqInWindow(seq: number | null, minSeq: number, maxSeq: number, hasFrames: boolean): boolean {
  if (seq === null || !hasFrames) return false;
  return seq >= minSeq && seq <= maxSeq;
}
