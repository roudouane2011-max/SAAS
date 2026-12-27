-- 0002 — Core commercial tables missing from the 41-table baseline:
-- programs / licenses / activations / entitlement_grants / invoices (unified)
-- / checkout_intents, plus legacy_collections + migration_issues for the
-- deterministic JSON->PG ETL and PG->JSON recovery export.
-- Money is integer centimes (amount_minor) + currency; payload JSONB keeps the
-- full original record so nothing is lost in translation.

CREATE TABLE IF NOT EXISTS programs (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  name_ar       TEXT,
  category      TEXT,
  status        TEXT NOT NULL DEFAULT 'active',
  price_minor   BIGINT NOT NULL DEFAULT 0,
  currency      TEXT NOT NULL DEFAULT 'DZD',
  version       TEXT,
  sample        BOOLEAN NOT NULL DEFAULT FALSE,
  payload       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS licenses (
  id              TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  program_id      TEXT NOT NULL REFERENCES programs(id) ON DELETE RESTRICT,
  kind            TEXT NOT NULL DEFAULT 'paid',       -- trial | paid | manual
  status          TEXT NOT NULL DEFAULT 'active',     -- active | expired | revoked
  starts_at       TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ,
  invoice_no      TEXT,
  payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_licenses_org ON licenses(organization_id);
CREATE INDEX IF NOT EXISTS idx_licenses_program ON licenses(program_id);

CREATE TABLE IF NOT EXISTS activations (
  id              TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  license_id      TEXT REFERENCES licenses(id) ON DELETE CASCADE,
  device_id       TEXT,
  device_label    TEXT,
  status          TEXT NOT NULL DEFAULT 'active',     -- active | deactivated
  activated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at    TIMESTAMPTZ,
  payload         JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_activations_org ON activations(organization_id);
CREATE INDEX IF NOT EXISTS idx_activations_license ON activations(license_id);

CREATE TABLE IF NOT EXISTS entitlement_grants (
  id              TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  program_id      TEXT REFERENCES programs(id) ON DELETE RESTRICT,
  license_id      TEXT REFERENCES licenses(id) ON DELETE CASCADE,
  grant_key       TEXT NOT NULL,                      -- e.g. download, module:<key>
  status          TEXT NOT NULL DEFAULT 'active',     -- active | revoked | expired
  granted_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ,
  payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (organization_id, program_id, grant_key)
);
CREATE INDEX IF NOT EXISTS idx_grants_org ON entitlement_grants(organization_id);

-- Unified invoices: one row per invoice whatever the source system
-- (platform billing, retail POS, clinic, gaming, school...).
CREATE TABLE IF NOT EXISTS invoices (
  id              TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source_system   TEXT NOT NULL,                      -- platform | retail | clinic | gaming | school | other
  external_id     TEXT NOT NULL,                      -- id/invoiceNo in the source
  invoice_no      TEXT,
  status          TEXT NOT NULL DEFAULT 'issued',     -- issued | paid | cancelled | refunded
  currency        TEXT NOT NULL DEFAULT 'DZD',
  total_minor     BIGINT NOT NULL DEFAULT 0,
  paid_minor      BIGINT NOT NULL DEFAULT 0,
  issued_at       TIMESTAMPTZ,
  paid_at         TIMESTAMPTZ,
  customer_name   TEXT,
  payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, source_system, external_id)
);
CREATE INDEX IF NOT EXISTS idx_invoices_org ON invoices(organization_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(organization_id, status);

CREATE TABLE IF NOT EXISTS checkout_intents (
  id              TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  plan_code       TEXT,
  product_key     TEXT,
  gateway         TEXT,
  status          TEXT NOT NULL DEFAULT 'pending',    -- pending | paid | expired | cancelled
  currency        TEXT NOT NULL DEFAULT 'DZD',
  amount_minor    BIGINT NOT NULL DEFAULT 0,
  invoice_no      TEXT,
  transaction_id  TEXT,
  expires_at      TIMESTAMPTZ,
  paid_at         TIMESTAMPTZ,
  payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_checkout_org ON checkout_intents(organization_id);

-- Verbatim landing zone for every JSON collection (incl. ones without a typed
-- table yet): makes ETL re-runnable and PG->JSON recovery lossless.
CREATE TABLE IF NOT EXISTS legacy_collections (
  collection      TEXT NOT NULL,
  record_id       TEXT NOT NULL,
  organization_id TEXT,                               -- tenantId when present
  payload         JSONB NOT NULL,
  content_hash    TEXT NOT NULL,                      -- sha256 of canonical JSON
  migrated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (collection, record_id)
);
CREATE INDEX IF NOT EXISTS idx_legacy_org ON legacy_collections(organization_id);

CREATE TABLE IF NOT EXISTS migration_issues (
  id              BIGSERIAL PRIMARY KEY,
  run_id          TEXT NOT NULL,
  collection      TEXT NOT NULL,
  record_id       TEXT,
  severity        TEXT NOT NULL DEFAULT 'warning',    -- warning | error
  issue           TEXT NOT NULL,
  payload         JSONB,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_migration_issues_run ON migration_issues(run_id);

-- RLS: tenant tables isolated by GUC; programs is a public read catalog
-- (writes only via migrator/owner path, app role gets SELECT only below).
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['licenses','activations','entitlement_grants','invoices','checkout_intents']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%I ON public.%I', t, t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_%I ON public.%I USING (organization_id = current_org_id()) WITH CHECK (organization_id = current_org_id())',
      t, t);
  END LOOP;
END $$;

ALTER TABLE programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE programs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS programs_public_read ON programs;
CREATE POLICY programs_public_read ON programs FOR SELECT USING (TRUE);
-- No INSERT/UPDATE/DELETE policy on programs => app role cannot write catalog.

ALTER TABLE legacy_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE legacy_collections FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_legacy ON legacy_collections;
CREATE POLICY tenant_isolation_legacy ON legacy_collections
  USING (organization_id IS NOT NULL AND organization_id = current_org_id())
  WITH CHECK (organization_id IS NOT NULL AND organization_id = current_org_id());

ALTER TABLE migration_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE migration_issues FORCE ROW LEVEL SECURITY;
-- No policy: migration issues are operator-only (migrator bypasses RLS).

REVOKE ALL ON programs, licenses, activations, entitlement_grants, invoices,
  checkout_intents, legacy_collections, migration_issues FROM PUBLIC;
GRANT SELECT ON programs TO elgolea_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON licenses, activations,
  entitlement_grants, invoices, checkout_intents, legacy_collections TO elgolea_app;
GRANT ALL ON programs, licenses, activations, entitlement_grants, invoices,
  checkout_intents, legacy_collections, migration_issues TO elgolea_migrator;
GRANT USAGE, SELECT ON SEQUENCE migration_issues_id_seq TO elgolea_migrator;

INSERT INTO schema_migrations (version, name, checksum)
VALUES ('0002', 'core_tables', 'sha256:see-runner')
ON CONFLICT (version) DO NOTHING;
