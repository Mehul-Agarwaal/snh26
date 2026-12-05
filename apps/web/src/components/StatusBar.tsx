import type { Role, SyncStatus } from '@statesync/shared';
import { Cloud, CloudOff, Laptop, RefreshCw, Shield } from 'lucide-react';

interface Props {
  syncStatus: SyncStatus;
  deviceName: string;
  outboxCount: number;
  lastSyncedAt: number | null;
  role: Role;
  eventCount: number;
}

export function StatusBar({
  syncStatus,
  deviceName,
  outboxCount,
  lastSyncedAt,
  role,
  eventCount,
}: Props) {
  const statusConfig: Record<
    SyncStatus,
    { label: string; color: string; icon: typeof Cloud }
  > = {
    'online-synced': {
      label: 'Online · Synced',
      color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      icon: Cloud,
    },
    'online-syncing': {
      label: 'Syncing...',
      color: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      icon: RefreshCw,
    },
    'offline-local': {
      label: `Offline · ${outboxCount} pending`,
      color: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      icon: CloudOff,
    },
    reconnecting: {
      label: 'Reconnecting...',
      color: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
      icon: RefreshCw,
    },
  };

  const cfg = statusConfig[syncStatus];
  const Icon = cfg.icon;

  return (
    <footer className="h-8 px-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400 select-none">
      <div className="flex items-center gap-3">
        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border ${cfg.color}`}>
          <Icon className={`w-3 h-3 ${syncStatus === 'online-syncing' ? 'animate-spin' : ''}`} />
          <span>{cfg.label}</span>
        </span>

        <span className="hidden sm:inline-flex items-center gap-1 text-slate-300">
          <Laptop className="w-3 h-3 text-slate-500" />
          {deviceName}
        </span>

        <span className="hidden md:inline text-slate-500">
          Events: <span className="text-slate-300 font-mono">{eventCount}</span>
        </span>
      </div>

      <div className="flex items-center gap-3">
        {lastSyncedAt && (
          <span className="hidden sm:inline text-slate-500">
            Last synced: {new Date(lastSyncedAt).toLocaleTimeString()}
          </span>
        )}
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 capitalize">
          <Shield className="w-3 h-3 text-indigo-400" />
          {role}
        </span>
      </div>
    </footer>
  );
}
