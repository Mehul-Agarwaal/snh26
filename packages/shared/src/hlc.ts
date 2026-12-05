export interface HLC {
  wallTime: number;
  counter: number;
  deviceId: string;
}

export function createHlc(deviceId: string, wallTime: number = Date.now()): HLC {
  return { wallTime, counter: 0, deviceId };
}

export function tickHlc(local: HLC, now: number = Date.now()): HLC {
  const wallTime = Math.max(local.wallTime, now);
  const counter = wallTime === local.wallTime ? local.counter + 1 : 0;
  return {
    wallTime,
    counter,
    deviceId: local.deviceId,
  };
}

export function receiveHlc(local: HLC, remote: HLC, now: number = Date.now()): HLC {
  const wallTime = Math.max(local.wallTime, remote.wallTime, now);
  let counter = 0;
  if (wallTime === local.wallTime && wallTime === remote.wallTime) {
    counter = Math.max(local.counter, remote.counter) + 1;
  } else if (wallTime === local.wallTime) {
    counter = local.counter + 1;
  } else if (wallTime === remote.wallTime) {
    counter = remote.counter + 1;
  }
  return {
    wallTime,
    counter,
    deviceId: local.deviceId,
  };
}

export function compareHlc(a: HLC, b: HLC): number {
  if (a.wallTime !== b.wallTime) {
    return a.wallTime < b.wallTime ? -1 : 1;
  }
  if (a.counter !== b.counter) {
    return a.counter < b.counter ? -1 : 1;
  }
  if (a.deviceId !== b.deviceId) {
    return a.deviceId < b.deviceId ? -1 : 1;
  }
  return 0;
}

export function serializeHlc(hlc: HLC): string {
  const wt = String(hlc.wallTime).padStart(15, '0');
  const cnt = String(hlc.counter).padStart(6, '0');
  return `${wt}:${cnt}:${hlc.deviceId}`;
}

export function parseHlc(str: string): HLC {
  const parts = str.split(':');
  if (parts.length < 3) {
    throw new Error(`Invalid HLC string: ${str}`);
  }
  const wallTime = Number(parts[0]);
  const counter = Number(parts[1]);
  const deviceId = parts.slice(2).join(':');
  return { wallTime, counter, deviceId };
}
