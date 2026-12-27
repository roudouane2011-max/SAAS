-- 0004 — Unified kernel (ADR-053): one core, program modules on top.
-- Additive only. JSON remains source of truth until owner-approved cutover.
CREATE TABLE IF NOT EXISTS kernel_modules (
  program_id TEXT PRIMARY KEY REFERENCES programs(id) ON DELETE RESTRICT,
  module_key TEXT NOT NULL UNIQUE,
  core_domains JSONB NOT NULL DEFAULT '[]'::jsonb,
  extensions JSONB NOT NULL DEFAULT '[]'::jsonb,
  offline_ops JSONB NOT NULL DEFAULT '[]'::jsonb,
  maturity TEXT NOT NULL DEFAULT 'catalog',
  kernel_version TEXT NOT NULL DEFAULT '1.0.0',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS tenant_modules (
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'active',
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  enabled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, program_id)
);
CREATE TABLE IF NOT EXISTS inventory_items (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  program_id TEXT REFERENCES programs(id) ON DELETE SET NULL,
  sku TEXT, barcode TEXT, name TEXT NOT NULL, unit TEXT NOT NULL DEFAULT 'piece',
  stock_qty NUMERIC(14,3) NOT NULL DEFAULT 0,
  price_minor BIGINT NOT NULL DEFAULT 0, currency TEXT NOT NULL DEFAULT 'DZD',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, sku)
);
CREATE TABLE IF NOT EXISTS inventory_movements (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, qty_delta NUMERIC(14,3) NOT NULL,
  ref TEXT, client_op_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, client_op_id)
);
CREATE TABLE IF NOT EXISTS sync_operations (
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  client_op_id TEXT NOT NULL,
  program_id TEXT REFERENCES programs(id) ON DELETE SET NULL,
  kind TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'api',
  status TEXT NOT NULL DEFAULT 'applied',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  result JSONB NOT NULL DEFAULT '{}'::jsonb,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, client_op_id)
);
CREATE TABLE IF NOT EXISTS sync_cursors (
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  cursor TEXT NOT NULL DEFAULT '0',
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, device_id)
);
ALTER TABLE kernel_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE kernel_modules FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS kernel_modules_read ON kernel_modules;
CREATE POLICY kernel_modules_read ON kernel_modules FOR SELECT USING (TRUE);
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['tenant_modules','inventory_items','inventory_movements','sync_operations','sync_cursors'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%s ON %I', t, t);
    EXECUTE format('CREATE POLICY tenant_isolation_%s ON %I USING (organization_id = current_org_id()) WITH CHECK (organization_id = current_org_id())', t, t);
  END LOOP;
END $$;

REVOKE ALL ON kernel_modules, tenant_modules, inventory_items, inventory_movements, sync_operations, sync_cursors FROM PUBLIC;
GRANT SELECT ON kernel_modules TO elgolea_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_modules, inventory_items, inventory_movements, sync_operations, sync_cursors TO elgolea_app;
GRANT ALL ON kernel_modules, tenant_modules, inventory_items, inventory_movements, sync_operations, sync_cursors TO elgolea_migrator;
INSERT INTO schema_migrations (version, name, checksum) VALUES ('0004','unified_kernel','sha256:see-runner') ON CONFLICT (version) DO NOTHING;
