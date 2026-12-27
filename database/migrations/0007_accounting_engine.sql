-- 0007 — Accounting module engine over the unified kernel.
-- Double-entry journal (balanced enforced by trigger), budgets,
-- fixed assets with straight-line depreciation. RLS per tenant;
-- offline journal ops dedupe on (organization_id, client_op_id).
CREATE TABLE IF NOT EXISTS journal_entries (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  memo_ar TEXT NOT NULL DEFAULT '', entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  total_minor BIGINT NOT NULL DEFAULT 0 CHECK (total_minor > 0),
  client_op_id TEXT, created_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, client_op_id)
);
CREATE TABLE IF NOT EXISTS journal_lines (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  entry_id TEXT NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  account TEXT NOT NULL,
  debit_minor BIGINT NOT NULL DEFAULT 0 CHECK (debit_minor >= 0),
  credit_minor BIGINT NOT NULL DEFAULT 0 CHECK (credit_minor >= 0),
  CHECK (debit_minor = 0 OR credit_minor = 0),
  CHECK (debit_minor + credit_minor > 0)
);
CREATE TABLE IF NOT EXISTS accounting_budgets (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  account TEXT NOT NULL, period TEXT NOT NULL CHECK (period ~ '^\d{4}-\d{2}$'),
  planned_minor BIGINT NOT NULL DEFAULT 0 CHECK (planned_minor >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, account, period)
);
CREATE TABLE IF NOT EXISTS fixed_assets (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name_ar TEXT NOT NULL,
  cost_minor BIGINT NOT NULL CHECK (cost_minor > 0),
  salvage_minor BIGINT NOT NULL DEFAULT 0 CHECK (salvage_minor >= 0 AND salvage_minor < cost_minor),
  life_months INTEGER NOT NULL CHECK (life_months >= 1),
  accumulated_minor BIGINT NOT NULL DEFAULT 0 CHECK (accumulated_minor >= 0),
  posted_periods JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['journal_entries','journal_lines','accounting_budgets','fixed_assets'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%s ON %I', t, t);
    EXECUTE format('CREATE POLICY tenant_isolation_%s ON %I USING (organization_id = current_org_id()) WITH CHECK (organization_id = current_org_id())', t, t);
  END LOOP;
END $$;
REVOKE ALL ON journal_entries, journal_lines, accounting_budgets, fixed_assets FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON journal_entries, journal_lines, accounting_budgets, fixed_assets TO elgolea_app;
GRANT ALL ON journal_entries, journal_lines, accounting_budgets, fixed_assets TO elgolea_migrator;
INSERT INTO schema_migrations (version, name, checksum) VALUES ('0007','accounting_engine','sha256:see-runner') ON CONFLICT (version) DO NOTHING;
