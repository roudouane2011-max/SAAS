export type VipTheme = 'gold' | 'emerald' | 'sapphire' | 'ivory';
export type ThemeMode = 'light' | 'dark';
export type Language = 'ar' | 'fr' | 'en';
export type Currency = 'DZD' | 'USD' | 'EUR';
export type NavTab =
  | 'dashboard'
  | 'marketplace'
  | 'pricing'
  | 'ai_builder'
  | 'organization'
  | 'hub'
  | 'commerce_pro'
  | 'schools'
  | 'school_saas_pro'
  | 'retail'
  | 'bookstore_market'
  | 'accounting'
  | 'clinics'
  | 'delivery_wassalni'
  | 'clients'
  | 'cloud'
  | 'billing'
  | 'operations'
  | 'launch_center'
  | 'dev_center'
  | 'ai_engineering'
  | 'dev_store'
  | 'my_programs'
  | 'owner_licensing'
  | 'portal'
  | 'auto_parts'
  | 'roadmap'
  | 'studio';

import type { CommerceVerticalId, PosPaymentMethod, RestaurantOrderMode } from './lib/commerceVerticals';

export type { CommerceVerticalId, PosPaymentMethod, RestaurantOrderMode };
export type OrgRole = 'founder' | 'owner' | 'admin' | 'accountant' | 'sales' | 'stock_mgr' | 'viewer';
export type ClientTier = 'DIAMOND' | 'PLATINUM' | 'GOLD' | 'PRO';
export type ClientStatus = 'vip_concierge' | 'active' | 'trial';
export type TaskStage = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'vip' | 'high' | 'medium';
export type TenantIndustry = 'schools' | 'retail' | 'accounting' | 'clinics' | 'business' | 'all-in-one';
export type IsolationTier = 'shared_rls' | 'dedicated_db';
export type AppCatalogCategory = 'business' | 'education' | 'retail' | 'healthcare' | 'ai_platform';

export interface NoCodeCustomField {
  key: string;
  labelAr: string;
  labelFr?: string;
  labelEn: string;
  type: 'text' | 'number' | 'date';
  required: boolean;
}

export interface SaasAppDefinition {
  id: string;
  slug: string;
  nameAr: string;
  nameFr: string;
  nameEn: string;
  taglineAr: string;
  taglineFr: string;
  taglineEn: string;
  descriptionAr: string;
  descriptionFr: string;
  descriptionEn: string;
  category: AppCatalogCategory;
  version: string;
  status: 'available' | 'beta' | 'coming_soon';
  isFlagship: boolean;
  monthlyPriceUsd: number;
  yearlyPriceUsd: number;
  trialDays: number;
  supportedModules: { id: string; labelAr: string; labelFr: string; labelEn: string; defaultOn: boolean }[];
  launchTab?: NavTab;
  legacyServerNote?: { ar: string; fr: string; en: string };
}

export interface TenantAppSubscription {
  id: string;
  organizationId: string;
  appId: string;
  status: 'trial' | 'active' | 'suspended' | 'cancelled';
  version: string;
  isolationTier: IsolationTier;
  enabledModules: string[];
  customFields: NoCodeCustomField[];
  provisionedAt: string;
  trialEndsAt?: string;
  expiresAt?: string;
}

export interface MarketplaceAppItem extends SaasAppDefinition {
  isEnabled: boolean;
  entitlement: TenantAppSubscription | null;
  trialDaysLeft: number;
}

export interface PlatformOverview {
  platformName: string;
  platformLocation: string;
  totalOrganizations: number;
  totalProvisionedApps: number;
  availableCatalogApps: number;
  legacySchoolServerIsolated: boolean;
  database: {
    configured: boolean;
    connected: boolean;
    mode: string;
    orm: string;
    version?: string;
    rlsReady: boolean;
    schemaTables: number;
    lastCheckedAt?: string;
    lastSync?: {
      synced: boolean;
      executedAt: string;
      rlsPoliciesActive?: number;
      note?: string;
      reason?: string;
    } | null;
    message: string;
  };
  acerHostingGuardrails: {
    ramTotalGb: number;
    diskTotalGb: number;
    recommendedMaxContainers: number;
    localOllamaAllowedNow: boolean;
    ollamaRecommendationAr: string;
    ollamaRecommendationFr: string;
    ollamaRecommendationEn: string;
    tailscaleReady: boolean;
    offsiteBackupScript: string;
    monitoringScript: string;
    caddySubdomainPattern: string;
  };
}

export interface Tenant {
  id: string;
  slug: string;
  orgNameAr: string;
  orgNameFr?: string;
  orgNameEn: string;
  industry: TenantIndustry;
  planCode: string;
  subscriptionStatus: 'trial' | 'active' | 'past_due' | 'suspended' | 'cancelled';
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  paymentProvider: 'chargily' | 'stripe' | 'manual';
  customDomain?: string;
  countryCode?: 'DZ' | 'MA' | 'TN' | 'FR' | 'AE' | 'US';
  timezone?: string;
  taxLabel?: string;
  isolationTier?: IsolationTier;
  nif?: string;
  rc?: string;
  nis?: string;
  ai?: string;
  tvaRate?: number;
  defaultCurrency?: Currency;
  defaultLocale?: Language;
  phone?: string;
  address?: string;
  shopVertical?: CommerceVerticalId | 'all_commerce';
  shopVerticalCustomName?: string;
  shopCustomFieldLabel?: string;
  createdAt: string;
}

export interface UserOrgMembership {
  id: string;
  slug: string;
  orgNameAr: string;
  orgNameFr?: string;
  orgNameEn: string;
  industry: TenantIndustry;
  subscriptionStatus: string;
  role: OrgRole;
  isCurrent: boolean;
}

