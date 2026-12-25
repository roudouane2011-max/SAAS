/**
 * EL GOLEA CLOUD — Drizzle ORM PostgreSQL 16 Schema Definition
 * Matches database/schema.sql 1-to-1. Supports strict multi-tenant RLS,
 * Multi-App Marketplace entitlements, and Algeria-First / Global-Ready settings.
 */
import {
  pgTable,
  text,
  boolean,
  integer,
  numeric,
  timestamp,
  date,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: text('full_name').notNull(),
  fullNameFr: text('full_name_fr'),
  fullNameEn: text('full_name_en'),
  locale: text('locale').notNull().default('ar'),
  isSuperAdmin: boolean('is_super_admin').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const organizations = pgTable('organizations', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  legalNameAr: text('legal_name_ar').notNull(),
  legalNameFr: text('legal_name_fr'),
  legalNameEn: text('legal_name_en'),
  industry: text('industry').notNull().default('business'),
  countryCode: text('country_code').notNull().default('DZ'),
  timezone: text('timezone').notNull().default('Africa/Algiers'),
  taxLabel: text('tax_label').notNull().default('TVA'),
  isolationTier: text('isolation_tier').notNull().default('shared_rls'),
  dedicatedDbDsn: text('dedicated_db_dsn'),
  nif: text('nif'),
  rc: text('rc'),
  nis: text('nis'),
  ai: text('ai'),
  tvaRate: numeric('tva_rate', { precision: 5, scale: 2 }).notNull().default('19.00'),
  defaultCurrency: text('default_currency').notNull().default('DZD'),
  defaultLocale: text('default_locale').notNull().default('ar'),
  phone: text('phone'),
  address: text('address'),
  customDomain: text('custom_domain'),
  planCode: text('plan_code').notNull().default('BIZFLOW_PRO'),
  subscriptionStatus: text('subscription_status').notNull().default('trial'),
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
  subscriptionEndsAt: timestamp('subscription_ends_at', { withTimezone: true }),
  paymentProvider: text('payment_provider').notNull().default('chargily'),
  legacySchoolIsolated: boolean('legacy_school_isolated').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const branches = pgTable(
  'branches',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    nameAr: text('name_ar').notNull(),
    nameFr: text('name_fr'),
    nameEn: text('name_en'),
    city: text('city'),
    address: text('address'),
    phone: text('phone'),
    isMain: boolean('is_main').notNull().default(false),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_branches_org').on(t.organizationId),
    uniqueIndex('uq_branches_org_code').on(t.organizationId, t.code),
  ]
);

export const organizationMembers = pgTable(
  'organization_members',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    fullName: text('full_name').notNull(),
    email: text('email').notNull(),
    role: text('role').notNull(),
    branchId: text('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('active'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_org_members_org').on(t.organizationId),
    index('idx_org_members_user').on(t.userId),
    uniqueIndex('uq_org_members_org_email').on(t.organizationId, t.email),
  ]
);

