import { create } from 'zustand';
import {
  compareHlc,
  createHlc,
  createInitialState,
  receiveHlc,
  reduce,
  replayEvents,
  restoreFromSnapshot,
  tickHlc,
  type AppEvent,
  type DashboardState,
  type DeviceInfo,
  type DeviceType,
  type EventType,
  type HLC,
  type Snapshot,
  type SyncStatus,
} from '@statesync/shared';
import {
  clearAllLocalData,
  getAllLocalEvents,
  getLatestSnapshotLocal,
  getMeta,
  getOutboxEvents,
  removeOutboxEvents,
  saveEventLocal,
  saveSnapshotLocal,
  setMeta,
} from '../lib/db.js';

export interface ToastItem {
  id: string;
  message: string;
  kind: 'info' | 'success' | 'warning' | 'error';
}

interface DashboardStore {
  initialized: boolean;
  state: DashboardState;
  events: AppEvent[];
  outboxCount: number;
  hlc: HLC;
  deviceId: string;
  deviceName: string;
  deviceType: DeviceType;
  userId: string;
  sessionId: string;
  syncStatus: SyncStatus;
  lastSyncedAt: number | null;
  simulatedOffline: boolean;
  simulatedLatencyMs: number;
  dropPublishNetwork: boolean;
  devices: DeviceInfo[];
  toasts: ToastItem[];
  timeTravelIndex: number | null;
  readOnlyReason: string | null;

  init: () => Promise<void>;
  dispatch: (type: EventType, payload: Record<string, unknown>, baseHlc?: HLC) => Promise<AppEvent>;
  applyRemoteEvents: (remoteEvents: AppEvent[]) => Promise<void>;
  markAcked: (ids: string[]) => Promise<void>;
  setSyncStatus: (status: SyncStatus) => void;
  setDevices: (devices: DeviceInfo[]) => void;
  setSimulatedOffline: (offline: boolean) => void;
  setSimulatedLatency: (ms: number) => void;
  setDropPublishNetwork: (drop: boolean) => void;
  setDeviceIdentity: (deviceId: string, deviceName: string, deviceType: DeviceType) => Promise<void>;
  addToast: (message: string, kind?: ToastItem['kind']) => void;
  dismissToast: (id: string) => void;
  setTimeTravelIndex: (idx: number | null) => void;
  restoreToTimeTravel: () => Promise<void>;
  resetAll: () => Promise<void>;
}

