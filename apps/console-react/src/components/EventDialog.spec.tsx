import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { makeEvent } from '@/test/factories';
import type { StreamEvent } from '@/domain/types';
import { EventDialog, type EventDialogProps } from './EventDialog';

// Keep the runbook request offline: the client falls back to the bundled
// catalog immediately instead of trying to reach a dev server in tests.
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const focusEvent: StreamEvent = makeEvent({
  id: 7742,
  ts: 1_700_000_123_456,
  frameSeq: 5,
  service: 'gateway',
  region: 'east',
  endpoint: '/v1/query',
  status: 'degraded',
  latencyMs: 312.5,
  bytes: 4096,
  traceId: 'abc123def4567890',
});

const relatedEvent: StreamEvent = makeEvent({
  id: 7741,
  ts: 1_700_000_122_900,
  frameSeq: 5,
  service: 'gateway',
  region: 'eu',
  endpoint: '/v1/stream',
  status: 'ok',
  latencyMs: 48,
});

function setup(overrides: Partial<EventDialogProps> = {}) {
  const props: EventDialogProps = {
    event: focusEvent,
    related: [relatedEvent],
    canPin: true,
    selectedService: null,
    selectedRegion: null,
    onClose: vi.fn(),
    onFilterService: vi.fn(),
    onFilterRegion: vi.fn(),
    onPinFrame: vi.fn(),
    onOpenRelated: vi.fn(),
    ...overrides,
  };
  return { ...render(<EventDialog {...props} />), props };
}

describe('EventDialog', () => {
  it('renders nothing open when no event is selected', () => {
    setup({ event: null });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows event details in an accessible dialog', async () => {
    setup();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /API 网关/ })).toBeInTheDocument();
    expect(within(dialog).getByText('abc123def4567890')).toBeInTheDocument();
    expect(within(dialog).getByText('313 ms')).toBeInTheDocument();
    expect(within(dialog).getByText('4.0 KB')).toBeInTheDocument();
    expect(within(dialog).getByText('降级')).toBeInTheDocument();
    expect(within(dialog).getByRole('tab', { name: '事件' })).toHaveAttribute('aria-selected', 'true');
  });

  it('closes on Escape and via the close button', async () => {
    const user = userEvent.setup();
    const { props } = setup();
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    expect(props.onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: '关闭详情' }));
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it('loads the service runbook in the second tab (fallback when offline)', async () => {
    const user = userEvent.setup();
    setup();
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('tab', { name: '服务档案' }));
    expect(await within(dialog).findByText('边缘平台组')).toBeInTheDocument();
    expect(within(dialog).getByText('值班 · 陈屿')).toBeInTheDocument();
    expect(within(dialog).getByText(/处置步骤/)).toBeInTheDocument();
    expect(within(dialog).getByRole('tab', { name: '服务档案' })).toHaveAttribute('aria-selected', 'true');
  });

  it('lists related events and opens one', async () => {
    const user = userEvent.setup();
    const { props } = setup();
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('tab', { name: /同服务窗口/ }));
    const relatedButton = within(dialog).getByRole('button', { name: /\/v1\/stream/ });
    await user.click(relatedButton);
    expect(props.onOpenRelated).toHaveBeenCalledWith(relatedEvent);
  });

  it('applies filters and pins the frame from the footer', async () => {
    const user = userEvent.setup();
    const { props } = setup();
    await screen.findByRole('dialog');

    await user.click(screen.getByRole('button', { name: /筛选服务/ }));
    expect(props.onFilterService).toHaveBeenCalledWith('gateway');
    expect(props.onClose).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /筛选区域/ }));
    expect(props.onFilterRegion).toHaveBeenCalledWith('east');

    await user.click(screen.getByRole('button', { name: /定位到回放/ }));
    expect(props.onPinFrame).toHaveBeenCalledWith(5);
    expect(props.onClose).toHaveBeenCalledTimes(3);
  });

  it('disables pinning when the frame is outside the replay window', async () => {
    setup({ canPin: false });
    await screen.findByRole('dialog');
    expect(screen.getByRole('button', { name: /定位到回放/ })).toBeDisabled();
  });

  it('has no detectable accessibility violations while open', async () => {
    setup();
    const dialog = await screen.findByRole('dialog');
    await expectNoAxeViolations(dialog);
  });
});
