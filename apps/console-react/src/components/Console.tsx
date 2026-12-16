import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { fetchBootstrap } from '@/api/client';
import { THRESHOLDS } from '@/domain/catalog';
import { formatClock } from '@/domain/format';
import {
  emptySelection,
  hasSelection,
  linkageReducer,
  sliceFrame,
} from '@/domain/linkage';
import {
  TABLE_LIMIT,
  buildKpiModel,
  buildRegionBars,
  buildServiceBars,
  buildServiceTrend,
  selectRelatedEvents,
  selectTableEvents,
  selectVisibleAlerts,
  type ChartMetric,
} from '@/domain/selectors';
import { initialTimeline, isSeqInWindow, resolveCursor, timelineReducer } from '@/domain/timeline';
import type { Alert, BootstrapData, RegionDef, ServiceDef, StreamEvent } from '@/domain/types';
import { useEventStream } from '@/hooks/useEventStream';
import { useTheme } from '@/hooks/useTheme';
import { AlertFeed } from './AlertFeed';
import { EventDialog } from './EventDialog';
import { KpiStrip } from './KpiStrip';
import { LiveTable, type LiveTableHandle, type RowDensity } from './LiveTable';
import { RegionChart } from './RegionChart';
import { ScopeBar } from './ScopeBar';
import { ServiceHealthChart } from './ServiceHealthChart';
import { TimelineScrubber } from './TimelineScrubber';
import { TopBar, BrandMark } from './TopBar';
import { Topology3D } from './Topology3D';
import { TrendChart } from './TrendChart';

const NO_SERVICES: readonly ServiceDef[] = [];
const NO_REGIONS: readonly RegionDef[] = [];

function BootScreen({ message }: { message: string }) {
  return (
    <div className="console console--boot">
      <div className="boot" role="status">
        <BrandMark />
        <p className="boot__title">
          PULSE<span className="brand__slash">//</span>GRID
        </p>
        <p className="boot__text">{message}</p>
      </div>
    </div>
  );
}

