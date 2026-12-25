/**
 * EL GOLEA CLOUD — Phase 8B: Device-Local Operation Store Adapter
 * --------------------------------------------------------------------------
 * One queue contract, two local backends:
 *  - Web / PWA  → IndexedDB (`elgolea-offline-v1`, store `ops`)
 *  - Desktop    → SQLite via Tauri plugin-sql (`sqlite:elgolea-local.db`)
 *
 * The sync engine (/api/sync/push) is identical for both — only the local
 * storage layer differs. PostgreSQL remains the CLOUD source of truth;
 * the device database (IndexedDB or SQLite) is purely an operation log
 * of not-yet-acknowledged cashier actions.
 */
import type { SyncOperationInput } from '../types';

export type DeviceSource = 'web-pwa' | 'tauri-sqlite';

export interface DeviceQueuedOperation extends SyncOperationInput {
  source: DeviceSource;
  queuedAt: string;
  attempts: number;
}

export interface DeviceOpsAdapter {
  kind: DeviceSource;
  enqueue(op: DeviceQueuedOperation): Promise<void>;
  pending(): Promise<DeviceQueuedOperation[]>;
  remove(clientOpIds: string[]): Promise<void>;
}

/** True when running inside the Tauri desktop webview (Phase 8B shell). */
export function isTauriDesktop(): boolean {
  return (
    typeof window !== 'undefined' &&
    ('__TAURI_INTERNALS__' in window || '__TAURI__' in (window as unknown as Record<string, unknown>))
  );
}

/** Stamp attached to every queued op so the cloud knows its origin device. */
export function deviceSource(): DeviceSource {
  return isTauriDesktop() ? 'tauri-sqlite' : 'web-pwa';
}

/* ---------------- IndexedDB adapter (Web / PWA) ---------------- */

const IDB_NAME = 'elgolea-offline-v1';
const IDB_STORE = 'ops';

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'clientOpId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const indexedDbAdapter: DeviceOpsAdapter = {
  kind: 'web-pwa',

  async enqueue(op) {
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction(IDB_STORE, 'readwrite');
      t.objectStore(IDB_STORE).put(op);
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    });
    db.close();
  },

  async pending() {
    const db = await openIdb();
    const all = await new Promise<DeviceQueuedOperation[]>((resolve, reject) => {
      const t = db.transaction(IDB_STORE, 'readonly');
      const req = t.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => resolve((req.result as DeviceQueuedOperation[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return all
      .map((o) => ({ ...o, source: o.source === 'tauri-sqlite' ? o.source : ('web-pwa' as DeviceSource) }))
      .sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
  },

  async remove(clientOpIds) {
    if (!clientOpIds.length) return;
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction(IDB_STORE, 'readwrite');
      const store = t.objectStore(IDB_STORE);
      for (const id of clientOpIds) store.delete(id);
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    });
    db.close();
  },
};

/* ---------------- SQLite adapter (Tauri desktop, Phase 8B) ---------------- */

const SQLITE_URL = 'sqlite:elgolea-local.db';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SqliteDb = any;
let sqliteDbPromise: Promise<SqliteDb> | null = null;

async function loadSqlite(): Promise<SqliteDb> {
  if (!sqliteDbPromise) {
    sqliteDbPromise = (async () => {
      const { default: Database } = await import('@tauri-apps/plugin-sql');
      const db = await Database.load(SQLITE_URL);
      await db.execute(
        `CREATE TABLE IF NOT EXISTS sync_ops (
          clientOpId TEXT PRIMARY KEY,
          kind TEXT NOT NULL,
          payload TEXT NOT NULL,
          source TEXT NOT NULL,
          queuedAt TEXT NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0
        )`
      );
      return db;
    })();
  }
  return sqliteDbPromise;
}

const sqliteAdapter: DeviceOpsAdapter = {
  kind: 'tauri-sqlite',

  async enqueue(op) {
    const db = await loadSqlite();
    await db.execute(
      'INSERT OR REPLACE INTO sync_ops (clientOpId, kind, payload, source, queuedAt, attempts) VALUES ($1, $2, $3, $4, $5, $6)',
      [op.clientOpId, op.kind, JSON.stringify(op.payload), op.source, op.queuedAt, op.attempts]
    );
  },

  async pending() {
    const db = await loadSqlite();
    const rows = (await db.select(
      'SELECT clientOpId, kind, payload, source, queuedAt, attempts FROM sync_ops ORDER BY queuedAt ASC'
    )) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      clientOpId: String(r.clientOpId),
      kind: r.kind as SyncOperationInput['kind'],
      payload: JSON.parse(String(r.payload)) as Record<string, unknown>,
      source: (r.source === 'tauri-sqlite' ? 'tauri-sqlite' : 'web-pwa') as DeviceSource,
      queuedAt: String(r.queuedAt),
      attempts: Number(r.attempts || 0),
    }));
  },

  async remove(clientOpIds) {
    if (!clientOpIds.length) return;
    const db = await loadSqlite();
    const placeholders = clientOpIds.map((_, i) => `$${i + 1}`).join(', ');
    await db.execute(`DELETE FROM sync_ops WHERE clientOpId IN (${placeholders})`, clientOpIds);
  },
};

/* ---------------- Selector ---------------- */

let adapterCache: Promise<DeviceOpsAdapter> | null = null;

/**
 * Picks SQLite inside the Tauri webview (falling back to IndexedDB if the
 * SQL plugin is unavailable), otherwise IndexedDB. The choice is cached —
 * a device never mixes backends mid-session.
 */
export function getDeviceOpsAdapter(): Promise<DeviceOpsAdapter> {
  if (!adapterCache) {
    adapterCache = (async () => {
      if (isTauriDesktop()) {
        try {
          await loadSqlite();
          return sqliteAdapter;
        } catch {
          sqliteDbPromise = null; // allow a later retry to re-attempt plugin load
        }
      }
      return indexedDbAdapter;
    })();
  }
  return adapterCache;
}
