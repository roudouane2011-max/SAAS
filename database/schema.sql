-- ============================================================================
-- EL GOLEA CLOUD — MULTI-APPLICATION SAAS PLATFORM POSTGRESQL 16 SCHEMA (WITH RLS)
-- Central Control Plane + Independent Applications (BizFlow · School · POS · Booking)
-- Compatible with PostgreSQL 16 (Docker / Acer Server / VPS) & Supabase.
-- Supports both UUIDs and prefixed IDs (e.g. 'tnt-...') via TEXT identifiers + RLS.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function to read active tenant from PostgreSQL session variable
-- Executes safely inside transactions via: SET LOCAL app.current_org_id = '...';
CREATE OR REPLACE FUNCTION current_org_id() RETURNS text AS $$
  SELECT NULLIF(current_setting('app.current_org_id', true), '');
$$ LANGUAGE sql STABLE;

-- ============================================================================
-- 1. CENTRAL CONTROL PLANE: IDENTITY, ORGANIZATIONS, BRANCHES, MEMBERS, AUDIT
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  full_name_fr TEXT,
  full_name_en TEXT,
  locale TEXT NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar', 'fr', 'en')),
  is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  slug TEXT UNIQUE NOT NULL,
  legal_name_ar TEXT NOT NULL,
  legal_name_fr TEXT,
  legal_name_en TEXT,
  industry TEXT NOT NULL DEFAULT 'business',
  country_code TEXT NOT NULL DEFAULT 'DZ',
  timezone TEXT NOT NULL DEFAULT 'Africa/Algiers',
  tax_label TEXT NOT NULL DEFAULT 'TVA',
  isolation_tier TEXT NOT NULL DEFAULT 'shared_rls' CHECK (isolation_tier IN ('shared_rls', 'dedicated_db')),
  dedicated_db_dsn TEXT,
  nif TEXT,
  rc TEXT,
  nis TEXT,
  ai TEXT,
  tva_rate NUMERIC(5,2) NOT NULL DEFAULT 19.00,
  default_currency TEXT NOT NULL DEFAULT 'DZD' CHECK (default_currency IN ('DZD', 'EUR', 'USD')),
  default_locale TEXT NOT NULL DEFAULT 'ar' CHECK (default_locale IN ('ar', 'fr', 'en')),
  phone TEXT,
  address TEXT,
  custom_domain TEXT,
  plan_code TEXT NOT NULL DEFAULT 'BIZFLOW_PRO',
  subscription_status TEXT NOT NULL DEFAULT 'trial' CHECK (subscription_status IN ('trial', 'active', 'past_due', 'suspended', 'cancelled')),
  trial_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
  subscription_ends_at TIMESTAMPTZ,
  payment_provider TEXT NOT NULL DEFAULT 'chargily' CHECK (payment_provider IN ('chargily', 'stripe', 'manual')),
  legacy_school_isolated BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS branches (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  name_fr TEXT,
  name_en TEXT,
  city TEXT,
  address TEXT,
  phone TEXT,
  is_main BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, code)
);
CREATE INDEX IF NOT EXISTS idx_branches_org ON branches(organization_id);

CREATE TABLE IF NOT EXISTS organization_members (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('founder', 'owner', 'admin', 'accountant', 'sales', 'stock_mgr', 'viewer')),
  branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'removed')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, email)
);
CREATE INDEX IF NOT EXISTS idx_org_members_org ON organization_members(organization_id);
CREATE INDEX IF NOT EXISTS idx_org_members_user ON organization_members(user_id);

