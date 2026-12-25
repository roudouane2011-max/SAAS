/**
 * EL GOLEA CLOUD — Offline Operation Queue (Phase 8A/8B)
 * --------------------------------------------------------------------------
 * Cashier actions performed while offline are stored in the DEVICE database
 * (IndexedDB on web/PWA, SQLite inside the Tauri desktop app — see
 * deviceOpsStore.ts) and pushed idempotently to /api/sync/push when
 * connectivity returns. The server guarantees exactly-once application via
 * clientOpId receipts, and records the origin `source` of each operation
 * (web-pwa | tauri-sqlite) on its cloud receipt.
 */
import { api } from './api';
import type { SyncOperationInput } from '../types';
import {
  getDeviceOpsAdapter,
  deviceSource,
  type DeviceQueuedOperation,
} from './deviceOpsStore';
import { assertOfflineQueueAllowed } from './offlineLicense';

export type QueuedOperation = DeviceQueuedOperation;

export async function enqueueOfflineOperation(
  kind: SyncOperationInput['kind'],
  payload: Record<string, unknown>
): Promise<QueuedOperation> {
  // Phase 8D: an expired 7-day offline license blocks NEW offline work
  // (already-queued operations stay put and sync after renewal).
  assertOfflineQueueAllowed();
  const op: QueuedOperation = {
    clientOpId: `op-${Date.now()}-${Math.floor(100000 + Math.random() * 899999)}`,
    kind,
    payload,
    source: deviceSource(),
    queuedAt: new Date().toISOString(),
    attempts: 0,
  };
  const adapter = await getDeviceOpsAdapter();
  await adapter.enqueue(op);
  return op;
}

export async function pendingOfflineOperations(): Promise<QueuedOperation[]> {
  try {
    const adapter = await getDeviceOpsAdapter();
    return await adapter.pending();
  } catch {
    return [];
  }
}

export async function removeOfflineOperations(clientOpIds: string[]): Promise<void> {
  if (!clientOpIds.length) return;
  const adapter = await getDeviceOpsAdapter();
  await adapter.remove(clientOpIds);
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
      batch.map((o) => ({ clientOpId: o.clientOpId, kind: o.kind, payload: o.payload, source: o.source }))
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

/** True when the browser reports no connectivity. */
export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}

/** True for transport failures (offline / unreachable), false for server rejections (HTTP errors carry a message). */
export function isNetworkFailure(err: unknown): boolean {
  return err instanceof TypeError;
}

/**
 * Queues an operation on this device for later idempotent sync.
 * License-guarded: throws OFFLINE_LICENSE_EXPIRED after the 7-day grace.
 * Opportunistically flushes (no-op offline; queue is kept on any failure).
 */
export async function queueForLaterSync(
  kind: SyncOperationInput['kind'],
  payload: Record<string, unknown>
): Promise<boolean> {
  await enqueueOfflineOperation(kind, payload);
  void flushOfflineQueue().catch(() => undefined);
  return true;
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
