import { describe, it, expect } from 'vitest';
import {
  compareHlc,
  createHlc,
  createInitialState,
  parseHlc,
  receiveHlc,
  reduce,
  replayEvents,
  restoreFromSnapshot,
  serializeHlc,
  tickHlc,
  type AppEvent,
  type Snapshot,
} from './index.js';

function makeEvent(
  id: string,
  deviceId: string,
  type: AppEvent['type'],
  payload: Record<string, unknown>,
  hlc: AppEvent['hlc'],
  baseHlc?: AppEvent['hlc']
): AppEvent {
  return {
    id,
    sessionId: 'sess-1',
    deviceId,
    userId: 'user-1',
    type,
    payload,
    hlc,
    baseHlc,
    ts: hlc.wallTime,
  };
}

describe('HLC', () => {
  it('ticks monotonically and handles receiveHlc', () => {
    const a0 = createHlc('dev-a', 1000);
    const a1 = tickHlc(a0, 1000);
    expect(a1.counter).toBe(1);
    expect(compareHlc(a0, a1)).toBe(-1);

    const b0 = createHlc('dev-b', 1050);
    const a2 = receiveHlc(a1, b0, 1020);
    expect(a2.wallTime).toBe(1050);
    expect(a2.counter).toBe(1);
    expect(compareHlc(b0, a2)).toBe(-1);
  });

  it('serializes and parses HLCs preserving order', () => {
    const h1 = { wallTime: 1700000000000, counter: 2, deviceId: 'dev-a' };
    const h2 = { wallTime: 1700000000000, counter: 10, deviceId: 'dev-a' };
    const s1 = serializeHlc(h1);
    const s2 = serializeHlc(h2);
    expect(s1 < s2).toBe(true);
    expect(parseHlc(s1)).toEqual(h1);
  });
});

describe('Reducer determinism & conflicts', () => {
  it('replays shuffled events deterministically', () => {
    const h1 = createHlc('dev-a', 1000);
    const h2 = tickHlc(h1, 1001);
    const h3 = tickHlc(h2, 1002);

    const events: AppEvent[] = [
      makeEvent('e1', 'dev-a', 'WIDGET_ADD', { id: 'w1', type: 'line-chart', title: 'Revenue' }, h1),
      makeEvent('e2', 'dev-a', 'STAGE_CHANGE', { stage: 'configure' }, h2),
      makeEvent('e3', 'dev-a', 'DRAFT_UPDATE', { widgetId: 'w1', field: 'title', value: 'Rev Draft' }, h3, h1),
    ];

    const s1 = replayEvents(createInitialState(), events);
    const s2 = replayEvents(createInitialState(), [events[2], events[0], events[1]]);
    expect(s1).toEqual(s2);
    expect(s1.stage).toBe('configure');
    expect(s1.drafts['w1']?.['title']?.value).toBe('Rev Draft');
  });

  it('detects true conflict on same field and resolves it', () => {
    const h1 = createHlc('dev-a', 1000);
    const h2 = createHlc('dev-a', 1010);
    const h3 = createHlc('dev-b', 1020);

    const events: AppEvent[] = [
      makeEvent('e1', 'dev-a', 'WIDGET_ADD', { id: 'w1', title: 'Initial' }, h1),
      makeEvent('e2', 'dev-a', 'WIDGET_CONFIG_SET', { id: 'w1', field: 'title', value: 'Laptop Title' }, h2, h1),
      makeEvent('e3', 'dev-b', 'WIDGET_CONFIG_SET', { id: 'w1', field: 'title', value: 'Tablet Title' }, h3, h1),
    ];

    const state = replayEvents(createInitialState(), events);
    expect(state.conflicts).toHaveLength(1);
    expect(state.conflicts[0].localValue).toBe('Laptop Title');
    expect(state.conflicts[0].remoteValue).toBe('Tablet Title');

    const h4 = tickHlc(h3, 1030);
    const resolved = reduce(
      state,
      makeEvent('e4', 'dev-b', 'CONFLICT_RESOLVED', {
        conflictId: state.conflicts[0].id,
        resolvedValue: 'Merged Title',
      }, h4)
    );
    expect(resolved.conflicts).toHaveLength(0);
    expect(resolved.widgets['w1'].config.title.value).toBe('Merged Title');
  });

  it('merges different fields silently without conflict', () => {
    const h1 = createHlc('dev-a', 1000);
    const h2 = createHlc('dev-a', 1010);
    const h3 = createHlc('dev-b', 1020);

    const events: AppEvent[] = [
      makeEvent('e1', 'dev-a', 'WIDGET_ADD', { id: 'w1', title: 'Initial' }, h1),
      makeEvent('e2', 'dev-a', 'WIDGET_CONFIG_SET', { id: 'w1', field: 'title', value: 'Sales' }, h2, h1),
      makeEvent('e3', 'dev-b', 'WIDGET_CONFIG_SET', { id: 'w1', field: 'color', value: '#10b981' }, h3, h1),
    ];

    const state = replayEvents(createInitialState(), events);
    expect(state.conflicts).toHaveLength(0);
    expect(state.widgets['w1'].config.title.value).toBe('Sales');
    expect(state.widgets['w1'].config.color.value).toBe('#10b981');
  });

  it('restores from snapshot + tail events identically to full replay', () => {
    const h1 = createHlc('dev-a', 1000);
    const h2 = tickHlc(h1, 1005);
    const h3 = tickHlc(h2, 1010);

    const e1 = makeEvent('e1', 'dev-a', 'WIDGET_ADD', { id: 'w1', title: 'A' }, h1);
    const e2 = makeEvent('e2', 'dev-a', 'WIDGET_MOVE', { id: 'w1', x: 3, y: 4 }, h2);
    const e3 = makeEvent('e3', 'dev-a', 'STAGE_CHANGE', { stage: 'review' }, h3);

    const snapState = replayEvents(createInitialState(), [e1, e2]);
    const snapshot: Snapshot = {
      id: 'snap-1',
      sessionId: 'sess-1',
      hlc: h2,
      eventCount: 2,
      state: snapState,
      ts: 1005,
    };

    const fromSnap = restoreFromSnapshot(snapshot, [e3]);
    const fromScratch = replayEvents(createInitialState(), [e1, e2, e3]);
    expect(fromSnap).toEqual(fromScratch);
  });
});
