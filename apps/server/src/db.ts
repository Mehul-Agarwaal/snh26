import Database from 'better-sqlite3';
import path from 'node:path';
import {
  serializeHlc,
  type AppEvent,
  type DeviceInfo,
  type DeviceType,
  type HLC,
  type WorkflowStage,
} from '@statesync/shared';

const DB_PATH = path.resolve(process.cwd(), 'statesync.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    device_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL,
    payload TEXT NOT NULL,
    hlc_str TEXT NOT NULL,
    hlc_json TEXT NOT NULL,
    base_hlc_json TEXT,
    ts INTEGER NOT NULL,
    seq INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_events_session_hlc ON events(session_id, hlc_str);

  CREATE TABLE IF NOT EXISTS devices (
    device_id TEXT PRIMARY KEY,
    device_name TEXT NOT NULL,
    device_type TEXT NOT NULL,
    user_id TEXT NOT NULL,
    last_seen_ts INTEGER NOT NULL,
    last_hlc_json TEXT,
    current_stage TEXT NOT NULL,
    activity TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS publish_steps (
    idempotency_key TEXT PRIMARY KEY,
    publish_id TEXT NOT NULL,
    step_id TEXT NOT NULL,
    result TEXT NOT NULL,
    ts INTEGER NOT NULL
  );
`);

const insertEventStmt = db.prepare(`
  INSERT OR IGNORE INTO events (
    id, session_id, device_id, user_id, type, payload, hlc_str, hlc_json, base_hlc_json, ts
  ) VALUES (
    @id, @session_id, @device_id, @user_id, @type, @payload, @hlc_str, @hlc_json, @base_hlc_json, @ts
  )
`);

export function insertEvents(events: AppEvent[]): AppEvent[] {
  const inserted: AppEvent[] = [];
  const tx = db.transaction((batch: AppEvent[]) => {
    for (const ev of batch) {
      const res = insertEventStmt.run({
        id: ev.id,
        session_id: ev.sessionId,
        device_id: ev.deviceId,
        user_id: ev.userId,
        type: ev.type,
        payload: JSON.stringify(ev.payload),
        hlc_str: serializeHlc(ev.hlc),
        hlc_json: JSON.stringify(ev.hlc),
        base_hlc_json: ev.baseHlc ? JSON.stringify(ev.baseHlc) : null,
        ts: ev.ts,
      });
      if (res.changes > 0) {
        inserted.push(ev);
      }
    }
  });
  tx(events);
  return inserted;
}

export function getEventsAfter(sessionId: string, lastSeenHlc: HLC | null): AppEvent[] {
  const rows = lastSeenHlc
    ? (db
        .prepare(
          'SELECT * FROM events WHERE session_id = ? AND hlc_str > ? ORDER BY hlc_str ASC'
        )
        .all(sessionId, serializeHlc(lastSeenHlc)) as Array<Record<string, unknown>>)
    : (db
        .prepare('SELECT * FROM events WHERE session_id = ? ORDER BY hlc_str ASC')
        .all(sessionId) as Array<Record<string, unknown>>);

  return rows.map((r) => ({
    id: String(r.id),
    sessionId: String(r.session_id),
    deviceId: String(r.device_id),
    userId: String(r.user_id),
    type: String(r.type) as AppEvent['type'],
    payload: JSON.parse(String(r.payload)) as Record<string, unknown>,
    hlc: JSON.parse(String(r.hlc_json)) as HLC,
    baseHlc: r.base_hlc_json ? (JSON.parse(String(r.base_hlc_json)) as HLC) : undefined,
    ts: Number(r.ts),
  }));
}

export function upsertDevice(info: Omit<DeviceInfo, 'online'>): void {
  db.prepare(`
    INSERT INTO devices (
      device_id, device_name, device_type, user_id, last_seen_ts, last_hlc_json, current_stage, activity
    ) VALUES (
      @device_id, @device_name, @device_type, @user_id, @last_seen_ts, @last_hlc_json, @current_stage, @activity
    )
    ON CONFLICT(device_id) DO UPDATE SET
      device_name = excluded.device_name,
      device_type = excluded.device_type,
      last_seen_ts = excluded.last_seen_ts,
      last_hlc_json = COALESCE(excluded.last_hlc_json, devices.last_hlc_json),
      current_stage = excluded.current_stage,
      activity = excluded.activity
  `).run({
    device_id: info.deviceId,
    device_name: info.deviceName,
    device_type: info.deviceType,
    user_id: info.userId,
    last_seen_ts: info.lastSeenTs,
    last_hlc_json: info.lastHlc ? JSON.stringify(info.lastHlc) : null,
    current_stage: info.currentStage,
    activity: info.activity,
  });
}

export function listDevices(onlineIds: Set<string>): DeviceInfo[] {
  const rows = db.prepare('SELECT * FROM devices ORDER BY last_seen_ts DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map((r) => ({
    deviceId: String(r.device_id),
    deviceName: String(r.device_name),
    deviceType: String(r.device_type) as DeviceType,
    userId: String(r.user_id),
    online: onlineIds.has(String(r.device_id)),
    lastSeenTs: Number(r.last_seen_ts),
    lastHlc: r.last_hlc_json ? (JSON.parse(String(r.last_hlc_json)) as HLC) : null,
    currentStage: String(r.current_stage) as WorkflowStage,
    activity: String(r.activity),
  }));
}

export function getOrInsertPublishStep(
  idempotencyKey: string,
  publishId: string,
  stepId: string,
  computeResult: () => string
): { result: string; cached: boolean } {
  const existing = db
    .prepare('SELECT result FROM publish_steps WHERE idempotency_key = ?')
    .get(idempotencyKey) as { result: string } | undefined;
  if (existing) {
    return { result: existing.result, cached: true };
  }
  const result = computeResult();
  db.prepare(
    'INSERT INTO publish_steps (idempotency_key, publish_id, step_id, result, ts) VALUES (?, ?, ?, ?, ?)'
  ).run(idempotencyKey, publishId, stepId, result, Date.now());
  return { result, cached: false };
}

export function clearServerDb(): void {
  db.exec('DELETE FROM events; DELETE FROM devices; DELETE FROM publish_steps;');
}