export interface Branch {
  id: string;
  organizationId: string;
  code: string;
  nameAr: string;
  nameFr?: string;
  nameEn: string;
  city: string;
  address: string;
  phone: string;
  isMain: boolean;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface OrgMember {
  id: string;
  organizationId: string;
  userId: string | null;
  fullName: string;
  email: string;
  role: OrgRole;
  branchId: string | null;
  status: 'active' | 'invited' | 'removed';
  joinedAt: string;
}

export interface AuditLogEntry {
  id: string;
  organizationId: string;
  userId: string;
  userName: string;
  userRole: string;
  action: string;
  entity: string;
  entityId: string | null;
  summaryAr: string;
  summaryFr?: string;
  summaryEn: string;
  details?: Record<string, unknown> | null;
  ip: string;
  status: 'success' | 'blocked' | 'denied';
  timestamp: string;
}

export interface RoleMetaItem {
  id: OrgRole;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  descAr: string;
  descFr: string;
  descEn: string;
  badgeClass: string;
}

// Wave 10 — server-derived entitlement (Phase 4 inventory + owner grants)
export interface EntitlementTenantRow {
  tenantId: string;
  orgNameAr?: string;
  orgNameEn?: string;
  classification: string;
  state: string;
  access: string;
  endsAt?: string | null;
  daysRemaining?: number | null;
}

export interface EntitlementInventory {
  generatedAt: string;
  policy: { graceDays?: number; enforcedAt?: string | null };
  summary: {
    total: number;
    byClassification: Record<string, number>;
    byAccess: Record<string, number>;
    needsClassification: number;
  };
  tenants: EntitlementTenantRow[];
}

export interface EntitlementGrant {
  id: string;
  tenantId: string;
  reason: string;
  days: number;
  expiresAt: string;
}

export interface TrialExceptionGrant {
  id: string;
  programId: string;
  reason: string;
}

export interface SubscriptionLifecycle {
  status: 'trial' | 'active' | 'past_due' | 'suspended' | 'cancelled';
  rawStatus: string;
  trialDaysLeft: number;
  daysRemaining: number;
  isReadOnlySuspended: boolean;
  gracePolicyDays: number;
  // Wave 10 entitlement (server-derived; optional for older payloads)
  classification?: string;
  accessLevel?: 'full' | 'readonly' | string;
  entitlementState?: string;
  graceDaysRemaining?: number;
  entitlementEnforced?: boolean;
  proofKind?: string;
  retentionDaysAfterSuspend: number;
  limits: {
    maxUsers: number;
    maxBranches: number;
    maxInvoicesMonthly: number;
    priceDzd: number;
    priceUsd: number;
  };
  usage: {
    users: number;
    branches: number;
  };
  quotaReached: {
    users: boolean;
    branches: boolean;
  };
}

export interface AuthUser {
  id: string;
  tenantId: string;
  fullName: string;
  fullNameFr?: string;
  fullNameEn?: string;
  email: string;
  role: OrgRole;
  locale?: Language;
  isDemoSession?: boolean;
}

export interface AuthInfo {
  user: AuthUser;
  tenant: Tenant;
  isAuthenticated: boolean;
  userOrganizations: UserOrgMembership[];
  permissions: string[];
  roleMeta: Record<string, RoleMetaItem>;
  rolePermissions: Record<string, string[]>;
  subscriptionLifecycle: SubscriptionLifecycle;
}

export interface BillingConfig {
  chargily: {
    configured: boolean;
    mode: 'live' | 'sandbox';
    currency: string;
    methods: string[];
    webhookUrl: string;
    hasWebhookSecret: boolean;
  };
  stripe: {
    configured: boolean;
    mode: 'live' | 'sandbox';
    currency: string;
    methods: string[];
    webhookUrl: string;
    hasWebhookSecret: boolean;
  };
  database: {
    postgresConfigured: boolean;
    supabaseConfigured: boolean;
    mode: string;
  };
}

export interface SaasSettings {
  brandNameAr: string;
  brandNameFr?: string;
  brandNameEn: string;
  taglineAr: string;
  taglineFr?: string;
  taglineEn: string;
  founderName: string;
  founderNameFr?: string;
  founderNameEn: string;
  founderEmail: string;
  theme: VipTheme;
  language: Language;
  currency: Currency;
  ambientGlow: boolean;
  glassEffect: boolean;
  founderTier: string;
  schoolNameAr?: string;
  schoolNameEn?: string;
  academicYear?: string;
  storeNameAr?: string;
  storeNameEn?: string;
  storeTaxId?: string;
  storeRc?: string;
  storeAddressAr?: string;
  storeAddressEn?: string;
  logoDataUrl?: string;
  primaryColorHex?: string;
  shopVertical?: CommerceVerticalId | 'all_commerce';
  shopVerticalCustomName?: string;
  verticalEnabledModules?: string[];
}

export interface VipClient {
  id: string;
  name: string;
  nameEn: string;
  contact: string;
  contactEn: string;
  email: string;
  phone?: string;
  nif?: string;
  rc?: string;
  shopVertical?: CommerceVerticalId;
  creditBalanceUsd?: number;
  notes?: string;
  countryAr: string;
  countryEn: string;
  sector: string;
  tier: ClientTier;
  mrrUsd: number;
  status: ClientStatus;
  joinedAt: string;
}

export interface SaasPlan {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  badgeAr: string;
  badgeEn: string;
  sectorTagAr: string;
  sectorTagEn: string;
  priceMonthlyUsd: number;
  priceYearlyUsd: number;
  priceMonthlyDzd: number;
  popular: boolean;
  vip: boolean;
  subscribers: number;
  featuresAr: string[];
  featuresEn: string[];
}

export interface LaunchTask {
  id: string;
  titleAr: string;
  titleEn: string;
  categoryAr: string;
  categoryEn: string;
  priority: TaskPriority;
  stage: TaskStage;
}

export interface RoadmapStep {
  id: string;
  labelAr: string;
  labelEn: string;
  done: boolean;
}

export interface RoadmapPhase {
  id: string;
  number: number;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  durationAr: string;
  durationEn: string;
  budgetAr: string;
  budgetEn: string;
  goalAr: string;
  goalEn: string;
  tools: string[];
  steps: RoadmapStep[];
}

export interface ConciergeTicket {
  id: string;
  code: string;
  subjectAr: string;
  subjectEn: string;
  priority: string;
  status: 'in_progress' | 'completed';
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  type: 'client' | 'vip' | 'billing' | 'roadmap' | 'school' | 'retail' | 'accounting' | 'clinic';
  textAr: string;
  textEn: string;
  timeAr: string;
  timeEn: string;
}

export interface MonthlyPoint {
  monthAr: string;
  monthEn: string;
  mrrUsd: number;
  vipClients: number;
}

export interface SchoolGradeItem {
  subjectAr: string;
  subjectEn: string;
  score: number;
  coeff: number;
}

export interface SchoolClass {
  id: string;
  nameAr: string;
  nameEn: string;
  teacherAr: string;
  teacherEn: string;
  room: string;
  monthlyFeeUsd: number;
}

export interface SchoolStudent {
  id: string;
  name: string;
  nameEn: string;
  classId: string;
  classNameAr: string;
  classNameEn: string;
  guardianName: string;
  guardianPhone: string;
  feeTotalUsd: number;
  feePaidUsd: number;
  attendance: 'present' | 'absent' | 'late';
  enrolledAt: string;
  academicYear?: string;
  termAr?: string;
  termEn?: string;
  grades: SchoolGradeItem[];
}

export interface RetailProduct {
  id: string;
  nameAr: string;
  nameFr?: string;
  nameEn: string;
  sku: string;
  categoryAr: string;
  categoryEn: string;
  sellPriceUsd: number;
  costPriceUsd: number;
  stock: number;
  minStockAlert: number;
  verticalType?: CommerceVerticalId;
  unit?: string;
  variantSize?: string;
  variantColor?: string;
  menuSection?: string;
  prepMinutes?: number;
  wholesalePriceUsd?: number;
  minWholesaleQty?: number;
  barcode?: string;
  batchExpiry?: string;
  isbn?: string;
  authorOrBrand?: string;
  imei?: string;
  warrantyMonths?: number;
  branchStocks?: Record<string, number>;
}

export interface RetailSaleItemLine {
  productId: string;
  sku?: string;
  nameAr: string;
  nameEn: string;
  qty: number;
  unit?: string;
  unitPriceUsd: number;
  costPriceUsd: number;
  lineTotalUsd: number;
  variantNote?: string;
}

export interface RetailSale {
  id: string;
  invoiceNo: string;
  sku?: string;
  itemNameAr: string;
  itemNameEn: string;
  items?: RetailSaleItemLine[];
  qty: number;
  unitPriceUsd?: number;
  subtotalUsd?: number;
  discountPct?: number;
  tvaPct?: number;
  tvaAmountUsd?: number;
  totalUsd: number;
  profitUsd?: number;
  customerName: string;
  clientName?: string;
  date?: string;
  clientId?: string;
  paymentMethod: PosPaymentMethod;
  verticalType?: CommerceVerticalId;
  tableNumber?: string;
  orderMode?: RestaurantOrderMode;
  kitchenNote?: string;
  branchId?: string;
  storeNameAr?: string;
  storeNameEn?: string;
  storeTaxId?: string;
  storeRc?: string;
  storeAddressAr?: string;
  installmentPlanId?: string;
  createdAt: string;
}

export interface InstallmentPaymentRecord {
  id: string;
  amountUsd: number;
  method: 'cash' | 'cib' | 'edahabia' | 'card';
  paidAt: string;
  note?: string;
}

export interface BizFlowInstallment {
  id: string;
  organizationId: string;
  planNo: string;
  saleId?: string;
  invoiceNo?: string;
  clientId?: string;
  clientName: string;
  clientPhone?: string;
  titleAr: string;
  productNameAr: string;
  verticalType?: CommerceVerticalId;
  totalAmountUsd: number;
  downPaymentUsd: number;
  paidAmountUsd: number;
  remainingUsd: number;
  installmentsCount: number;
  installmentAmountUsd: number;
  paidInstallmentsCount: number;
  nextDueDate: string;
  status: 'active' | 'completed' | 'overdue' | 'cancelled';
  paymentHistory: InstallmentPaymentRecord[];
  notes?: string;
  createdAt: string;
}

export type PhoneRepairStatus = 'received' | 'diagnosing' | 'repairing' | 'ready' | 'delivered' | 'cancelled';

export interface BizFlowPhoneRepair {
  id: string;
  organizationId: string;
  ticketNo: string;
  clientId?: string;
  clientName: string;
  clientPhone?: string;
  deviceModel: string;
  imei?: string;
  faultDescription: string;
  repairCostUsd: number;
  partsCostUsd: number;
  advanceDepositUsd: number;
  warrantyDays: number;
  technicianName: string;
  status: PhoneRepairStatus;
  spareProductId?: string;
  deliveredInvoiceNo?: string;
  notes?: string;
  createdAt: string;
  deliveredAt?: string;
}

export type StockMovementType = 'in' | 'out' | 'adjustment' | 'transfer';

export interface BizFlowStockMovement {
  id: string;
  organizationId: string;
  productId: string;
  productNameAr: string;
  sku: string;
  type: StockMovementType;
  qty: number;
  previousStock: number;
  newStock: number;
  branchId?: string;
  fromBranchId?: string;
  toBranchId?: string;
  reason: string;
  unitCostUsd?: number;
  createdBy?: string;
  createdAt: string;
}

export interface BizFlowQuote {
  id: string;
  organizationId: string;
  quoteNo: string;
  clientId?: string;
  clientName: string;
  verticalType?: CommerceVerticalId;
  items: { productId?: string; nameAr: string; nameEn: string; qty: number; unitPriceUsd: number; lineTotalUsd: number }[];
  subtotalUsd: number;
  tvaPct: number;
  totalUsd: number;
  status: 'draft' | 'sent' | 'accepted' | 'converted' | 'rejected';
  validUntil: string;
  convertedInvoiceNo?: string;
  notes?: string;
  createdAt: string;
}

export interface BizFlowPurchase {
  id: string;
  organizationId: string;
  purchaseNo: string;
  supplierName: string;
  productId: string;
  productNameAr: string;
  productNameEn: string;
  qty: number;
  unitCostUsd: number;
  totalCostUsd: number;
  tvaPct: number;
  verticalType?: CommerceVerticalId;
  branchId?: string;
  createdAt: string;
}

export type CustomReportDataset =
  | 'sales'
  | 'inventory'
  | 'installments'
  | 'repairs'
  | 'crm'
  | 'accounting'
  | 'schools'
  | 'clinics';

export type CustomReportGroupBy =
  | 'none'
  | 'category'
  | 'vertical'
  | 'paymentMethod'
  | 'status'
  | 'month'
  | 'branch';

export type CustomReportMetric =
  | 'sum_total'
  | 'count'
  | 'sum_profit'
  | 'sum_remaining'
  | 'sum_value';

export interface BizFlowCustomReport {
  id: string;
  organizationId: string;
  reportCode: string;
  titleAr: string;
  titleFr?: string;
  titleEn: string;
  appId: string;
  dataset: CustomReportDataset;
  groupBy: CustomReportGroupBy;
  metric: CustomReportMetric;
  dateRange: 'all' | '30d' | '90d';
  isPinned: boolean;
  lastRunAt?: string;
  createdBy?: string;
  createdAt: string;
}

export interface CustomReportRunResult {
  report: BizFlowCustomReport;
  organization: {
    id: string;
    nameAr: string;
    nameEn: string;
    nif?: string;
    rc?: string;
    currency: string;
  };
  summary: {
    recordCount: number;
    primaryValue: number;
    secondaryValue: number;
    averageValue: number;
    primaryLabelAr: string;
    primaryLabelEn: string;
    secondaryLabelAr: string;
    secondaryLabelEn: string;
  };
  rows: {
    key: string;
    labelAr: string;
    labelEn: string;
    count: number;
    value: number;
    secondary: number;
    sharePct: number;
  }[];
  generatedAt: string;
}

export type WorkflowTriggerEvent =
  | 'low_stock_detected'
  | 'installment_overdue'
  | 'repair_ready_notify'
  | 'new_vip_client'
  | 'high_sale_margin'
  | 'weekly_digest';

export type WorkflowActionType =
  | 'create_concierge_task'
  | 'create_operations_task'
  | 'log_audit_alert'
  | 'generate_executive_digest';

export interface WorkflowExecutionRecord {
  id: string;
  executedAt: string;
  matchedCount: number;
  actionTaken: string;
  summaryAr: string;
  summaryEn: string;
  createdEntityId?: string;
}

export interface BizFlowWorkflow {
  id: string;
  organizationId: string;
  workflowCode: string;
  nameAr: string;
  nameFr?: string;
  nameEn: string;
  appId: string;
  triggerEvent: WorkflowTriggerEvent;
  actionType: WorkflowActionType;
  thresholdValue?: number;
  enabled: boolean;
  runCount: number;
  lastRunAt?: string;
  executionLog: WorkflowExecutionRecord[];
  createdBy?: string;
  createdAt: string;
}

export interface AiBuilderBlueprint {
  id: string;
  prompt: string;
  detectedLanguage: Language;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  recommendedVertical: CommerceVerticalId;
  recommendedAppId: string;
  recommendedModules: string[];
  recommendedCustomFields: NoCodeCustomField[];
  recommendedReport: {
    titleAr: string;
    titleEn: string;
    dataset: CustomReportDataset;
    groupBy: CustomReportGroupBy;
    metric: CustomReportMetric;
  };
  recommendedWorkflow: {
    nameAr: string;
    nameEn: string;
    triggerEvent: WorkflowTriggerEvent;
    actionType: WorkflowActionType;
    thresholdValue: number;
  };
  governanceNoteAr: string;
  governanceNoteEn: string;
}

export interface CommerceAnalytics {
  activeVertical: CommerceVerticalId | 'all_commerce';
  totalRevenueUsd: number;
  totalProfitUsd: number;
  inventoryCostValueUsd: number;
  inventoryRetailValueUsd: number;
  lowStockItemsCount: number;
  openQuotesCount: number;
  convertedQuotesCount: number;
  totalPurchasesCostUsd: number;
  topProducts: { nameAr: string; nameEn: string; qtySold: number; revenueUsd: number; verticalType?: string }[];
  paymentBreakdown: Record<string, { count: number; totalUsd: number }>;
  verticalsBreakdown: Record<string, { count: number; totalUsd: number }>;
  totalClientCreditUsd: number;
  totalInstallmentRemainingUsd?: number;
  activeInstallmentsCount?: number;
  openRepairsCount?: number;
  stockMovementsCount?: number;
  outOfStockCount?: number;
}

export interface AccountingEntry {
  id: string;
  type: 'income' | 'expense';
  categoryAr: string;
  categoryEn: string;
  labelAr: string;
  labelEn: string;
  amountUsd: number;
  date: string;
  reference: string;
}

export interface AccountantFiling {
  id: string;
  clientName: string;
  filingTypeAr: string;
  filingTypeEn: string;
  dueDate: string;
  feeUsd: number;
  status: 'completed' | 'in_progress' | 'pending';
}

export interface AccountingBudget {
  id: string;
  categoryAr: string;
  categoryEn: string;
  plannedUsd: number;
  actualUsd: number;
  period: string;
}

export interface FixedAsset {
  id: string;
  nameAr: string;
  nameEn: string;
  categoryAr: string;
  categoryEn: string;
  acquisitionValueUsd: number;
  salvageValueUsd: number;
  usefulLifeYears: number;
  method: 'straight_line' | 'declining';
  purchaseDate: string;
  accumulatedDepreciationUsd: number;
  postedToLedger: boolean;
}

export interface ClinicAppointment {
  id: string;
  patientName: string;
  doctorAr: string;
  doctorEn: string;
  specialtyAr: string;
  specialtyEn: string;
  time: string;
  feeUsd: number;
  status: 'confirmed' | 'waiting' | 'completed' | 'cancelled';
}

export interface CustomSector {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  iconKey: string;
  monthlyRevUsd: number;
  activeAccounts: number;
  growthPct: number;
  status: 'active' | 'vip_concierge';
}

export interface PaymentTransaction {
  id: string;
  tenantId: string;
  orgNameAr: string;
  orgNameEn: string;
  invoiceNo: string;
  planCode: string;
  gateway: 'chargily' | 'stripe';
  billingCycle: 'monthly' | 'yearly';
  amountUsd: number;
  amountDzd: number;
  currency: string;
  status: 'paid' | 'pending' | 'failed';
  mode: 'live' | 'sandbox';
  gatewayRef: string;
  checkoutUrl?: string;
  customerEmail: string;
  createdAt: string;
}

export interface DemoAccountInfo {
  email: string;
  role: OrgRole;
  tenantId: string;
  fullName: string;
  tenant: Tenant | null;
}

export interface SummaryMetrics {
  mrrUsd: number;
  arrUsd: number;
  activeClientsCount: number;
  vipClientsCount: number;
  totalSubscribers: number;
  retentionRate: number;
  churnRate: number;
  growthRate: number;
  uptime: number;
  roadmapPercent: number;
  completedSteps: number;
  totalSteps: number;
  launchReadiness: number;
  monthlyHistory: MonthlyPoint[];
  sectorsCount: number;
  schoolStudentsCount: number;
  schoolCollectedUsd: number;
  schoolRemainingUsd: number;
  schoolAttendanceRate: number;
  retailTotalSalesUsd: number;
  retailTotalProfitUsd: number;
  retailLowStockCount: number;
  accountingIncomeUsd: number;
  accountingExpenseUsd: number;
  accountingNetProfitUsd: number;
  budgetPlannedUsd: number;
  budgetActualUsd: number;
  fixedAssetsTotalUsd: number;
  fixedAssetsNetBookUsd: number;
  clinicAppointmentsCount: number;
  clinicRevenueUsd: number;
  customSectorsRevUsd: number;
}

export interface BizFlowNotification {
  id: string;
  tenantId: string;
  dedupeKey?: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  category: 'inventory' | 'installments' | 'repairs' | 'billing' | 'ai_builder' | 'ops';
  titleAr: string;
  titleFr?: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  targetTab: NavTab;
  read: boolean;
  createdAt: string;
}

export interface AiSandboxProposal {
  id: string;
  tenantId: string;
  proposalCode: string;
  targetAppId: string;
  titleAr: string;
  titleEn: string;
  promptSummary: string;
  sandboxSpec: string;
  status: 'pending_review' | 'approved' | 'changes_requested' | 'rejected';
  touchesProductionDbDirectly: boolean;
  safetyChecks: {
    schemaSafe: boolean;
    tenantIsolated: boolean;
    rbacVerified: boolean;
    sandboxDryRunPassed: boolean;
    humanApprovalRequired: boolean;
    touchesProductionDbDirectly: boolean;
  };
  reviewedBy?: string | null;
  reviewNote?: string | null;
  createdAt: string;
}

export interface SaasSubscriptionInvoice {
  invoiceNumber: string;
  issuedAt: string;
  status: string;
  mode: string;
  seller: {
    nameAr: string;
    nameFr: string;
    nameEn: string;
    addressAr: string;
    addressEn: string;
    nif: string;
    rc: string;
    nis: string;
    ai: string;
    email: string;
  };
  buyer: {
    tenantId: string;
    orgNameAr: string;
    orgNameFr: string;
    orgNameEn: string;
    nif: string;
    rc: string;
    nis: string;
    ai: string;
    countryCode: string;
    address: string;
    email: string;
  };
  plan: {
    code: string;
    nameAr: string;
    nameEn: string;
    billingCycle: string;
    gateway: string;
    gatewayRef: string;
  };
  lineItems: {
    descriptionAr: string;
    descriptionEn: string;
    qty: number;
    unitPriceHt: number;
    totalHt: number;
  }[];
  currency: Currency;
  taxLabel: string;
  tvaRate: number;
  subtotalHt: number;
  tvaAmount: number;
  totalTtc: number;
  legalMentionAr: string;
}

export interface AcerDiagnosticsResult {
  hostProfile: {
    targetMachine: string;
    nodeVersion: string;
    rssMb: number;
    heapUsedMb: number;
    ramHeadroomSafe: boolean;
    uptimeSec: number;
    legacySchoolServerIsolated: boolean;
    localOllamaAllowedNow: boolean;
    caddySslPattern: string;
    tailscaleReady: boolean;
  };
  database: {
    orm: string;
    schemaTables: number;
    rlsPolicyCount: number;
    rlsReady: boolean;
    backupScript: string;
    monitorScript: string;
  };
  organization: {
    id: string;
    nameAr: string;
    nameEn: string;
    planCode: string;
    subscriptionStatus: string;
    isolationTier: string;
    countryCode: string;
  };
  onboarding: {
    scorePct: number;
    completed: number;
    total: number;
    storeNameConfigured: boolean;
    items: { id: string; done: boolean; labelAr: string; labelEn: string; tab: NavTab }[];
  };
  generatedAt: string;
}

export interface TenantBackupSnapshot {
  snapshotId: string;
  filename: string;
  scope: string;
  tenantId: string;
  checksumSha256: string;
  sizeKb: number;
  createdAt: string;
  payload: Record<string, unknown>;
}

export interface ParkedSaleRecord {
  id: string;
  tenantId: string;
  parkCode: string;
  label: string;
  clientName: string;
  items: { productId: string; nameAr: string; qty: number; unitPriceUsd: number }[];
  itemCount: number;
  subtotalUsd: number;
  status: 'parked' | 'recalled' | 'cancelled';
  createdBy: string;
  createdAt: string;
}

export interface CashRegisterSession {
  id: string;
  tenantId: string;
  sessionNo: string;
  cashierName: string;
  branchName: string;
  openingFloatDzd: number;
  cashSalesDzd: number;
  expectedCashDzd: number;
  countedCashDzd?: number | null;
  varianceDzd?: number | null;
  status: 'open' | 'closed';
  openedAt: string;
  closedAt?: string | null;
}

export interface SalesReturnRecord {
  id: string;
  tenantId: string;
  returnNo: string;
  invoiceNo: string;
  saleId?: string | null;
  productId?: string | null;
  productNameAr: string;
  qty: number;
  refundAmountUsd: number;
  reason: string;
  managerApproved: boolean;
  restocked: boolean;
  createdBy: string;
  createdAt: string;
}

export interface ManagerApprovalRecord {
  id: string;
  tenantId: string;
  requestCode: string;
  requestType: string;
  summaryAr: string;
  amountUsd: number;
  idempotencyKey?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  requestedBy: string;
  decidedBy?: string | null;
  decisionNote?: string | null;
  createdAt: string;
}

export interface FlexyOperatorAccount {
  id: string;
  tenantId: string;
  operatorCode: 'mobilis' | 'djezzy' | 'ooredoo' | 'idoom';
  nameAr: string;
  nameFr: string;
  balanceDzd: number;
  commissionPct: number;
  updatedAt: string;
}

export interface FlexyLedgerEntry {
  id: string;
  tenantId: string;
  operatorCode: string;
  operatorName: string;
  txType: 'topup' | 'sell';
  phoneNumber?: string | null;
  amountDzd: number;
  commissionDzd: number;
  balanceAfterDzd: number;
  cashierName: string;
  createdAt: string;
}

export interface ProDomainRecord {
  id: string;
  tenantId: string;
  recordType:
    | 'used_phone'
    | 'imei_blacklist'
    | 'fashion_variant'
    | 'pre_order'
    | 'ccp_payment'
    | 'warranty'
    | 'bookstore_service'
    | 'loyalty_tx'
    | 'zakat_record';
  code: string;
  status: string;
  payload: Record<string, unknown>;
  createdBy: string;
  createdAt: string;
}

export interface ClinicPublicBookingRecord {
  id: string;
  tenantId: string;
  bookingCode: string;
  patientName: string;
  phoneNormalized: string;
  birthDate?: string | null;
  visitDate: string;
  visitTime: string;
  reason?: string | null;
  matchedExistingPatient: boolean;
  bookingSource: string;
  status: 'BOOKED' | 'WAITING' | 'IN_CONSULT' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

export interface ClinicDentalToothRecord {
  id: string;
  tenantId: string;
  patientName: string;
  dentition: 'ADULT' | 'CHILD';
  toothNumber: number;
  condition: 'HEALTHY' | 'CARIES' | 'FILLED' | 'CROWN' | 'ROOT_CANAL' | 'IMPLANT' | 'BRIDGE' | 'MISSING' | 'EXTRACTED' | 'FRACTURE' | 'OTHER';
  note?: string | null;
  updatedBy?: string | null;
  updatedAt: string;
}

export interface ClinicDentalLabOrder {
  id: string;
  tenantId: string;
  orderCode: string;
  patientName: string;
  toothNumber: number;
  prosthesisType: string;
  shade: string;
  labName: string;
  dueDate: string;
  status: 'ordered' | 'in_lab' | 'ready' | 'delivered';
  costDzd: number;
  createdAt: string;
}

export interface ClinicPrescriptionRecord {
  id: string;
  tenantId: string;
  rxNo: string;
  patientName: string;
  patientPhone?: string | null;
  doctorName: string;
  items: { medication: string; dosage: string; duration: string; instructions: string }[];
  notes?: string | null;
  createdAt: string;
}

export interface ClinicReminderRecord {
  id: string;
  tenantId: string;
  bookingCode?: string | null;
  patientName: string;
  phoneNormalized: string;
  channel: 'whatsapp' | 'sms';
  messageText: string;
  waLink?: string | null;
  status: 'sent' | 'queued' | 'failed';
  dedupeKey: string;
  sentAt: string;
}

export interface DeliveryDriverRecord {
  id: string;
  tenantId: string;
  driverCode: string;
  fullName: string;
  phoneNormalized: string;
  vehicleType: 'bike' | 'moto' | 'car' | 'van';
  wilayaCode: string;
  commune: string;
  status: 'available' | 'on_delivery' | 'offline';
  rating: number;
  completedDeliveries: number;
  walletBalanceDzd: number;
  totalEarningsDzd: number;
  createdAt: string;
}

export interface DeliveryOrderRecord {
  id: string;
  tenantId: string;
  orderNo: string;
  orderType: 'local' | 'intercity';
  senderName: string;
  senderPhone: string;
  pickupWilaya: string;
  pickupCommune: string;
  receiverName: string;
  receiverPhone: string;
  dropoffWilaya: string;
  dropoffCommune: string;
  packageDesc: string;
  vehicleType: 'bike' | 'moto' | 'car' | 'van';
  distanceKm: number;
  baseFareDzd: number;
  perKmRateDzd: number;
  intercitySurchargeDzd: number;
  promoCode?: string | null;
  discountDzd: number;
  totalPriceDzd: number;
  driverShareDzd: number;
  etaMinutes: number;
  assignedDriverId?: string | null;
  status: 'pending' | 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled';
  paymentMethod: string;
  routeWaypoints: { lat: number; lng: number }[];
  createdAt: string;
}

export interface DeliveryPromoRecord {
  id: string;
  tenantId: string;
  code: string;
  discountType: 'percent' | 'flat';
  value: number;
  maxDiscountDzd: number;
  usageLimit: number;
  usedCount: number;
  active: boolean;
  createdAt: string;
}

export interface MarketBatchRecord {
  id: string;
  tenantId: string;
  sku: string;
  barcode: string;
  nameAr: string;
  category: 'books' | 'stationery' | 'grocery' | 'produce' | 'dairy';
  unit: 'unit' | 'kg' | 'g' | 'pack';
  lotNo: string;
  expiryDate?: string | null;
  stockQty: number;
  minStockAlert: number;
  costPriceDzd: number;
  sellPriceDzd: number;
  dlcStatus?: 'SAFE' | 'EXPIRING_SOON' | 'EXPIRED' | 'NON_PERISHABLE';
  daysLeft?: number | null;
  meta?: { isbn?: string; author?: string; publisher?: string; weightGrams?: number };
  createdAt: string;
}

export interface MarketPromotionRecord {
  id: string;
  tenantId: string;
  promoCode: string;
  nameAr: string;
  sku?: string | null;
  discountPct: number;
  promoPriceDzd: number;
  startDate: string;
  endDate: string;
  active: boolean;
  createdAt: string;
}

export interface MarketSupplierRecord {
  id: string;
  tenantId: string;
  supplierCode: string;
  nameAr: string;
  phone: string;
  category: 'publisher' | 'grocery' | 'stationery' | 'dairy';
  wilayaCode: string;
  balanceDzd: number;
  leadDays: number;
  createdAt: string;
}

export interface SchoolImportBatchRecord {
  id: string;
  tenantId: string;
  batchCode: string;
  dataset: 'students' | 'products' | 'invoices';
  fileName: string;
  mode: 'preview' | 'committed';
  totalRows: number;
  validRows: number;
  invalidRows: number;
  formulaInjectionBlocked: number;
  rowsPreview: Record<string, unknown>[];
  errors: { row: number; reason: string }[];
  committedBy?: string | null;
  createdAt: string;
}

export interface SchoolTuitionFeeRecord {
  id: string;
  tenantId: string;
  receiptNo: string;
  studentName: string;
  classNameAr: string;
  termAr: string;
  amountDzd: number;
  paidDzd: number;
  remainingDzd: number;
  status: 'paid' | 'partial' | 'unpaid';
  paymentMethod: string;
  createdAt: string;
}

export interface AiSupplierInvoiceRecord {
  id: string;
  tenantId: string;
  scanCode: string;
  supplierName: string;
  invoiceNo: string;
  invoiceDate: string;
  supplierNif?: string | null;
  sha256Hash: string;
  subtotalHtDzd: number;
  tvaDzd: number;
  totalTtcDzd: number;
  tafqeetAr?: string;
  parsedItems: {
    rawLabel: string;
    mappedSku: string;
    mappedProductNameAr: string;
    aliasMatched: boolean;
    qty: number;
    unitCostDzd: number;
    lineTotalDzd: number;
  }[];
  status: 'scanned' | 'applied' | 'rejected';
  appliedPurchaseNo?: string | null;
  rawTextPreview?: string | null;
  createdAt: string;
}

export interface SupplierProductAliasRecord {
  id: string;
  tenantId: string;
  supplierName: string;
  rawLabel: string;
  rawLabelNorm: string;
  mappedSku: string;
  mappedProductNameAr: string;
  timesUsed: number;
  updatedAt: string;
}

// Phase 7 Wave 7A — Field Launch Center
export type LaunchPilotSector =
  | 'bookstore_supermarket'
  | 'school'
  | 'clinic'
  | 'delivery'
  | 'retail'
  | 'wholesale';
export type LaunchPilotStatus = 'invited' | 'onboarding' | 'active_pilot' | 'converted' | 'paused';

export interface LaunchPilotChecklist {
  legalIds: boolean;
  branchConfigured: boolean;
  teamInvited: boolean;
  firstTrainingDone: boolean;
  billingSandboxVerified: boolean;
}

export interface LaunchPilotRecord {
  id: string;
  tenantId?: string | null;
  orgNameAr: string;
  orgNameEn: string;
  contactName: string;
  email?: string;
  phone?: string;
  phoneMasked?: string;
  sector: LaunchPilotSector;
  city: string;
  wilaya: string;
  status: LaunchPilotStatus;
  targetGoLive?: string | null;
  checklist: LaunchPilotChecklist;
  notesAr?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LaunchPilotSummary {
  target: number;
  total: number;
  activeSlots: number;
  remainingSlots: number;
  full: boolean;
  byStatus: Record<string, number>;
  activePilots: number;
  converted: number;
}

export interface LaunchReadinessItem {
  id: string;
  category: string;
  weight: number;
  status: 'ready' | 'warning' | 'blocked';
  titleAr: string;
  titleEn: string;
  detailAr: string;
  detailEn: string;
  actionAr?: string;
  actionEn?: string;
}

export interface LaunchCenterResult {
  scorePct: number;
  verdict: 'GO' | 'GO_WITH_WARNINGS' | 'NO_GO';
  verdictAr: string;
  verdictEn: string;
  counts: { total: number; ready: number; warning: number; blocked: number };
  items: LaunchReadinessItem[];
  capacity: {
    host: string;
    totalRamMb: number;
    allocations: { service: string; memLimitMb: number; noteAr: string; noteEn: string }[];
    allocatedMb: number;
    osReserveMb: number;
    headroomMb: number;
    headroomPct: number;
    processRssMb: number;
    ramSafe: boolean;
    tenantsCount: number;
    pilotTarget: number;
    pilotFitVerdict: string;
    verdictAr: string;
    verdictEn: string;
    legacySchoolServerIsolated: boolean;
    localOllamaAllowedNow: boolean;
  };
  pilots: LaunchPilotSummary;
  gateway: {
    chargily: { configured: boolean; mode: string; hasWebhookSecret: boolean };
    stripe: { configured: boolean; mode: string; hasWebhookSecret: boolean };
    strategy?: string;
    databaseMode: string;
    postgresConfigured: boolean;
  };
  env: {
    nodeEnv: string;
    appDomain: string;
    baseDomain: string;
    publicUrlConfigured: boolean;
    publicIsHttps: boolean;
    ollamaEnabled: boolean;
    sessionSecretConfigured: boolean;
    backupRetentionDays: number;
  };
  generatedAt: string;
}

// Phase 7 Wave 7B — Pilot Operations (HQ monitoring of linked pilot tenants)
export type PilotHealth = 'on_track' | 'attention' | 'at_risk' | 'not_provisioned';

export interface PilotOpsEntry {
  pilotId: string;
  orgNameAr: string;
  orgNameEn: string;
  sector: string;
  status: string;
  tenantId: string | null;
  tenantNameAr: string | null;
  planCode: string | null;
  subscriptionStatus: string | null;
  onboardingScorePct: number | null;
  counts: {
    sales: number;
    students: number;
    clinicAppointments: number;
    deliveryOrders: number;
    products: number;
    members: number;
  } | null;
  lastActivityAt: string | null;
  unreadNotifications: number | null;
  targetGoLive: string | null;
  health: PilotHealth;
  reasonsAr: string[];
  reasonsEn: string[];
  nextActionAr: string;
  nextActionEn: string;
}

export interface PilotOpsResult {
  generatedAt: string;
  summary: { total: number; onTrack: number; attention: number; atRisk: number; notProvisioned: number };
  pilots: PilotOpsEntry[];
}

// Phase 7 Wave 7C — WhatsApp/SMS Notification Gateway
export interface NotificationTemplateInfo {
  key: string;
  labelAr: string;
  labelEn: string;
  labelFr?: string;
  variables: string[];
}

export interface NotificationOutboxRecord {
  id: string;
  tenantId: string;
  channel: 'whatsapp' | 'sms';
  phone: string;
  phoneIntl?: string | null;
  templateKey: string;
  locale: string;
  body: string;
  variables?: Record<string, string>;
  idempotencyKey?: string | null;
  status: 'queued' | 'sandbox_queued' | 'sent' | 'failed' | 'blocked_optout';
  providerRef?: string | null;
  error?: string | null;
  attempts: number;
  createdBy?: string;
  createdAt: string;
  sentAt?: string | null;
  waMeLink?: string | null;
}

export interface NotificationChannelsStatus {
  whatsapp: { configured: boolean; mode: string; provider: string; hasToken: boolean; phoneNumberIdConfigured: boolean; envHint: string };
  sms: { configured: boolean; mode: string; provider: string; hasToken: boolean; envHint: string };
}

// Phase 8A — Offline-First Sync (PWA + IndexedDB queue → /api/sync/push)
export type SyncOperationKind = 'market_quick_sale' | 'school_tuition';

export interface SyncOperationInput {
  clientOpId: string;
  kind: SyncOperationKind;
  payload: Record<string, unknown>;
  /** Origin device: 'web-pwa' | 'tauri-sqlite' | 'flutter' (server sanitizes). */
  source?: string;
}

export interface SyncReceipt {
  id: string;
  tenantId: string;
  clientOpId: string;
  kind: string;
  source?: string;
  status: 'applied' | 'failed' | 'duplicate';
  refId: string | null;
  refNo: string | null;
  totalDzd: number | null;
  error: string | null;
  deduped?: boolean;
  createdBy?: string;
  createdAt: string;
  appliedAt?: string | null;
  detail?: Record<string, unknown>;
}

export interface SyncStatusInfo {
  bySource?: Record<string, number>;
  totalReceipts: number;
  applied: number;
  failed: number;
  lastSyncAt: string | null;
  lastAppliedAt: string | null;
  recent: SyncReceipt[];
}

// Phase 8D — Offline License (7-day grace, signed by the server)
export interface OfflineLicenseInfo {
  token: string;
  issuedAt: string;
  expiresAt: string;
  graceDays: number;
  tenantId: string;
}

// Phase 8G — Support AI + human ticket escalation
export type SupportCategory = 'question' | 'problem' | 'suggestion';
export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface SupportTicket {
  id: string;
  tenantId: string;
  userEmail: string;
  userRole: string;
  category: SupportCategory;
  message: string;
  transcript: Array<{ role: string; text: string }>;
  context: { screen?: string; lang?: string; userAgent?: string; lastError?: string };
  status: SupportTicketStatus;
  resolutionNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportAnswer {
  answer: string;
  source: 'knowledge_base' | 'ai_provider' | 'none';
  mode: string;
  confidence: number;
  topic: string | null;
  suggestEscalation: boolean;
}

// Phase 8H — Local AI Company (agent control plane, HQ)
export type AiFindingStatus = 'new' | 'acknowledged' | 'resolved' | 'dismissed';
export type AiFindingSeverity = 'info' | 'warning' | 'critical';

export interface AiAgent {
  id: string;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  roleEn: string;
  skills: string[];
  status: string;
  enabled?: boolean;
  findingsNew?: number;
  lastRunAt: string | null;
  lastStatus: string;
  findingsTotal: number;
  lastFindingsCount?: number;
  createdAt: string;
}

export interface AiEngineeringStatus {
  generatedAt: string;
  scheduling: { enabled: boolean; intervalMinutes: number; lastScheduledRunAt: string | null; lastScheduledAgentsRun: number | null; lastScheduledSkippedDisabled: string[] };
  agents: AiAgent[];
  agentsSummary: { total: number; enabled: number; paused: number };
  findingsSummary: { total: number; new: number; criticalNew: number };
  supportAi: { knowledgeBaseEntries: number; ticketsTotal: number; ticketsOpen: number; ticketsInProgress: number; ticketsResolved: number; providerMode: string };
  aiBuilder: { customReports: number; workflows: number; sandboxProposals: number };
  provider: { configured: boolean; provider: string; model: string; endpointHost: string; apiKeyMasked: string; hasKey: boolean; source: string };
}

export interface StoreProgram {
  id: string;
  name: string;
  nameAr: string;
  icon: string;
  category: string;
  activityAr: string;
  activityEn: string;
  descAr: string;
  descEn: string;
  featsAr: string[];
  featsEn: string[];
  priceDzd: number;
  version: string;
  installerSha256?: string | null;
  installerUrl?: string | null;
  installerSizeMb?: number | null;
  installerPublishedAt?: string | null;
  sample?: boolean;
  status?: string;
  sortOrder?: number;
  requirements?: { os: string; ram: string; disk: string };
}

export interface ProgramLicense {
  id: string;
  programId: string;
  tenantId: string;
  userEmail: string;
  status: string;
  source: string;
  startedAt: string;
  endsAt: string;
  deviceLabel: string | null;
  deviceFingerprint?: string | null;
  lastActivatedAt?: string | null;
  activationCount?: number;
  createdAt: string;
}

export interface StoreTestimonial {
  id: string;
  name: string;
  shop: string;
  wilaya: string;
  textAr: string;
  textEn: string;
  textFr: string;
  createdAt: string;
}

export interface StorefrontPublicSettings {
  whatsappIntl: string | null;
  salesPhone: string;
  notes: { ar: string; en: string; fr: string };
  hasSalesChannel: boolean;
  testimonials: StoreTestimonial[];
}

export interface DesktopActivation {
  token: string;
  mode: 'bound' | 'refreshed' | 'transferred';
  effectiveStatus: string;
  issuedAt: string;
  expiresAt: string;
  graceDays: number;
  license: ProgramLicense;
  transferLimit: number;
}

export interface InstallerManifest {
  programId: string;
  name: string;
  version: string | null;
  available: boolean;
  sha256: string | null;
  url: string | null;
  sizeMb: number | null;
  publishedAt: string | null;
  integrity: string;
}

export interface MyProgramLicense extends ProgramLicense {
  program: StoreProgram | null;
  effectiveStatus: string;
  daysRemaining: number;
  deviceBoundAt?: string | null;
  deviceFingerprintHint?: string | null;
  transferCount?: number;
  lastTransferredAt?: string | null;
}

export interface OwnerLicenseRow {
  licenseId: string;
  programId: string;
  programName: string;
  tenantId: string;
  orgName: string;
  userEmail: string;
  status: string;
  effectiveStatus: string;
  daysRemaining: number;
  startedAt: string;
  endsAt: string;
  deviceLabel: string | null;
  deviceFingerprintHint: string | null;
  lastActivatedAt: string | null;
  activationCount: number;
  transferCount: number;
  source: string;
}

export interface ProgramInvoice {
  id: string;
  invoiceNo: string | null;
  programId: string | null;
  programName: string | null;
  months: number;
  amountDzd: number;
  gateway: string | null;
  mode: string | null;
  date: string | null;
  licenseId: string | null;
}

export interface OwnerPaymentRow {
  id: string;
  tenantId: string;
  orgName: string;
  invoiceNo: string | null;
  planCode: string | null;
  kind: string | null;
  programName: string | null;
  gateway: string | null;
  amountDzd: number;
  date: string | null;
}

export interface OwnerLicensingOverview {
  generatedAt: string;
  kpis: { customers: number; activeTrials: number; activeLicenses: number; expiredLicenses: number; monthSalesDzd: number; monthSalesCount: number };
  expiringTrials: OwnerLicenseRow[];
  customers: OwnerLicenseRow[];
  recentPayments: OwnerPaymentRow[];
  programs: StoreProgram[];
}

export interface AiFinding {
  id: string;
  agentId: string;
  skillId: string;
  severity: AiFindingSeverity;
  titleAr: string;
  titleEn: string;
  detailAr: string;
  detailEn: string;
  entityRef: string;
  status: AiFindingStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface AiProviderPublicConfig {
  configured: boolean;
  provider: string;
  endpoint: string;
  model: string;
  apiKeyMasked: string | null;
  hasKey: boolean;
  source: string;
  updatedAt: string | null;
}

// Phase 8N: real notification providers (email/sms/whatsapp). Secrets never
// reach the frontend — only masked hints (••••last4) and presence flags.
export interface NotifyChannelPublicConfig {
  configured: boolean;
  mode: string;
  provider: string;
  providerKey?: string;
  source: string;
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  from?: string;
  apiUrl?: string;
  passMasked?: string | null;
  hasPass?: boolean;
  apiKeyMasked?: string | null;
  hasApiKey?: boolean;
  accountSid?: string;
  fromNumber?: string;
  baseUrl?: string;
  apiTokenMasked?: string | null;
  hasApiToken?: boolean;
  authTokenMasked?: string | null;
  hasAuthToken?: boolean;
  phoneNumberId?: string;
  apiVersion?: string;
  tokenMasked?: string | null;
  hasToken?: boolean;
}

export interface NotifyProviderPublicConfig {
  channels: {
    email: NotifyChannelPublicConfig;
    sms: NotifyChannelPublicConfig;
    whatsapp: NotifyChannelPublicConfig;
  };
  updatedAt: string | null;
  updatedBy: string | null;
}

// Phase 8P — Developer Center (HQ-only observability; never carries secrets).
export interface DevProviderSummary {
  configured: boolean;
  mode: string;
  provider?: string;
  source?: string;
  hasWebhookSecret?: boolean;
  model?: string;
}

export interface DevSyncRecent {
  id: string;
  tenantId: string;
  kind: string;
  source: string;
  status: string;
  refNo: string | null;
  error: string | null;
  createdAt: string;
  appliedAt: string | null;
}

export interface DevAgentSummary {
  id: string;
  nameAr: string;
  nameEn: string;
  status: string;
  lastRunAt: string | null;
  lastStatus: string | null;
  openFindings: number;
}

export interface DevCenterOverview {
  generatedAt: string;
  system: {
    schemaVersion: number;
    schemaTables: number;
    rlsPolicies: number;
    dataMode: string;
    uptimeSeconds: number;
    nodeVersion: string;
    memoryMB: number;
    tenantsTotal: number;
    usersTotal: number;
    auditEntries: number;
  };
  providers: {
    billing: {
      chargily: DevProviderSummary;
      stripe: DevProviderSummary;
      databaseMode: string;
    };
    ai: DevProviderSummary;
    notify: {
      email: DevProviderSummary;
      sms: DevProviderSummary;
      whatsapp: DevProviderSummary;
    };
  };
  tenants: { total: number; byPlan: Record<string, number>; byStatus: Record<string, number> };
  collections: Record<string, number>;
  sync: {
    total: number;
    applied: number;
    failed: number;
    bySource: Record<string, number>;
    lastAt: string | null;
    recent: DevSyncRecent[];
  };
  aiCompany: {
    agentsTotal: number;
    openFindings: number;
    bySeverity: Record<string, number>;
    agents: DevAgentSummary[];
  };
  errors: {
    failedAuditCount: number;
    failedAudits: AuditLogEntry[];
    notificationFailures: { failed: number; blockedOptout: number; sandboxQueued: number };
  };
}

export interface DevAuditPage {
  total: number;
  limit: number;
  offset: number;
  entries: AuditLogEntry[];
}

// Phase 8Q — Customer Portal (tenant self-service subscription view).
export interface PortalInvoice {
  id: string;
  invoiceNo: string;
  planCode: string;
  gateway: string;
  billingCycle: string;
  amountDzd: number;
  amountUsd: number;
  currency: string;
  status: string;
  mode: string;
  createdAt: string;
}

export interface PortalPendingIntent {
  id: string;
  productNameAr: string;
  productNameEn: string;
  tierNameAr: string;
  period: string;
  amountDzd: number;
  addonKeys: string[];
  promoCode: string | null;
  expiresAt: string;
  createdAt: string;
}

// Phase 8R — Auto Parts & Machinery Store (fitment / supersession / core / warranty).
export type AutoVehicleType = 'car' | 'truck' | 'bus' | 'motorcycle' | 'heavy_machinery' | 'agricultural';

export interface AutoFitment {
  vehicleType: string;
  make: string;
  model: string;
  yearFrom: number;
  yearTo: number;
  engine: string;
}

export interface AutoPart {
  id: string;
  tenantId: string;
  sku: string;
  oemRef: string;
  nameAr: string;
  nameEn: string;
  brand: string;
  category: string;
  condition: string;
  purchasePriceDzd: number;
  salePriceDzd: number;
  stockQty: number;
  minStock: number;
  locationBin: string;
  supplierName: string;
  warrantyMonths: number;
  coreChargeDzd: number;
  supersededById: string | null;
  supersededBy?: string | null;
  resolvedCurrentSku?: string;
  fitments: AutoFitment[];
  createdAt: string;
  updatedAt: string;
}

export interface AutoVehicle {
  id: string;
  tenantId: string;
  vehicleType: AutoVehicleType | string;
  plate: string;
  vin: string;
  make: string;
  model: string;
  year: number;
  engine: string;
  color: string;
  ownerName: string;
  ownerPhone: string;
  createdAt: string;
}

export interface AutoSaleLine {
  partId: string;
  sku: string;
  oemRef: string;
  nameAr: string;
  qty: number;
  unitPriceDzd: number;
  purchasePriceDzd: number;
  lineTotalDzd: number;
  coreChargeDzd: number;
  warrantyUntil: string | null;
}

export interface AutoPartSale {
  id: string;
  tenantId: string;
  invoiceNo: string;
  vehicleId: string | null;
  vehicleLabel: string | null;
  clientName: string;
  lines: AutoSaleLine[];
  subtotalDzd: number;
  coreTotalDzd: number;
  totalDzd: number;
  profitDzd: number;
  paymentMethod: string;
  createdBy: string;
  createdAt: string;
}

export interface AutoPartsOverview {
  parts: AutoPart[];
  vehicles: AutoVehicle[];
  sales: AutoPartSale[];
  alerts: AutoPart[];
  stats: {
    partsCount: number;
    vehiclesCount: number;
    stockValueDzd: number;
    salesCount: number;
    salesTotalDzd: number;
    profitDzd: number;
    coreOutstandingDzd: number;
  };
}

export interface PortalSubscription {
  generatedAt: string;
  tenant: {
    id: string;
    orgNameAr: string;
    orgNameEn: string;
    industry: string;
    planCode: string;
    subscriptionStatus: string;
    trialEndsAt: string | null;
    subscriptionEndsAt: string | null;
    paymentProvider: string | null;
  };
  lifecycle: SubscriptionLifecycle;
  quote: {
    planCode: string;
    baseDzd: number;
    addons: PricingQuoteAddon[];
    addonsPercent: number;
    subtotalDzd: number;
    promoPercent: number;
    discountDzd: number;
    monthlyDzd: number;
    yearlyDzd: number;
    yearlyGrossDzd: number;
    annualSavingsDzd: number;
  };
  subscription: {
    addonKeys: string[];
    promo: { code: string; percent: number; appliedAt?: string } | null;
  };
  invoices: PortalInvoice[];
  support: {
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
    recent: Array<{ id: string; category: string; status: string; message: string; createdAt: string; updatedAt: string }>;
  };
  notifications: Array<{ id: string; severity: string; category: string; titleAr: string; titleEn: string; createdAt: string; read: boolean }>;
  pendingIntents: PortalPendingIntent[];
}

export interface PricingAddon {
  key: string;
  nameAr: string;
  nameEn: string;
  percent: number;
  category: string;
}

export interface PricingPlanInfo {
  planCode: string;
  monthlyDzd: number;
  yearlyDzd: number;
  priceUsd: number;
  maxUsers: number;
  maxBranches: number;
  maxInvoicesMonthly: number;
}

export interface PricingCatalog {
  plans: PricingPlanInfo[];
  addons: PricingAddon[];
}

export interface PricingQuoteAddon extends PricingAddon {
  amountDzd: number;
}

export interface PricingQuote {
  planCode: string;
  baseDzd: number;
  addons: PricingQuoteAddon[];
  addonsPercent: number;
  subtotalDzd: number;
  promoPercent: number;
  discountDzd: number;
  monthlyDzd: number;
  yearlyDzd: number;
  yearlyGrossDzd: number;
  annualSavingsDzd: number;
}

export interface PlatformPromo {
  code: string;
  percent: number;
  active: boolean;
  uses: number;
  maxUses: number | null;
  note?: string;
  createdAt: string;
  expiresAt: string;
  lastAppliedAt?: string | null;
}

export interface TenantFinanceRow {
  tenantId: string;
  orgNameAr: string;
  orgNameEn: string;
  industry: string;
  planCode: string;
  status: string;
  addonKeys: string[];
  promoCode: string | null;
  promoPercent: number;
  monthlyDzd: number;
  yearlyDzd: number;
  addonAmountDzd: number;
  discountDzd: number;
}

export interface FinanceExpiringItem {
  tenantId: string;
  orgNameAr: string;
  status: string;
  endsAt: string;
  daysLeft: number;
  monthlyDzd: number;
}

export interface FinanceSummary {
  generatedAt: string;
  tenantCount: number;
  payingCount: number;
  trialCount: number;
  byStatus: Record<string, number>;
  byPlan: Record<string, number>;
  mrrDzd: number;
  arrDzd: number;
  arpuDzd: number;
  trialPotentialMrrDzd: number;
  addonRevenueMrrDzd: number;
  promoDiscountMrrDzd: number;
  addonAttach: Record<string, number>;
  expiringSoon: FinanceExpiringItem[];
  expiringRevenueDzd: number;
  topTenantSharePercent: number;
  rows: TenantFinanceRow[];
}

export interface PricingTierInfo {
  key: string;
  nameAr: string;
  nameEn: string;
  badgeAr: string | null;
  badgeEn: string | null;
  planCode: string;
  monthlyDzd: number;
  yearlyDzd: number;
  yearlyGrossDzd: number;
  annualSavingsDzd: number;
  priceUsd: number;
  limits: { maxUsers: number; maxBranches: number; maxInvoicesMonthly: number };
}

export interface PricingCompareRow {
  key: string;
  kind: string;
  nameAr: string;
  nameEn: string;
  addonKey: string | null;
  addonPercent: number | null;
  values: Record<string, boolean | number>;
}

export interface ProductSummaryTier {
  key: string;
  nameAr: string;
  nameEn: string;
  monthlyDzd: number;
  yearlyDzd: number;
}

export interface ProductSummary {
  key: string;
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  tiers: ProductSummaryTier[];
}

export interface ProductComparison {
  product: { key: string; nameAr: string; nameEn: string; taglineAr: string; taglineEn: string };
  tiers: PricingTierInfo[];
  rows: PricingCompareRow[];
  addons: PricingAddon[];
}

export interface PlanRecommendation {
  productKey: string;
  tierKey: string;
  tierNameAr: string;
  tierNameEn: string;
  planCode: string;
  addonKeys: string[];
  addonsPercent: number;
  monthlyDzd: number;
  yearlyDzd: number;
  limitsFit: boolean;
  reasons: { ar: string; en: string }[];
}

export interface CheckoutIntent {
  id: string;
  tenantId: string;
  productKey: string;
  productNameAr: string;
  productNameEn: string;
  tierKey: string;
  tierNameAr: string;
  tierNameEn: string;
  planCode: string;
  planNameAr: string;
  planNameEn: string;
  addonKeys: string[];
  addons: PricingQuoteAddon[];
  promoCode: string | null;
  promoPercent: number;
  period: string;
  gateway: string;
  monthlyDzd: number;
  yearlyDzd: number;
  yearlyGrossDzd: number;
  annualSavingsDzd: number;
  amountDzd: number;
  status: string;
  invoiceNo: string | null;
  transactionId: string | null;
  paidAt: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface LaunchPreflightResult {
  preflightId: string;
  generatedAt: string;
  verdict: string;
  scorePct: number;
  counts: { total: number; ready: number; warning: number; blocked: number };
  checks: { id: string; ok: boolean; labelAr: string; labelEn: string }[];
  allChecksPassed: boolean;
  readiness: LaunchCenterResult;
}

export interface AppState {
  auth: AuthInfo;
  tenants: Tenant[];
  demoAccounts: DemoAccountInfo[];
  billingConfig: BillingConfig;
  settings: SaasSettings;
  branches: Branch[];
  members: OrgMember[];
  auditLogs: AuditLogEntry[];
  appsCatalog: SaasAppDefinition[];
  tenantApps: TenantAppSubscription[];
  platformOverview: PlatformOverview;
  clients: VipClient[];
  plans: SaasPlan[];
  tasks: LaunchTask[];
  roadmap: RoadmapPhase[];
  conciergeTickets: ConciergeTicket[];
  activity: ActivityEvent[];
  monthlyHistory: MonthlyPoint[];
  schoolClasses: SchoolClass[];
  schoolStudents: SchoolStudent[];
  retailProducts: RetailProduct[];
  retailSales: RetailSale[];
  bizflowQuotes: BizFlowQuote[];
  bizflowPurchases: BizFlowPurchase[];
  bizflowInstallments: BizFlowInstallment[];
  bizflowPhoneRepairs: BizFlowPhoneRepair[];
  bizflowStockMovements: BizFlowStockMovement[];
  bizflowCustomReports: BizFlowCustomReport[];
  bizflowWorkflows: BizFlowWorkflow[];
  bizflowNotifications: BizFlowNotification[];
  aiSandboxProposals: AiSandboxProposal[];
  bizflowParkedSales?: ParkedSaleRecord[];
  bizflowCashSessions?: CashRegisterSession[];
  bizflowReturns?: SalesReturnRecord[];
  bizflowApprovals?: ManagerApprovalRecord[];
  bizflowFlexyOperators?: FlexyOperatorAccount[];
  bizflowFlexyLedger?: FlexyLedgerEntry[];
  bizflowProRecords?: ProDomainRecord[];
  clinicPublicBookings?: ClinicPublicBookingRecord[];
  clinicDentalRecords?: ClinicDentalToothRecord[];
  clinicDentalLabOrders?: ClinicDentalLabOrder[];
  clinicPrescriptions?: ClinicPrescriptionRecord[];
  clinicRemindersLog?: ClinicReminderRecord[];
  deliveryDrivers?: DeliveryDriverRecord[];
  deliveryOrders?: DeliveryOrderRecord[];
  deliveryPromos?: DeliveryPromoRecord[];
  marketBatches?: MarketBatchRecord[];
  marketPromotions?: MarketPromotionRecord[];
  marketSuppliers?: MarketSupplierRecord[];
  schoolImportBatches?: SchoolImportBatchRecord[];
  schoolTuitionFees?: SchoolTuitionFeeRecord[];
  aiSupplierInvoices?: AiSupplierInvoiceRecord[];
  supplierProductAliases?: SupplierProductAliasRecord[];
  launchPilots?: LaunchPilotRecord[];
  commerceAnalytics: CommerceAnalytics;
  accountingEntries: AccountingEntry[];
  accountantFilings: AccountantFiling[];
  accountingBudgets: AccountingBudget[];
  fixedAssets: FixedAsset[];
  clinicAppointments: ClinicAppointment[];
  customSectors: CustomSector[];
  paymentTransactions: PaymentTransaction[];
  metrics: SummaryMetrics;
}

export interface AiAdvisorResponse {
  readinessScore: number;
  generatedAt: string;
  recommendationsAr: { title: string; detail: string; impact: string }[];
  recommendationsEn: { title: string; detail: string; impact: string }[];
}
