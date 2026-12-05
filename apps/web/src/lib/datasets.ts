import type { DataSourceId, TempCalculation, Widget } from '@statesync/shared';

export interface DataPoint {
  label: string;
  revenue: number;
  orders: number;
  activeUsers: number;
  signups: number;
  errorCount: number;
  latencyMs: number;
}

export const MOCK_DATASETS: Record<DataSourceId, DataPoint[]> = {
  sales: [
    { label: 'Mon', revenue: 4200, orders: 48, activeUsers: 310, signups: 22, errorCount: 3, latencyMs: 120 },
    { label: 'Tue', revenue: 5100, orders: 61, activeUsers: 345, signups: 29, errorCount: 2, latencyMs: 115 },
    { label: 'Wed', revenue: 4800, orders: 55, activeUsers: 330, signups: 24, errorCount: 5, latencyMs: 132 },
    { label: 'Thu', revenue: 6300, orders: 74, activeUsers: 410, signups: 38, errorCount: 1, latencyMs: 108 },
    { label: 'Fri', revenue: 7400, orders: 89, activeUsers: 460, signups: 44, errorCount: 4, latencyMs: 125 },
    { label: 'Sat', revenue: 6900, orders: 81, activeUsers: 390, signups: 31, errorCount: 2, latencyMs: 112 },
    { label: 'Sun', revenue: 8100, orders: 95, activeUsers: 480, signups: 49, errorCount: 1, latencyMs: 104 },
  ],
  users: [
    { label: 'Mon', revenue: 1200, orders: 15, activeUsers: 820, signups: 64, errorCount: 2, latencyMs: 95 },
    { label: 'Tue', revenue: 1450, orders: 18, activeUsers: 910, signups: 72, errorCount: 3, latencyMs: 98 },
    { label: 'Wed', revenue: 1600, orders: 21, activeUsers: 980, signups: 85, errorCount: 1, latencyMs: 92 },
    { label: 'Thu', revenue: 1900, orders: 24, activeUsers: 1120, signups: 91, errorCount: 4, latencyMs: 105 },
    { label: 'Fri', revenue: 2100, orders: 28, activeUsers: 1240, signups: 108, errorCount: 2, latencyMs: 99 },
    { label: 'Sat', revenue: 1750, orders: 22, activeUsers: 1050, signups: 79, errorCount: 1, latencyMs: 91 },
    { label: 'Sun', revenue: 2300, orders: 31, activeUsers: 1350, signups: 115, errorCount: 2, latencyMs: 89 },
  ],
  errors: [
    { label: 'Mon', revenue: 300, orders: 4, activeUsers: 120, signups: 5, errorCount: 18, latencyMs: 240 },
    { label: 'Tue', revenue: 250, orders: 3, activeUsers: 115, signups: 4, errorCount: 12, latencyMs: 210 },
    { label: 'Wed', revenue: 400, orders: 5, activeUsers: 130, signups: 6, errorCount: 27, latencyMs: 310 },
    { label: 'Thu', revenue: 200, orders: 2, activeUsers: 110, signups: 3, errorCount: 9, latencyMs: 185 },
    { label: 'Fri', revenue: 350, orders: 4, activeUsers: 125, signups: 5, errorCount: 14, latencyMs: 220 },
    { label: 'Sat', revenue: 150, orders: 2, activeUsers: 95, signups: 2, errorCount: 6, latencyMs: 160 },
    { label: 'Sun', revenue: 180, orders: 3, activeUsers: 105, signups: 3, errorCount: 8, latencyMs: 175 },
  ],
};

export const METRICS_BY_SOURCE: Record<DataSourceId, { value: string; label: string }[]> = {
  sales: [
    { value: 'revenue', label: 'Revenue ($)' },
    { value: 'orders', label: 'Orders' },
  ],
  users: [
    { value: 'activeUsers', label: 'Active Users' },
    { value: 'signups', label: 'New Signups' },
  ],
  errors: [
    { value: 'errorCount', label: 'Error Count' },
    { value: 'latencyMs', label: 'Latency (ms)' },
  ],
};

export function getMetricValues(source: DataSourceId, metric: string): number[] {
  const rows = MOCK_DATASETS[source] || MOCK_DATASETS.sales;
  return rows.map((r) => {
    const val = (r as unknown as Record<string, unknown>)[metric];
    return typeof val === 'number' ? val : r.revenue;
  });
}

export function computeSelectionCalc(widgets: Widget[]): TempCalculation | null {
  if (widgets.length === 0) return null;
  const firstMetric = widgets[0].config.metric.value;
  let sum = 0;
  let count = 0;
  for (const w of widgets) {
    const vals = getMetricValues(w.config.dataSource.value, w.config.metric.value);
    for (const v of vals) {
      sum += v;
      count += 1;
    }
  }
  return {
    selectedIds: widgets.map((w) => w.id),
    metric: firstMetric,
    sum,
    avg: count > 0 ? Math.round((sum / count) * 100) / 100 : 0,
    count,
  };
}
