/**
 * EL GOLEA CLOUD — Phase 8A: Offline Operation Queue (IndexedDB)
 * --------------------------------------------------------------------------
 * Cashier actions performed while offline are stored locally (device DB)
 * and pushed idempotently to /api/sync/push when connectivity returns.
 * Server guarantees exactly-once application via clientOpId receipts.
 */
import { api } from './api';
import type { SyncOperationInput } from '../types';

const DB_NAME = 'elgolea-offline-v1';
const STORE_NAME = 'ops';

export interface QueuedOperation extends SyncOperationInput {
  queuedAt: string;
  attempts: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'clientOpId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineOperation(
  kind: SyncOperationInput['kind'],
  payload: Record<string, unknown>
): Promise<QueuedOperation> {
  const op: QueuedOperation = {
    clientOpId: `op-${Date.now()}-${Math.floor(100000 + Math.random() * 899999)}`,
    kind,
    payload,
    queuedAt: new Date().toISOString(),
    attempts: 0,
  };
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const t = db.transaction(STORE_NAME, 'readwrite');
    t.objectStore(STORE_NAME).put(op);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
  db.close();
  return op;
}

export async function pendingOfflineOperations(): Promise<QueuedOperation[]> {
  try {
    const db = await openDb();
    const all = await new Promise<QueuedOperation[]>((resolve, reject) => {
      const t = db.transaction(STORE_NAME, 'readonly');
      const req = t.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as QueuedOperation[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return all.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
  } catch {
    return [];
  }
}

export async function removeOfflineOperations(clientOpIds: string[]): Promise<void> {
  if (!clientOpIds.length) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const t = db.transaction(STORE_NAME, 'readwrite');
    const store = t.objectStore(STORE_NAME);
    for (const id of clientOpIds) store.delete(id);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
  db.close();
}

export interface FlushResult {
  pushed: number;
  applied: number;
  duplicates: number;
  failed: number;
  remaining: number;
  error?: string;
}

/** Pushes all pending operations (max 50/batch) and clears terminal ones locally. */
export async function flushOfflineQueue(): Promise<FlushResult> {
  const pending = await pendingOfflineOperations();
  if (pending.length === 0) return { pushed: 0, applied: 0, duplicates: 0, failed: 0, remaining: 0 };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { pushed: 0, applied: 0, duplicates: 0, failed: 0, remaining: pending.length, error: 'offline' };
  }
  try {
    const batch = pending.slice(0, 50);
    const res = await api.pushSyncOperations(
      batch.map((o) => ({ clientOpId: o.clientOpId, kind: o.kind, payload: o.payload }))
    );
    const terminalIds = batch.map((o) => o.clientOpId);
    await removeOfflineOperations(terminalIds);
    return {
      pushed: batch.length,
      applied: res.applied,
      duplicates: res.duplicates,
      failed: res.failed,
      remaining: pending.length - batch.length,
    };
  } catch (err) {
    // Not authenticated / network down: keep the queue intact for the next attempt.
    return {
      pushed: 0,
      applied: 0,
      duplicates: 0,
      failed: 0,
      remaining: pending.length,
      error: err instanceof Error ? err.message : 'sync failed',
    };
  }
}

export function registerServiceWorker(): void {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* SW is progressive enhancement — app works without it */
    });
  }
}

/** Auto-flush whenever the browser comes back online. Returns cleanup fn. */
export function initOfflineAutoSync(onFlushed?: (r: FlushResult) => void): () => void {
  const handler = () => {
    void flushOfflineQueue().then((r) => {
      if (onFlushed && r.pushed > 0) onFlushed(r);
    });
  };
  if (typeof window !== 'undefined') window.addEventListener('online', handler);
  return () => {
    if (typeof window !== 'undefined') window.removeEventListener('online', handler);
  };
}

