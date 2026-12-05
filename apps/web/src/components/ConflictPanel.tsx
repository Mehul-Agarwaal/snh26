import type { ConflictItem, DeviceInfo } from '@statesync/shared';
import { AlertTriangle, GitMerge } from 'lucide-react';

interface Props {
  conflicts: ConflictItem[];
  devices: DeviceInfo[];
  currentDeviceId: string;
  onResolve: (conflictId: string, resolvedValue: string) => void;
}

export function ConflictPanel({ conflicts, devices, currentDeviceId, onResolve }: Props) {
  if (conflicts.length === 0) return null;

  const getDeviceName = (id: string) =>
    devices.find((d) => d.deviceId === id)?.deviceName || id;

  return (
    <div className="fixed bottom-12 left-4 right-4 sm:left-auto sm:right-4 sm:w-[440px] z-40 rounded-2xl bg-slate-900 border border-rose-500/50 shadow-2xl p-4 space-y-3">
      <div className="flex items-center gap-2 text-rose-400 text-xs font-semibold uppercase tracking-wider">
        <AlertTriangle className="w-4 h-4" />
        {conflicts.length} Sync Conflict{conflicts.length > 1 ? 's' : ''} Detected
      </div>

      {conflicts.map((c) => {
        const isLocalMine = c.localDeviceId === currentDeviceId;
        const mineVal = isLocalMine ? c.localValue : c.remoteValue;
        const theirsVal = isLocalMine ? c.remoteValue : c.localValue;
        const theirsDevice = getDeviceName(isLocalMine ? c.remoteDeviceId : c.localDeviceId);
        const theirsTime = new Date(
          isLocalMine ? c.remoteHlc.wallTime : c.localHlc.wallTime
        ).toLocaleTimeString();

        return (
          <div key={c.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
            <div className="text-xs text-slate-400">
              Field <span className="text-slate-200 font-mono">{c.field}</span> on widget{' '}
              <span className="text-slate-200 font-mono">{c.widgetId}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/30">
                <div className="text-[10px] text-indigo-300 font-medium mb-1">This device</div>
                <div className="text-slate-100 font-medium break-words">{mineVal}</div>
              </div>
              <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30">
                <div className="text-[10px] text-amber-300 font-medium mb-1">
                  {theirsDevice} ({theirsTime})
                </div>
                <div className="text-slate-100 font-medium break-words">{theirsVal}</div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => onResolve(c.id, mineVal)}
                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-[11px] font-medium text-white"
              >
                Keep mine
              </button>
              <button
                type="button"
                onClick={() => onResolve(c.id, theirsVal)}
                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-[11px] font-medium text-white"
              >
                Keep theirs
              </button>
              {c.field === 'title' && (
                <button
                  type="button"
                  onClick={() => onResolve(c.id, `${mineVal} / ${theirsVal}`)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-medium text-white flex items-center gap-1"
                >
                  <GitMerge className="w-3 h-3" /> Merge
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
