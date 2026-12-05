import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AppEvent, Snapshot } from '@statesync/shared';

interface StateSyncDB extends DBSchema {
  events: {
    key: string;
    value: AppEvent;
    indexes: { 'by-ts': number };
  };
  outbox: {
    key: string;
    value: AppEvent;
    indexes: { 'by-ts': number };
  };
  snapshots: {
    key: string;
    value: Snapshot;
  };
  meta: {
    key: string;
    value: { key: string; value: unknown };
  };
}

let dbPromise: Promise<IDBPDatabase<StateSyncDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<StateSyncDB>> {
  if (!dbPromise) {
    dbPromise = openDB<StateSyncDB>('statesync-db', 1, {
      upgrade(db) {
        const eventStore = db.createObjectStore('events', { keyPath: 'id' });
        eventStore.createIndex('by-ts', 'ts');

        const outboxStore = db.createObjectStore('outbox', { keyPath: 'id' });
        outboxStore.createIndex('by-ts', 'ts');

        db.createObjectStore('snapshots', { keyPath: 'id' });
        db.createObjectStore('meta', { keyPath: 'key' });
      },
    });
  }
  return dbPromise;
}

export async function saveEventLocal(event: AppEvent, enqueueOutbox = true): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(enqueueOutbox ? ['events', 'outbox'] : ['events'], 'readwrite');
  await tx.objectStore('events').put(event);
  if (enqueueOutbox) {
    await tx.objectStore('outbox').put(event);
  }
  await tx.done;
}

export async function getAllLocalEvents(): Promise<AppEvent[]> {
  const db = await getDB();
  return db.getAllFromIndex('events', 'by-ts');
}

export async function getOutboxEvents(): Promise<AppEvent[]> {
  const db = await getDB();
  return db.getAllFromIndex('outbox', 'by-ts');
}

export async function removeOutboxEvents(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDB();
  const tx = db.transaction('outbox', 'readwrite');
  for (const id of ids) {
    await tx.store.delete(id);
  }
  await tx.done;
}

export async function saveSnapshotLocal(snapshot: Snapshot): Promise<void> {
  const db = await getDB();
  await db.put('snapshots', snapshot);
}

export async function getLatestSnapshotLocal(): Promise<Snapshot | null> {
  const db = await getDB();
  const all = await db.getAll('snapshots');
  if (all.length === 0) return null;
  all.sort((a, b) => b.eventCount - a.eventCount);
  return all[0];
}

export async function getMeta<T>(key: string): Promise<T | null> {
  const db = await getDB();
  const row = await db.get('meta', key);
  return row ? (row.value as T) : null;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await getDB();
  await db.put('meta', { key, value });
}

export async function clearAllLocalData(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['events', 'outbox', 'snapshots'], 'readwrite');
  await tx.objectStore('events').clear();
  await tx.objectStore('outbox').clear();
  await tx.objectStore('snapshots').clear();
  await tx.done;
}
