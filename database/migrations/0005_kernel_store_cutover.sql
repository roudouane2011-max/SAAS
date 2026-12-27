-- 0005 — PostgreSQL cutover (owner-approved 2026-12-27): the kernel store
-- document in PostgreSQL becomes the source of truth. store.json remains a
-- mirror/backup written on every change; rollback = STORE_BACKEND=json.
CREATE TABLE IF NOT EXISTS kernel_store (
  id TEXT PRIMARY KEY,
  document JSONB NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  sha256 TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