-- ============================================================================
-- 2. EL GOLEA CLOUD MARKETPLACE: APPS CATALOG & PER-ORG APP ENTITLEMENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS apps_catalog (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  name_en TEXT NOT NULL,
  tagline_ar TEXT NOT NULL,
  tagline_fr TEXT NOT NULL,
  tagline_en TEXT NOT NULL,
  description_ar TEXT NOT NULL,
  description_fr TEXT NOT NULL,
  description_en TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('business', 'education', 'retail', 'healthcare', 'ai_platform')),
  version TEXT NOT NULL DEFAULT '1.0.0',
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'beta', 'coming_soon')),
  is_flagship BOOLEAN NOT NULL DEFAULT FALSE,
  monthly_price_usd NUMERIC(10,2) NOT NULL DEFAULT 29.00,
  yearly_price_usd NUMERIC(10,2) NOT NULL DEFAULT 290.00,
  trial_days INTEGER NOT NULL DEFAULT 14,
  supported_modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tenant_app_subscriptions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL REFERENCES apps_catalog(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'trial' CHECK (status IN ('trial', 'active', 'suspended', 'cancelled')),
  version TEXT NOT NULL DEFAULT '1.0.0',
  isolation_tier TEXT NOT NULL DEFAULT 'shared_rls' CHECK (isolation_tier IN ('shared_rls', 'dedicated_db')),
  enabled_modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  provisioned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  trial_ends_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  UNIQUE (organization_id, app_id)
);
CREATE INDEX IF NOT EXISTS idx_tenant_apps_org ON tenant_app_subscriptions(organization_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  user_name TEXT NOT NULL,
  user_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  summary_ar TEXT NOT NULL,
  summary_fr TEXT,
  summary_en TEXT,
  details JSONB,
  ip_address TEXT,
  status TEXT NOT NULL DEFAULT 'success',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_org_time ON audit_logs(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  app_id TEXT REFERENCES apps_catalog(id) ON DELETE SET NULL,
  invoice_no TEXT UNIQUE NOT NULL,
  plan_code TEXT NOT NULL,
  gateway TEXT NOT NULL CHECK (gateway IN ('chargily', 'stripe', 'manual')),
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
  amount_usd NUMERIC(12,2) NOT NULL,
  amount_dzd NUMERIC(14,2) NOT NULL,
  currency TEXT NOT NULL CHECK (currency IN ('DZD', 'EUR', 'USD')),
  status TEXT NOT NULL CHECK (status IN ('paid', 'pending', 'failed')),
  gateway_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payments_org ON payment_transactions(organization_id);

-- ============================================================================
-- 3. BUSINESS CORE TABLES (BizFlow Commercial ERP + Verticals — RLS SCOPED)
-- ============================================================================

CREATE TABLE IF NOT EXISTS crm_contacts (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  company TEXT,
  phone TEXT,
  email TEXT,
  nif TEXT,
  notes TEXT,
  custom_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_crm_contacts_org ON crm_contacts(organization_id);

CREATE TABLE IF NOT EXISTS catalog_items (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  item_type TEXT NOT NULL CHECK (item_type IN ('product', 'service')),
  name_ar TEXT NOT NULL,
  name_fr TEXT,
  name_en TEXT,
  buy_price NUMERIC(14,2) NOT NULL DEFAULT 0,
  sell_price NUMERIC(14,2) NOT NULL DEFAULT 0,
  tva_rate NUMERIC(5,2) NOT NULL DEFAULT 19.00,
  stock NUMERIC(12,3) NOT NULL DEFAULT 0,
  min_stock_alert NUMERIC(12,3) NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, sku)
);
CREATE INDEX IF NOT EXISTS idx_catalog_org ON catalog_items(organization_id);

CREATE TABLE IF NOT EXISTS sales_documents (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
  contact_id TEXT REFERENCES crm_contacts(id) ON DELETE SET NULL,
  doc_type TEXT NOT NULL CHECK (doc_type IN ('quote', 'order', 'invoice', 'receipt')),
  doc_number TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'DZD' CHECK (currency IN ('DZD', 'EUR', 'USD')),
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  subtotal NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  tva_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  grand_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  amount_paid NUMERIC(14,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  metadata JSONB DEFAULT '{}'::jsonb,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, doc_type, doc_number)
);
CREATE INDEX IF NOT EXISTS idx_sales_docs_org ON sales_documents(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS finance_transactions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
  direction TEXT NOT NULL CHECK (direction IN ('income', 'expense')),
  account_type TEXT NOT NULL DEFAULT 'cash' CHECK (account_type IN ('cash', 'bank', 'ccp')),
  category TEXT NOT NULL,
  label TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'DZD',
  reference TEXT,
  txn_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finance_org ON finance_transactions(organization_id, txn_date DESC);

CREATE TABLE IF NOT EXISTS bizflow_quotes (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  quote_no TEXT NOT NULL,
  contact_id TEXT REFERENCES crm_contacts(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL,
  vertical_type TEXT NOT NULL DEFAULT 'grocery',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  tva_pct NUMERIC(5,2) NOT NULL DEFAULT 19.00,
  total_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'converted', 'rejected')),
  valid_until DATE,
  converted_invoice_no TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, quote_no)
);
CREATE INDEX IF NOT EXISTS idx_quotes_org ON bizflow_quotes(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_purchases (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
  purchase_no TEXT NOT NULL,
  supplier_name TEXT NOT NULL,
  product_id TEXT REFERENCES catalog_items(id) ON DELETE SET NULL,
  product_name_ar TEXT NOT NULL,
  product_name_en TEXT NOT NULL,
  qty NUMERIC(12,3) NOT NULL DEFAULT 1,
  unit_cost_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_cost_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  tva_pct NUMERIC(5,2) NOT NULL DEFAULT 19.00,
  vertical_type TEXT NOT NULL DEFAULT 'grocery',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, purchase_no)
);
CREATE INDEX IF NOT EXISTS idx_purchases_org ON bizflow_purchases(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_installments (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  plan_no TEXT NOT NULL,
  sale_id TEXT,
  invoice_no TEXT,
  contact_id TEXT REFERENCES crm_contacts(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL,
  client_phone TEXT,
  title_ar TEXT NOT NULL,
  product_name_ar TEXT NOT NULL,
  vertical_type TEXT NOT NULL DEFAULT 'wholesale',
  total_amount_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  down_payment_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  paid_amount_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  remaining_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  installments_count INTEGER NOT NULL DEFAULT 3,
  installment_amount_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  paid_installments_count INTEGER NOT NULL DEFAULT 0,
  next_due_date DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'overdue', 'cancelled')),
  payment_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, plan_no)
);
CREATE INDEX IF NOT EXISTS idx_installments_org ON bizflow_installments(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_phone_repairs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  ticket_no TEXT NOT NULL,
  contact_id TEXT REFERENCES crm_contacts(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL,
  client_phone TEXT,
  device_model TEXT NOT NULL,
  imei TEXT,
  fault_description TEXT NOT NULL,
  repair_cost_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  parts_cost_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  advance_deposit_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  warranty_days INTEGER NOT NULL DEFAULT 30,
  technician_name TEXT NOT NULL DEFAULT 'فني الصيانة',
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'diagnosing', 'repairing', 'ready', 'delivered', 'cancelled')),
  spare_product_id TEXT REFERENCES catalog_items(id) ON DELETE SET NULL,
  delivered_invoice_no TEXT,
  notes TEXT,
  delivered_at DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, ticket_no)
);
CREATE INDEX IF NOT EXISTS idx_repairs_org ON bizflow_phone_repairs(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_stock_movements (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES catalog_items(id) ON DELETE SET NULL,
  product_name_ar TEXT NOT NULL,
  sku TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('in', 'out', 'adjustment', 'transfer')),
  qty NUMERIC(12,3) NOT NULL DEFAULT 0,
  previous_stock NUMERIC(12,3) NOT NULL DEFAULT 0,
  new_stock NUMERIC(12,3) NOT NULL DEFAULT 0,
  branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
  from_branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
  to_branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  unit_cost_usd NUMERIC(14,2),
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_stock_mov_org ON bizflow_stock_movements(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_custom_reports (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  report_code TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  title_fr TEXT,
  title_en TEXT NOT NULL,
  app_id TEXT NOT NULL DEFAULT 'app-ai-builder',
  dataset TEXT NOT NULL CHECK (dataset IN ('sales', 'inventory', 'installments', 'repairs', 'crm', 'accounting', 'schools', 'clinics')),
  group_by TEXT NOT NULL DEFAULT 'none' CHECK (group_by IN ('none', 'category', 'vertical', 'paymentMethod', 'status', 'month', 'branch')),
  metric TEXT NOT NULL DEFAULT 'sum_total' CHECK (metric IN ('sum_total', 'count', 'sum_profit', 'sum_remaining', 'sum_value')),
  date_range TEXT NOT NULL DEFAULT 'all' CHECK (date_range IN ('all', '30d', '90d')),
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  last_run_at TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, report_code)
);
CREATE INDEX IF NOT EXISTS idx_custom_reports_org ON bizflow_custom_reports(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_workflows (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workflow_code TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  name_fr TEXT,
  name_en TEXT NOT NULL,
  app_id TEXT NOT NULL DEFAULT 'app-ai-builder',
  trigger_event TEXT NOT NULL CHECK (trigger_event IN ('low_stock_detected', 'installment_overdue', 'repair_ready_notify', 'new_vip_client', 'high_sale_margin', 'weekly_digest')),
  action_type TEXT NOT NULL CHECK (action_type IN ('create_concierge_task', 'create_operations_task', 'log_audit_alert', 'generate_executive_digest')),
  threshold_value NUMERIC(14,2) NOT NULL DEFAULT 5,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  run_count INTEGER NOT NULL DEFAULT 0,
  last_run_at TEXT,
  execution_log JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, workflow_code)
);
CREATE INDEX IF NOT EXISTS idx_workflows_org ON bizflow_workflows(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_notifications (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical', 'success')),
  category TEXT NOT NULL DEFAULT 'ops' CHECK (category IN ('inventory', 'installments', 'repairs', 'billing', 'ai_builder', 'ops')),
  title_ar TEXT NOT NULL,
  title_fr TEXT,
  title_en TEXT NOT NULL,
  message_ar TEXT NOT NULL,
  message_en TEXT NOT NULL,
  target_tab TEXT NOT NULL DEFAULT 'dashboard',
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_org ON bizflow_notifications(organization_id, read, created_at DESC);

CREATE TABLE IF NOT EXISTS ai_sandbox_proposals (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  proposal_code TEXT NOT NULL,
  target_app_id TEXT NOT NULL DEFAULT 'app-ai-builder',
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  prompt_summary TEXT NOT NULL,
  sandbox_spec TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'changes_requested', 'rejected')),
  safety_checks JSONB NOT NULL DEFAULT '{}'::jsonb,
  reviewed_by TEXT,
  review_note TEXT,
  touches_production_db_directly BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, proposal_code)
);
CREATE INDEX IF NOT EXISTS idx_sandbox_proposals_org ON ai_sandbox_proposals(organization_id, status, created_at DESC);