export const appsCatalog = pgTable('apps_catalog', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  nameAr: text('name_ar').notNull(),
  nameFr: text('name_fr').notNull(),
  nameEn: text('name_en').notNull(),
  taglineAr: text('tagline_ar').notNull(),
  taglineFr: text('tagline_fr').notNull(),
  taglineEn: text('tagline_en').notNull(),
  descriptionAr: text('description_ar').notNull(),
  descriptionFr: text('description_fr').notNull(),
  descriptionEn: text('description_en').notNull(),
  category: text('category').notNull(),
  version: text('version').notNull().default('1.0.0'),
  status: text('status').notNull().default('available'),
  isFlagship: boolean('is_flagship').notNull().default(false),
  monthlyPriceUsd: numeric('monthly_price_usd', { precision: 10, scale: 2 }).notNull().default('29.00'),
  yearlyPriceUsd: numeric('yearly_price_usd', { precision: 10, scale: 2 }).notNull().default('290.00'),
  trialDays: integer('trial_days').notNull().default(14),
  supportedModules: jsonb('supported_modules').notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tenantAppSubscriptions = pgTable(
  'tenant_app_subscriptions',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    appId: text('app_id')
      .notNull()
      .references(() => appsCatalog.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('trial'),
    version: text('version').notNull().default('1.0.0'),
    isolationTier: text('isolation_tier').notNull().default('shared_rls'),
    enabledModules: jsonb('enabled_modules').notNull().default([]),
    customFields: jsonb('custom_fields').notNull().default([]),
    provisionedAt: timestamp('provisioned_at', { withTimezone: true }).notNull().defaultNow(),
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => [
    index('idx_tenant_apps_org').on(t.organizationId),
    uniqueIndex('uq_tenant_apps_org_app').on(t.organizationId, t.appId),
  ]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    userName: text('user_name').notNull(),
    userRole: text('user_role').notNull(),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id'),
    summaryAr: text('summary_ar').notNull(),
    summaryFr: text('summary_fr'),
    summaryEn: text('summary_en'),
    details: jsonb('details'),
    ipAddress: text('ip_address'),
    status: text('status').notNull().default('success'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_audit_org_time').on(t.organizationId, t.createdAt)]
);

export const paymentTransactions = pgTable(
  'payment_transactions',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    appId: text('app_id').references(() => appsCatalog.id, { onDelete: 'set null' }),
    invoiceNo: text('invoice_no').notNull().unique(),
    planCode: text('plan_code').notNull(),
    gateway: text('gateway').notNull(),
    billingCycle: text('billing_cycle').notNull(),
    amountUsd: numeric('amount_usd', { precision: 12, scale: 2 }).notNull(),
    amountDzd: numeric('amount_dzd', { precision: 14, scale: 2 }).notNull(),
    currency: text('currency').notNull(),
    status: text('status').notNull(),
    gatewayRef: text('gateway_ref'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_payments_org').on(t.organizationId)]
);

export const crmContacts = pgTable(
  'crm_contacts',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    company: text('company'),
    phone: text('phone'),
    email: text('email'),
    nif: text('nif'),
    notes: text('notes'),
    customValues: jsonb('custom_values').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_crm_contacts_org').on(t.organizationId)]
);

export const catalogItems = pgTable(
  'catalog_items',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    sku: text('sku').notNull(),
    itemType: text('item_type').notNull(),
    nameAr: text('name_ar').notNull(),
    nameFr: text('name_fr'),
    nameEn: text('name_en'),
    buyPrice: numeric('buy_price', { precision: 14, scale: 2 }).notNull().default('0'),
    sellPrice: numeric('sell_price', { precision: 14, scale: 2 }).notNull().default('0'),
    tvaRate: numeric('tva_rate', { precision: 5, scale: 2 }).notNull().default('19.00'),
    stock: numeric('stock', { precision: 12, scale: 3 }).notNull().default('0'),
    minStockAlert: numeric('min_stock_alert', { precision: 12, scale: 3 }).notNull().default('5'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_catalog_org').on(t.organizationId),
    uniqueIndex('uq_catalog_org_sku').on(t.organizationId, t.sku),
  ]
);

export const salesDocuments = pgTable(
  'sales_documents',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: text('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    contactId: text('contact_id').references(() => crmContacts.id, { onDelete: 'set null' }),
    docType: text('doc_type').notNull(),
    docNumber: text('doc_number').notNull(),
    currency: text('currency').notNull().default('DZD'),
    issueDate: date('issue_date').notNull(),
    dueDate: date('due_date'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull().default('0'),
    discountTotal: numeric('discount_total', { precision: 14, scale: 2 }).notNull().default('0'),
    tvaTotal: numeric('tva_total', { precision: 14, scale: 2 }).notNull().default('0'),
    grandTotal: numeric('grand_total', { precision: 14, scale: 2 }).notNull().default('0'),
    amountPaid: numeric('amount_paid', { precision: 14, scale: 2 }).notNull().default('0'),
    status: text('status').notNull().default('draft'),
    metadata: jsonb('metadata').notNull().default({}),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_sales_docs_org').on(t.organizationId, t.createdAt),
    uniqueIndex('uq_sales_docs_org_type_no').on(t.organizationId, t.docType, t.docNumber),
  ]
);

export const financeTransactions = pgTable(
  'finance_transactions',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: text('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    direction: text('direction').notNull(),
    accountType: text('account_type').notNull().default('cash'),
    category: text('category').notNull(),
    label: text('label').notNull(),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    currency: text('currency').notNull().default('DZD'),
    reference: text('reference'),
    txnDate: date('txn_date').notNull(),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_finance_org').on(t.organizationId, t.txnDate)]
);

export const bizflowQuotes = pgTable(
  'bizflow_quotes',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    quoteNo: text('quote_no').notNull(),
    contactId: text('contact_id').references(() => crmContacts.id, { onDelete: 'set null' }),
    clientName: text('client_name').notNull(),
    verticalType: text('vertical_type').notNull().default('grocery'),
    items: jsonb('items').notNull().default([]),
    subtotalUsd: numeric('subtotal_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    tvaPct: numeric('tva_pct', { precision: 5, scale: 2 }).notNull().default('19.00'),
    totalUsd: numeric('total_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    status: text('status').notNull().default('draft'),
    validUntil: date('valid_until'),
    convertedInvoiceNo: text('converted_invoice_no'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_quotes_org').on(t.organizationId, t.createdAt),
    uniqueIndex('uq_quotes_org_no').on(t.organizationId, t.quoteNo),
  ]
);

export const bizflowPurchases = pgTable(
  'bizflow_purchases',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: text('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    purchaseNo: text('purchase_no').notNull(),
    supplierName: text('supplier_name').notNull(),
    productId: text('product_id').references(() => catalogItems.id, { onDelete: 'set null' }),
    productNameAr: text('product_name_ar').notNull(),
    productNameEn: text('product_name_en').notNull(),
    qty: numeric('qty', { precision: 12, scale: 3 }).notNull().default('1'),
    unitCostUsd: numeric('unit_cost_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    totalCostUsd: numeric('total_cost_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    tvaPct: numeric('tva_pct', { precision: 5, scale: 2 }).notNull().default('19.00'),
    verticalType: text('vertical_type').notNull().default('grocery'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_purchases_org').on(t.organizationId, t.createdAt),
    uniqueIndex('uq_purchases_org_no').on(t.organizationId, t.purchaseNo),
  ]
);

export const bizflowInstallments = pgTable(
  'bizflow_installments',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    planNo: text('plan_no').notNull(),
    saleId: text('sale_id'),
    invoiceNo: text('invoice_no'),
    contactId: text('contact_id').references(() => crmContacts.id, { onDelete: 'set null' }),
    clientName: text('client_name').notNull(),
    clientPhone: text('client_phone'),
    titleAr: text('title_ar').notNull(),
    productNameAr: text('product_name_ar').notNull(),
    verticalType: text('vertical_type').notNull().default('wholesale'),
    totalAmountUsd: numeric('total_amount_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    downPaymentUsd: numeric('down_payment_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    paidAmountUsd: numeric('paid_amount_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    remainingUsd: numeric('remaining_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    installmentsCount: integer('installments_count').notNull().default(3),
    installmentAmountUsd: numeric('installment_amount_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    paidInstallmentsCount: integer('paid_installments_count').notNull().default(0),
    nextDueDate: date('next_due_date'),
    status: text('status').notNull().default('active'),
    paymentHistory: jsonb('payment_history').notNull().default([]),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_installments_org').on(t.organizationId, t.createdAt),
    uniqueIndex('uq_installments_org_no').on(t.organizationId, t.planNo),
  ]
);

export const bizflowPhoneRepairs = pgTable(
  'bizflow_phone_repairs',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    ticketNo: text('ticket_no').notNull(),
    contactId: text('contact_id').references(() => crmContacts.id, { onDelete: 'set null' }),
    clientName: text('client_name').notNull(),
    clientPhone: text('client_phone'),
    deviceModel: text('device_model').notNull(),
    imei: text('imei'),
    faultDescription: text('fault_description').notNull(),
    repairCostUsd: numeric('repair_cost_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    partsCostUsd: numeric('parts_cost_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    advanceDepositUsd: numeric('advance_deposit_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    warrantyDays: integer('warranty_days').notNull().default(30),
    technicianName: text('technician_name').notNull().default('فني الصيانة'),
    status: text('status').notNull().default('received'),
    spareProductId: text('spare_product_id').references(() => catalogItems.id, { onDelete: 'set null' }),
    deliveredInvoiceNo: text('delivered_invoice_no'),
    notes: text('notes'),
    deliveredAt: date('delivered_at'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_repairs_org').on(t.organizationId, t.createdAt),
    uniqueIndex('uq_repairs_org_no').on(t.organizationId, t.ticketNo),
  ]
);

export const bizflowStockMovements = pgTable(
  'bizflow_stock_movements',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    productId: text('product_id').references(() => catalogItems.id, { onDelete: 'set null' }),
    productNameAr: text('product_name_ar').notNull(),
    sku: text('sku').notNull(),
    type: text('type').notNull(),
    qty: numeric('qty', { precision: 12, scale: 3 }).notNull().default('0'),
    previousStock: numeric('previous_stock', { precision: 12, scale: 3 }).notNull().default('0'),
    newStock: numeric('new_stock', { precision: 12, scale: 3 }).notNull().default('0'),
    branchId: text('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    fromBranchId: text('from_branch_id').references(() => branches.id, { onDelete: 'set null' }),
    toBranchId: text('to_branch_id').references(() => branches.id, { onDelete: 'set null' }),
    reason: text('reason').notNull(),
    unitCostUsd: numeric('unit_cost_usd', { precision: 14, scale: 2 }),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_stock_mov_org').on(t.organizationId, t.createdAt)]
);

export const bizflowCustomReports = pgTable(
  'bizflow_custom_reports',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    reportCode: text('report_code').notNull(),
    titleAr: text('title_ar').notNull(),
    titleFr: text('title_fr'),
    titleEn: text('title_en').notNull(),
    appId: text('app_id').notNull().default('app-ai-builder'),
    dataset: text('dataset').notNull(),
    groupBy: text('group_by').notNull().default('none'),
    metric: text('metric').notNull().default('sum_total'),
    dateRange: text('date_range').notNull().default('all'),
    isPinned: boolean('is_pinned').notNull().default(false),
    lastRunAt: text('last_run_at'),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_custom_reports_org').on(t.organizationId, t.createdAt),
    uniqueIndex('uq_custom_reports_org_code').on(t.organizationId, t.reportCode),
  ]
);

export const bizflowWorkflows = pgTable(
  'bizflow_workflows',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    workflowCode: text('workflow_code').notNull(),
    nameAr: text('name_ar').notNull(),
    nameFr: text('name_fr'),
    nameEn: text('name_en').notNull(),
    appId: text('app_id').notNull().default('app-ai-builder'),
    triggerEvent: text('trigger_event').notNull(),
    actionType: text('action_type').notNull(),
    thresholdValue: numeric('threshold_value', { precision: 14, scale: 2 }).notNull().default('5'),
    enabled: boolean('enabled').notNull().default(true),
    runCount: integer('run_count').notNull().default(0),
    lastRunAt: text('last_run_at'),
    executionLog: jsonb('execution_log').notNull().default([]),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_workflows_org').on(t.organizationId, t.createdAt),
    uniqueIndex('uq_workflows_org_code').on(t.organizationId, t.workflowCode),
  ]
);

export const bizflowNotifications = pgTable(
  'bizflow_notifications',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    severity: text('severity').notNull().default('info'),
    category: text('category').notNull().default('ops'),
    titleAr: text('title_ar').notNull(),
    titleFr: text('title_fr'),
    titleEn: text('title_en').notNull(),
    messageAr: text('message_ar').notNull(),
    messageEn: text('message_en').notNull(),
    targetTab: text('target_tab').notNull().default('dashboard'),
    read: boolean('read').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_notifications_org').on(t.organizationId, t.read, t.createdAt)]
);

export const aiSandboxProposals = pgTable(
  'ai_sandbox_proposals',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    proposalCode: text('proposal_code').notNull(),
    targetAppId: text('target_app_id').notNull().default('app-ai-builder'),
    titleAr: text('title_ar').notNull(),
    titleEn: text('title_en').notNull(),
    promptSummary: text('prompt_summary').notNull(),
    sandboxSpec: text('sandbox_spec').notNull(),
    status: text('status').notNull().default('pending_review'),
    safetyChecks: jsonb('safety_checks').notNull().default({}),
    reviewedBy: text('reviewed_by'),
    reviewNote: text('review_note'),
    touchesProductionDbDirectly: boolean('touches_production_db_directly').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_sandbox_proposals_org').on(t.organizationId, t.status, t.createdAt),
    uniqueIndex('uq_sandbox_proposals_org_code').on(t.organizationId, t.proposalCode),
  ]
);

// Phase 6 — EL GOLEA DEV Heritage Commerce Pro Suite (6 tables -> 27 tables / 24 RLS policies)
export const bizflowParkedSales = pgTable(
  'bizflow_parked_sales',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    parkCode: text('park_code').notNull(),
    label: text('label').notNull(),
    clientName: text('client_name'),
    items: jsonb('items').notNull().default([]),
    itemCount: integer('item_count').notNull().default(0),
    subtotalUsd: numeric('subtotal_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    status: text('status').notNull().default('parked'),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_parked_sales_org').on(t.organizationId, t.status, t.createdAt),
    uniqueIndex('uq_parked_sales_org_code').on(t.organizationId, t.parkCode),
  ]
);

export const bizflowCashSessions = pgTable(
  'bizflow_cash_sessions',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    sessionNo: text('session_no').notNull(),
    cashierName: text('cashier_name').notNull(),
    branchName: text('branch_name').notNull().default('الفرع الرئيسي'),
    openingFloatDzd: numeric('opening_float_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    cashSalesDzd: numeric('cash_sales_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    expectedCashDzd: numeric('expected_cash_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    countedCashDzd: numeric('counted_cash_dzd', { precision: 14, scale: 2 }),
    varianceDzd: numeric('variance_dzd', { precision: 14, scale: 2 }),
    status: text('status').notNull().default('open'),
    openedAt: text('opened_at').notNull(),
    closedAt: text('closed_at'),
  },
  (t) => [
    index('idx_cash_sessions_org').on(t.organizationId, t.status, t.openedAt),
    uniqueIndex('uq_cash_sessions_org_no').on(t.organizationId, t.sessionNo),
  ]
);

export const bizflowReturns = pgTable(
  'bizflow_returns',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    returnNo: text('return_no').notNull(),
    invoiceNo: text('invoice_no').notNull(),
    saleId: text('sale_id'),
    productId: text('product_id'),
    productNameAr: text('product_name_ar').notNull(),
    qty: numeric('qty', { precision: 12, scale: 3 }).notNull().default('1'),
    refundAmountUsd: numeric('refund_amount_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    reason: text('reason').notNull(),
    managerApproved: boolean('manager_approved').notNull().default(true),
    restocked: boolean('restocked').notNull().default(true),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_returns_org').on(t.organizationId, t.createdAt),
    uniqueIndex('uq_returns_org_no').on(t.organizationId, t.returnNo),
  ]
);

export const bizflowApprovals = pgTable(
  'bizflow_approvals',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    requestCode: text('request_code').notNull(),
    requestType: text('request_type').notNull(),
    summaryAr: text('summary_ar').notNull(),
    amountUsd: numeric('amount_usd', { precision: 14, scale: 2 }).notNull().default('0'),
    idempotencyKey: text('idempotency_key'),
    status: text('status').notNull().default('pending'),
    requestedBy: text('requested_by').notNull(),
    decidedBy: text('decided_by'),
    decisionNote: text('decision_note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_approvals_org').on(t.organizationId, t.status, t.createdAt),
    uniqueIndex('uq_approvals_org_code').on(t.organizationId, t.requestCode),
  ]
);

export const bizflowFlexyLedger = pgTable(
  'bizflow_flexy_ledger',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    operatorCode: text('operator_code').notNull(),
    operatorName: text('operator_name').notNull(),
    txType: text('tx_type').notNull(),
    phoneNumber: text('phone_number'),
    amountDzd: numeric('amount_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    commissionDzd: numeric('commission_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    balanceAfterDzd: numeric('balance_after_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    cashierName: text('cashier_name'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_flexy_ledger_org').on(t.organizationId, t.operatorCode, t.createdAt)]
);

export const bizflowProRecords = pgTable(
  'bizflow_pro_records',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    recordType: text('record_type').notNull(),
    code: text('code').notNull(),
    status: text('status').notNull().default('active'),
    payload: jsonb('payload').notNull().default({}),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_pro_records_org_type').on(t.organizationId, t.recordType, t.createdAt),
    uniqueIndex('uq_pro_records_org_code').on(t.organizationId, t.recordType, t.code),
  ]
);

// Phase 6 Wave 6C — ClinicPro Heritage Suite (4 tables)
export const clinicPublicBookings = pgTable(
  'clinic_public_bookings',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    bookingCode: text('booking_code').notNull(),
    patientName: text('patient_name').notNull(),
    phoneNormalized: text('phone_normalized').notNull(),
    birthDate: text('birth_date'),
    visitDate: text('visit_date').notNull(),
    visitTime: text('visit_time').notNull(),
    reason: text('reason'),
    matchedExistingPatient: boolean('matched_existing_patient').notNull().default(false),
    bookingSource: text('booking_source').notNull().default('PUBLIC_ONLINE'),
    status: text('status').notNull().default('BOOKED'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_clinic_bookings_org').on(t.organizationId, t.visitDate, t.status),
    uniqueIndex('uq_clinic_bookings_org_code').on(t.organizationId, t.bookingCode),
  ]
);

export const clinicDentalRecords = pgTable(
  'clinic_dental_records',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    patientName: text('patient_name').notNull(),
    dentition: text('dentition').notNull().default('ADULT'),
    toothNumber: integer('tooth_number').notNull(),
    condition: text('condition').notNull().default('HEALTHY'),
    note: text('note'),
    labOrder: jsonb('lab_order'),
    updatedBy: text('updated_by'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_clinic_dental_org').on(t.organizationId, t.patientName, t.toothNumber)]
);

export const clinicPrescriptions = pgTable(
  'clinic_prescriptions',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    rxNo: text('rx_no').notNull(),
    patientName: text('patient_name').notNull(),
    patientPhone: text('patient_phone'),
    doctorName: text('doctor_name').notNull(),
    items: jsonb('items').notNull().default([]),
    notes: text('notes'),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_clinic_rx_org').on(t.organizationId, t.createdAt),
    uniqueIndex('uq_clinic_rx_org_no').on(t.organizationId, t.rxNo),
  ]
);

export const clinicRemindersLog = pgTable(
  'clinic_reminders_log',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    bookingCode: text('booking_code'),
    patientName: text('patient_name').notNull(),
    phoneNormalized: text('phone_normalized').notNull(),
    channel: text('channel').notNull(),
    messageText: text('message_text').notNull(),
    waLink: text('wa_link'),
    status: text('status').notNull().default('sent'),
    dedupeKey: text('dedupe_key').notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_clinic_rem_org').on(t.organizationId, t.dedupeKey, t.sentAt)]
);

// Phase 6 Wave 6D — Wassalni 58 Heritage Delivery & Drivers Engine (3 tables)
export const deliveryDrivers = pgTable(
  'delivery_drivers',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    driverCode: text('driver_code').notNull(),
    fullName: text('full_name').notNull(),
    phoneNormalized: text('phone_normalized').notNull(),
    vehicleType: text('vehicle_type').notNull().default('moto'),
    wilayaCode: text('wilaya_code').notNull().default('47'),
    commune: text('commune').notNull(),
    status: text('status').notNull().default('available'),
    rating: numeric('rating', { precision: 3, scale: 2 }).notNull().default('4.90'),
    completedDeliveries: integer('completed_deliveries').notNull().default(0),
    walletBalanceDzd: numeric('wallet_balance_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    totalEarningsDzd: numeric('total_earnings_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_delivery_drivers_org').on(t.organizationId, t.status, t.wilayaCode),
    uniqueIndex('uq_delivery_drivers_org_code').on(t.organizationId, t.driverCode),
  ]
);

export const deliveryOrders = pgTable(
  'delivery_orders',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    orderNo: text('order_no').notNull(),
    orderType: text('order_type').notNull().default('local'),
    senderName: text('sender_name').notNull(),
    senderPhone: text('sender_phone').notNull(),
    pickupWilaya: text('pickup_wilaya').notNull(),
    pickupCommune: text('pickup_commune').notNull(),
    receiverName: text('receiver_name').notNull(),
    receiverPhone: text('receiver_phone').notNull(),
    dropoffWilaya: text('dropoff_wilaya').notNull(),
    dropoffCommune: text('dropoff_commune').notNull(),
    packageDesc: text('package_desc').notNull(),
    vehicleType: text('vehicle_type').notNull().default('moto'),
    distanceKm: numeric('distance_km', { precision: 10, scale: 2 }).notNull().default('0'),
    baseFareDzd: numeric('base_fare_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    perKmRateDzd: numeric('per_km_rate_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    intercitySurchargeDzd: numeric('intercity_surcharge_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    promoCode: text('promo_code'),
    discountDzd: numeric('discount_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    totalPriceDzd: numeric('total_price_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    driverShareDzd: numeric('driver_share_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    etaMinutes: integer('eta_minutes').notNull().default(30),
    assignedDriverId: text('assigned_driver_id'),
    status: text('status').notNull().default('pending'),
    paymentMethod: text('payment_method').notNull().default('cash_on_delivery'),
    routeWaypoints: jsonb('route_waypoints').notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_delivery_orders_org').on(t.organizationId, t.status, t.createdAt),
    uniqueIndex('uq_delivery_orders_org_no').on(t.organizationId, t.orderNo),
  ]
);

export const deliveryPromos = pgTable(
  'delivery_promos',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    discountType: text('discount_type').notNull().default('percent'),
    value: numeric('value', { precision: 10, scale: 2 }).notNull(),
    maxDiscountDzd: numeric('max_discount_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    usageLimit: integer('usage_limit').notNull().default(100),
    usedCount: integer('used_count').notNull().default(0),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('uq_delivery_promos_org_code').on(t.organizationId, t.code)]
);

// Phase 6 — Bookstore & Supermarket Pro (3 tables)
export const marketBatches = pgTable(
  'market_batches',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    sku: text('sku').notNull(),
    barcode: text('barcode').notNull(),
    nameAr: text('name_ar').notNull(),
    category: text('category').notNull().default('grocery'),
    unit: text('unit').notNull().default('unit'),
    lotNo: text('lot_no'),
    expiryDate: text('expiry_date'),
    stockQty: numeric('stock_qty', { precision: 12, scale: 3 }).notNull().default('0'),
    minStockAlert: numeric('min_stock_alert', { precision: 12, scale: 3 }).notNull().default('5'),
    costPriceDzd: numeric('cost_price_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    sellPriceDzd: numeric('sell_price_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    meta: jsonb('meta').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_market_batches_org').on(t.organizationId, t.category, t.expiryDate),
    uniqueIndex('uq_market_batches_org_sku_lot').on(t.organizationId, t.sku, t.lotNo),
  ]
);

export const marketPromotions = pgTable(
  'market_promotions',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    promoCode: text('promo_code').notNull(),
    nameAr: text('name_ar').notNull(),
    sku: text('sku'),
    discountPct: numeric('discount_pct', { precision: 5, scale: 2 }).notNull().default('10'),
    promoPriceDzd: numeric('promo_price_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('uq_market_promos_org_code').on(t.organizationId, t.promoCode)]
);

export const marketSuppliers = pgTable(
  'market_suppliers',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    supplierCode: text('supplier_code').notNull(),
    nameAr: text('name_ar').notNull(),
    phone: text('phone').notNull(),
    category: text('category').notNull().default('grocery'),
    wilayaCode: text('wilaya_code').notNull().default('47'),
    balanceDzd: numeric('balance_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    leadDays: integer('lead_days').notNull().default(2),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('uq_market_suppliers_org_code').on(t.organizationId, t.supplierCode)]
);

// Phase 6 Wave 6E — School SaaS Pro + Safe CSV/Excel Import + AI Supplier Invoice Scanner (4 tables -> 41 tables / 38 RLS policies)
export const schoolImportBatches = pgTable(
  'school_import_batches',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    batchCode: text('batch_code').notNull(),
    dataset: text('dataset').notNull(),
    fileName: text('file_name').notNull(),
    mode: text('mode').notNull().default('preview'),
    totalRows: integer('total_rows').notNull().default(0),
    validRows: integer('valid_rows').notNull().default(0),
    invalidRows: integer('invalid_rows').notNull().default(0),
    formulaInjectionBlocked: integer('formula_injection_blocked').notNull().default(0),
    rowsPreview: jsonb('rows_preview').notNull().default([]),
    errors: jsonb('errors').notNull().default([]),
    committedBy: text('committed_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('uq_school_import_org_code').on(t.organizationId, t.batchCode)]
);

export const schoolTuitionFees = pgTable(
  'school_tuition_fees',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    receiptNo: text('receipt_no').notNull(),
    studentName: text('student_name').notNull(),
    classNameAr: text('class_name_ar').notNull(),
    termAr: text('term_ar').notNull(),
    amountDzd: numeric('amount_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    paidDzd: numeric('paid_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    remainingDzd: numeric('remaining_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    status: text('status').notNull().default('paid'),
    paymentMethod: text('payment_method').notNull().default('cash'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('uq_school_tuition_org_no').on(t.organizationId, t.receiptNo)]
);

export const aiSupplierInvoices = pgTable(
  'ai_supplier_invoices',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    scanCode: text('scan_code').notNull(),
    supplierName: text('supplier_name').notNull(),
    invoiceNo: text('invoice_no').notNull(),
    invoiceDate: text('invoice_date').notNull(),
    supplierNif: text('supplier_nif'),
    sha256Hash: text('sha256_hash').notNull(),
    subtotalHtDzd: numeric('subtotal_ht_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    tvaDzd: numeric('tva_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    totalTtcDzd: numeric('total_ttc_dzd', { precision: 14, scale: 2 }).notNull().default('0'),
    parsedItems: jsonb('parsed_items').notNull().default([]),
    status: text('status').notNull().default('scanned'),
    appliedPurchaseNo: text('applied_purchase_no'),
    rawTextPreview: text('raw_text_preview'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_ai_invoices_org').on(t.organizationId, t.status, t.createdAt),
    uniqueIndex('uq_ai_invoices_org_code').on(t.organizationId, t.scanCode),
    uniqueIndex('uq_ai_invoices_org_sha').on(t.organizationId, t.sha256Hash),
  ]
);

export const supplierProductAliases = pgTable(
  'supplier_product_aliases',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    supplierName: text('supplier_name').notNull(),
    rawLabel: text('raw_label').notNull(),
    rawLabelNorm: text('raw_label_norm').notNull(),
    mappedSku: text('mapped_sku').notNull(),
    mappedProductNameAr: text('mapped_product_name_ar').notNull(),
    timesUsed: integer('times_used').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('uq_supplier_aliases_org_key').on(t.organizationId, t.supplierName, t.rawLabelNorm)]
);
