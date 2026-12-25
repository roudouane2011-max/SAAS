# ADR-013 — Web UI Offline Queueing Wired to Live Handlers (Phase 8E)

**Status:** Accepted (owner: "next" — completing the 8A promise on the web UI)
**Date:** 2026-12-25

## Context

8A shipped the queue engine + sync API; 8D added the 7-day license guard inside
`enqueueOfflineOperation` — but the web UI never called the queue: quick-sale
and tuition handlers only talked to the live API, so a dropped connection lost
the cashier's in-progress sale. The guard was correct but had no live callers
on web (Flutter/Tauri screens queue natively).

## Decision

**Offline-first fallback inside the two money handlers** (no UX change when online):

1. `BookstoreSupermarketProView` quick-sale and `SchoolSaaSProView` tuition now:
   - if `navigator.onLine === false` → queue immediately
     (`queueForLaterSync`), toast "saved locally, will sync on reconnect";
   - else call the live API; on **transport failure only**
     (`TypeError` from fetch — HTTP rejections like insufficient stock are NOT
     queued, they surface as errors) → queue locally with the same toast;
   - the license guard applies: an expired 7-day license throws
     `OFFLINE_LICENSE_EXPIRED`, surfaced via the existing toast path.
2. `runAction` success messages became dynamic (`string | (() => string)`)
   so the toast reflects the path actually taken. Tuition Tafqeet is computed
   server-side; offline receipts receive their number/tafqeet at sync time —
   the toast says "saved locally" rather than faking a receipt number.
3. Auto-flush on reconnect (8A `online` listener) drains the device queue
   through the same idempotent `/api/sync/push` — exactly-once preserved.

## Consequences

- Web cashier flow now genuinely works offline end-to-end (PWA), closing the
  last 8A gap; 8D's license guard is live on all three device classes.
- Verified by `scripts/verify-offline-ui-8e.mjs` (18/18) within the
  **540/540** regression across 16 suites; bundle statically contains the
  offline path + license guard. No schema/server changes.
