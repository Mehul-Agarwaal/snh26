import type { WorkflowStage } from '@statesync/shared';
import { Check, Database, Eye, LayoutGrid, Rocket, Sliders } from 'lucide-react';

const STAGES: { id: WorkflowStage; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'design', label: 'Design', icon: LayoutGrid },
  { id: 'connect', label: 'Connect Data', icon: Database },
  { id: 'configure', label: 'Configure', icon: Sliders },
  { id: 'review', label: 'Review', icon: Eye },
  { id: 'publish', label: 'Publish', icon: Rocket },
];

interface Props {
  currentStage: WorkflowStage;
  onSelectStage: (stage: WorkflowStage) => void;
  disabled?: boolean;
}

export function WorkflowStepper({ currentStage, onSelectStage, disabled }: Props) {
  const currentIdx = STAGES.findIndex((s) => s.id === currentStage);

  return (
    <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto py-2 px-3 bg-slate-900/80 border-b border-slate-800">
      {STAGES.map((stage, idx) => {
        const Icon = stage.icon;
        const isActive = stage.id === currentStage;
        const isDone = idx < currentIdx;

        return (
          <div key={stage.id} className="flex items-center">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSelectStage(stage.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                  : isDone
                    ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-slate-800/70 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isDone ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
              <span>{stage.label}</span>
            </button>
            {idx < STAGES.length - 1 && (
              <div className="w-3 sm:w-5 h-px bg-slate-700 mx-1 hidden sm:block" />
            )}
          </div>
        );
      })}
    </div>
  );
}
