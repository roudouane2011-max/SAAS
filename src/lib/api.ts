import type {
  AcerDiagnosticsResult,
  AiAdvisorResponse,
  AiBuilderBlueprint,
  AiSandboxProposal,
  AppState,
  AuditLogEntry,
  BizFlowCustomReport,
  BizFlowInstallment,
  BizFlowNotification,
  BizFlowPhoneRepair,
  BizFlowPurchase,
  BizFlowQuote,
  BizFlowStockMovement,
  BizFlowWorkflow,
  Branch,
  CommerceAnalytics,
  CommerceVerticalId,
  CustomReportDataset,
  CustomReportGroupBy,
  CustomReportMetric,
  CustomReportRunResult,
  MarketplaceAppItem,
  NavTab,
  NoCodeCustomField,
  OrgMember,
  PlatformOverview,
  RetailSale,
  SaasSettings,
  SaasSubscriptionInvoice,
  SubscriptionLifecycle,
  Tenant,
  TenantAppSubscription,
  TenantBackupSnapshot,
  WorkflowActionType,
  WorkflowExecutionRecord,
  WorkflowTriggerEvent,
} from '../types';

let authToken: string | null = localStorage.getItem('bizflow_vip_token') || localStorage.getItem('nokhba_vip_token');
let activeTenantId: string | null = localStorage.getItem('bizflow_vip_tenant') || localStorage.getItem('nokhba_vip_tenant');

export function setAuthCredentials(token: string | null, tenantId: string | null) {
  authToken = token;
  activeTenantId = tenantId;
  if (token) {
    localStorage.setItem('bizflow_vip_token', token);
    localStorage.setItem('nokhba_vip_token', token);
  } else {
    localStorage.removeItem('bizflow_vip_token');
    localStorage.removeItem('nokhba_vip_token');
  }
  if (tenantId) {
    localStorage.setItem('bizflow_vip_tenant', tenantId);
    localStorage.setItem('nokhba_vip_tenant', tenantId);
  } else {
    localStorage.removeItem('bizflow_vip_tenant');
    localStorage.removeItem('nokhba_vip_tenant');
  }
}

function buildHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  if (activeTenantId) headers['X-Organization-Id'] = activeTenantId;
  return headers;
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

