-- 0003 — Vertical tables missing from the baseline, shaped from the live JSON
-- collections: gaming (stations/sessions/members/packages), clinic
-- (patients/appointments/services), shop (products/orders/order_items/customers).
-- Typed columns carry the queryable facts; payload keeps the full record.

CREATE TABLE IF NOT EXISTS gaming_stations (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  label TEXT, station_type TEXT,
  hourly_rate_minor BIGINT NOT NULL DEFAULT 0,
  max_players INTEGER, maintenance BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS gaming_members (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT, phone TEXT,
  wallet_balance_minor BIGINT NOT NULL DEFAULT 0,
  total_played_minutes INTEGER NOT NULL DEFAULT 0,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS gaming_packages (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  label_ar TEXT, minutes INTEGER NOT NULL DEFAULT 0,
  price_minor BIGINT NOT NULL DEFAULT 0, active BOOLEAN NOT NULL DEFAULT TRUE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS gaming_sessions (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  station_id TEXT REFERENCES gaming_stations(id) ON DELETE SET NULL,
  member_id TEXT REFERENCES gaming_members(id) ON DELETE SET NULL,
  package_id TEXT REFERENCES gaming_packages(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'open',
  player_name TEXT, player_phone TEXT,
  started_at TIMESTAMPTZ, closed_at TIMESTAMPTZ,
  billable_minutes INTEGER, total_minor BIGINT NOT NULL DEFAULT 0,
  payment_method TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clinic_patients (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL, phone TEXT, birth_date DATE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS clinic_services (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name_ar TEXT, name_en TEXT, specialty TEXT,
  fee_minor BIGINT NOT NULL DEFAULT 0, currency TEXT NOT NULL DEFAULT 'DZD',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS clinic_appointments (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  patient_id TEXT REFERENCES clinic_patients(id) ON DELETE SET NULL,
  patient_name TEXT, doctor_name TEXT, specialty TEXT,
  starts_at TIMESTAMPTZ, status TEXT NOT NULL DEFAULT 'booked',
  fee_minor BIGINT NOT NULL DEFAULT 0, currency TEXT NOT NULL DEFAULT 'DZD',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shop_customers (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  full_name TEXT, phone TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS shop_products (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sku TEXT, name_ar TEXT, name_en TEXT, category TEXT,
  sell_price_minor BIGINT NOT NULL DEFAULT 0,
  cost_price_minor BIGINT NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'DZD',
  stock NUMERIC NOT NULL DEFAULT 0, min_stock_alert NUMERIC,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS shop_orders (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  customer_id TEXT REFERENCES shop_customers(id) ON DELETE SET NULL,
  invoice_no TEXT, status TEXT NOT NULL DEFAULT 'completed',
  currency TEXT NOT NULL DEFAULT 'DZD',
  total_minor BIGINT NOT NULL DEFAULT 0, profit_minor BIGINT NOT NULL DEFAULT 0,
  payment_method TEXT, customer_name TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS shop_order_items (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL REFERENCES shop_orders(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES shop_products(id) ON DELETE SET NULL,
  sku TEXT, item_name TEXT, qty NUMERIC NOT NULL DEFAULT 1,
  unit_price_minor BIGINT NOT NULL DEFAULT 0, total_minor BIGINT NOT NULL DEFAULT 0,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb
);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'gaming_stations','gaming_members','gaming_packages','gaming_sessions',
    'clinic_patients','clinic_services','clinic_appointments',
    'shop_customers','shop_products','shop_orders','shop_order_items']
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%I_org ON public.%I(organization_id)', t, t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%I ON public.%I', t, t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_%I ON public.%I USING (organization_id = current_org_id()) WITH CHECK (organization_id = current_org_id())',
      t, t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO elgolea_app', t);
    EXECUTE format('GRANT ALL ON public.%I TO elgolea_migrator', t);
  END LOOP;
END $$;

INSERT INTO schema_migrations (version, name, checksum)
VALUES ('0003', 'vertical_tables', 'sha256:see-runner')
ON CONFLICT (version) DO NOTHING;
