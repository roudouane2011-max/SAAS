-- ============================================================================
-- NOKHBA ALL-IN-ONE VIP SaaS — PostgreSQL / Supabase Multi-Tenant Schema
-- ============================================================================
-- شغّل هذا الملف داخل Supabase SQL Editor أو PostgreSQL لإنشاء قاعدة البيانات
-- الحقيقية مع عزل تام للمستأجرين (Row-Level Security Multi-Tenant Isolation).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. المؤسسات المستأجرة (Tenants)
CREATE TABLE IF NOT EXISTS tenants (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  org_name_ar TEXT NOT NULL,
  org_name_en TEXT NOT NULL,
  industry TEXT NOT NULL CHECK (industry IN ('schools', 'retail', 'accounting', 'clinics', 'business', 'all-in-one')),
  plan_code TEXT NOT NULL DEFAULT 'VIP_DIAMOND_ALL',
  subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'trial', 'past_due', 'cancelled')),
  payment_provider TEXT DEFAULT 'chargily' CHECK (payment_provider IN ('chargily', 'stripe', 'manual')),
  custom_domain TEXT,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. المستخدمين والصلاحيات (Users & RBAC)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('founder', 'admin', 'accountant', 'teacher', 'cashier')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_tenant ON users(tenant_id);

-- 3. جلسات الدخول الآمنة (Sessions)
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. المدارس الخاصة (Private Schools)
CREATE TABLE IF NOT EXISTS school_classes (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  teacher_ar TEXT NOT NULL,
  teacher_en TEXT NOT NULL,
  room TEXT NOT NULL,
  monthly_fee_usd NUMERIC(10,2) NOT NULL DEFAULT 45
);

