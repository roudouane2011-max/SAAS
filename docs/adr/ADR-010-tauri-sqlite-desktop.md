# ADR-010 — Tauri Desktop Shell + SQLite Device DB (Phase 8B)

**Status:** Accepted (owner approval 2026-12-25, following the PostgreSQL↔SQLite
question: SQLite arrives WITH the desktop app, synced through the 8A engine)
**Date:** 2026-12-25

## Context

Owner asked whether PostgreSQL and SQLite are synchronized. In 8A there is **no
SQLite**: web/PWA devices queue operations in IndexedDB; the cloud store is the
source of truth (PostgreSQL v11 schema in production). The desktop edition (Tauri)
is where a file-based local database belongs — installed on the customer's own PC,
data file he owns (`elgolea-local.db`).

## Decision

**Same web build, two device backends, one sync engine:**

```
Desktop (Tauri)                         Cloud
┌────────────────────────┐  ops        ┌──────────────────────────────┐
│ SQLite elgolea-local.db│ ──────────▶ │ /api/sync/push (8A engine)   │
│  table sync_ops        │  source=    │ receipts keyed by            │
│  (operation log only)  │  tauri-sqlite│ (tenantId, clientOpId)      │
└────────────────────────┘             │ PostgreSQL = source of truth │
Web/PWA: IndexedDB queue ─────────────▶└──────────────────────────────┘
```

1. **Frontend adapter** (`src/lib/deviceOpsStore.ts`): `DeviceOpsAdapter` with
   `enqueue/pending/remove`. Inside the Tauri webview (`__TAURI_INTERNALS__`) it
   uses `@tauri-apps/plugin-sql` → `sqlite:elgolea-local.db`, table `sync_ops`;
   otherwise (PWA/browser) IndexedDB exactly as in 8A. Selection is cached per
   session — a device never mixes backends. If the SQL plugin fails to load, it
   falls back to IndexedDB rather than losing queued operations.
2. **Tauri shell** (`src-tauri/`, Tauri v2): embeds `../dist` (the identical PWA
   build), registers `tauri-plugin-sql` with the `sqlite` feature, capability
   `sql:default` only for the main window, preloads `sqlite:elgolea-local.db`.
3. **Sync stays operation-based, never DB-to-DB copy.** Both device DBs are pure
   operation logs; the cloud applies ops idempotently to PostgreSQL. Receipts now
   carry a sanitized `source` (`web-pwa` | `tauri-sqlite` | `flutter` | `api`;
   anything else → `api`) so HQ can see which device class originated each op;
   `GET /api/sync/status` aggregates `bySource`. Duplicate retries preserve the
   ORIGINAL source (exactly-once semantics unchanged). RBAC unchanged:
   `sales.write` + authenticated session (401/403) for every push.

## Build (on a Rust host — the sandbox has no Rust toolchain)

Prerequisites: Rust stable + platform webview deps (Windows: WebView2; macOS: Xcode
CLT; Linux: webkit2gtk-4.1 etc. — see Tauri v2 prerequisites).

```bash
npm install
npm run build        # web build → dist/ (embedded by Tauri)
npm run desktop:dev  # tauri dev (hot reload against Vite :3000)
npm run desktop:build# tauri build → Windows .msi/.exe, macOS .dmg, Linux AppImage
```

## Consequences / follow-ups

- No PG schema change (v11, 41/38 stands); `source` is receipt metadata.
- The desktop binary itself is compiled on the owner's/dev machine — this repo
  carries the full scaffold + runtime adapter, verified by
  `scripts/verify-desktop-sync-8b.mjs` (23/23) in the **462/462** regression.
- 8C (Flutter mobile) reuses the same `source` tagging (`flutter`) and sync API.
- Offline-license grace period remains an open design point (see ADR-009).
