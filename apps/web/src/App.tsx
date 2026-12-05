import { useEffect, useRef, useState } from 'react';
import {
  type HLC,
  type WidgetConfig,
  type WidgetType,
  type WorkflowStage,
} from '@statesync/shared';
import { useDashboardStore } from './store/useDashboardStore.js';
import { syncClient } from './lib/syncClient.js';
import { computeSelectionCalc } from './lib/datasets.js';
import { WorkflowStepper } from './components/WorkflowStepper.js';
import { DashboardCanvas } from './components/DashboardCanvas.js';
import { ConfigPanel } from './components/ConfigPanel.js';
import { StatusBar } from './components/StatusBar.js';

export function App() {
  const store = useDashboardStore();
  const [mobileConfigOpen, setMobileConfigOpen] = useState(false);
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
      if (!store.simulatedOffline) store.setSyncStatus('reconnecting');
    };
    const onOffline = () => store.setSyncStatus('offline-local');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [store.simulatedOffline]);

  const { state } = store;
  const isReadOnly = state.role === 'viewer';
  const selectedWidget = state.ui.selectedWidgetId
    ? state.widgets[state.ui.selectedWidgetId] ?? null
    : null;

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
    void store.dispatch('SELECTION_CHANGE', { selectedWidgetId: id });
    if (id && state.widgets[id]) {
      const calc = computeSelectionCalc([state.widgets[id]]);
      void store.dispatch('CALC_UPDATE', { calc });
      setMobileConfigOpen(true);
    } else {
      void store.dispatch('CALC_UPDATE', { calc: null });
    }
  };

  const handleStageChange = (stage: WorkflowStage) => {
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
        <div className="flex items-center gap-2 text-xs text-slate-400">
          {isReadOnly && (
            <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
              Read-Only Mode
            </span>
          )}
        </div>
      </header>

      {/* Workflow Stepper */}
      <WorkflowStepper
        currentStage={state.stage}
        onSelectStage={handleStageChange}
        disabled={isReadOnly}
      />

      {/* Main Content */}
      <div className="flex-1 flex min-h-0 relative">
        <DashboardCanvas
          state={state}
          readOnly={isReadOnly}
          onAddWidget={handleAddWidget}
          onSelectWidget={handleSelectWidget}
          onDeleteWidget={(id) => void store.dispatch('WIDGET_DELETE', { id })}
          onMoveWidget={(id, x, y) => void store.dispatch('WIDGET_MOVE', { id, x, y })}
          onResizeWidget={(id, w, h) => void store.dispatch('WIDGET_RESIZE', { id, w, h })}
          onScrollChange={handleScrollChange}
        />

        {/* Desktop Right Config Panel */}
        <aside className="hidden lg:block w-80 shrink-0">
          <ConfigPanel
            widget={selectedWidget}
            drafts={state.drafts}
            allowedDataSources={state.allowedDataSources}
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
              drafts={state.drafts}
              allowedDataSources={state.allowedDataSources}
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
        role={state.role}
        eventCount={state.eventCount}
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
