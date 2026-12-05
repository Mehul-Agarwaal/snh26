import { compareHlc } from './hlc.js';
import type {
  AppEvent,
  ConflictItem,
  DashboardState,
  DataSourceId,
  PublishStepId,
  PublishStepState,
  Role,
  Snapshot,
  TempCalculation,
  Widget,
  WidgetConfig,
  WidgetType,
  WorkflowStage,
} from './types.js';

export const DEFAULT_PUBLISH_STEPS: Omit<PublishStepState, 'idempotencyKey'>[] = [
  { id: 'validate', label: 'Validate Dashboard', status: 'pending' },
  { id: 'snapshot', label: 'Create Snapshot', status: 'pending' },
  { id: 'upload', label: 'Upload Assets', status: 'pending' },
  { id: 'link', label: 'Generate Public Link', status: 'pending' },
  { id: 'finalize', label: 'Finalize Publish', status: 'pending' },
];

export function createInitialState(
  dashboardId = 'sales-dashboard',
  title = 'Sales Dashboard'
): DashboardState {
  return {
    dashboardId,
    title,
    widgets: {},
    widgetOrder: [],
    stage: 'design',
    ui: {
      selectedWidgetId: null,
      scrollX: 0,
      scrollY: 0,
      zoom: 1,
      openPanels: ['config'],
      activeTab: 'canvas',
    },
    drafts: {},
    calc: null,
    publish: {
      inProgress: false,
      publishId: null,
      steps: DEFAULT_PUBLISH_STEPS.map((s) => ({ ...s, idempotencyKey: '' })),
      publicUrl: null,
    },
    role: 'editor',
    allowedDataSources: ['sales', 'users', 'errors'],
    conflicts: [],
    lastHlc: null,
    lastActiveDeviceId: null,
    eventCount: 0,
  };
}

function makeDefaultConfig(event: AppEvent, title: string, dataSource: DataSourceId): WidgetConfig {
  return {
    title: { value: title, hlc: event.hlc, deviceId: event.deviceId },
    dataSource: { value: dataSource, hlc: event.hlc, deviceId: event.deviceId },
    metric: { value: 'revenue', hlc: event.hlc, deviceId: event.deviceId },
    color: { value: '#6366f1', hlc: event.hlc, deviceId: event.deviceId },
    timeRange: { value: '30d', hlc: event.hlc, deviceId: event.deviceId },
  };
}

