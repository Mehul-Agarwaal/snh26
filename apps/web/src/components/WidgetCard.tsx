import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import type { Widget } from '@statesync/shared';
import { GripVertical, Maximize2, Trash2, AlertTriangle } from 'lucide-react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MOCK_DATASETS } from '../lib/datasets.js';

interface Props {
  widget: Widget;
  isSelected: boolean;
  hasDraft: boolean;
  readOnly?: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onResize: () => void;
}

export function WidgetCard({
  widget,
  isSelected,
  hasDraft,
  readOnly,
  onSelect,
  onDelete,
  onResize,
}: Props) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: widget.id,
    disabled: readOnly,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
  };

  const title = widget.config.title.value;
  const source = widget.config.dataSource.value;
  const metric = widget.config.metric.value;
  const color = widget.config.color.value || '#6366f1';
  const rows = MOCK_DATASETS[source] || MOCK_DATASETS.sales;

  const latestVal = (() => {
    const last = rows[rows.length - 1] as unknown as Record<string, unknown>;
    return typeof last[metric] === 'number' ? (last[metric] as number) : 0;
  })();

  const totalVal = rows.reduce((acc, r) => {
    const v = (r as unknown as Record<string, unknown>)[metric];
    return acc + (typeof v === 'number' ? v : 0);
  }, 0);

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={`group relative rounded-xl border bg-slate-900/90 p-3.5 transition-all cursor-pointer ${
        widget.w >= 8 ? 'col-span-12 lg:col-span-8' : 'col-span-12 md:col-span-6 lg:col-span-4'
      } ${
        isSelected
          ? 'border-indigo-500 ring-2 ring-indigo-500/30 shadow-lg shadow-indigo-500/10'
          : 'border-slate-800 hover:border-slate-700'
      } ${isDragging ? 'opacity-75 z-30 shadow-2xl' : ''}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {!readOnly && (
            <button
              type="button"
              {...listeners}
              {...attributes}
              className="p-1 text-slate-500 hover:text-slate-300 cursor-grab active:cursor-grabbing"
              title="Drag widget"
            >
              <GripVertical className="w-4 h-4" />
            </button>
          )}
          <h3 className="text-sm font-semibold text-slate-100 truncate">{title}</h3>
          {hasDraft && (
            <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Draft
            </span>
          )}
          {widget.deleteConflict && (
            <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-rose-500/20 text-rose-300 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> Conflict
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-1">
            {source}
          </span>
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onResize();
                }}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200"
                title="Toggle width"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                title="Delete widget"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Body */}
      {widget.type === 'line-chart' && (
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows}>
              <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} width={38} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Line
                type="monotone"
                dataKey={metric}
                stroke={color}
                strokeWidth={2.5}
                dot={{ r: 3, fill: color }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {widget.type === 'kpi-card' && (
        <div className="h-44 flex flex-col justify-center px-2">
          <div className="text-xs uppercase tracking-wider text-slate-400 mb-1">
            {metric} (Latest / 7d Total)
          </div>
          <div className="text-3xl font-bold tracking-tight" style={{ color }}>
            {latestVal.toLocaleString()}
          </div>
          <div className="mt-2 text-xs text-slate-400">
            7-day sum: <span className="text-slate-200 font-medium">{totalVal.toLocaleString()}</span>
          </div>
        </div>
      )}

      {widget.type === 'data-table' && (
        <div className="h-44 overflow-auto text-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-1.5 px-2">Day</th>
                <th className="py-1.5 px-2 text-right">{metric}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const v = (r as unknown as Record<string, unknown>)[metric];
                return (
                  <tr key={r.label} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                    <td className="py-1.5 px-2 text-slate-300">{r.label}</td>
                    <td className="py-1.5 px-2 text-right font-mono text-slate-100">
                      {typeof v === 'number' ? v.toLocaleString() : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
