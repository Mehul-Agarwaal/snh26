import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createInitialState,
  replayEvents,
  type HLC,
  type WidgetConfig,
  type WidgetType,
  type WorkflowStage,
} from '@statesync/shared';
import { Laptop, ShieldAlert } from 'lucide-react';
import { useDashboardStore } from './store/useDashboardStore.js';
import { syncClient } from './lib/syncClient.js';
import { computeSelectionCalc } from './lib/datasets.js';
import { WorkflowStepper } from './components/WorkflowStepper.js';
import { DashboardCanvas } from './components/DashboardCanvas.js';
import { ConfigPanel } from './components/ConfigPanel.js';
import { StatusBar } from './components/StatusBar.js';
import { DevToolbar } from './components/DevToolbar.js';
import { ResumeCard } from './components/ResumeCard.js';
import { ConflictPanel } from './components/ConflictPanel.js';
import { PublishPanel } from './components/PublishPanel.js';
import { DevicesPanel } from './components/DevicesPanel.js';
import { DemoPage } from './pages/DemoPage.js';
import { DebugPage } from './pages/DebugPage.js';

export function App() {
  const path = typeof window !== 'undefined' ? window.location.pathname : '/';
  if (path === '/demo') return <DemoPage />;
  if (path === '/debug') return <DebugPage />;

  return <MainWorkspace />;
}

