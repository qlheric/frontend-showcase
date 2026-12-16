import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeAlert, makeFrame } from '@/test/factories';
import { resolveCursor } from '@/domain/timeline';
import { expectNoAxeViolations } from '@/test/axe';
import { TimelineScrubber } from './TimelineScrubber';

const frames = Array.from({ length: 5 }, (_, index) => makeFrame({ seq: 10 + index, throughput: 150 + index }));
const alerts = [
  makeAlert({ id: 'a1', ts: frames[1]!.t, frameSeq: 11, severity: 'critical' }),
  makeAlert({ id: 'a2', ts: frames[3]!.t, frameSeq: 13, severity: 'info', rule: 'recovery' }),
];

function setup(pinnedSeq: number | null) {
  const cursor = resolveCursor(frames, { pinnedSeq });
  const onTogglePause = vi.fn();
  const onScrub = vi.fn();
  const onResume = vi.fn();
  const view = render(
    <TimelineScrubber
      frames={frames}
      cursor={cursor}
      frameMs={500}
      alerts={alerts}
      onTogglePause={onTogglePause}
      onScrub={onScrub}
      onResume={onResume}
    />,
  );
  return { ...view, cursor, onTogglePause, onScrub, onResume };
}

describe('TimelineScrubber', () => {
  it('shows live state with the range pinned to the head', () => {
    setup(null);
    const slider = screen.getByRole('slider', { name: '时间线回放位置' });
    expect(slider).toHaveAttribute('min', '10');
    expect(slider).toHaveAttribute('max', '14');
    expect(slider).toHaveValue('14');
    expect(slider).toHaveAttribute('aria-valuetext', expect.stringContaining('实时'));
    expect(screen.getByText('LIVE')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '回到实时' })).toBeDisabled();
    expect(screen.getByText(/实时跟随/)).toBeInTheDocument();
  });

  it('reports scrubbed frame numbers to the parent', () => {
    const { onScrub } = setup(null);
    const slider = screen.getByRole('slider', { name: '时间线回放位置' });
    fireEvent.change(slider, { target: { value: '12' } });
    expect(onScrub).toHaveBeenCalledWith(12);
  });

  it('reflects the pinned replay state and resumes live', async () => {
    const user = userEvent.setup();
    const { onResume } = setup(11);
    const slider = screen.getByRole('slider', { name: '时间线回放位置' });
    expect(slider).toHaveValue('11');
    expect(slider).toHaveAttribute('aria-valuetext', expect.stringContaining('回放'));
    expect(screen.getByText('REPLAY')).toBeInTheDocument();
    expect(screen.getByText(/落后 3 帧/)).toBeInTheDocument();
    expect(screen.getByText(/后台持续缓冲/)).toBeInTheDocument();

    const resume = screen.getByRole('button', { name: '回到实时' });
    expect(resume).toBeEnabled();
    await user.click(resume);
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('toggles pause from the transport button', async () => {
    const user = userEvent.setup();
    const { onTogglePause } = setup(null);
    await user.click(screen.getByRole('button', { name: '暂停并冻结当前时刻' }));
    expect(onTogglePause).toHaveBeenCalledTimes(1);
  });

  it('renders a waiting state without frames', () => {
    const cursor = resolveCursor([], { pinnedSeq: null });
    render(
      <TimelineScrubber
        frames={[]}
        cursor={cursor}
        frameMs={500}
        alerts={[]}
        onTogglePause={vi.fn()}
        onScrub={vi.fn()}
        onResume={vi.fn()}
      />,
    );
    expect(screen.getByText(/等待遥测帧/)).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: '时间线回放位置' })).toBeDisabled();
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = setup(12);
    await expectNoAxeViolations(container);
  });
});
