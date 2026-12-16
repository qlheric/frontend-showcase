import { describe, expect, it } from 'vitest';
import { makeFrame } from '@/test/factories';
import {
  findFrameIndex,
  initialTimeline,
  isSeqInWindow,
  resolveCursor,
  stepCursor,
  timelineReducer,
  type TimelineState,
} from './timeline';

function frames(fromSeq: number, count: number) {
  return Array.from({ length: count }, (_, index) => makeFrame({ seq: fromSeq + index }));
}

describe('timelineReducer', () => {
  const live: TimelineState = initialTimeline;

  it('pins to a rounded frame seq', () => {
    expect(timelineReducer(live, { type: 'pin', seq: 12.4 })).toEqual({ pinnedSeq: 12 });
  });

  it('resumes live from any pinned state', () => {
    const pinned = { pinnedSeq: 8 };
    expect(timelineReducer(pinned, { type: 'resume' })).toEqual({ pinnedSeq: null });
    expect(timelineReducer(live, { type: 'resume' })).toBe(live);
  });

  it('steps relative to the head while live and clamps to the ring window', () => {
    expect(timelineReducer(live, { type: 'step', delta: -1, min: 10, max: 20 })).toEqual({ pinnedSeq: 19 });
    expect(timelineReducer({ pinnedSeq: 10 }, { type: 'step', delta: -1, min: 10, max: 20 })).toEqual({
      pinnedSeq: 10,
    });
    expect(timelineReducer({ pinnedSeq: 20 }, { type: 'step', delta: 5, min: 10, max: 20 })).toEqual({
      pinnedSeq: 20,
    });
    expect(timelineReducer({ pinnedSeq: 15 }, { type: 'step', delta: 2, min: 10, max: 20 })).toEqual({
      pinnedSeq: 17,
    });
  });

  it('keeps state when the window is empty', () => {
    const pinned = { pinnedSeq: 5 };
    expect(timelineReducer(pinned, { type: 'step', delta: 1, min: 10, max: 9 })).toBe(pinned);
  });
});

describe('resolveCursor', () => {
  it('follows the live head when nothing is pinned', () => {
    const list = frames(10, 5);
    const cursor = resolveCursor(list, initialTimeline);
    expect(cursor.isLive).toBe(true);
    expect(cursor.index).toBe(4);
    expect(cursor.frame?.seq).toBe(14);
    expect(cursor.pinnedSeq).toBeNull();
    expect(cursor.behind).toBe(0);
    expect(cursor.minSeq).toBe(10);
    expect(cursor.maxSeq).toBe(14);
  });

  it('resolves a pinned frame and measures how far behind it is', () => {
    const list = frames(10, 5);
    const cursor = resolveCursor(list, { pinnedSeq: 12 });
    expect(cursor.isLive).toBe(false);
    expect(cursor.index).toBe(2);
    expect(cursor.frame?.seq).toBe(12);
    expect(cursor.behind).toBe(2);
    expect(cursor.clamped).toBe(false);
  });

  it('clamps a pin that fell out of the ring to the oldest retained frame', () => {
    const list = frames(10, 5);
    const cursor = resolveCursor(list, { pinnedSeq: 3 });
    expect(cursor.index).toBe(0);
    expect(cursor.frame?.seq).toBe(10);
    expect(cursor.pinnedSeq).toBe(10);
    expect(cursor.clamped).toBe(true);
    expect(cursor.behind).toBe(4);
  });

  it('handles an empty ring', () => {
    const cursor = resolveCursor([], { pinnedSeq: 4 });
    expect(cursor).toMatchObject({ index: -1, frame: null, isLive: true, behind: 0 });
  });

  it('finds frames by seq with binary search', () => {
    const list = frames(100, 50);
    expect(findFrameIndex(list, 100)).toBe(0);
    expect(findFrameIndex(list, 149)).toBe(49);
    expect(findFrameIndex(list, 125)).toBe(25);
    expect(findFrameIndex(list, 99)).toBe(-1);
    expect(findFrameIndex(list, 150)).toBe(-1);
  });
});

describe('stepCursor / isSeqInWindow', () => {
  it('steps from the live head or the pinned frame within bounds', () => {
    const list = frames(10, 5);
    const live = resolveCursor(list, initialTimeline);
    expect(stepCursor(live, -1)).toBe(13);
    const pinned = resolveCursor(list, { pinnedSeq: 10 });
    expect(stepCursor(pinned, -3)).toBe(10);
    expect(stepCursor(pinned, 2)).toBe(12);
  });

  it('reports whether an alert frame is still inside the ring', () => {
    expect(isSeqInWindow(5, 10, 14, true)).toBe(false);
    expect(isSeqInWindow(12, 10, 14, true)).toBe(true);
    expect(isSeqInWindow(null, 10, 14, true)).toBe(false);
    expect(isSeqInWindow(12, 10, 14, false)).toBe(false);
  });
});