function MainWorkspace() {
  const store = useDashboardStore();
  const [mobileConfigOpen, setMobileConfigOpen] = useState(false);
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const scrollTimer = useRef<number | null>(null);

  useEffect(() => {
    void store.init().then(() => {
      syncClient.start();
    });
  }, []);

  useEffect(() => {
    if (store.initialized && store.outboxCount > 0) {
      syncClient.scheduleFlush();
    }
  }, [store.initialized, store.outboxCount]);

  useEffect(() => {
    const onOnline = () => {
      if (!store.simulatedOffline) syncClient.connect();
    };
    const onOffline = () => store.setSyncStatus('offline-local');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [store.simulatedOffline]);

  const activeState = useMemo(() => {
    if (store.timeTravelIndex !== null && store.events.length > 0) {
      return replayEvents(
        createInitialState(),
        store.events.slice(0, store.timeTravelIndex + 1)
      );
    }
    return store.state;
  }, [store.state, store.timeTravelIndex, store.events]);

  const isTimeTraveling = store.timeTravelIndex !== null;
  const isReadOnly = activeState.role === 'viewer' || isTimeTraveling;
  const selectedWidget = activeState.ui.selectedWidgetId
    ? activeState.widgets[activeState.ui.selectedWidgetId] ?? null
    : null;

  const showResumeCard =
    !resumeDismissed &&
    store.events.length > 0 &&
    activeState.lastActiveDeviceId !== null &&
    activeState.lastActiveDeviceId !== store.deviceId;

  const handleAddWidget = (type: WidgetType) => {
    const id = `w-${Date.now().toString(36).slice(-4)}`;
    const titles: Record<WidgetType, string> = {
      'line-chart': 'Revenue Trend',
      'kpi-card': 'Total Revenue',
      'data-table': 'Daily Breakdown',
    };
    void store.dispatch('WIDGET_ADD', {
      id,
      type,
      title: titles[type],
      dataSource: 'sales',
    });
  };

  const handleSelectWidget = (id: string | null) => {
    if (isTimeTraveling) return;
    void store.dispatch('SELECTION_CHANGE', { selectedWidgetId: id });
    if (id && activeState.widgets[id]) {
      const calc = computeSelectionCalc([activeState.widgets[id]]);
      void store.dispatch('CALC_UPDATE', { calc });
      setMobileConfigOpen(true);
    } else {
      void store.dispatch('CALC_UPDATE', { calc: null });
    }
  };

  const handleStageChange = (stage: WorkflowStage) => {
    if (isTimeTraveling) return;
    void store.dispatch('STAGE_CHANGE', { stage });
  };

  const handleDraftChange = (
    widgetId: string,
    field: keyof WidgetConfig,
    value: string,
    baseHlc: HLC
  ) => {
    void store.dispatch('DRAFT_UPDATE', { widgetId, field, value }, baseHlc);
  };

  const handleApplyConfig = (
    widgetId: string,
    field: keyof WidgetConfig,
    value: string,
    baseHlc: HLC
  ) => {
    void store.dispatch('WIDGET_CONFIG_SET', { id: widgetId, field, value }, baseHlc);
  };

  const handleDiscardDraft = (widgetId: string, field: keyof WidgetConfig) => {
    void store.dispatch('DRAFT_UPDATE', { widgetId, field, value: '', clear: true });
  };

  const handleScrollChange = (scrollY: number) => {
    if (isTimeTraveling) return;
    if (scrollTimer.current) window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => {
      void store.dispatch('UI_POSITION_UPDATE', { scrollY });
    }, 300);
  };

  if (!store.initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300">
        Restoring StateSync workspace...
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* Top Bar */}
      <header className="h-11 px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-sm shadow-indigo-400" />
          <span className="font-bold text-sm tracking-tight text-slate-100">
            StateSync <span className="text-indigo-400 font-normal">Dashboard</span>
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {activeState.role === 'viewer' && (
            <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" /> Read-Only (Viewer)
            </span>
          )}
          {isTimeTraveling && (
            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Time Travel Preview (#{(store.timeTravelIndex ?? 0) + 1})
            </span>
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => setDevicesOpen((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5"
            >
              <Laptop className="w-3.5 h-3.5 text-indigo-400" />
              <span>Devices ({store.devices.length})</span>
            </button>
            {devicesOpen && (
              <div className="absolute right-0 mt-1 w-72 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl z-50">
                <DevicesPanel devices={store.devices} currentDeviceId={store.deviceId} />
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Dev Toolbar */}
      <DevToolbar />

      {/* Workflow Stepper */}
      <WorkflowStepper
        currentStage={activeState.stage}
        onSelectStage={handleStageChange}
        disabled={isReadOnly}
      />

      {/* Main Content */}
      <div className="flex-1 flex min-h-0 relative">
        {activeState.stage === 'publish' ? (
          <div className="flex-1 overflow-y-auto bg-slate-950">
            <PublishPanel publish={activeState.publish} readOnly={isReadOnly} />
          </div>
        ) : (
          <DashboardCanvas
            state={activeState}
            readOnly={isReadOnly}
            onAddWidget={handleAddWidget}
            onSelectWidget={handleSelectWidget}
            onDeleteWidget={(id) => void store.dispatch('WIDGET_DELETE', { id })}
            onMoveWidget={(id, x, y) => void store.dispatch('WIDGET_MOVE', { id, x, y })}
            onResizeWidget={(id, w, h) => void store.dispatch('WIDGET_RESIZE', { id, w, h })}
            onScrollChange={handleScrollChange}
          />
        )}

        {/* Desktop Right Config Panel */}
        <aside className="hidden lg:block w-80 shrink-0">
          <ConfigPanel
            widget={selectedWidget}
            drafts={activeState.drafts}
            allowedDataSources={activeState.allowedDataSources}
            readOnly={isReadOnly}
            onDraftChange={handleDraftChange}
            onApply={handleApplyConfig}
            onDiscardDraft={handleDiscardDraft}
          />
        </aside>

        {/* Mobile/Tablet Config Drawer */}
        {mobileConfigOpen && selectedWidget && (
          <div className="fixed inset-y-0 right-0 w-80 z-40 lg:hidden shadow-2xl">
            <ConfigPanel
              widget={selectedWidget}
              drafts={activeState.drafts}
              allowedDataSources={activeState.allowedDataSources}
              readOnly={isReadOnly}
              onDraftChange={handleDraftChange}
              onApply={handleApplyConfig}
              onDiscardDraft={handleDiscardDraft}
              onClose={() => setMobileConfigOpen(false)}
            />
          </div>
        )}
      </div>

      {/* Status Bar */}
      <StatusBar
        syncStatus={store.syncStatus}
        deviceName={store.deviceName}
        outboxCount={store.outboxCount}
        lastSyncedAt={store.lastSyncedAt}
        role={activeState.role}
        eventCount={activeState.eventCount}
      />

      {/* Resume Card */}
      {showResumeCard && (
        <ResumeCard
          state={activeState}
          eventCount={store.events.length}
          devices={store.devices}
          onResume={() => {
            setResumeDismissed(true);
            store.addToast('Exact working state restored!', 'success');
          }}
          onStartFresh={() => {
            setResumeDismissed(true);
            void store.resetAll();
          }}
        />
      )}

      {/* Conflict Panel */}
      <ConflictPanel
        conflicts={activeState.conflicts}
        devices={store.devices}
        currentDeviceId={store.deviceId}
        onResolve={(conflictId, resolvedValue) => {
          void store.dispatch('CONFLICT_RESOLVED', { conflictId, resolvedValue });
          store.addToast('Conflict resolved & synced', 'success');
        }}
      />

      {/* Toasts */}
      <div className="fixed bottom-10 right-4 z-50 space-y-2 pointer-events-none">
        {store.toasts.map((t) => (
          <div
            key={t.id}
            className="px-3 py-2 rounded-lg bg-slate-800/95 border border-slate-700 text-xs text-slate-100 shadow-lg backdrop-blur"
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
