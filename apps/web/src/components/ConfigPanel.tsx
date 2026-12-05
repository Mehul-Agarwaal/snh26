import type { DataSourceId, DraftMap, HLC, Widget, WidgetConfig } from '@statesync/shared';
import { Check, RotateCcw, Sliders, X } from 'lucide-react';
import { METRICS_BY_SOURCE } from '../lib/datasets.js';

interface Props {
  widget: Widget | null;
  drafts: DraftMap;
  allowedDataSources: DataSourceId[];
  readOnly?: boolean;
  onDraftChange: (widgetId: string, field: keyof WidgetConfig, value: string, baseHlc: HLC) => void;
  onApply: (widgetId: string, field: keyof WidgetConfig, value: string, baseHlc: HLC) => void;
  onDiscardDraft: (widgetId: string, field: keyof WidgetConfig) => void;
  onClose?: () => void;
}

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#f43f5e'];

export function ConfigPanel({
  widget,
  drafts,
  allowedDataSources,
  readOnly,
  onDraftChange,
  onApply,
  onDiscardDraft,
  onClose,
}: Props) {
  if (!widget) {
    return (
      <div className="p-4 text-center text-slate-500 text-sm flex flex-col items-center justify-center h-full">
        <Sliders className="w-8 h-8 mb-2 opacity-40" />
        <p>Select a widget on the canvas to configure its properties.</p>
      </div>
    );
  }

  const widgetDrafts = drafts[widget.id] || {};
  const getVal = <K extends keyof WidgetConfig>(field: K): string => {
    const d = widgetDrafts[field];
    return d ? d.value : String(widget.config[field].value);
  };

  const isDirty = (field: keyof WidgetConfig) => Boolean(widgetDrafts[field]);
  const currentSource = getVal('dataSource') as DataSourceId;
  const availableMetrics = METRICS_BY_SOURCE[currentSource] || METRICS_BY_SOURCE.sales;

  const applyAll = () => {
    const fields: (keyof WidgetConfig)[] = ['title', 'dataSource', 'metric', 'color', 'timeRange'];
    for (const f of fields) {
      if (widgetDrafts[f]) {
        onApply(widget.id, f, widgetDrafts[f].value, widgetDrafts[f].baseHlc);
      }
    }
  };

  const dirtyCount = Object.keys(widgetDrafts).length;

  return (
    <div className="flex flex-col h-full bg-slate-900 border-l border-slate-800">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-slate-100">Widget Config</h2>
          {dirtyCount > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-medium rounded-full bg-amber-500/20 text-amber-300">
              {dirtyCount} unsaved
            </span>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Title */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-medium text-slate-400">Title</label>
            {isDirty('title') && !readOnly && (
              <button
                type="button"
                onClick={() => onDiscardDraft(widget.id, 'title')}
                className="text-[11px] text-amber-400 hover:underline flex items-center gap-0.5"
              >
                <RotateCcw className="w-3 h-3" /> Discard
              </button>
            )}
          </div>
          <input
            type="text"
            disabled={readOnly}
            value={getVal('title')}
            onChange={(e) =>
              onDraftChange(widget.id, 'title', e.target.value, widget.config.title.hlc)
            }
            className={`w-full px-3 py-1.5 rounded-lg bg-slate-950 border text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              isDirty('title') ? 'border-amber-500/60' : 'border-slate-800'
            } disabled:opacity-60`}
          />
        </div>

        {/* Data Source */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">Data Source</label>
          <select
            disabled={readOnly}
            value={currentSource}
            onChange={(e) =>
              onDraftChange(widget.id, 'dataSource', e.target.value, widget.config.dataSource.hlc)
            }
            className={`w-full px-3 py-1.5 rounded-lg bg-slate-950 border text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              isDirty('dataSource') ? 'border-amber-500/60' : 'border-slate-800'
            } disabled:opacity-60`}
          >
            {(['sales', 'users', 'errors'] as DataSourceId[]).map((ds) => (
              <option key={ds} value={ds} disabled={!allowedDataSources.includes(ds)}>
                {ds.toUpperCase()} {!allowedDataSources.includes(ds) ? '(No Access)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Metric */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">Metric</label>
          <select
            disabled={readOnly}
            value={getVal('metric')}
            onChange={(e) =>
              onDraftChange(widget.id, 'metric', e.target.value, widget.config.metric.hlc)
            }
            className={`w-full px-3 py-1.5 rounded-lg bg-slate-950 border text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              isDirty('metric') ? 'border-amber-500/60' : 'border-slate-800'
            } disabled:opacity-60`}
          >
            {availableMetrics.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {/* Time Range */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">Time Range</label>
          <div className="grid grid-cols-3 gap-1.5">
            {(['7d', '30d', '90d'] as const).map((tr) => (
              <button
                key={tr}
                type="button"
                disabled={readOnly}
                onClick={() =>
                  onDraftChange(widget.id, 'timeRange', tr, widget.config.timeRange.hlc)
                }
                className={`py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  getVal('timeRange') === tr
                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                {tr}
              </button>
            ))}
          </div>
        </div>

        {/* Color */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">Accent Color</label>
          <div className="flex items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                disabled={readOnly}
                onClick={() => onDraftChange(widget.id, 'color', c, widget.config.color.hlc)}
                className={`w-6 h-6 rounded-full border-2 transition-transform ${
                  getVal('color') === c ? 'border-white scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
      </div>

      {!readOnly && (
        <div className="p-4 border-t border-slate-800 bg-slate-900/95">
          <button
            type="button"
            disabled={dirtyCount === 0}
            onClick={applyAll}
            className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-medium flex items-center justify-center gap-1.5 transition-colors"
          >
            <Check className="w-4 h-4" />
            Apply {dirtyCount > 0 ? `(${dirtyCount} changes)` : 'Changes'}
          </button>
        </div>
      )}
    </div>
  );
}