-- Phase 6 — EL GOLEA DEV Heritage Commerce Pro Suite (6 tables -> 27 tables / 24 RLS policies)
CREATE TABLE IF NOT EXISTS bizflow_parked_sales (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  park_code TEXT NOT NULL,
  label TEXT NOT NULL,
  client_name TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  item_count INTEGER NOT NULL DEFAULT 0,
  subtotal_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'parked' CHECK (status IN ('parked', 'recalled', 'cancelled')),
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, park_code)
);
CREATE INDEX IF NOT EXISTS idx_parked_sales_org ON bizflow_parked_sales(organization_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_cash_sessions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  session_no TEXT NOT NULL,
  cashier_name TEXT NOT NULL,
  branch_name TEXT NOT NULL DEFAULT 'الفرع الرئيسي',
  opening_float_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  cash_sales_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  expected_cash_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  counted_cash_dzd NUMERIC(14,2),
  variance_dzd NUMERIC(14,2),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opened_at TEXT NOT NULL,
  closed_at TEXT,
  UNIQUE (organization_id, session_no)
);
CREATE INDEX IF NOT EXISTS idx_cash_sessions_org ON bizflow_cash_sessions(organization_id, status, opened_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_returns (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  return_no TEXT NOT NULL,
  invoice_no TEXT NOT NULL,
  sale_id TEXT,
  product_id TEXT REFERENCES catalog_items(id) ON DELETE SET NULL,
  product_name_ar TEXT NOT NULL,
  qty NUMERIC(12,3) NOT NULL DEFAULT 1,
  refund_amount_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,
  manager_approved BOOLEAN NOT NULL DEFAULT TRUE,
  restocked BOOLEAN NOT NULL DEFAULT TRUE,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, return_no)
);
CREATE INDEX IF NOT EXISTS idx_returns_org ON bizflow_returns(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_approvals (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  request_code TEXT NOT NULL,
  request_type TEXT NOT NULL,
  summary_ar TEXT NOT NULL,
  amount_usd NUMERIC(14,2) NOT NULL DEFAULT 0,
  idempotency_key TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_by TEXT NOT NULL,
  decided_by TEXT,
  decision_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, request_code)
);
CREATE INDEX IF NOT EXISTS idx_approvals_org ON bizflow_approvals(organization_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_flexy_ledger (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  operator_code TEXT NOT NULL,
  operator_name TEXT NOT NULL,
  tx_type TEXT NOT NULL CHECK (tx_type IN ('topup', 'sell')),
  phone_number TEXT,
  amount_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  commission_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  balance_after_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  cashier_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_flexy_ledger_org ON bizflow_flexy_ledger(organization_id, operator_code, created_at DESC);

CREATE TABLE IF NOT EXISTS bizflow_pro_records (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  record_type TEXT NOT NULL,
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, record_type, code)
);
CREATE INDEX IF NOT EXISTS idx_pro_records_org_type ON bizflow_pro_records(organization_id, record_type, created_at DESC);

-- Phase 6 Wave 6C (ClinicPro) & Wave 6D (Wassalni 58) — 5 tables -> 32 tables / 29 RLS policies
CREATE TABLE IF NOT EXISTS clinic_public_bookings (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  booking_code TEXT NOT NULL,
  patient_name TEXT NOT NULL,
  phone_normalized TEXT NOT NULL,
  birth_date TEXT,
  visit_date TEXT NOT NULL,
  visit_time TEXT NOT NULL,
  reason TEXT,
  matched_existing_patient BOOLEAN NOT NULL DEFAULT FALSE,
  booking_source TEXT NOT NULL DEFAULT 'PUBLIC_ONLINE',
  status TEXT NOT NULL DEFAULT 'BOOKED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, booking_code)
);
CREATE INDEX IF NOT EXISTS idx_clinic_bookings_org ON clinic_public_bookings(organization_id, visit_date, status);

CREATE TABLE IF NOT EXISTS clinic_dental_records (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  patient_name TEXT NOT NULL,
  dentition TEXT NOT NULL DEFAULT 'ADULT' CHECK (dentition IN ('ADULT', 'CHILD')),
  tooth_number INTEGER NOT NULL,
  condition TEXT NOT NULL DEFAULT 'HEALTHY',
  note TEXT,
  lab_order JSONB,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_clinic_dental_org ON clinic_dental_records(organization_id, patient_name, tooth_number);

CREATE TABLE IF NOT EXISTS clinic_prescriptions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  rx_no TEXT NOT NULL,
  patient_name TEXT NOT NULL,
  patient_phone TEXT,
  doctor_name TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, rx_no)
);
CREATE INDEX IF NOT EXISTS idx_clinic_rx_org ON clinic_prescriptions(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS clinic_reminders_log (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  booking_code TEXT,
  patient_name TEXT NOT NULL,
  phone_normalized TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'sms')),
  message_text TEXT NOT NULL,
  wa_link TEXT,
  status TEXT NOT NULL DEFAULT 'sent',
  dedupe_key TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_clinic_rem_org ON clinic_reminders_log(organization_id, dedupe_key, sent_at DESC);

