-- 0008 — Local-client sync phase (ADR-054): per-device cursor registry and
-- server-decided conflict review queue. Additive only; kernel document in
-- PostgreSQL stays source of truth, these tables are the relational mirror.
CREATE TABLE IF NOT EXISTS sync_devices (
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'api',
  cursor BIGINT NOT NULL DEFAULT 0,
  pushes INTEGER NOT NULL DEFAULT 0,
  pulls INTEGER NOT NULL DEFAULT 0,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, device_id)
);
CREATE TABLE IF NOT EXISTS sync_conflicts (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  client_op_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  device_id TEXT,
  conflict_type TEXT NOT NULL CHECK (conflict_type IN ('stock_conflict','money_conflict')),
  reason TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','resolved','discarded')),
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  UNIQUE (organization_id, client_op_id, conflict_type)
);
ALTER TABLE sync_operations ADD COLUMN IF NOT EXISTS seq BIGINT;
ALTER TABLE sync_operations ADD COLUMN IF NOT EXISTS device_id TEXT;
CREATE INDEX IF NOT EXISTS sync_operations_org_seq_idx ON sync_operations (organization_id, seq);
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['sync_devices','sync_conflicts'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%s ON %I', t, t);
    EXECUTE format('CREATE POLICY tenant_isolation_%s ON %I USING (organization_id = current_org_id()) WITH CHECK (organization_id = current_org_id())', t, t);
  END LOOP;
END $$;
REVOKE ALL ON sync_devices, sync_conflicts FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON sync_devices, sync_conflicts TO elgolea_app;
GRANT ALL ON sync_devices, sync_conflicts TO elgolea_migrator;
INSERT INTO schema_migrations (version, name, checksum) VALUES ('0008','sync_devices_conflicts','sha256:see-runner') ON CONFLICT (version) DO NOTHING;