function getQueryParam(key: string): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(key);
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useDashboardStore = create<DashboardStore>((set, get) => ({
  initialized: false,
  state: createInitialState(),
  events: [],
  outboxCount: 0,
  hlc: createHlc('laptop-a'),
  deviceId: 'laptop-a',
  deviceName: 'Laptop A',
  deviceType: 'laptop',
  userId: 'user-demo',
  sessionId: 'sales-dashboard-session',
  syncStatus: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline-local' : 'online-synced',
  lastSyncedAt: null,
  simulatedOffline: false,
  simulatedLatencyMs: 0,
  dropPublishNetwork: false,
  devices: [],
  toasts: [],
  timeTravelIndex: null,
  readOnlyReason: null,

  init: async () => {
    if (get().initialized) return;

    const qDeviceId = getQueryParam('deviceId');
    const qDeviceName = getQueryParam('deviceName');
    const qDeviceType = getQueryParam('deviceType') as DeviceType | null;

    const savedDeviceId = qDeviceId || (await getMeta<string>('deviceId')) || `laptop-${makeId().slice(0, 4)}`;
    const savedDeviceName = qDeviceName || (await getMeta<string>('deviceName')) || 'Laptop A';
    const savedDeviceType = qDeviceType || (await getMeta<DeviceType>('deviceType')) || 'laptop';

    await setMeta('deviceId', savedDeviceId);
    await setMeta('deviceName', savedDeviceName);
    await setMeta('deviceType', savedDeviceType);

    const [snapshot, allEvents, outbox] = await Promise.all([
      getLatestSnapshotLocal(),
      getAllLocalEvents(),
      getOutboxEvents(),
    ]);

    const eventsAfter = snapshot
      ? allEvents.filter((e) => compareHlc(e.hlc, snapshot.hlc) > 0)
      : allEvents;

    const restoredState = restoreFromSnapshot(snapshot, eventsAfter);
    let currentHlc = createHlc(savedDeviceId);
    if (restoredState.lastHlc) {
      currentHlc = receiveHlc(currentHlc, restoredState.lastHlc);
    }

    set({
      initialized: true,
      deviceId: savedDeviceId,
      deviceName: savedDeviceName,
      deviceType: savedDeviceType,
      hlc: currentHlc,
      events: allEvents,
      outboxCount: outbox.length,
      state: restoredState,
    });

    if (allEvents.length > 0) {
      get().addToast(`Restored ${allEvents.length} events from local storage`, 'info');
    }
  },

  dispatch: async (type, payload, baseHlc) => {
    const { hlc, deviceId, userId, sessionId, state, events } = get();
    const nextHlc = tickHlc(hlc);
    const event: AppEvent = {
      id: `ev-${makeId()}`,
      sessionId,
      deviceId,
      userId,
      type,
      payload,
      hlc: nextHlc,
      baseHlc,
      ts: Date.now(),
    };

    const nextState = reduce(state, event);
    const nextEvents = [...events, event];

    set((s) => ({
      hlc: nextHlc,
      state: nextState,
      events: nextEvents,
      outboxCount: s.outboxCount + 1,
    }));

    await saveEventLocal(event, true);

    if (nextEvents.length % 50 === 0) {
      const snap: Snapshot = {
        id: `snap-${nextEvents.length}`,
        sessionId,
        hlc: nextHlc,
        eventCount: nextEvents.length,
        state: nextState,
        ts: Date.now(),
      };
      await saveSnapshotLocal(snap);
    }

    return event;
  },

  applyRemoteEvents: async (remoteEvents) => {
    if (remoteEvents.length === 0) return;
    const { events, hlc } = get();
    const existingIds = new Set(events.map((e) => e.id));
    const fresh = remoteEvents.filter((e) => !existingIds.has(e.id));
    if (fresh.length === 0) return;

    let nextHlc = hlc;
    for (const ev of fresh) {
      nextHlc = receiveHlc(nextHlc, ev.hlc);
      await saveEventLocal(ev, false);
    }

    const mergedEvents = [...events, ...fresh].sort((a, b) => compareHlc(a.hlc, b.hlc));
    const nextState = replayEvents(createInitialState(), mergedEvents);

    set({
      hlc: nextHlc,
      events: mergedEvents,
      state: nextState,
    });
  },

  markAcked: async (ids) => {
    if (ids.length === 0) return;
    await removeOutboxEvents(ids);
    const remaining = await getOutboxEvents();
    set({
      outboxCount: remaining.length,
      lastSyncedAt: Date.now(),
      syncStatus: remaining.length === 0 ? 'online-synced' : 'online-syncing',
    });
  },

  setSyncStatus: (syncStatus) => set({ syncStatus }),
  setDevices: (devices) => set({ devices }),
  setSimulatedOffline: (simulatedOffline) =>
    set({
      simulatedOffline,
      syncStatus: simulatedOffline ? 'offline-local' : 'reconnecting',
    }),
  setSimulatedLatency: (simulatedLatencyMs) => set({ simulatedLatencyMs }),
  setDropPublishNetwork: (dropPublishNetwork) => set({ dropPublishNetwork }),

  setDeviceIdentity: async (deviceId, deviceName, deviceType) => {
    await setMeta('deviceId', deviceId);
    await setMeta('deviceName', deviceName);
    await setMeta('deviceType', deviceType);
    set((s) => ({
      deviceId,
      deviceName,
      deviceType,
      hlc: { ...s.hlc, deviceId },
    }));
    get().addToast(`Switched identity to ${deviceName} (${deviceType})`, 'info');
  },

  addToast: (message, kind = 'info') => {
    const id = makeId();
    set((s) => ({ toasts: [...s.toasts.slice(-4), { id, message, kind }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3500);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setTimeTravelIndex: (timeTravelIndex) => set({ timeTravelIndex }),

  restoreToTimeTravel: async () => {
    const { timeTravelIndex, events } = get();
    if (timeTravelIndex === null) return;
    const sliced = events.slice(0, timeTravelIndex + 1);
    const restored = replayEvents(createInitialState(), sliced);
    set({
      state: restored,
      timeTravelIndex: null,
    });
    get().addToast(`Time-traveled to event #${timeTravelIndex + 1}`, 'success');
  },

  resetAll: async () => {
    await clearAllLocalData();
    set({
      state: createInitialState(),
      events: [],
      outboxCount: 0,
      timeTravelIndex: null,
      readOnlyReason: null,
    });
    get().addToast('Local state reset', 'warning');
  },
}));