CREATE TABLE IF NOT EXISTS delivery_drivers (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  driver_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone_normalized TEXT NOT NULL,
  vehicle_type TEXT NOT NULL DEFAULT 'moto' CHECK (vehicle_type IN ('bike', 'moto', 'car', 'van')),
  wilaya_code TEXT NOT NULL DEFAULT '47',
  commune TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'on_delivery', 'offline')),
  rating NUMERIC(3,2) NOT NULL DEFAULT 4.90,
  completed_deliveries INTEGER NOT NULL DEFAULT 0,
  wallet_balance_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_earnings_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, driver_code)
);
CREATE INDEX IF NOT EXISTS idx_delivery_drivers_org ON delivery_drivers(organization_id, status, wilaya_code);

CREATE TABLE IF NOT EXISTS delivery_orders (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  order_no TEXT NOT NULL,
  order_type TEXT NOT NULL DEFAULT 'local' CHECK (order_type IN ('local', 'intercity')),
  sender_name TEXT NOT NULL,
  sender_phone TEXT NOT NULL,
  pickup_wilaya TEXT NOT NULL,
  pickup_commune TEXT NOT NULL,
  receiver_name TEXT NOT NULL,
  receiver_phone TEXT NOT NULL,
  dropoff_wilaya TEXT NOT NULL,
  dropoff_commune TEXT NOT NULL,
  package_desc TEXT NOT NULL,
  vehicle_type TEXT NOT NULL DEFAULT 'moto',
  distance_km NUMERIC(10,2) NOT NULL DEFAULT 0,
  base_fare_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  per_km_rate_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  intercity_surcharge_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  promo_code TEXT,
  discount_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_price_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  driver_share_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  eta_minutes INTEGER NOT NULL DEFAULT 30,
  assigned_driver_id TEXT REFERENCES delivery_drivers(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled')),
  payment_method TEXT NOT NULL DEFAULT 'cash_on_delivery',
  route_waypoints JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, order_no)
);
CREATE INDEX IF NOT EXISTS idx_delivery_orders_org ON delivery_orders(organization_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS delivery_promos (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  discount_type TEXT NOT NULL DEFAULT 'percent' CHECK (discount_type IN ('percent', 'flat')),
  value NUMERIC(10,2) NOT NULL,
  max_discount_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  usage_limit INTEGER NOT NULL DEFAULT 100,
  used_count INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, code)
);

