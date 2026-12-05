import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { WebSocketServer, WebSocket } from 'ws';
import {
  createInitialState,
  type AppEvent,
  type DeviceType,
  type HLC,
  type Role,
  type WorkflowStage,
} from '@statesync/shared';
import {
  clearServerDb,
  getEventsAfter,
  getOrInsertPublishStep,
  insertEvents,
  listDevices,
  upsertDevice,
} from './db.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, dashboardId: createInitialState().dashboardId });
});

app.get('/api/events', (req, res) => {
  const sessionId = String(req.query.sessionId || 'sales-dashboard-session');
  res.json({ events: getEventsAfter(sessionId, null) });
});

app.get('/api/datasets/:source', (req, res) => {
  const source = req.params.source;
  const role = (req.query.role as Role) || 'editor';
  if (role === 'viewer' && source !== 'sales') {
    res.status(403).json({ error: `Role '${role}' does not have access to '${source}'` });
    return;
  }
  res.json({ ok: true, source, role });
});

app.post('/api/publish/step', (req, res) => {
  const { publishId, stepId, idempotencyKey } = req.body as {
    publishId: string;
    stepId: string;
    idempotencyKey: string;
  };
  if (!publishId || !stepId || !idempotencyKey) {
    res.status(400).json({ error: 'Missing publishId, stepId, or idempotencyKey' });
    return;
  }

  const { result, cached } = getOrInsertPublishStep(idempotencyKey, publishId, stepId, () => {
    if (stepId === 'link') {
      return `https://statesync.demo/p/${publishId}`;
    }
    return `Step ${stepId} completed at ${new Date().toISOString()}`;
  });

  res.json({
    ok: true,
    stepId,
    cached,
    result,
    publicUrl: stepId === 'link' ? result : undefined,
  });
});

app.post('/api/reset', (_req, res) => {
  clearServerDb();
  broadcastAll({ type: 'RESET' });
  res.json({ ok: true });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface ClientMeta {
  ws: WebSocket;
  deviceId: string;
  userId: string;
  sessionId: string;
}

const clients = new Map<WebSocket, ClientMeta>();

function getOnlineDeviceIds(): Set<string> {
  const ids = new Set<string>();
  for (const c of clients.values()) {
    if (c.ws.readyState === WebSocket.OPEN) {
      ids.add(c.deviceId);
    }
  }
  return ids;
}

function broadcastAll(msg: unknown, excludeWs?: WebSocket): void {
  const raw = JSON.stringify(msg);
  for (const c of clients.values()) {
    if (c.ws !== excludeWs && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(raw);
    }
  }
}

function broadcastDevices(): void {
  const list = listDevices(getOnlineDeviceIds());
  broadcastAll({ type: 'DEVICES', list });
}

wss.on('connection', (ws) => {
  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString()) as {
        type: string;
        deviceId?: string;
        deviceName?: string;
        deviceType?: DeviceType;
        userId?: string;
        sessionId?: string;
        lastSeenHlc?: HLC | null;
        batch?: AppEvent[];
        activity?: string;
        currentStage?: WorkflowStage;
      };

      if (msg.type === 'HELLO' && msg.deviceId) {
        const sessionId = msg.sessionId || 'sales-dashboard-session';
        const userId = msg.userId || 'user-demo';
        clients.set(ws, { ws, deviceId: msg.deviceId, userId, sessionId });

        upsertDevice({
          deviceId: msg.deviceId,
          deviceName: msg.deviceName || msg.deviceId,
          deviceType: msg.deviceType || 'laptop',
          userId,
          lastSeenTs: Date.now(),
          lastHlc: msg.lastSeenHlc ?? null,
          currentStage: msg.currentStage || 'design',
          activity: 'Connected',
        });

        const missed = getEventsAfter(sessionId, msg.lastSeenHlc ?? null);
        if (missed.length > 0) {
          ws.send(JSON.stringify({ type: 'EVENTS', batch: missed }));
        }
        broadcastDevices();
        return;
      }

      if (msg.type === 'EVENTS' && Array.isArray(msg.batch)) {
        const meta = clients.get(ws);
        const inserted = insertEvents(msg.batch);
        const ackIds = msg.batch.map((e) => e.id);
        ws.send(JSON.stringify({ type: 'ACK', ids: ackIds }));

        if (inserted.length > 0) {
          broadcastAll({ type: 'EVENTS', batch: inserted }, ws);
        }
        if (meta) {
          const lastEv = msg.batch[msg.batch.length - 1];
          upsertDevice({
            deviceId: meta.deviceId,
            deviceName: msg.deviceName || meta.deviceId,
            deviceType: msg.deviceType || 'laptop',
            userId: meta.userId,
            lastSeenTs: Date.now(),
            lastHlc: lastEv ? lastEv.hlc : null,
            currentStage: msg.currentStage || 'design',
            activity: `Synced ${msg.batch.length} event(s)`,
          });
          broadcastDevices();
        }
        return;
      }

      if (msg.type === 'PRESENCE') {
        const meta = clients.get(ws);
        if (meta) {
          upsertDevice({
            deviceId: meta.deviceId,
            deviceName: msg.deviceName || meta.deviceId,
            deviceType: msg.deviceType || 'laptop',
            userId: meta.userId,
            lastSeenTs: Date.now(),
            lastHlc: null,
            currentStage: msg.currentStage || 'design',
            activity: msg.activity || 'Active',
          });
          broadcastDevices();
        }
      }
    } catch (err) {
      console.error('[ws] message error:', err);
    }
  });

  ws.on('close', () => {
    clients.delete(ws);
    broadcastDevices();
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`[server] StateSync server listening on http://localhost:${PORT}`);
});
