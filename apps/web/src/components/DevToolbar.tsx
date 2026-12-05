import { useState } from 'react';
import type { DeviceType, Role } from '@statesync/shared';
import {
  Bug,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  RotateCcw,
  Shield,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useDashboardStore } from '../store/useDashboardStore.js';
import { syncClient } from '../lib/syncClient.js';

export function DevToolbar() {
  const store = useDashboardStore();
  const [open, setOpen] = useState(false);

  const toggleOffline = () => {
    const next = !store.simulatedOffline;
    store.setSimulatedOffline(next);
    if (next) {
      syncClient.disconnect();
      store.addToast('Simulated Offline enabled', 'warning');
    } else {
      syncClient.connect();
      store.addToast('Back online — flushing outbox', 'success');
    }
  };

  const handleRoleChange = (role: Role) => {
    void store.dispatch('PERMISSION_CHANGED', {
      role,
      allowedDataSources: role === 'viewer' ? ['sales'] : ['sales', 'users', 'errors'],
    });
    store.addToast(`Role changed to ${role}`, 'info');
  };

  const handleReset = async () => {
    try {
      await fetch('/api/reset', { method: 'POST' });
    } catch {
      // ignore if offline
    }
    await store.resetAll();
  };

  const handleDeviceSwitch = (id: string, name: string, type: DeviceType) => {
    void store.setDeviceIdentity(id, name, type).then(() => {
      syncClient.disconnect();
      syncClient.connect();
    });
  };

  return (
    <div className="bg-slate-900 border-b border-slate-800 text-xs">
      <div className="px-3 py-1.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-1.5 text-slate-300 hover:text-white font-medium"
        >
          <Bug className="w-3.5 h-3.5 text-indigo-400" />
          <span>Dev & Demo Controls</span>
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleOffline}
            className={`px-2 py-0.5 rounded flex items-center gap-1 font-medium ${
              store.simulatedOffline
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {store.simulatedOffline ? (
              <>
                <WifiOff className="w-3 h-3" /> Go Online
              </>
            ) : (
              <>
                <Wifi className="w-3 h-3" /> Go Offline
              </>
            )}
          </button>

          <a
            href="/demo"
            className="px-2 py-0.5 rounded bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-600/30"
          >
            Multi-Device /demo
          </a>
          <a
            href="/debug"
            className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
          >
            /debug
          </a>
        </div>
      </div>

      {open && (
        <div className="px-3 pb-3 pt-1 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Device & Role */}
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Identity & Permissions
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleDeviceSwitch('laptop-a', 'Laptop A', 'laptop')}
                className={`px-2 py-1 rounded border ${
                  store.deviceId === 'laptop-a'
                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                Laptop A
              </button>
              <button
                type="button"
                onClick={() => handleDeviceSwitch('tablet-b', 'Tablet B', 'tablet')}
                className={`px-2 py-1 rounded border ${
                  store.deviceId === 'tablet-b'
                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                Tablet B
              </button>
              <button
                type="button"
                onClick={() => handleDeviceSwitch('phone-c', 'Phone C', 'phone')}
                className={`px-2 py-1 rounded border ${
                  store.deviceId === 'phone-c'
                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                Phone C
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-slate-400" />
              {(['viewer', 'editor', 'admin'] as Role[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleRoleChange(r)}
                  className={`px-2 py-0.5 rounded capitalize ${
                    store.state.role === r
                      ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                      : 'bg-slate-950 text-slate-400 border border-slate-800'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Fault Injection */}
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Network & Faults
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => store.setDropPublishNetwork(!store.dropPublishNetwork)}
                className={`px-2 py-1 rounded border flex items-center gap-1 ${
                  store.dropPublishNetwork
                    ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <Zap className="w-3 h-3" />
                Drop Publish Network: {store.dropPublishNetwork ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300 hover:border-slate-700 flex items-center gap-1"
              >
                <Flame className="w-3 h-3 text-orange-400" /> Simulate Crash (Reload)
              </button>
              <button
                type="button"
                onClick={() => void handleReset()}
                className="px-2 py-1 rounded bg-rose-950/50 border border-rose-800/50 text-rose-300 hover:bg-rose-900/50 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset Demo
              </button>
            </div>
          </div>

          {/* Time Travel */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" /> Time Travel ({store.events.length} events)
              </span>
              {store.timeTravelIndex !== null && (
                <button
                  type="button"
                  onClick={() => void store.restoreToTimeTravel()}
                  className="text-indigo-400 hover:underline normal-case"
                >
                  Restore to #{store.timeTravelIndex + 1}
                </button>
              )}
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0, store.events.length - 1)}
              value={store.timeTravelIndex ?? Math.max(0, store.events.length - 1)}
              disabled={store.events.length === 0}
              onChange={(e) => store.setTimeTravelIndex(Number(e.target.value))}
              className="w-full accent-indigo-500"
            />
          </div>
        </div>
      )}
    </div>
  );
}
