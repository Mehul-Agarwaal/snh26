import { useState } from 'react';
import type { DashboardState, DeviceInfo } from '@statesync/shared';
import { ArrowRight, CheckCircle2, Eye, RotateCcw, Sparkles } from 'lucide-react';

interface Props {
  state: DashboardState;
  eventCount: number;
  devices: DeviceInfo[];
  onResume: () => void;
  onStartFresh: () => void;
}

export function ResumeCard({ state, eventCount, devices, onResume, onStartFresh }: Props) {
  const [animating, setAnimating] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);

  const lastDevice = devices.find((d) => d.deviceId === state.lastActiveDeviceId);
  const deviceLabel = lastDevice?.deviceName || state.lastActiveDeviceId || 'another device';
  const selectedWidget = state.ui.selectedWidgetId
    ? state.widgets[state.ui.selectedWidgetId]
    : null;
  const draftCount = Object.values(state.drafts).reduce(
    (acc, fields) => acc + Object.keys(fields).length,
    0
  );

  const steps = [
    `Replaying ${eventCount} events...`,
    `Restoring stage (${state.stage}) & selection...`,
    `Restoring ${draftCount} unsaved draft(s) & calculations...`,
    'Done!',
  ];

  const handleResumeClick = () => {
    setAnimating(true);
    setStepIdx(0);
    setTimeout(() => setStepIdx(1), 350);
    setTimeout(() => setStepIdx(2), 700);
    setTimeout(() => setStepIdx(3), 1050);
    setTimeout(() => {
      onResume();
    }, 1350);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-indigo-500/40 shadow-2xl shadow-indigo-500/10 p-6">
        <div className="flex items-center gap-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-2">
          <Sparkles className="w-4 h-4" />
          Cross-Device Session Recovery
        </div>

        <h2 className="text-lg font-bold text-slate-100 mb-2">Resume your exact working state?</h2>

        <p className="text-sm text-slate-300 leading-relaxed mb-4">
          You were editing <strong className="text-white">{state.title}</strong>, at the{' '}
          <strong className="text-indigo-300 capitalize">{state.stage}</strong> step
          {selectedWidget ? (
            <>
              , with <strong className="text-white">{selectedWidget.config.title.value}</strong>{' '}
              selected
            </>
          ) : null}
          {draftCount > 0 ? (
            <>
              {' '}
              and <strong className="text-amber-300">{draftCount} unsaved change(s)</strong>
            </>
          ) : null}{' '}
          on <strong className="text-emerald-300">{deviceLabel}</strong>.
        </p>

        {state.publish.steps.some((s) => s.status === 'done') &&
          !state.publish.steps.every((s) => s.status === 'done') && (
            <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
              In-flight Publish detected:{' '}
              <strong>
                {state.publish.steps.filter((s) => s.status === 'done').length}/
                {state.publish.steps.length}
              </strong>{' '}
              steps complete. You can continue right where it left off.
            </div>
          )}

        {animating ? (
          <div className="space-y-2 py-3 px-4 rounded-xl bg-slate-950 border border-slate-800 mb-4">
            {steps.slice(0, stepIdx + 1).map((label, i) => (
              <div key={label} className="flex items-center gap-2 text-xs text-slate-200">
                <CheckCircle2
                  className={`w-4 h-4 ${
                    i === stepIdx && stepIdx < 3
                      ? 'text-indigo-400 animate-pulse'
                      : 'text-emerald-400'
                  }`}
                />
                <span>{label}</span>
              </div>
            ))}
          </div>
        ) : (
          previewOpen && (
            <div className="mb-4 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400 space-y-1">
              <div>Widgets: {state.widgetOrder.length}</div>
              <div>Role: {state.role}</div>
              <div>Scroll Y: {state.ui.scrollY}px</div>
              {state.calc && <div>Temp Calc Sum: {state.calc.sum.toLocaleString()}</div>}
            </div>
          )
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={animating}
            onClick={() => setPreviewOpen((v) => !v)}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5"
          >
            <Eye className="w-3.5 h-3.5" />
            {previewOpen ? 'Hide Preview' : 'Preview Changes'}
          </button>
          <button
            type="button"
            disabled={animating}
            onClick={onStartFresh}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Start Fresh
          </button>
          <button
            type="button"
            disabled={animating}
            onClick={handleResumeClick}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5 shadow-lg shadow-indigo-500/25"
          >
            Resume Here
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
