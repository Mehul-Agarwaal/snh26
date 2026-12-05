import { useEffect, useState } from 'react';
import { serializeHlc, type AppEvent } from '@statesync/shared';
import { getAllLocalEvents, getOutboxEvents } from '../lib/db.js';
import { useDashboardStore } from '../store/useDashboardStore.js';

export function DebugPage() {
  const store = useDashboardStore();
  const [localEvents, setLocalEvents] = useState<AppEvent[]>([]);
  const [outbox, setOutbox] = useState<AppEvent[]>([]);

  useEffect(() => {
    void store.init().then(async () => {
      setLocalEvents(await getAllLocalEvents());
      setOutbox(await getOutboxEvents());
    });
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-indigo-400">StateSync /debug Inspector</h1>
          <p className="text-xs text-slate-400">
            Device: {store.deviceName} ({store.deviceId}) · Sync: {store.syncStatus} · HLC:{' '}
            <span className="font-mono">{serializeHlc(store.hlc)}</span>
          </p>
        </div>
        <a
          href="/"
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
        >
          Back to App
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h2 className="text-sm font-semibold mb-3">
            Outbox Queue ({outbox.length} pending)
          </h2>
          <pre className="text-[11px] font-mono text-amber-300 overflow-auto max-h-96">
            {JSON.stringify(outbox, null, 2)}
          </pre>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h2 className="text-sm font-semibold mb-3">
            Local Event Log ({localEvents.length} events)
          </h2>
          <div className="space-y-2 max-h-96 overflow-auto">
            {localEvents
              .slice()
              .reverse()
              .map((ev) => (
                <div
                  key={ev.id}
                  className="p-2 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono"
                >
                  <div className="flex justify-between text-indigo-300">
                    <span>{ev.type}</span>
                    <span>{ev.deviceId}</span>
                  </div>
                  <div className="text-slate-500">HLC: {serializeHlc(ev.hlc)}</div>
                  <div className="text-slate-300 truncate">{JSON.stringify(ev.payload)}</div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
