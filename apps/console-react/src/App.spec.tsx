import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStreamEngine } from '@/worker/engine';
import type { WorkerInbound, WorkerOutbound } from '@/worker/protocol';
import App from './App';

/** Minimal stand-in for the stream Worker; frames come from the real engine. */
class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent<WorkerOutbound>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  posted: unknown[] = [];
  terminated = false;

  constructor() {
    FakeWorker.instances.push(this);
  }

  postMessage(message: unknown): void {
    this.posted.push(message);
  }

  terminate(): void {
    this.terminated = true;
  }

  emit(message: WorkerOutbound): void {
    this.onmessage?.({ data: message } as MessageEvent<WorkerOutbound>);
  }
}

async function emitFrame(worker: FakeWorker, engine: ReturnType<typeof createStreamEngine>): Promise<void> {
  const packet = engine.nextFrame();
  await act(async () => {
    worker.emit({ type: 'frame', frame: packet.frame, events: packet.events, alerts: packet.alerts });
  });
}

async function bootConsole(): Promise<{ worker: FakeWorker; engine: ReturnType<typeof createStreamEngine> }> {
  render(<App />);
  expect(await screen.findByRole('heading', { level: 1, name: /PULSE/ })).toBeInTheDocument();
  await waitFor(() => expect(FakeWorker.instances.length).toBeGreaterThan(0));
  const worker = FakeWorker.instances[FakeWorker.instances.length - 1] as FakeWorker;
  const init = worker.posted[0] as WorkerInbound;
  expect(init.type).toBe('init');
  const engine = createStreamEngine(init.config);
  await act(async () => {
    worker.emit({ type: 'ready', startAt: init.config.startAt, config: init.config });
  });
  for (let i = 0; i < 8; i += 1) await emitFrame(worker, engine);
  return { worker, engine };
}

describe('App integration (fake Worker)', () => {
  beforeEach(() => {
    FakeWorker.instances = [];
    vi.stubGlobal('Worker', FakeWorker as unknown as typeof Worker);
    // Offline: the client falls back to the deterministic bootstrap payload.
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('consumes worker frames and drives KPIs, scope bar, replay, filters and the drill-down', async () => {
    const user = userEvent.setup();
    const { worker, engine } = await bootConsole();

    // Live state reached after the worker handshake.
    expect(screen.getByText('LIVE 实时流')).toBeInTheDocument();
    expect(screen.getAllByRole('img').length).toBeGreaterThanOrEqual(3);

    // KPIs populated from the latest frame.
    const throughput = document.querySelector('[data-kpi="throughput"] .kpi__value')?.textContent ?? '0';
    expect(Number(throughput.replace(/,/g, ''))).toBeGreaterThan(0);
    expect(document.querySelectorAll('.kpi')).toHaveLength(4);

    // Events reached the virtualized grid.
    expect(document.querySelectorAll('.table__row').length).toBeGreaterThan(0);

    // Scope bar shows the service/region dimensions with per-frame counts.
    const scope = document.querySelector('.scope') as HTMLElement;
    expect(within(scope).getAllByRole('button', { pressed: false }).length).toBeGreaterThan(0);

    // Pause freezes the cursor while the stream keeps buffering.
    await user.click(screen.getByRole('button', { name: '暂停实时流' }));
    expect(screen.getByText('REPLAY 回放')).toBeInTheDocument();

    const announcer = document.querySelector('[role="status"][aria-live="polite"]') as HTMLElement;
    expect(announcer.textContent).toContain('已暂停实时流');

    const slider = screen.getByRole('slider', { name: '时间线回放位置' }) as HTMLInputElement;
    const pinned = Number(slider.value);
    const maxBefore = Number(slider.getAttribute('max'));
    expect(slider).toBeEnabled();

    await emitFrame(worker, engine);
    await emitFrame(worker, engine);
    expect(Number(slider.value)).toBe(pinned);
    expect(Number(slider.getAttribute('max'))).toBeGreaterThan(maxBefore);
    expect(screen.getByText(/落后 2 帧 \/ 1\.0s/)).toBeInTheDocument();

    // Scrub into the past, then return to live.
    fireEvent.change(slider, { target: { value: String(pinned - 3) } });
    expect(screen.getByText(/回放 \d{2}:\d{2}:\d{2}/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '回到实时' }));
    expect(screen.getByText('LIVE 实时流')).toBeInTheDocument();
    expect(Number(slider.value)).toBe(Number(slider.getAttribute('max')));

    // Cross-filter: ledger only, then clear with Escape.
    const ledgerChip = within(scope).getByRole('button', { name: /账本引擎/ });
    await user.click(ledgerChip);
    expect(ledgerChip).toHaveAttribute('aria-pressed', 'true');
    for (const cell of Array.from(document.querySelectorAll('.table__row .col--service'))) {
      expect(cell.textContent).toContain('账本引擎');
    }
    await user.keyboard('{Escape}');
    expect(ledgerChip).toHaveAttribute('aria-pressed', 'false');

    // Drill-down dialog from a table row, closed with Escape.
    const row = document.querySelector('.table__row') as HTMLElement;
    await user.click(row);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('tab', { name: '事件' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  }, 15_000);

  it('returns focus to the event grid after the drill-down dialog closes', async () => {
    const user = userEvent.setup();
    await bootConsole();

    const grid = screen.getByRole('grid', { name: '实时事件流' });
    grid.focus();
    await user.keyboard('{ArrowDown}');
    expect(grid.getAttribute('aria-activedescendant')).toMatch(/^event-row-\d+$/);

    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    // Radix only restores focus to a Dialog.Trigger; this dialog is opened
    // programmatically, so the console must hand focus back to the grid.
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(grid).toHaveFocus());
  }, 15_000);

  it('surfaces worker errors without crashing the console', async () => {
    render(<App />);
    await screen.findByRole('heading', { level: 1, name: /PULSE/ });
    await waitFor(() => expect(FakeWorker.instances.length).toBeGreaterThan(0));
    const worker = FakeWorker.instances[0] as FakeWorker;

    await act(async () => {
      worker.emit({ type: 'error', message: '模拟 Worker 故障' });
    });
    expect(screen.getByText(/数据流异常：模拟 Worker 故障/)).toBeInTheDocument();
  });
});
