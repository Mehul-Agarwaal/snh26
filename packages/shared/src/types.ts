import type { HLC } from './hlc.js';

export type WorkflowStage = 'design' | 'connect' | 'configure' | 'review' | 'publish';
export type WidgetType = 'line-chart' | 'kpi-card' | 'data-table';
export type DataSourceId = 'sales' | 'users' | 'errors';
export type Role = 'viewer' | 'editor' | 'admin';
export type DeviceType = 'laptop' | 'tablet' | 'phone';
export type SyncStatus = 'online-synced' | 'online-syncing' | 'offline-local' | 'reconnecting';

export interface FieldRegister<T> {
  value: T;
  hlc: HLC;
  deviceId: string;
}

export interface WidgetConfig {
  title: FieldRegister<string>;
  dataSource: FieldRegister<DataSourceId>;
  metric: FieldRegister<string>;
  color: FieldRegister<string>;
  timeRange: FieldRegister<'7d' | '30d' | '90d'>;
}

export interface Widget {
  id: string;
  type: WidgetType;
  x: number;
  y: number;
  w: number;
  h: number;
  layoutHlc: HLC;
  config: WidgetConfig;
  deleted?: boolean;
  deleteConflict?: {
    deletedBy: string;
    deletedAtHlc: HLC;
    editedBy: string;
    editedAtHlc: HLC;
  };
}

export interface DraftEntry {
  value: string;
  baseHlc: HLC;
  updatedAt: number;
}

export type DraftMap = Record<string, Record<string, DraftEntry>>;

export interface ConflictItem {
  id: string;
  widgetId: string;
  field: keyof WidgetConfig | 'delete';
  localValue: string;
  localHlc: HLC;
  localDeviceId: string;
  remoteValue: string;
  remoteHlc: HLC;
  remoteDeviceId: string;
  detectedAt: number;
}

export type PublishStepId = 'validate' | 'snapshot' | 'upload' | 'link' | 'finalize';

export interface PublishStepState {
  id: PublishStepId;
  label: string;
  status: 'pending' | 'running' | 'done' | 'failed';
  idempotencyKey: string;
  result?: string;
  error?: string;
}

export interface PublishState {
  inProgress: boolean;
  publishId: string | null;
  steps: PublishStepState[];
  publicUrl: string | null;
}

export interface UIPosition {
  selectedWidgetId: string | null;
  scrollX: number;
  scrollY: number;
  zoom: number;
  openPanels: string[];
  activeTab: string;
}

export interface TempCalculation {
  selectedIds: string[];
  metric: string;
  sum: number;
  avg: number;
  count: number;
}

export interface DashboardState {
  dashboardId: string;
  title: string;
  widgets: Record<string, Widget>;
  widgetOrder: string[];
  stage: WorkflowStage;
  ui: UIPosition;
  drafts: DraftMap;
  calc: TempCalculation | null;
  publish: PublishState;
  role: Role;
  allowedDataSources: DataSourceId[];
  conflicts: ConflictItem[];
  lastHlc: HLC | null;
  lastActiveDeviceId: string | null;
  eventCount: number;
}

export type EventType =
  | 'WIDGET_ADD'
  | 'WIDGET_MOVE'
  | 'WIDGET_RESIZE'
  | 'WIDGET_CONFIG_SET'
  | 'WIDGET_DELETE'
  | 'SELECTION_CHANGE'
  | 'STAGE_CHANGE'
  | 'DRAFT_UPDATE'
  | 'UI_POSITION_UPDATE'
  | 'CALC_UPDATE'
  | 'PUBLISH_STEP_STARTED'
  | 'PUBLISH_STEP_DONE'
  | 'PUBLISH_FAILED'
  | 'PERMISSION_CHANGED'
  | 'CONFLICT_RESOLVED';

export interface AppEvent {
  id: string;
  sessionId: string;
  deviceId: string;
  userId: string;
  type: EventType;
  payload: Record<string, unknown>;
  hlc: HLC;
  baseHlc?: HLC;
  ts: number;
}

export interface Snapshot {
  id: string;
  sessionId: string;
  hlc: HLC;
  eventCount: number;
  state: DashboardState;
  ts: number;
}

export interface DeviceInfo {
  deviceId: string;
  deviceName: string;
  deviceType: DeviceType;
  userId: string;
  online: boolean;
  lastSeenTs: number;
  lastHlc: HLC | null;
  currentStage: WorkflowStage;
  activity: string;
}