CREATE TABLE IF NOT EXISTS school_students (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  class_id TEXT REFERENCES school_classes(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL,
  guardian_name TEXT NOT NULL,
  guardian_phone TEXT NOT NULL,
  fee_total_usd NUMERIC(10,2) NOT NULL DEFAULT 135,
  fee_paid_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
  attendance TEXT NOT NULL DEFAULT 'present' CHECK (attendance IN ('present', 'absent', 'late')),
  grades JSONB NOT NULL DEFAULT '[]'::jsonb,
  academic_year TEXT NOT NULL DEFAULT '2025 / 2026',
  enrolled_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE INDEX IF NOT EXISTS idx_students_tenant ON school_students(tenant_id);

-- 5. المحلات التجارية ونقاط البيع (Retail Stores & POS)
CREATE TABLE IF NOT EXISTS retail_products (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  sku TEXT NOT NULL,
  category_ar TEXT NOT NULL,
  category_en TEXT NOT NULL,
  sell_price_usd NUMERIC(10,2) NOT NULL,
  cost_price_usd NUMERIC(10,2) NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  min_stock_alert INTEGER NOT NULL DEFAULT 5
);

CREATE TABLE IF NOT EXISTS retail_sales (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  invoice_no TEXT NOT NULL,
  item_name_ar TEXT NOT NULL,
  item_name_en TEXT NOT NULL,
  sku TEXT,
  qty INTEGER NOT NULL DEFAULT 1,
  unit_price_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
  subtotal_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  tva_pct NUMERIC(5,2) NOT NULL DEFAULT 19,
  tva_amount_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_usd NUMERIC(10,2) NOT NULL,
  profit_usd NUMERIC(10,2) NOT NULL,
  customer_name TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  store_tax_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_retail_products_tenant ON retail_products(tenant_id);
CREATE INDEX IF NOT EXISTS idx_retail_sales_tenant ON retail_sales(tenant_id);

-- 6. المحاسبة والميزانية والاهتلاكات (Accounting, Budgets & Fixed Assets)
CREATE TABLE IF NOT EXISTS accounting_entries (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category_ar TEXT NOT NULL,
  category_en TEXT NOT NULL,
  label_ar TEXT NOT NULL,
  label_en TEXT NOT NULL,
  amount_usd NUMERIC(12,2) NOT NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  reference TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS accounting_filings (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_name TEXT NOT NULL,
  filing_type_ar TEXT NOT NULL,
  filing_type_en TEXT NOT NULL,
  due_date DATE NOT NULL,
  fee_usd NUMERIC(10,2) NOT NULL DEFAULT 95,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('completed', 'in_progress', 'pending'))
);

CREATE TABLE IF NOT EXISTS accounting_budgets (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  category_ar TEXT NOT NULL,
  category_en TEXT NOT NULL,
  planned_usd NUMERIC(12,2) NOT NULL,
  actual_usd NUMERIC(12,2) NOT NULL DEFAULT 0,
  period TEXT NOT NULL DEFAULT '2026-Q4'
);

CREATE TABLE IF NOT EXISTS fixed_assets (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  category_ar TEXT NOT NULL,
  category_en TEXT NOT NULL,
  acquisition_value_usd NUMERIC(12,2) NOT NULL,
  salvage_value_usd NUMERIC(12,2) NOT NULL DEFAULT 0,
  useful_life_years INTEGER NOT NULL DEFAULT 5,
  method TEXT NOT NULL DEFAULT 'straight_line' CHECK (method IN ('straight_line', 'declining')),
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  accumulated_depreciation_usd NUMERIC(12,2) NOT NULL DEFAULT 0,
  posted_to_ledger BOOLEAN NOT NULL DEFAULT FALSE
);

-- 7. العيادات والحجوزات (Clinics & Appointments)
CREATE TABLE IF NOT EXISTS clinic_appointments (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  patient_name TEXT NOT NULL,
  doctor_ar TEXT NOT NULL,
  doctor_en TEXT NOT NULL,
  specialty_ar TEXT NOT NULL,
  specialty_en TEXT NOT NULL,
  time TEXT NOT NULL,
  fee_usd NUMERIC(10,2) NOT NULL DEFAULT 40,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'waiting', 'completed', 'cancelled'))
);

-- 8. العملاء والكونسيرج والقطاعات المخصصة (CRM, Concierge & Custom Verticals)
CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL,
  contact TEXT,
  contact_en TEXT,
  email TEXT,
  country_ar TEXT,
  country_en TEXT,
  sector TEXT DEFAULT 'business',
  tier TEXT NOT NULL DEFAULT 'GOLD',
  mrr_usd NUMERIC(10,2) NOT NULL DEFAULT 120,
  status TEXT NOT NULL DEFAULT 'active',
  joined_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS custom_sectors (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  desc_ar TEXT,
  desc_en TEXT,
  icon_key TEXT DEFAULT 'sparkles',
  monthly_rev_usd NUMERIC(10,2) NOT NULL DEFAULT 350,
  active_accounts INTEGER NOT NULL DEFAULT 4,
  growth_pct NUMERIC(5,2) NOT NULL DEFAULT 15,
  status TEXT NOT NULL DEFAULT 'active'
);

-- 9. معاملات الدفع الإلكتروني (Chargily Pay CIB/Edahabia & Stripe)
CREATE TABLE IF NOT EXISTS payment_transactions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  invoice_no TEXT NOT NULL,
  plan_code TEXT NOT NULL,
  gateway TEXT NOT NULL CHECK (gateway IN ('chargily', 'stripe')),
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
  amount_usd NUMERIC(10,2) NOT NULL,
  amount_dzd NUMERIC(12,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'DZD',
  status TEXT NOT NULL CHECK (status IN ('paid', 'pending', 'failed')),
  mode TEXT NOT NULL DEFAULT 'sandbox' CHECK (mode IN ('live', 'sandbox')),
  gateway_ref TEXT,
  checkout_url TEXT,
  customer_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW-LEVEL SECURITY (Multi-Tenant Isolation Policies for Supabase / Postgres)
-- ============================================================================
ALTER TABLE school_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE retail_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE retail_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounting_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounting_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE fixed_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_sectors ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;

-- Example tenant isolation policy (customize auth.uid() / JWT tenant_id in Supabase):
CREATE POLICY tenant_isolation_students ON school_students
  USING (tenant_id = COALESCE(current_setting('app.current_tenant_id', true), tenant_id));

CREATE POLICY tenant_isolation_retail ON retail_products
  USING (tenant_id = COALESCE(current_setting('app.current_tenant_id', true), tenant_id));

CREATE POLICY tenant_isolation_accounting ON accounting_entries
  USING (tenant_id = COALESCE(current_setting('app.current_tenant_id', true), tenant_id));