-- Phase 6 — Bookstore & Supermarket Pro + Wave 6E (School SaaS, Safe Import & AI Supplier Invoices) — 7 tables -> 41 tables / 38 RLS policies
CREATE TABLE IF NOT EXISTS market_batches (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  barcode TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'grocery' CHECK (category IN ('books', 'stationery', 'grocery', 'produce', 'dairy')),
  unit TEXT NOT NULL DEFAULT 'unit' CHECK (unit IN ('unit', 'kg', 'g', 'pack')),
  lot_no TEXT NOT NULL DEFAULT 'LOT-DEFAULT',
  expiry_date TEXT,
  stock_qty NUMERIC(12,3) NOT NULL DEFAULT 0,
  min_stock_alert NUMERIC(12,3) NOT NULL DEFAULT 5,
  cost_price_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  sell_price_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, sku, lot_no)
);
CREATE INDEX IF NOT EXISTS idx_market_batches_org ON market_batches(organization_id, category, expiry_date);

CREATE TABLE IF NOT EXISTS market_promotions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  promo_code TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  sku TEXT,
  discount_pct NUMERIC(5,2) NOT NULL DEFAULT 10,
  promo_price_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, promo_code)
);

CREATE TABLE IF NOT EXISTS market_suppliers (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  supplier_code TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  phone TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'grocery',
  wilaya_code TEXT NOT NULL DEFAULT '47',
  balance_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  lead_days INTEGER NOT NULL DEFAULT 2,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, supplier_code)
);

