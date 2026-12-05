import type { DeviceInfo } from '@statesync/shared';
import { Laptop, Smartphone, Tablet } from 'lucide-react';

interface Props {
  devices: DeviceInfo[];
  currentDeviceId: string;
}

export function DevicesPanel({ devices, currentDeviceId }: Props) {
  const getIcon = (type: DeviceInfo['deviceType']) => {
    if (type === 'tablet') return Tablet;
    if (type === 'phone') return Smartphone;
    return Laptop;
  };

  return (
    <div className="p-3 space-y-2">
      <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
        User Devices ({devices.length})
      </div>
      {devices.length === 0 ? (
        <div className="text-xs text-slate-500">No devices synced yet.</div>
      ) : (
        <div className="space-y-1.5">
          {devices.map((d) => {
            const Icon = getIcon(d.deviceType);
            const isMe = d.deviceId === currentDeviceId;
            return (
              <div
                key={d.deviceId}
                className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className="w-4 h-4 text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-medium text-slate-200 truncate">
                      {d.deviceName} {isMe && <span className="text-indigo-400">(You)</span>}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      Stage: {d.currentStage} · {d.activity}
                    </div>
                  </div>
                </div>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    d.online ? 'bg-emerald-400' : 'bg-slate-600'
                  }`}
                  title={d.online ? 'Online' : 'Offline'}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
