import type { PublishState, PublishStepId } from '@statesync/shared';
import { CheckCircle2, Circle, ExternalLink, Loader2, Play, Rocket, XCircle } from 'lucide-react';
import { useDashboardStore } from '../store/useDashboardStore.js';

interface Props {
  publish: PublishState;
  readOnly?: boolean;
}

export function PublishPanel({ publish, readOnly }: Props) {
  const store = useDashboardStore();

  const doneCount = publish.steps.filter((s) => s.status === 'done').length;
  const totalCount = publish.steps.length;
  const nextPending = publish.steps.find((s) => s.status !== 'done');
  const isResumable = doneCount > 0 && doneCount < totalCount && !publish.inProgress;

  const runPublish = async () => {
    const publishId = publish.publishId || `pub-${Date.now().toString(36)}`;
    for (const step of publish.steps) {
      if (step.status === 'done') continue;

      const key = step.idempotencyKey || `${publishId}:${step.id}`;
      await store.dispatch('PUBLISH_STEP_STARTED', {
        publishId,
        stepId: step.id as PublishStepId,
        idempotencyKey: key,
      });

      await new Promise((r) => setTimeout(r, 450));

      if (useDashboardStore.getState().dropPublishNetwork) {
        await store.dispatch('PUBLISH_FAILED', {
          publishId,
          stepId: step.id,
          error: 'Network dropped mid-publish!',
        });
        store.addToast(`Publish interrupted at "${step.label}"`, 'error');
        return;
      }

      try {
        const res = await fetch('/api/publish/step', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ publishId, stepId: step.id, idempotencyKey: key }),
        });
        const data = (await res.json()) as { result?: string; publicUrl?: string };
        await store.dispatch('PUBLISH_STEP_DONE', {
          publishId,
          stepId: step.id,
          result: data.result || 'Done',
          publicUrl: data.publicUrl,
        });
      } catch {
        await store.dispatch('PUBLISH_FAILED', {
          publishId,
          stepId: step.id,
          error: 'Offline or server unreachable',
        });
        return;
      }
    }
    store.addToast('Dashboard published successfully!', 'success');
  };

  return (
    <div className="p-4 sm:p-6 max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Rocket className="w-5 h-5 text-indigo-400" />
          <h2 className="text-base font-bold text-slate-100">Publish Dashboard</h2>
        </div>
        <span className="text-xs text-slate-400">
          {doneCount}/{totalCount} steps complete
        </span>
      </div>

      {isResumable && nextPending && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          Publish was <strong>{doneCount}/{totalCount}</strong> complete. Continue from{' '}
          <strong>&ldquo;{nextPending.label}&rdquo;</strong> without restarting.
        </div>
      )}

      <div className="space-y-2">
        {publish.steps.map((step, idx) => (
          <div
            key={step.id}
            className={`p-3 rounded-xl border flex items-center justify-between ${
              step.status === 'done'
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : step.status === 'running'
                  ? 'bg-indigo-500/10 border-indigo-500/40'
                  : step.status === 'failed'
                    ? 'bg-rose-500/10 border-rose-500/40'
                    : 'bg-slate-900 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-3">
              {step.status === 'done' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : step.status === 'running' ? (
                <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
              ) : step.status === 'failed' ? (
                <XCircle className="w-4 h-4 text-rose-400" />
              ) : (
                <Circle className="w-4 h-4 text-slate-600" />
              )}
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  {idx + 1}. {step.label}
                </div>
                {step.error && <div className="text-[11px] text-rose-300">{step.error}</div>}
              </div>
            </div>
            <span className="text-[10px] font-mono text-slate-500 capitalize">{step.status}</span>
          </div>
        ))}
      </div>

      {publish.publicUrl && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-between text-xs">
          <span className="text-emerald-200 font-mono truncate">{publish.publicUrl}</span>
          <ExternalLink className="w-4 h-4 text-emerald-300 shrink-0" />
        </div>
      )}

      {!readOnly && doneCount < totalCount && (
        <button
          type="button"
          disabled={publish.inProgress}
          onClick={() => void runPublish()}
          className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2"
        >
          <Play className="w-4 h-4" />
          {isResumable ? `Resume Publish (Step ${doneCount + 1}/5)` : 'Start Publish'}
        </button>
      )}
    </div>
  );
}