CREATE TABLE IF NOT EXISTS school_import_batches (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  batch_code TEXT NOT NULL,
  dataset TEXT NOT NULL CHECK (dataset IN ('students', 'products', 'invoices')),
  file_name TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'preview' CHECK (mode IN ('preview', 'committed')),
  total_rows INTEGER NOT NULL DEFAULT 0,
  valid_rows INTEGER NOT NULL DEFAULT 0,
  invalid_rows INTEGER NOT NULL DEFAULT 0,
  formula_injection_blocked INTEGER NOT NULL DEFAULT 0,
  rows_preview JSONB NOT NULL DEFAULT '[]'::jsonb,
  errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  committed_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, batch_code)
);

CREATE TABLE IF NOT EXISTS school_tuition_fees (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  receipt_no TEXT NOT NULL,
  student_name TEXT NOT NULL,
  class_name_ar TEXT NOT NULL,
  term_ar TEXT NOT NULL,
  amount_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  paid_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  remaining_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('paid', 'partial', 'unpaid')),
  payment_method TEXT NOT NULL DEFAULT 'cash',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, receipt_no)
);

CREATE TABLE IF NOT EXISTS ai_supplier_invoices (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  scan_code TEXT NOT NULL,
  supplier_name TEXT NOT NULL,
  invoice_no TEXT NOT NULL,
  invoice_date TEXT NOT NULL,
  supplier_nif TEXT,
  sha256_hash TEXT NOT NULL,
  subtotal_ht_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  tva_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_ttc_dzd NUMERIC(14,2) NOT NULL DEFAULT 0,
  parsed_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'scanned' CHECK (status IN ('scanned', 'applied', 'rejected')),
  applied_purchase_no TEXT,
  raw_text_preview TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, scan_code),
  UNIQUE (organization_id, sha256_hash)
);
CREATE INDEX IF NOT EXISTS idx_ai_invoices_org ON ai_supplier_invoices(organization_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS supplier_product_aliases (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  supplier_name TEXT NOT NULL,
  raw_label TEXT NOT NULL,
  raw_label_norm TEXT NOT NULL,
  mapped_sku TEXT NOT NULL,
  mapped_product_name_ar TEXT NOT NULL,
  times_used INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, supplier_name, raw_label_norm)
);

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) — STRICT TENANT ISOLATION AT DATABASE ENGINE LEVEL
-- ============================================================================

ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_app_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_installments ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_phone_repairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_custom_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_sandbox_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_parked_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_cash_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_flexy_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE bizflow_pro_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_public_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_dental_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_reminders_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_promos ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_tuition_fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_supplier_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_product_aliases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_branches ON branches;
CREATE POLICY tenant_isolation_branches ON branches
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_members ON organization_members;
CREATE POLICY tenant_isolation_members ON organization_members
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_tenant_apps ON tenant_app_subscriptions;
CREATE POLICY tenant_isolation_tenant_apps ON tenant_app_subscriptions
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_audit ON audit_logs;
CREATE POLICY tenant_isolation_audit ON audit_logs
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_payments ON payment_transactions;
CREATE POLICY tenant_isolation_payments ON payment_transactions
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_crm ON crm_contacts;
CREATE POLICY tenant_isolation_crm ON crm_contacts
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_catalog ON catalog_items;
CREATE POLICY tenant_isolation_catalog ON catalog_items
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_sales ON sales_documents;
CREATE POLICY tenant_isolation_sales ON sales_documents
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_finance ON finance_transactions;
CREATE POLICY tenant_isolation_finance ON finance_transactions
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_quotes ON bizflow_quotes;
CREATE POLICY tenant_isolation_quotes ON bizflow_quotes
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_purchases ON bizflow_purchases;
CREATE POLICY tenant_isolation_purchases ON bizflow_purchases
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_installments ON bizflow_installments;
CREATE POLICY tenant_isolation_installments ON bizflow_installments
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_phone_repairs ON bizflow_phone_repairs;
CREATE POLICY tenant_isolation_phone_repairs ON bizflow_phone_repairs
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_stock_movements ON bizflow_stock_movements;
CREATE POLICY tenant_isolation_stock_movements ON bizflow_stock_movements
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_custom_reports ON bizflow_custom_reports;
CREATE POLICY tenant_isolation_custom_reports ON bizflow_custom_reports
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_workflows ON bizflow_workflows;
CREATE POLICY tenant_isolation_workflows ON bizflow_workflows
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_notifications ON bizflow_notifications;
CREATE POLICY tenant_isolation_notifications ON bizflow_notifications
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_sandbox_proposals ON ai_sandbox_proposals;
CREATE POLICY tenant_isolation_sandbox_proposals ON ai_sandbox_proposals
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_parked_sales ON bizflow_parked_sales;
CREATE POLICY tenant_isolation_parked_sales ON bizflow_parked_sales
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_cash_sessions ON bizflow_cash_sessions;
CREATE POLICY tenant_isolation_cash_sessions ON bizflow_cash_sessions
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_returns ON bizflow_returns;
CREATE POLICY tenant_isolation_returns ON bizflow_returns
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_approvals ON bizflow_approvals;
CREATE POLICY tenant_isolation_approvals ON bizflow_approvals
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_flexy_ledger ON bizflow_flexy_ledger;
CREATE POLICY tenant_isolation_flexy_ledger ON bizflow_flexy_ledger
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_pro_records ON bizflow_pro_records;
CREATE POLICY tenant_isolation_pro_records ON bizflow_pro_records
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_clinic_public_bookings ON clinic_public_bookings;
CREATE POLICY tenant_isolation_clinic_public_bookings ON clinic_public_bookings
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_clinic_dental_records ON clinic_dental_records;
CREATE POLICY tenant_isolation_clinic_dental_records ON clinic_dental_records
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_clinic_prescriptions ON clinic_prescriptions;
CREATE POLICY tenant_isolation_clinic_prescriptions ON clinic_prescriptions
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_clinic_reminders_log ON clinic_reminders_log;
CREATE POLICY tenant_isolation_clinic_reminders_log ON clinic_reminders_log
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_delivery_drivers ON delivery_drivers;
CREATE POLICY tenant_isolation_delivery_drivers ON delivery_drivers
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_delivery_orders ON delivery_orders;
CREATE POLICY tenant_isolation_delivery_orders ON delivery_orders
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_delivery_promos ON delivery_promos;
CREATE POLICY tenant_isolation_delivery_promos ON delivery_promos
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_market_batches ON market_batches;
CREATE POLICY tenant_isolation_market_batches ON market_batches
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_market_promotions ON market_promotions;
CREATE POLICY tenant_isolation_market_promotions ON market_promotions
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_market_suppliers ON market_suppliers;
CREATE POLICY tenant_isolation_market_suppliers ON market_suppliers
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_school_import_batches ON school_import_batches;
CREATE POLICY tenant_isolation_school_import_batches ON school_import_batches
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_school_tuition_fees ON school_tuition_fees;
CREATE POLICY tenant_isolation_school_tuition_fees ON school_tuition_fees
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_ai_supplier_invoices ON ai_supplier_invoices;
CREATE POLICY tenant_isolation_ai_supplier_invoices ON ai_supplier_invoices
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());

DROP POLICY IF EXISTS tenant_isolation_supplier_product_aliases ON supplier_product_aliases;
CREATE POLICY tenant_isolation_supplier_product_aliases ON supplier_product_aliases
  USING (organization_id = current_org_id())
  WITH CHECK (organization_id = current_org_id());
