import { DndContext, type DragEndEvent } from '@dnd-kit/core';
import type { DashboardState, Widget, WidgetType } from '@statesync/shared';
import { BarChart3, Calculator, Hash, Plus, Table2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { WidgetCard } from './WidgetCard.js';

interface Props {
  state: DashboardState;
  readOnly?: boolean;
  onAddWidget: (type: WidgetType) => void;
  onSelectWidget: (id: string | null) => void;
  onDeleteWidget: (id: string) => void;
  onMoveWidget: (id: string, x: number, y: number) => void;
  onResizeWidget: (id: string, w: number, h: number) => void;
  onScrollChange: (scrollY: number) => void;
}

export function DashboardCanvas({
  state,
  readOnly,
  onAddWidget,
  onSelectWidget,
  onDeleteWidget,
  onMoveWidget,
  onResizeWidget,
  onScrollChange,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const restoredScroll = useRef(false);

  useEffect(() => {
    if (scrollRef.current && !restoredScroll.current && state.ui.scrollY > 0) {
      scrollRef.current.scrollTop = state.ui.scrollY;
      restoredScroll.current = true;
    }
  }, [state.ui.scrollY]);

  const visibleWidgets: Widget[] = state.widgetOrder
    .map((id) => state.widgets[id])
    .filter((w): w is Widget => Boolean(w && !w.deleted));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, delta } = event;
    if (!delta.x && !delta.y) return;
    const w = state.widgets[String(active.id)];
    if (!w) return;
    onMoveWidget(w.id, w.x + Math.round(delta.x / 40), w.y + Math.round(delta.y / 40));
  };

  return (
    <div
      ref={scrollRef}
      onScroll={(e) => onScrollChange((e.target as HTMLDivElement).scrollTop)}
      onClick={() => onSelectWidget(null)}
      className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-950"
    >
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-lg font-bold text-slate-100">{state.title}</h1>
          <p className="text-xs text-slate-400">
            Stage: <span className="text-indigo-400 font-medium capitalize">{state.stage}</span> ·{' '}
            {visibleWidgets.length} widget{visibleWidgets.length === 1 ? '' : 's'}
          </p>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddWidget('line-chart');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-indigo-400" />
              <BarChart3 className="w-3.5 h-3.5" />
              Line Chart
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddWidget('kpi-card');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <Hash className="w-3.5 h-3.5" />
              KPI Card
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddWidget('data-table');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              <Table2 className="w-3.5 h-3.5" />
              Data Table
            </button>
          </div>
        )}
      </div>

      {/* Temp Calculation Widget: Selection Summary */}
      {state.calc && (
        <div className="mb-5 p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-indigo-200">
            <Calculator className="w-4 h-4 text-indigo-400" />
            <span className="font-semibold">Selection Summary</span>
            <span className="text-indigo-300/70">
              ({state.calc.selectedIds.length} selected · {state.calc.metric})
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <div>
              <span className="text-slate-400">Sum: </span>
              <span className="font-mono font-semibold text-emerald-300">
                {state.calc.sum.toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Avg: </span>
              <span className="font-mono font-semibold text-sky-300">
                {state.calc.avg.toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Points: </span>
              <span className="font-mono font-semibold text-slate-200">{state.calc.count}</span>
            </div>
          </div>
        </div>
      )}

      {/* Grid */}
      {visibleWidgets.length === 0 ? (
        <div className="border-2 border-dashed border-slate-800 rounded-2xl p-12 text-center">
          <p className="text-slate-400 text-sm mb-3">
            Your dashboard canvas is empty. Add a widget above to get started.
          </p>
        </div>
      ) : (
        <DndContext onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-12 gap-4">
            {visibleWidgets.map((w) => (
              <WidgetCard
                key={w.id}
                widget={w}
                isSelected={state.ui.selectedWidgetId === w.id}
                hasDraft={Boolean(state.drafts[w.id] && Object.keys(state.drafts[w.id]).length > 0)}
                readOnly={readOnly}
                onSelect={() => onSelectWidget(w.id)}
                onDelete={() => onDeleteWidget(w.id)}
                onResize={() => onResizeWidget(w.id, w.w >= 8 ? 4 : 8, w.h)}
              />
            ))}
          </div>
        </DndContext>
      )}
    </div>
  );
}
