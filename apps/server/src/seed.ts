import { createHlc, tickHlc, type AppEvent } from '@statesync/shared';
import { clearServerDb, insertEvents, upsertDevice } from './db.js';

clearServerDb();

const sessionId = 'sales-dashboard-session';
const userId = 'user-demo';
const deviceId = 'laptop-a';

let hlc = createHlc(deviceId, Date.now() - 120_000);

const events: AppEvent[] = [];
const push = (
  id: string,
  type: AppEvent['type'],
  payload: Record<string, unknown>,
  baseHlc?: AppEvent['hlc']
) => {
  hlc = tickHlc(hlc, hlc.wallTime + 1000);
  events.push({
    id,
    sessionId,
    deviceId,
    userId,
    type,
    payload,
    hlc,
    baseHlc,
    ts: hlc.wallTime,
  });
};

push('seed-1', 'WIDGET_ADD', {
  id: 'w-rev',
  type: 'line-chart',
  title: 'Revenue Trend',
  dataSource: 'sales',
});
const revBaseHlc = hlc;

push('seed-2', 'WIDGET_ADD', {
  id: 'w-kpi',
  type: 'kpi-card',
  title: 'Active Users',
  dataSource: 'users',
});
push('seed-3', 'WIDGET_CONFIG_SET', { id: 'w-kpi', field: 'metric', value: 'activeUsers' }, hlc);
push('seed-4', 'STAGE_CHANGE', { stage: 'configure' });
push('seed-5', 'SELECTION_CHANGE', { selectedWidgetId: 'w-rev' });
push(
  'seed-6',
  'DRAFT_UPDATE',
  { widgetId: 'w-rev', field: 'title', value: 'Q4 Revenue (Draft)' },
  revBaseHlc
);

insertEvents(events);
upsertDevice({
  deviceId: 'laptop-a',
  deviceName: 'Laptop A',
  deviceType: 'laptop',
  userId,
  lastSeenTs: Date.now() - 120_000,
  lastHlc: hlc,
  currentStage: 'configure',
  activity: 'Editing Revenue Trend',
});

console.log(`[seed] Inserted ${events.length} demo events for Laptop A.`);