const reqJson = <T>(url: string, body?: unknown, method = 'POST') =>
  fetch(url, {
    method,
    headers: buildHeaders(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }).then((r) => handleJson<T>(r));

export const api = {
  getState: async (): Promise<AppState> => {
    const res = await fetch('/api/state', { headers: buildHeaders() });
    if (res.status === 401 && authToken) {
      setAuthCredentials(null, null);
      const retry = await fetch('/api/state');
      return handleJson<AppState>(retry);
    }
    return handleJson<AppState>(res);
  },

  resetDemo: () => {
    setAuthCredentials(null, null);
    return reqJson<AppState>('/api/reset');
  },

  // Phase 1: Multi-Tenant Auth & Multi-Organization Switcher
  login: (email: string, password: string) =>
    reqJson<{
      ok: boolean;
      token: string;
      user: AppState['auth']['user'];
      tenant: AppState['auth']['tenant'];
      state: AppState;
    }>('/api/auth/login', { email, password }),

  registerTenant: (payload: {
    orgNameAr: string;
    orgNameFr?: string;
    orgNameEn?: string;
    fullName: string;
    email: string;
    password: string;
    industry: string;
    paymentProvider: 'chargily' | 'stripe';
  }) =>
    reqJson<{
      ok: boolean;
      token: string;
      user: AppState['auth']['user'];
      tenant: AppState['auth']['tenant'];
      state: AppState;
    }>('/api/auth/register', payload),

  createAdditionalOrganization: (payload: {
    orgNameAr: string;
    orgNameFr?: string;
    orgNameEn?: string;
    industry: string;
    shopVertical?: CommerceVerticalId | 'all_commerce';
    shopVerticalCustomName?: string;
    paymentProvider: 'chargily' | 'stripe';
  }) =>
    reqJson<{
      ok: boolean;
      token: string;
      user: AppState['auth']['user'];
      tenant: AppState['auth']['tenant'];
      state: AppState;
    }>('/api/organizations/create', payload),

  switchTenant: (tenantId: string) =>
    reqJson<{
      ok: boolean;
      token: string;
      user: AppState['auth']['user'];
      tenant: AppState['auth']['tenant'];
      state: AppState;
    }>('/api/auth/switch-tenant', { tenantId }),

  // Phase 1: Organization Profile, Branches, Team/RBAC & Audit Logs
  updateOrgProfile: (patch: Record<string, unknown>) =>
    reqJson<{ ok: boolean; organization: AppState['auth']['tenant']; state: AppState }>(
      '/api/org/profile',
      patch,
      'PUT'
    ),

  addBranch: (payload: Record<string, unknown>) =>
    reqJson<{ ok: boolean; branch: Branch; branches: Branch[]; state: AppState }>(
      '/api/org/branches',
      payload
    ),

  updateBranch: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ ok: boolean; branch: Branch; branches: Branch[]; state: AppState }>(
      `/api/org/branches/${id}`,
      patch,
      'PATCH'
    ),

  deleteBranch: (id: string) =>
    fetch(`/api/org/branches/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; branches: Branch[]; state: AppState }>(r)
    ),

  inviteMember: (payload: Record<string, unknown>) =>
    reqJson<{ ok: boolean; member: OrgMember; members: OrgMember[]; state: AppState }>(
      '/api/org/members/invite',
      payload
    ),

  updateMember: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ ok: boolean; member: OrgMember; members: OrgMember[]; state: AppState }>(
      `/api/org/members/${id}`,
      patch,
      'PATCH'
    ),

  removeMember: (id: string) =>
    fetch(`/api/org/members/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; members: OrgMember[]; state: AppState }>(r)
    ),

  getAuditLogs: () =>
    fetch('/api/org/audit-logs', { headers: buildHeaders() }).then((r) =>
      handleJson<{ logs: AuditLogEntry[] }>(r)
    ),

  getSchemaSql: () => fetch('/api/cloud/schema-sql').then((r) => handleJson<{ ok: boolean; sql: string }>(r)),

  // Real Chargily / Stripe Billing Checkout
  createBillingCheckout: (payload: {
    planId?: string;
    planCode?: string;
    gateway: 'chargily' | 'stripe';
    billingCycle: 'monthly' | 'yearly';
    customerEmail?: string;
  }) =>
    reqJson<{
      ok: boolean;
      transaction: AppState['paymentTransactions'][number];
      plans: AppState['plans'];
      paymentTransactions: AppState['paymentTransactions'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/billing/checkout', payload),

  // Settings
  updateSettings: (patch: Partial<SaasSettings>) =>
    reqJson<{ settings: SaasSettings; metrics: AppState['metrics'] }>('/api/settings', patch, 'PUT'),

  // Clients CRM
  addClient: (payload: Record<string, unknown>) =>
    reqJson<{ clients: AppState['clients']; activity: AppState['activity']; metrics: AppState['metrics'] }>(
      '/api/clients',
      payload
    ),

  updateClient: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ clients: AppState['clients']; activity: AppState['activity']; metrics: AppState['metrics'] }>(
      `/api/clients/${id}`,
      patch,
      'PATCH'
    ),

  deleteClient: (id: string) =>
    fetch(`/api/clients/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ clients: AppState['clients']; activity: AppState['activity']; metrics: AppState['metrics'] }>(r)
    ),

  // Schools
  addSchoolStudent: (payload: Record<string, unknown>) =>
    reqJson<{
      schoolStudents: AppState['schoolStudents'];
      schoolClasses: AppState['schoolClasses'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/schools/students', payload),

  updateSchoolStudent: (id: string, patch: Record<string, unknown>) =>
    reqJson<{
      student: AppState['schoolStudents'][number];
      schoolStudents: AppState['schoolStudents'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>(`/api/schools/students/${id}`, patch, 'PATCH'),

  deleteSchoolStudent: (id: string) =>
    fetch(`/api/schools/students/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ schoolStudents: AppState['schoolStudents']; metrics: AppState['metrics'] }>(r)
    ),

  addSchoolClass: (payload: Record<string, unknown>) =>
    reqJson<{ schoolClasses: AppState['schoolClasses'] }>('/api/schools/classes', payload),

  // Retail POS & Universal Commerce (All Shops: Restaurants, Clothing, Pastry, Grocery, Hardware, Electronics, Cosmetics, Wholesale, Custom)
  addRetailProduct: (payload: Record<string, unknown>) =>
    reqJson<{
      product: AppState['retailProducts'][number];
      retailProducts: AppState['retailProducts'];
      bizflowStockMovements?: BizFlowStockMovement[];
      commerceAnalytics?: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>('/api/retail/products', payload),

  updateRetailProduct: (id: string, patch: Record<string, unknown>) =>
    reqJson<{
      product: AppState['retailProducts'][number];
      retailProducts: AppState['retailProducts'];
      bizflowStockMovements?: BizFlowStockMovement[];
      commerceAnalytics?: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>(`/api/retail/products/${id}`, patch, 'PATCH'),

  deleteRetailProduct: (id: string) =>
    fetch(`/api/retail/products/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{
        retailProducts: AppState['retailProducts'];
        commerceAnalytics?: CommerceAnalytics;
        metrics: AppState['metrics'];
      }>(r)
    ),

  executeRetailSale: (payload: Record<string, unknown>) =>
    reqJson<{
      sale: RetailSale;
      installmentPlan?: BizFlowInstallment | null;
      retailProducts: AppState['retailProducts'];
      retailSales: AppState['retailSales'];
      bizflowInstallments?: BizFlowInstallment[];
      bizflowStockMovements?: BizFlowStockMovement[];
      clients?: AppState['clients'];
      commerceAnalytics?: CommerceAnalytics;
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/retail/sale', payload),

  // BizFlow Commercial ERP & Universal Commerce Verticals
  updateShopVertical: (payload: {
    shopVertical: CommerceVerticalId | 'all_commerce';
    shopVerticalCustomName?: string;
    shopCustomFieldLabel?: string;
    seedStarterCatalog?: boolean;
  }) =>
    reqJson<{
      ok: boolean;
      tenant: Tenant;
      addedProductsCount: number;
      state: AppState;
    }>('/api/bizflow/shop-vertical', payload, 'PATCH'),

  getCommerceSummary: () =>
    fetch('/api/bizflow/commerce-summary', { headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        analytics: CommerceAnalytics;
        quotes: BizFlowQuote[];
        purchases: BizFlowPurchase[];
        installments: BizFlowInstallment[];
        repairs: BizFlowPhoneRepair[];
        stockMovements: BizFlowStockMovement[];
      }>(r)
    ),

  // Installment Sales & Payment Plans (البيع بالتقسيط)
  createInstallment: (payload: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      installment: BizFlowInstallment;
      bizflowInstallments: BizFlowInstallment[];
      clients: AppState['clients'];
      retailProducts?: AppState['retailProducts'];
      bizflowStockMovements?: BizFlowStockMovement[];
      commerceAnalytics: CommerceAnalytics;
    }>('/api/bizflow/installments', payload),

  payInstallment: (id: string, payload: { amountUsd?: number; method?: string; note?: string }) =>
    reqJson<{
      ok: boolean;
      installment: BizFlowInstallment;
      bizflowInstallments: BizFlowInstallment[];
      clients: AppState['clients'];
      commerceAnalytics: CommerceAnalytics;
    }>(`/api/bizflow/installments/${id}/pay`, payload),

  updateInstallment: (id: string, patch: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      installment: BizFlowInstallment;
      bizflowInstallments: BizFlowInstallment[];
      commerceAnalytics: CommerceAnalytics;
    }>(`/api/bizflow/installments/${id}`, patch, 'PATCH'),

  // Mobile Phone Repair Workshop (محلات بيع الهواتف وتصليحها)
  createPhoneRepair: (payload: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      repair: BizFlowPhoneRepair;
      bizflowPhoneRepairs: BizFlowPhoneRepair[];
      commerceAnalytics: CommerceAnalytics;
    }>('/api/bizflow/repairs', payload),

  updatePhoneRepair: (id: string, patch: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      repair: BizFlowPhoneRepair;
      sale?: RetailSale | null;
      bizflowPhoneRepairs: BizFlowPhoneRepair[];
      retailSales: AppState['retailSales'];
      retailProducts: AppState['retailProducts'];
      bizflowStockMovements: BizFlowStockMovement[];
      commerceAnalytics: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>(`/api/bizflow/repairs/${id}`, patch, 'PATCH'),

  deletePhoneRepair: (id: string) =>
    fetch(`/api/bizflow/repairs/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        bizflowPhoneRepairs: BizFlowPhoneRepair[];
        commerceAnalytics: CommerceAnalytics;
      }>(r)
    ),

  // Advanced Inventory & Multi-Branch Stock Movements (إدارة المخزون الشاملة)
  getInventorySummary: () =>
    fetch('/api/bizflow/inventory-summary', { headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        inventoryCostValueUsd: number;
        inventoryRetailValueUsd: number;
        inventoryWholesaleValueUsd: number;
        totalSkus: number;
        lowStockCount: number;
        outOfStockCount: number;
        lowStockItems: AppState['retailProducts'];
        outOfStockItems: AppState['retailProducts'];
        byVertical: Record<string, { skuCount: number; totalUnits: number; retailValueUsd: number }>;
        branchBreakdown: { branchId: string; branchNameAr: string; city: string; assignedUnits: number; assignedValueUsd: number }[];
        movements: BizFlowStockMovement[];
      }>(r)
    ),

  createStockMovement: (payload: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      movement: BizFlowStockMovement;
      retailProducts: AppState['retailProducts'];
      bizflowStockMovements: BizFlowStockMovement[];
      commerceAnalytics: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>('/api/bizflow/inventory-movements', payload),

  createQuote: (payload: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      quote: BizFlowQuote;
      bizflowQuotes: BizFlowQuote[];
      commerceAnalytics: CommerceAnalytics;
    }>('/api/bizflow/quotes', payload),

  updateQuote: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ ok: boolean; quote: BizFlowQuote; bizflowQuotes: BizFlowQuote[] }>(`/api/bizflow/quotes/${id}`, patch, 'PATCH'),

  convertQuote: (id: string, paymentMethod = 'cash') =>
    reqJson<{
      ok: boolean;
      sale: RetailSale;
      quote: BizFlowQuote;
      retailProducts: AppState['retailProducts'];
      retailSales: AppState['retailSales'];
      bizflowQuotes: BizFlowQuote[];
      commerceAnalytics: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>(`/api/bizflow/quotes/${id}/convert`, { paymentMethod }),

  deleteQuote: (id: string) =>
    fetch(`/api/bizflow/quotes/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; bizflowQuotes: BizFlowQuote[] }>(r)
    ),

  createPurchase: (payload: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      purchase: BizFlowPurchase;
      retailProducts: AppState['retailProducts'];
      bizflowPurchases: BizFlowPurchase[];
      commerceAnalytics: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>('/api/bizflow/purchases', payload),

  deletePurchase: (id: string) =>
    fetch(`/api/bizflow/purchases/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; bizflowPurchases: BizFlowPurchase[] }>(r)
    ),

  // Accounting, Budgets & Fixed Assets
  addAccountingEntry: (payload: Record<string, unknown>) =>
    reqJson<{
      accountingEntries: AppState['accountingEntries'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/accounting/entries', payload),

  deleteAccountingEntry: (id: string) =>
    fetch(`/api/accounting/entries/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ accountingEntries: AppState['accountingEntries']; metrics: AppState['metrics'] }>(r)
    ),

  addAccountantFiling: (payload: Record<string, unknown>) =>
    reqJson<{ accountantFilings: AppState['accountantFilings'] }>('/api/accounting/filings', payload),

  toggleAccountantFiling: (id: string, status?: string) =>
    reqJson<{ accountantFilings: AppState['accountantFilings']; activity: AppState['activity'] }>(
      `/api/accounting/filings/${id}`,
      { status },
      'PATCH'
    ),

  addAccountingBudget: (payload: Record<string, unknown>) =>
    reqJson<{ accountingBudgets: AppState['accountingBudgets']; metrics: AppState['metrics'] }>(
      '/api/accounting/budgets',
      payload
    ),

  updateAccountingBudget: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ accountingBudgets: AppState['accountingBudgets']; metrics: AppState['metrics'] }>(
      `/api/accounting/budgets/${id}`,
      patch,
      'PATCH'
    ),

  deleteAccountingBudget: (id: string) =>
    fetch(`/api/accounting/budgets/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ accountingBudgets: AppState['accountingBudgets']; metrics: AppState['metrics'] }>(r)
    ),

  addFixedAsset: (payload: Record<string, unknown>) =>
    reqJson<{ fixedAssets: AppState['fixedAssets']; metrics: AppState['metrics'] }>(
      '/api/accounting/assets',
      payload
    ),

  deleteFixedAsset: (id: string) =>
    fetch(`/api/accounting/assets/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ fixedAssets: AppState['fixedAssets']; metrics: AppState['metrics'] }>(r)
    ),

  postAssetDepreciation: (id: string) =>
    reqJson<{
      ok: boolean;
      annualDep: number;
      fixedAssets: AppState['fixedAssets'];
      accountingEntries: AppState['accountingEntries'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>(`/api/accounting/assets/${id}/post-depreciation`, {}),

  // Clinics
  addClinicAppointment: (payload: Record<string, unknown>) =>
    reqJson<{
      clinicAppointments: AppState['clinicAppointments'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/clinics/appointments', payload),

  updateClinicAppointment: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ clinicAppointments: AppState['clinicAppointments']; metrics: AppState['metrics'] }>(
      `/api/clinics/appointments/${id}`,
      patch,
      'PATCH'
    ),

  deleteClinicAppointment: (id: string) =>
    fetch(`/api/clinics/appointments/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ clinicAppointments: AppState['clinicAppointments']; metrics: AppState['metrics'] }>(r)
    ),

  // Custom Sectors
  addCustomSector: (payload: Record<string, unknown>) =>
    reqJson<{
      customSectors: AppState['customSectors'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/sectors', payload),

  updateCustomSector: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ customSectors: AppState['customSectors']; metrics: AppState['metrics'] }>(
      `/api/sectors/${id}`,
      patch,
      'PATCH'
    ),

  deleteCustomSector: (id: string) =>
    fetch(`/api/sectors/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ customSectors: AppState['customSectors']; metrics: AppState['metrics'] }>(r)
    ),

  // Plans, Ops, Roadmap, Concierge, AI
  subscribePlan: (
    planId: string,
    payload: { billingCycle: 'monthly' | 'yearly'; paymentGateway: 'stripe' | 'chargily' }
  ) =>
    reqJson<{
      ok: boolean;
      invoiceNumber: string;
      plans: AppState['plans'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>(`/api/plans/${planId}/subscribe`, payload),

  addTask: (payload: Record<string, unknown>) =>
    reqJson<{ tasks: AppState['tasks']; metrics: AppState['metrics'] }>('/api/tasks', payload),

  updateTask: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ tasks: AppState['tasks']; activity: AppState['activity']; metrics: AppState['metrics'] }>(
      `/api/tasks/${id}`,
      patch,
      'PATCH'
    ),

  deleteTask: (id: string) =>
    fetch(`/api/tasks/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ tasks: AppState['tasks']; metrics: AppState['metrics'] }>(r)
    ),

  toggleRoadmapStep: (stepId: string, done: boolean) =>
    reqJson<{ roadmap: AppState['roadmap']; activity: AppState['activity']; metrics: AppState['metrics'] }>(
      '/api/roadmap/step',
      { stepId, done },
      'PATCH'
    ),

  createConciergeTicket: (subject: string) =>
    reqJson<{
      ticket: AppState['conciergeTickets'][number];
      conciergeTickets: AppState['conciergeTickets'];
      activity: AppState['activity'];
    }>('/api/concierge', { subject }),

  getAiAdvisor: () => reqJson<AiAdvisorResponse>('/api/ai-advisor'),

  updateOrgLifecycle: (payload: { status?: string; planCode?: string; trialDays?: number }) =>
    reqJson<{
      ok: boolean;
      tenant: Tenant;
      lifecycle: SubscriptionLifecycle;
      state: AppState;
    }>('/api/org/lifecycle', payload, 'PATCH'),

  // EL GOLEA CLOUD Central Control Plane & App Marketplace
  getPlatformOverview: () =>
    fetch('/api/platform/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; platformOverview: PlatformOverview }>(r)
    ),

  getDatabaseStatus: () =>
    fetch('/api/platform/db-status', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; database: PlatformOverview['database'] }>(r)
    ),

  syncDatabase: () =>
    reqJson<{
      ok: boolean;
      sync: PlatformOverview['database']['lastSync'];
      platformOverview: PlatformOverview;
    }>('/api/platform/db-sync', {}),

  getMarketplaceApps: () =>
    fetch('/api/marketplace/apps', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; apps: MarketplaceAppItem[]; organizationId: string }>(r)
    ),

  provisionAppTrial: (payload: {
    appId: string;
    createDedicatedOrg?: boolean;
    orgNameAr?: string;
    shopVertical?: CommerceVerticalId | 'all_commerce';
    shopVerticalCustomName?: string;
  }) =>
    reqJson<{
      ok: boolean;
      provisionedForNewOrg: boolean;
      appId: string;
      token?: string | null;
      tenant?: Tenant;
      subscription?: TenantAppSubscription;
      state: AppState;
    }>('/api/marketplace/provision', payload),

  deactivateApp: (appId: string) =>
    fetch(`/api/marketplace/subscriptions/${encodeURIComponent(appId)}`, {
      method: 'DELETE',
      headers: buildHeaders(),
    }).then((r) => handleJson<{ ok: boolean; state: AppState }>(r)),

  updateAppConfig: (
    appId: string,
    payload: {
      enabledModules?: string[];
      customFields?: NoCodeCustomField[];
      isolationTier?: 'shared_rls' | 'dedicated_db';
    }
  ) =>
    reqJson<{
      ok: boolean;
      subscription: TenantAppSubscription;
      state: AppState;
    }>(`/api/marketplace/apps/${encodeURIComponent(appId)}/config`, payload, 'PUT'),

  // Phase 4: AI Builder Track 1 Advanced (Blueprint, Custom Reports, Workflows, 14 Vertical Templates)
  generateAiBlueprint: (prompt: string) =>
    reqJson<{ ok: boolean; blueprint: AiBuilderBlueprint }>('/api/ai-builder/generate-blueprint', { prompt }),

  applyAiTemplate: (payload: {
    verticalId: CommerceVerticalId;
    targetAppId?: string;
    customFields?: NoCodeCustomField[];
    recommendedModules?: string[];
    recommendedReport?: Partial<BizFlowCustomReport>;
    recommendedWorkflow?: Partial<BizFlowWorkflow>;
    seedStarterProducts?: boolean;
    createStarterReport?: boolean;
    createStarterWorkflow?: boolean;
  }) =>
    reqJson<{
      ok: boolean;
      applied: {
        verticalId: CommerceVerticalId;
        customFieldsAdded: number;
        starterProductsAdded: number;
        reportCreatedId: string | null;
        workflowCreatedId: string | null;
      };
      state: AppState;
    }>('/api/ai-builder/apply-template', payload),

  getCustomReports: () =>
    fetch('/api/ai-builder/reports', { headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        reports: BizFlowCustomReport[];
        schema: { datasets: CustomReportDataset[]; groupByOptions: CustomReportGroupBy[]; metricOptions: CustomReportMetric[] };
      }>(r)
    ),

  createCustomReport: (payload: {
    titleAr: string;
    titleEn?: string;
    dataset: CustomReportDataset;
    groupBy: CustomReportGroupBy;
    metric: CustomReportMetric;
    dateRange?: 'all' | '30d' | '90d';
  }) =>
    reqJson<{ ok: boolean; report: BizFlowCustomReport; state: AppState }>('/api/ai-builder/reports', payload),

  updateCustomReport: (id: string, payload: Partial<BizFlowCustomReport>) =>
    reqJson<{ ok: boolean; report: BizFlowCustomReport; state: AppState }>(
      `/api/ai-builder/reports/${encodeURIComponent(id)}`,
      payload,
      'PATCH'
    ),

  deleteCustomReport: (id: string) =>
    fetch(`/api/ai-builder/reports/${encodeURIComponent(id)}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; deletedId: string; state: AppState }>(r)
    ),

  runCustomReport: (id: string, overrides?: { groupBy?: CustomReportGroupBy; metric?: CustomReportMetric; dateRange?: 'all' | '30d' | '90d' }) =>
    reqJson<{ ok: boolean; result: CustomReportRunResult }>(
      `/api/ai-builder/reports/${encodeURIComponent(id)}/run`,
      overrides || {}
    ),

  previewCustomReport: (payload: {
    titleAr?: string;
    titleEn?: string;
    dataset: CustomReportDataset;
    groupBy: CustomReportGroupBy;
    metric: CustomReportMetric;
    dateRange?: 'all' | '30d' | '90d';
  }) => reqJson<{ ok: boolean; result: CustomReportRunResult }>('/api/ai-builder/reports/preview', payload),

  getWorkflows: () =>
    fetch('/api/ai-builder/workflows', { headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        workflows: BizFlowWorkflow[];
        schema: { triggerEvents: WorkflowTriggerEvent[]; actionTypes: WorkflowActionType[] };
      }>(r)
    ),

  createWorkflow: (payload: {
    nameAr: string;
    nameEn?: string;
    triggerEvent: WorkflowTriggerEvent;
    actionType: WorkflowActionType;
    thresholdValue?: number;
    enabled?: boolean;
  }) => reqJson<{ ok: boolean; workflow: BizFlowWorkflow; state: AppState }>('/api/ai-builder/workflows', payload),

  updateWorkflow: (id: string, payload: Partial<BizFlowWorkflow>) =>
    reqJson<{ ok: boolean; workflow: BizFlowWorkflow; state: AppState }>(
      `/api/ai-builder/workflows/${encodeURIComponent(id)}`,
      payload,
      'PATCH'
    ),

  deleteWorkflow: (id: string) =>
    fetch(`/api/ai-builder/workflows/${encodeURIComponent(id)}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; deletedId: string; state: AppState }>(r)
    ),

  runWorkflow: (id: string) =>
    reqJson<{
      ok: boolean;
      workflow: BizFlowWorkflow;
      execution: WorkflowExecutionRecord;
      createdEntity?: { type: string; id: string; titleAr: string } | null;
      state: AppState;
    }>(`/api/ai-builder/workflows/${encodeURIComponent(id)}/run`, {}),

  // Phase 5: Notifications Hub, Official SaaS Invoicing, Acer Diagnostics & Backups, AI Track 2 Sandbox Queue
  getNotifications: () =>
    fetch('/api/notifications', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; notifications: BizFlowNotification[]; unreadCount: number }>(r)
    ),

  markNotificationRead: (id: string) =>
    reqJson<{ ok: boolean; notification: BizFlowNotification; state: AppState }>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      {}
    ),

  markAllNotificationsRead: () =>
    reqJson<{ ok: boolean; markedCount: number; state: AppState }>('/api/notifications/mark-all-read', {}),

  dispatchNotification: (payload: {
    titleAr: string;
    titleEn?: string;
    messageAr: string;
    messageEn?: string;
    severity?: 'info' | 'warning' | 'critical' | 'success';
    category?: BizFlowNotification['category'];
    targetTab?: NavTab;
  }) => reqJson<{ ok: boolean; notification: BizFlowNotification; state: AppState }>('/api/notifications', payload),

  getSaasInvoice: (paymentId?: string) =>
    fetch(paymentId ? `/api/billing/invoice/${encodeURIComponent(paymentId)}` : '/api/billing/invoice/current', {
      headers: buildHeaders(),
    }).then((r) => handleJson<{ ok: boolean; invoice: SaasSubscriptionInvoice }>(r)),

  getAcerDiagnostics: () =>
    fetch('/api/platform/acer-diagnostics', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; diagnostics: AcerDiagnosticsResult }>(r)
    ),

  createBackupSnapshot: () =>
    reqJson<{ ok: boolean; snapshot: TenantBackupSnapshot }>('/api/platform/backup-snapshot', {}),

  createSandboxProposal: (payload: {
    targetAppId?: string;
    titleAr?: string;
    titleEn?: string;
    promptSummary: string;
  }) =>
    reqJson<{ ok: boolean; proposal: AiSandboxProposal; state: AppState }>(
      '/api/ai-builder/sandbox/proposals',
      payload
    ),

  reviewSandboxProposal: (
    id: string,
    payload: { status: 'approved' | 'changes_requested' | 'rejected'; reviewNote?: string }
  ) =>
    reqJson<{ ok: boolean; proposal: AiSandboxProposal; state: AppState }>(
      `/api/ai-builder/sandbox/proposals/${encodeURIComponent(id)}/review`,
      payload,
      'PATCH'
    ),
};