export function Console() {
  const { theme, toggleTheme } = useTheme();
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [density, setDensity] = useState<RowDensity>('comfortable');
  const [selection, dispatchSelection] = useReducer(linkageReducer, emptySelection);
  const [timeline, dispatchTimeline] = useReducer(timelineReducer, initialTimeline);
  const [metric, setMetric] = useState<ChartMetric>('throughput');
  const [selectedEvent, setSelectedEvent] = useState<StreamEvent | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const tableRef = useRef<LiveTableHandle | null>(null);

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    fetchBootstrap(controller.signal)
      .then((data) => {
        if (alive) setBootstrap(data);
      })
      .catch(() => {
        if (alive) setBootError('引导数据加载失败，请刷新页面重试。');
      });
    return () => {
      alive = false;
      controller.abort();
    };
  }, []);

  const stream = useEventStream(bootstrap);
  const config = bootstrap?.config;
  const thresholds = bootstrap?.thresholds ?? THRESHOLDS;
  const services = bootstrap?.services ?? NO_SERVICES;
  const regions = bootstrap?.regions ?? NO_REGIONS;
  const { frames, events, alerts } = stream;

  const cursor = useMemo(() => resolveCursor(frames, timeline), [frames, timeline]);
  const cursorTs = cursor.frame ? cursor.frame.t : null;

  const kpis = useMemo(
    () =>
      buildKpiModel({
        frames,
        cursorIndex: cursor.index,
        selection,
        thresholds,
        expectedRate: config?.eventsPerSecond ?? 0,
        alerts,
      }),
    [frames, cursor.index, selection, thresholds, config, alerts],
  );

  const trendModel = useMemo(
    () => buildServiceTrend(frames, cursor.index, selection, metric, services),
    [frames, cursor.index, selection, metric, services],
  );

  const regionBars = useMemo(
    () => buildRegionBars(cursor.frame, selection, thresholds, regions),
    [cursor.frame, selection, thresholds, regions],
  );

  const serviceBars = useMemo(
    () => buildServiceBars(cursor.frame, selection, thresholds, services),
    [cursor.frame, selection, thresholds, services],
  );

  const tableEvents = useMemo(
    () => selectTableEvents(events, selection, cursorTs, TABLE_LIMIT),
    [events, selection, cursorTs],
  );

  const visibleAlerts = useMemo(
    () => selectVisibleAlerts(alerts, selection, cursorTs),
    [alerts, selection, cursorTs],
  );

  const relatedEvents = useMemo(
    () => (selectedEvent ? selectRelatedEvents(events, selectedEvent, 8) : []),
    [events, selectedEvent],
  );

  const { serviceCounts, regionCounts } = useMemo(() => {
    const byService: Record<string, number> = {};
    const byRegion: Record<string, number> = {};
    if (cursor.frame) {
      for (const service of services) {
        byService[service.id] = sliceFrame(cursor.frame, {
          service: service.id,
          region: selection.region,
        }).count;
      }
      for (const region of regions) {
        byRegion[region.id] = sliceFrame(cursor.frame, {
          service: selection.service,
          region: region.id,
        }).count;
      }
    }
    return { serviceCounts: byService, regionCounts: byRegion };
  }, [cursor.frame, selection.region, selection.service, services, regions]);

  // ---- actions -----------------------------------------------------------

  const toggleService = useCallback((id: string) => {
    dispatchSelection({ type: 'toggleService', id });
  }, []);
  const toggleRegion = useCallback((id: string) => {
    dispatchSelection({ type: 'toggleRegion', id });
  }, []);
  const clearSelection = useCallback(() => {
    dispatchSelection({ type: 'clear' });
  }, []);
  const toggleDensity = useCallback(() => {
    setDensity((current) => (current === 'compact' ? 'comfortable' : 'compact'));
  }, []);

  const togglePause = useCallback(() => {
    if (cursor.isLive) {
      if (cursor.frame) dispatchTimeline({ type: 'pin', seq: cursor.frame.seq });
    } else {
      dispatchTimeline({ type: 'resume' });
    }
  }, [cursor]);
  const scrub = useCallback((seq: number) => {
    dispatchTimeline({ type: 'pin', seq });
  }, []);
  const resume = useCallback(() => {
    dispatchTimeline({ type: 'resume' });
  }, []);
  const locateAlert = useCallback((frameSeq: number) => {
    dispatchTimeline({ type: 'pin', seq: frameSeq });
  }, []);

  const openEvent = useCallback((event: StreamEvent) => setSelectedEvent(event), []);
  const closeEvent = useCallback(() => setSelectedEvent(null), []);
  const restoreGridFocus = useCallback(() => {
    tableRef.current?.focusGrid();
  }, []);
  const pinFrame = useCallback((frameSeq: number) => {
    dispatchTimeline({ type: 'pin', seq: frameSeq });
  }, []);
  const filterServiceAndClose = useCallback((id: string) => {
    dispatchSelection({ type: 'set', selection: { service: id } });
    setSelectedEvent(null);
  }, []);
  const filterRegionAndClose = useCallback((id: string) => {
    dispatchSelection({ type: 'set', selection: { region: id } });
    setSelectedEvent(null);
  }, []);

  const canPinEvent = selectedEvent
    ? isSeqInWindow(selectedEvent.frameSeq, cursor.minSeq, cursor.maxSeq, frames.length > 0)
    : false;

  // Escape clears the cross-filter when no dialog is open.
  useEffect(() => {
    const handleKeyDown = (keyboard: KeyboardEvent): void => {
      if (keyboard.key !== 'Escape') return;
      if (selectedEvent) return;
      if (hasSelection(selection)) dispatchSelection({ type: 'clear' });
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selection, selectedEvent]);

  // Polite live region: mode changes and warning/critical alerts only.
  const previousLive = useRef<boolean | null>(null);
  useEffect(() => {
    if (previousLive.current === null) {
      previousLive.current = cursor.isLive;
      return;
    }
    if (previousLive.current === cursor.isLive) return;
    previousLive.current = cursor.isLive;
    if (cursor.isLive) {
      setAnnouncement(`已恢复实时流，当前时刻 ${formatClock(cursor.frame ? cursor.frame.t : Date.now(), true)}。`);
    } else {
      setAnnouncement(
        `已暂停实时流，回放时刻 ${formatClock(cursor.frame ? cursor.frame.t : Date.now(), true)}。可拖动或使用方向键逐帧回看，数据流仍在后台缓冲。`,
      );
    }
  }, [cursor.isLive, cursor.frame]);

  const lastAnnouncedAlert = useRef<string | null>(null);
  useEffect(() => {
    if (!cursor.isLive) return;
    let latest: Alert | null = null;
    for (let i = alerts.length - 1; i >= 0; i -= 1) {
      const candidate = alerts[i] as Alert;
      if (candidate.severity !== 'info') {
        latest = candidate;
        break;
      }
    }
    if (!latest) return;
    if (latest.frameSeq === null) {
      // Seeded historical alert: remember it without announcing on startup.
      lastAnnouncedAlert.current = latest.id;
      return;
    }
    if (latest.id === lastAnnouncedAlert.current) return;
    lastAnnouncedAlert.current = latest.id;
    setAnnouncement(`${latest.severity === 'critical' ? '严重告警' : '预警'}：${latest.title}。${latest.detail}`);
  }, [alerts, cursor.isLive]);

  // ---- render ------------------------------------------------------------

  if (!bootstrap) {
    return <BootScreen message={bootError ?? '正在接入遥测数据流…'} />;
  }

  return (
    <div className="console" data-density={density}>
      <div className="console__frame">
        <TopBar
          status={stream.status}
          isLive={cursor.isLive}
          cursorTs={cursorTs}
          eventsPerSecond={bootstrap.config.eventsPerSecond}
          frameMs={bootstrap.config.frameMs}
          framesReceived={stream.framesReceived}
          behindFrames={cursor.behind}
          theme={theme}
          density={density}
          errorMessage={stream.error}
          onTogglePause={togglePause}
          onToggleTheme={toggleTheme}
          onToggleDensity={toggleDensity}
        />

        <ScopeBar
          services={services}
          regions={regions}
          selection={selection}
          serviceCounts={serviceCounts}
          regionCounts={regionCounts}
          onToggleService={toggleService}
          onToggleRegion={toggleRegion}
          onClear={clearSelection}
        />

        <main className="console__main">
          <div className="console__grid">
            <KpiStrip items={kpis} />
            <Topology3D
              bars={regionBars}
              isLive={cursor.isLive}
              framesReceived={stream.framesReceived}
              selectedRegion={selection.region}
              onToggleRegion={toggleRegion}
            />
            <TrendChart
              model={trendModel}
              metric={metric}
              selection={selection}
              onMetricChange={setMetric}
              onToggleService={toggleService}
            />
            <RegionChart bars={regionBars} selection={selection} onToggleRegion={toggleRegion} />
            <ServiceHealthChart bars={serviceBars} onToggleService={toggleService} />
            <LiveTable
              ref={tableRef}
              events={tableEvents}
              density={density}
              paused={!cursor.isLive}
              hasFilter={hasSelection(selection)}
              onOpenEvent={openEvent}
              onClearFilter={clearSelection}
            />
            <AlertFeed
              alerts={visibleAlerts}
              now={cursorTs}
              minSeq={cursor.minSeq}
              maxSeq={cursor.maxSeq}
              hasFrames={frames.length > 0}
              selectedService={selection.service}
              onLocate={locateAlert}
              onFilterService={toggleService}
            />
          </div>
        </main>

        <TimelineScrubber
          frames={frames}
          cursor={cursor}
          frameMs={bootstrap.config.frameMs}
          alerts={alerts}
          onTogglePause={togglePause}
          onScrub={scrub}
          onResume={resume}
        />
      </div>

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <EventDialog
        event={selectedEvent}
        related={relatedEvents}
        canPin={canPinEvent}
        selectedService={selection.service}
        selectedRegion={selection.region}
        onClose={closeEvent}
        onFilterService={filterServiceAndClose}
        onFilterRegion={filterRegionAndClose}
        onPinFrame={pinFrame}
        onOpenRelated={openEvent}
        onRestoreFocus={restoreGridFocus}
      />
    </div>
  );
}
