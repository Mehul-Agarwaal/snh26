import type { AppEvent, DeviceInfo } from '@statesync/shared';
import { getOutboxEvents } from './db.js';
import { useDashboardStore } from '../store/useDashboardStore.js';

class SyncClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private backoffMs = 500;
  private flushTimer: number | null = null;
  private started = false;

  start(): void {
    if (this.started) return;
    this.started = true;
    this.connect();

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        void this.flushOutbox();
      }
    });
    window.addEventListener('beforeunload', () => {
      void this.flushOutbox();
    });
  }

  connect(): void {
    const store = useDashboardStore.getState();
    if (store.simulatedOffline || !navigator.onLine) {
      store.setSyncStatus('offline-local');
      return;
    }

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    store.setSyncStatus('reconnecting');

    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.backoffMs = 500;
      const s = useDashboardStore.getState();
      ws.send(
        JSON.stringify({
          type: 'HELLO',
          deviceId: s.deviceId,
          deviceName: s.deviceName,
          deviceType: s.deviceType,
          userId: s.userId,
          sessionId: s.sessionId,
          lastSeenHlc: s.state.lastHlc,
          currentStage: s.state.stage,
        })
      );
      s.setSyncStatus('online-synced');
      void this.flushOutbox();
    };

    ws.onmessage = (ev) => {
      const s = useDashboardStore.getState();
      if (s.simulatedOffline) return;

      const handle = () => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type: string;
            ids?: string[];
            batch?: AppEvent[];
            list?: DeviceInfo[];
          };
          if (msg.type === 'ACK' && Array.isArray(msg.ids)) {
            void s.markAcked(msg.ids);
          } else if (msg.type === 'EVENTS' && Array.isArray(msg.batch)) {
            void s.applyRemoteEvents(msg.batch);
          } else if (msg.type === 'DEVICES' && Array.isArray(msg.list)) {
            s.setDevices(msg.list);
          } else if (msg.type === 'RESET') {
            void s.resetAll();
          }
        } catch (err) {
          console.error('[sync] parse error', err);
        }
      };

      if (s.simulatedLatencyMs > 0) {
        window.setTimeout(handle, s.simulatedLatencyMs);
      } else {
        handle();
      }
    };

    ws.onclose = () => {
      this.ws = null;
      const s = useDashboardStore.getState();
      if (s.simulatedOffline || !navigator.onLine) {
        s.setSyncStatus('offline-local');
        return;
      }
      s.setSyncStatus('reconnecting');
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    useDashboardStore.getState().setSyncStatus('offline-local');
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    const delay = this.backoffMs;
    this.backoffMs = Math.min(this.backoffMs * 2, 5000);
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  scheduleFlush(): void {
    if (this.flushTimer) window.clearTimeout(this.flushTimer);
    this.flushTimer = window.setTimeout(() => {
      void this.flushOutbox();
    }, 150);
  }

  async flushOutbox(): Promise<void> {
    const s = useDashboardStore.getState();
    if (s.simulatedOffline || !navigator.onLine) return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const outbox = await getOutboxEvents();
    if (outbox.length === 0) return;

    s.setSyncStatus('online-syncing');
    const send = () => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(
          JSON.stringify({
            type: 'EVENTS',
            batch: outbox,
            deviceName: s.deviceName,
            deviceType: s.deviceType,
            currentStage: s.state.stage,
          })
        );
      }
    };

    if (s.simulatedLatencyMs > 0) {
      window.setTimeout(send, s.simulatedLatencyMs);
    } else {
      send();
    }
  }
}

export const syncClient = new SyncClient();
