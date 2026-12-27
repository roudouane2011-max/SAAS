-- 0006 — SparePartsPro module engine over the unified kernel.
-- Relational tables fill gradually from the kernel document; offline
-- operations dedupe on (organization_id, client_op_id).
CREATE TABLE IF NOT EXISTS auto_parts (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sku TEXT NOT NULL, oem_ref TEXT NOT NULL DEFAULT '', name_ar TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'other',
  condition TEXT NOT NULL DEFAULT 'new',
  purchase_price_minor BIGINT NOT NULL DEFAULT 0,
  sale_price_minor BIGINT NOT NULL DEFAULT 0,
  core_charge_minor BIGINT NOT NULL DEFAULT 0,
  stock_qty INTEGER NOT NULL DEFAULT 0, min_stock INTEGER NOT NULL DEFAULT 0,
  warranty_months INTEGER NOT NULL DEFAULT 0,
  superseded_by_id TEXT REFERENCES auto_parts(id) ON DELETE SET NULL,
  fitments JSONB NOT NULL DEFAULT '[]'::jsonb,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, sku)
);
CREATE TABLE IF NOT EXISTS auto_vehicles (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  vehicle_type TEXT NOT NULL DEFAULT 'car', make TEXT NOT NULL, model TEXT NOT NULL,
  year INTEGER, plate TEXT NOT NULL DEFAULT '', owner_name TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS auto_part_sales (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  invoice_no TEXT NOT NULL, vehicle_id TEXT REFERENCES auto_vehicles(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL DEFAULT '', payment_method TEXT NOT NULL DEFAULT 'cash',
  subtotal_minor BIGINT NOT NULL DEFAULT 0, core_total_minor BIGINT NOT NULL DEFAULT 0,
  total_minor BIGINT NOT NULL DEFAULT 0, profit_minor BIGINT NOT NULL DEFAULT 0,
  client_op_id TEXT, lines JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, client_op_id)
);
CREATE TABLE IF NOT EXISTS auto_core_returns (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sale_id TEXT REFERENCES auto_part_sales(id) ON DELETE SET NULL,
  part_id TEXT REFERENCES auto_parts(id) ON DELETE SET NULL,
  qty INTEGER NOT NULL DEFAULT 1, grade TEXT NOT NULL DEFAULT 'rebuildable',
  credit_minor BIGINT NOT NULL DEFAULT 0, idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, idempotency_key)
);
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['auto_parts','auto_vehicles','auto_part_sales','auto_core_returns'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%s ON %I', t, t);
    EXECUTE format('CREATE POLICY tenant_isolation_%s ON %I USING (organization_id = current_org_id()) WITH CHECK (organization_id = current_org_id())', t, t);
  END LOOP;
END $$;
REVOKE ALL ON auto_parts, auto_vehicles, auto_part_sales, auto_core_returns FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON auto_parts, auto_vehicles, auto_part_sales, auto_core_returns TO elgolea_app;
GRANT ALL ON auto_parts, auto_vehicles, auto_part_sales, auto_core_returns TO elgolea_migrator;
INSERT INTO schema_migrations (version, name, checksum) VALUES ('0006','spare_parts_engine','sha256:see-runner') ON CONFLICT (version) DO NOTHING;