export function reduce(state: DashboardState, event: AppEvent): DashboardState {
  const nextBase: DashboardState = {
    ...state,
    lastHlc:
      state.lastHlc === null || compareHlc(event.hlc, state.lastHlc) > 0
        ? event.hlc
        : state.lastHlc,
    lastActiveDeviceId: event.deviceId,
    eventCount: state.eventCount + 1,
  };

  const p = event.payload;

  switch (event.type) {
    case 'WIDGET_ADD': {
      const id = String(p.id);
      if (state.widgets[id]) return nextBase;
      const type = (p.type as WidgetType) || 'line-chart';
      const title = typeof p.title === 'string' ? p.title : 'New Widget';
      const dataSource = (p.dataSource as DataSourceId) || 'sales';
      const widget: Widget = {
        id,
        type,
        x: typeof p.x === 'number' ? p.x : 0,
        y: typeof p.y === 'number' ? p.y : state.widgetOrder.length * 2,
        w: typeof p.w === 'number' ? p.w : 6,
        h: typeof p.h === 'number' ? p.h : 4,
        layoutHlc: event.hlc,
        config: makeDefaultConfig(event, title, dataSource),
      };
      return {
        ...nextBase,
        widgets: { ...state.widgets, [id]: widget },
        widgetOrder: [...state.widgetOrder, id],
        ui: { ...state.ui, selectedWidgetId: id },
      };
    }

    case 'WIDGET_MOVE': {
      const id = String(p.id);
      const existing = state.widgets[id];
      if (!existing) return nextBase;
      if (compareHlc(event.hlc, existing.layoutHlc) < 0) return nextBase;
      return {
        ...nextBase,
        widgets: {
          ...state.widgets,
          [id]: {
            ...existing,
            x: typeof p.x === 'number' ? p.x : existing.x,
            y: typeof p.y === 'number' ? p.y : existing.y,
            layoutHlc: event.hlc,
          },
        },
      };
    }

    case 'WIDGET_RESIZE': {
      const id = String(p.id);
      const existing = state.widgets[id];
      if (!existing) return nextBase;
      if (compareHlc(event.hlc, existing.layoutHlc) < 0) return nextBase;
      return {
        ...nextBase,
        widgets: {
          ...state.widgets,
          [id]: {
            ...existing,
            w: typeof p.w === 'number' ? p.w : existing.w,
            h: typeof p.h === 'number' ? p.h : existing.h,
            layoutHlc: event.hlc,
          },
        },
      };
    }

    case 'WIDGET_CONFIG_SET': {
      const id = String(p.id);
      const field = p.field as keyof WidgetConfig;
      const value = p.value;
      const existing = state.widgets[id];
      if (!existing || !field || !(field in existing.config)) return nextBase;

      const currentReg = existing.config[field];
      const baseHlc = event.baseHlc;

      // Delete vs edit conflict: if widget was marked deleted, revive & flag
      if (existing.deleted) {
        const revived: Widget = {
          ...existing,
          deleted: false,
          deleteConflict: {
            deletedBy: existing.config.title.deviceId,
            deletedAtHlc: existing.layoutHlc,
            editedBy: event.deviceId,
            editedAtHlc: event.hlc,
          },
        };
        const conflict: ConflictItem = {
          id: `conflict-${event.id}`,
          widgetId: id,
          field: 'delete',
          localValue: 'Deleted',
          localHlc: existing.layoutHlc,
          localDeviceId: existing.config.title.deviceId,
          remoteValue: `Edited ${field}: ${String(value)}`,
          remoteHlc: event.hlc,
          remoteDeviceId: event.deviceId,
          detectedAt: event.ts,
        };
        return {
          ...nextBase,
          widgets: { ...state.widgets, [id]: revived },
          conflicts: [...state.conflicts, conflict],
        };
      }

      // True conflict detection: baseHlc < currentReg.hlc AND values differ AND devices differ
      if (
        baseHlc &&
        compareHlc(baseHlc, currentReg.hlc) < 0 &&
        String(currentReg.value) !== String(value) &&
        currentReg.deviceId !== event.deviceId
      ) {
        const conflict: ConflictItem = {
          id: `conflict-${event.id}`,
          widgetId: id,
          field,
          localValue: String(currentReg.value),
          localHlc: currentReg.hlc,
          localDeviceId: currentReg.deviceId,
          remoteValue: String(value),
          remoteHlc: event.hlc,
          remoteDeviceId: event.deviceId,
          detectedAt: event.ts,
        };
        return {
          ...nextBase,
          conflicts: [...state.conflicts, conflict],
        };
      }

      // Otherwise apply if newer HLC (or same/no conflict)
      if (compareHlc(event.hlc, currentReg.hlc) >= 0) {
        const updatedConfig = {
          ...existing.config,
          [field]: {
            value,
            hlc: event.hlc,
            deviceId: event.deviceId,
          },
        } as WidgetConfig;

        // Clear draft for this field if it matches
        const widgetDrafts = { ...(state.drafts[id] || {}) };
        delete widgetDrafts[field];
        const nextDrafts = { ...state.drafts, [id]: widgetDrafts };
        if (Object.keys(widgetDrafts).length === 0) {
          delete nextDrafts[id];
        }

        return {
          ...nextBase,
          widgets: {
            ...state.widgets,
            [id]: { ...existing, config: updatedConfig },
          },
          drafts: nextDrafts,
        };
      }
      return nextBase;
    }

    case 'WIDGET_DELETE': {
      const id = String(p.id);
      const existing = state.widgets[id];
      if (!existing) return nextBase;
      return {
        ...nextBase,
        widgets: {
          ...state.widgets,
          [id]: { ...existing, deleted: true, layoutHlc: event.hlc },
        },
        ui:
          state.ui.selectedWidgetId === id
            ? { ...state.ui, selectedWidgetId: null }
            : state.ui,
      };
    }

    case 'SELECTION_CHANGE': {
      const selectedWidgetId =
        typeof p.selectedWidgetId === 'string' ? p.selectedWidgetId : null;
      return {
        ...nextBase,
        ui: { ...state.ui, selectedWidgetId },
      };
    }

    case 'STAGE_CHANGE': {
      const stage = (p.stage as WorkflowStage) || state.stage;
      return {
        ...nextBase,
        stage,
      };
    }

    case 'DRAFT_UPDATE': {
      const widgetId = String(p.widgetId);
      const field = String(p.field);
      const value = String(p.value ?? '');
      const baseHlc = event.baseHlc ?? event.hlc;

      if (value === '' && p.clear === true) {
        const widgetDrafts = { ...(state.drafts[widgetId] || {}) };
        delete widgetDrafts[field];
        const nextDrafts = { ...state.drafts, [widgetId]: widgetDrafts };
        if (Object.keys(widgetDrafts).length === 0) {
          delete nextDrafts[widgetId];
        }
        return { ...nextBase, drafts: nextDrafts };
      }

      return {
        ...nextBase,
        drafts: {
          ...state.drafts,
          [widgetId]: {
            ...(state.drafts[widgetId] || {}),
            [field]: {
              value,
              baseHlc,
              updatedAt: event.ts,
            },
          },
        },
      };
    }

    case 'UI_POSITION_UPDATE': {
      return {
        ...nextBase,
        ui: {
          ...state.ui,
          scrollX: typeof p.scrollX === 'number' ? p.scrollX : state.ui.scrollX,
          scrollY: typeof p.scrollY === 'number' ? p.scrollY : state.ui.scrollY,
          zoom: typeof p.zoom === 'number' ? p.zoom : state.ui.zoom,
          openPanels: Array.isArray(p.openPanels)
            ? (p.openPanels as string[])
            : state.ui.openPanels,
          activeTab: typeof p.activeTab === 'string' ? p.activeTab : state.ui.activeTab,
        },
      };
    }

    case 'CALC_UPDATE': {
      const calc = (p.calc as TempCalculation | null) ?? null;
      return {
        ...nextBase,
        calc,
      };
    }

    case 'PUBLISH_STEP_STARTED': {
      const publishId = String(p.publishId);
      const stepId = p.stepId as PublishStepId;
      const idempotencyKey = String(p.idempotencyKey || `${publishId}:${stepId}`);

      const baseSteps =
        state.publish.publishId === publishId
          ? state.publish.steps
          : DEFAULT_PUBLISH_STEPS.map((s) => ({
              ...s,
              idempotencyKey: `${publishId}:${s.id}`,
            }));

      return {
        ...nextBase,
        publish: {
          ...state.publish,
          inProgress: true,
          publishId,
          steps: baseSteps.map((s) =>
            s.id === stepId ? { ...s, status: 'running', idempotencyKey, error: undefined } : s
          ),
        },
      };
    }

    case 'PUBLISH_STEP_DONE': {
      const publishId = String(p.publishId);
      const stepId = p.stepId as PublishStepId;
      const result = typeof p.result === 'string' ? p.result : undefined;
      const publicUrl =
        typeof p.publicUrl === 'string' ? p.publicUrl : state.publish.publicUrl;

      const updatedSteps = state.publish.steps.map((s) =>
        s.id === stepId ? { ...s, status: 'done' as const, result } : s
      );
      const allDone = updatedSteps.every((s) => s.status === 'done');

      return {
        ...nextBase,
        publish: {
          ...state.publish,
          publishId,
          inProgress: !allDone,
          steps: updatedSteps,
          publicUrl,
        },
      };
    }

    case 'PUBLISH_FAILED': {
      const stepId = p.stepId as PublishStepId;
      const error = typeof p.error === 'string' ? p.error : 'Network interrupted';
      return {
        ...nextBase,
        publish: {
          ...state.publish,
          inProgress: false,
          steps: state.publish.steps.map((s) =>
            s.id === stepId ? { ...s, status: 'failed', error } : s
          ),
        },
      };
    }

    case 'PERMISSION_CHANGED': {
      const role = (p.role as Role) || state.role;
      const allowedDataSources = Array.isArray(p.allowedDataSources)
        ? (p.allowedDataSources as DataSourceId[])
        : role === 'viewer'
          ? (['sales'] as DataSourceId[])
          : (['sales', 'users', 'errors'] as DataSourceId[]);
      return {
        ...nextBase,
        role,
        allowedDataSources,
      };
    }

    case 'CONFLICT_RESOLVED': {
      const conflictId = String(p.conflictId);
      const resolvedValue = p.resolvedValue;
      const conflict = state.conflicts.find((c) => c.id === conflictId);
      const remaining = state.conflicts.filter((c) => c.id !== conflictId);

      if (!conflict) {
        return { ...nextBase, conflicts: remaining };
      }

      const existing = state.widgets[conflict.widgetId];
      if (!existing) {
        return { ...nextBase, conflicts: remaining };
      }

      if (conflict.field === 'delete') {
        const keep = resolvedValue !== 'delete';
        return {
          ...nextBase,
          widgets: {
            ...state.widgets,
            [conflict.widgetId]: {
              ...existing,
              deleted: !keep,
              deleteConflict: undefined,
            },
          },
          conflicts: remaining,
        };
      }

      const updatedConfig = {
        ...existing.config,
        [conflict.field]: {
          value: resolvedValue,
          hlc: event.hlc,
          deviceId: event.deviceId,
        },
      } as WidgetConfig;

      return {
        ...nextBase,
        widgets: {
          ...state.widgets,
          [conflict.widgetId]: {
            ...existing,
            config: updatedConfig,
          },
        },
        conflicts: remaining,
      };
    }

    default:
      return nextBase;
  }
}

export function replayEvents(
  initialState: DashboardState,
  events: AppEvent[]
): DashboardState {
  const seen = new Set<string>();
  const unique: AppEvent[] = [];
  for (const ev of events) {
    if (!seen.has(ev.id)) {
      seen.add(ev.id);
      unique.push(ev);
    }
  }
  unique.sort((a, b) => compareHlc(a.hlc, b.hlc));
  return unique.reduce(reduce, initialState);
}

export function restoreFromSnapshot(
  snapshot: Snapshot | null,
  eventsAfter: AppEvent[],
  dashboardId = 'sales-dashboard'
): DashboardState {
  const base = snapshot ? snapshot.state : createInitialState(dashboardId);
  return replayEvents(base, eventsAfter);
}
