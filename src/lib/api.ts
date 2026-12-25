import type {
  AcerDiagnosticsResult,
  AiAdvisorResponse,
  AiBuilderBlueprint,
  AiSandboxProposal,
  AppState,
  Language,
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
  LaunchCenterResult,
  LaunchPilotRecord,
  LaunchPilotSummary,
  LaunchPreflightResult,
  PilotOpsResult,
  NotificationChannelsStatus,
  NotificationOutboxRecord,
  OfflineLicenseInfo,
  NotificationTemplateInfo,
  SyncOperationInput,
  SyncReceipt,
  SyncStatusInfo,
  SupportAnswer,
  SupportCategory,
  SupportTicket,
  SupportTicketStatus,
  AiAgent,
  AiFinding,
  AiFindingStatus,
  AiEngineeringStatus,
  StoreProgram,
  ProgramLicense,
  MyProgramLicense,
  OwnerLicensingOverview,
  EntitlementInventory,
  EntitlementGrant,
  TrialExceptionGrant,
  DesktopActivation,
  InstallerManifest,
  ProgramInvoice,
  StorefrontPublicSettings,
  StoreTestimonial,
  AiProviderPublicConfig, NotifyProviderPublicConfig, DevCenterOverview, DevAuditPage, PortalSubscription, AutoPartsOverview, AutoPart, AutoVehicle, AutoPartSale,
  PricingCatalog,
  PricingQuote,
  PlatformPromo,
  FinanceSummary,
  ProductSummary,
  ProductComparison,
  PlanRecommendation,
  CheckoutIntent,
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

  getSchemaSql: () => fetch('/api/cloud/schema-sql', { headers: buildHeaders() }).then((r) => handleJson<{ ok: boolean; sql: string }>(r)),

  // Real Chargily / Stripe Billing Checkout
  createBillingCheckout: (payload: {
    planId?: string;
    planCode?: string;
    intentId?: string;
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
      checkoutIntent?: CheckoutIntent;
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

  updateOrgLifecycle: (payload: { status?: string; planCode?: string; trialDays?: number; tenantId?: string }) =>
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

  // Phase 6 (Wave 6A + 6B): EL GOLEA DEV Heritage Commerce & POS Pro Suite
  getCommerceProOverview: (nisabDzd = 120000) =>
    fetch(`/api/commerce-pro/overview?nisabDzd=${encodeURIComponent(nisabDzd)}`, { headers: buildHeaders() }).then((r) =>
      handleJson<Record<string, unknown> & { ok: boolean }>(r)
    ),

  getArabicTafqeet: (amount: number, currency: 'DZD' | 'USD' | 'EUR' = 'DZD') =>
    fetch(`/api/commerce-pro/tafqeet?amount=${encodeURIComponent(amount)}&currency=${encodeURIComponent(currency)}`, {
      headers: buildHeaders(),
    }).then((r) => handleJson<{ ok: boolean; amount: number; currency: string; wordsAr: string }>(r)),

  createParkedSale: (payload: { label: string; clientName?: string; items: { productId: string; qty: number }[] }) =>
    reqJson<{ ok: boolean; parkedSale: unknown; state: AppState }>('/api/commerce-pro/parked-sales', payload),

  recallParkedSale: (id: string, payload: { completeCheckout?: boolean; paymentMethod?: string }) =>
    reqJson<{ ok: boolean; parkedSale: unknown; sale?: unknown; state: AppState }>(
      `/api/commerce-pro/parked-sales/${encodeURIComponent(id)}/recall`,
      payload
    ),

  openCashSession: (payload: { openingFloatDzd: number; cashierName?: string; branchName?: string }) =>
    reqJson<{ ok: boolean; session: unknown; state: AppState }>('/api/commerce-pro/cash-sessions/open', payload),

  closeCashSession: (id: string, payload: { countedCashDzd: number; cashSalesDzd?: number }) =>
    reqJson<{ ok: boolean; session: unknown; state: AppState }>(
      `/api/commerce-pro/cash-sessions/${encodeURIComponent(id)}/close`,
      payload
    ),

  createSalesReturn: (payload: {
    invoiceNo: string;
    productId: string;
    qty: number;
    refundAmountUsd?: number;
    reason: string;
    managerApproved?: boolean;
    refundFromCash?: boolean;
    idempotencyKey?: string;
  }) => reqJson<{ ok: boolean; returnRecord: unknown; state: AppState }>('/api/commerce-pro/returns', payload),

  createManagerApproval: (payload: { requestType: string; summaryAr: string; amountUsd?: number; idempotencyKey?: string }) =>
    reqJson<{ ok: boolean; approval: unknown; state: AppState }>('/api/commerce-pro/approvals', payload),

  decideManagerApproval: (id: string, payload: { status: 'approved' | 'rejected'; decisionNote?: string }) =>
    reqJson<{ ok: boolean; approval: unknown; state: AppState }>(
      `/api/commerce-pro/approvals/${encodeURIComponent(id)}/decide`,
      payload,
      'PATCH'
    ),

  submitFlexyTx: (payload: { operatorCode: string; txType: 'topup' | 'sell'; amountDzd: number; phoneNumber?: string }) =>
    reqJson<{ ok: boolean; entry: unknown; operator: unknown; state: AppState }>(
      '/api/commerce-pro/flexy/transaction',
      payload
    ),

  checkImei: (imei: string) =>
    fetch(`/api/commerce-pro/imei/check?imei=${encodeURIComponent(imei)}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; imei: string; blacklisted: boolean; safeToBuy: boolean; matchedReason: string | null; existingUsedPhone: unknown }>(r)
    ),

  blacklistImei: (payload: { imei: string; reasonAr: string; reportedBy?: string }) =>
    reqJson<{ ok: boolean; record: unknown; state: AppState }>('/api/commerce-pro/imei/blacklist', payload),

  createUsedPhone: (payload: {
    brandModel: string;
    imei: string;
    storageGb?: number;
    conditionAr?: string;
    buyPriceDzd: number;
    sellPriceDzd: number;
  }) => reqJson<{ ok: boolean; record: unknown; state: AppState }>('/api/commerce-pro/used-phones', payload),

  createFashionVariant: (payload: {
    productNameAr: string;
    modelCode?: string;
    colorNameAr: string;
    colorHex?: string;
    size: string;
    sku?: string;
    barcode?: string;
    stock: number;
    reorderLevel?: number;
    priceDzd: number;
  }) => reqJson<{ ok: boolean; variant: unknown; state: AppState }>('/api/commerce-pro/fashion/variants', payload),

  createFashionPreOrder: (payload: {
    clientName: string;
    phone: string;
    wilaya: string;
    itemsSummary: string;
    totalDzd: number;
    depositDzd: number;
    deliveryType?: string;
    variantId?: string;
    qty?: number;
  }) => reqJson<{ ok: boolean; preOrder: unknown; bordereau: Record<string, unknown>; state: AppState }>(
    '/api/commerce-pro/fashion/preorders',
    payload
  ),

  createCcpPayment: (payload: {
    clientName: string;
    productNameAr: string;
    durationMonths: 3 | 6 | 12 | 24;
    totalDzd: number;
    paidAmountDzd: number;
    ccpAccount?: string;
    transferRef: string;
    installmentCode?: string;
    slipNote?: string;
  }) => reqJson<{ ok: boolean; ccpPayment: unknown; state: AppState }>('/api/commerce-pro/ccp-payments', payload),

  verifyCcpPayment: (id: string, payload: { status: 'VERIFIED' | 'REJECTED'; decisionNote?: string }) =>
    reqJson<{ ok: boolean; ccpPayment: unknown; state: AppState }>(
      `/api/commerce-pro/ccp-payments/${encodeURIComponent(id)}/verify`,
      payload,
      'PATCH'
    ),

  createWarranty: (payload: {
    serialNumber: string;
    productNameAr: string;
    clientName: string;
    supplierName?: string;
    warrantyMonths: number;
  }) => reqJson<{ ok: boolean; warranty: unknown; state: AppState }>('/api/commerce-pro/warranties', payload),

  updateWarrantyClaim: (id: string, payload: { claimStatus: string; claimNote: string }) =>
    reqJson<{ ok: boolean; warranty: unknown; state: AppState }>(
      `/api/commerce-pro/warranties/${encodeURIComponent(id)}/claim`,
      payload,
      'PATCH'
    ),

  createBookstoreService: (payload: {
    serviceType: string;
    labelAr: string;
    pages: number;
    unitPriceDzd: number;
    totalDzd?: number;
    clientName?: string;
  }) => reqJson<{ ok: boolean; service: unknown; tafqeetAr: string; state: AppState }>(
    '/api/commerce-pro/bookstore-services',
    payload
  ),

  awardLoyaltyPoints: (payload: { clientName: string; pointsDelta: number; reasonAr?: string }) =>
    reqJson<{ ok: boolean; loyaltyEntry: unknown; state: AppState }>('/api/commerce-pro/loyalty/earn', payload),

  calculateZakat: (payload: { nisabDzd?: number; saveSnapshot?: boolean; hijriYear?: string }) =>
    reqJson<{ ok: boolean; zakat: Record<string, unknown>; savedRecord?: unknown; state: AppState }>(
      '/api/commerce-pro/zakat/calculate',
      payload
    ),

  // Phase 6 Wave 6C: ClinicPro Heritage (Public Self-Booking, FDI Odontogram, Dental Lab, Prescriptions, WhatsApp/SMS Reminders)
  getClinicProOverview: () =>
    fetch('/api/clinic-pro/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<Record<string, unknown> & { ok: boolean }>(r)
    ),

  submitPublicClinicBooking: (
    slug: string,
    payload: {
      patientName: string;
      phone: string;
      birthDate?: string;
      visitDate: string;
      visitTime: string;
      reason?: string;
      website?: string;
    }
  ) => reqJson<Record<string, unknown> & { ok: boolean }>(`/api/public/clinic/${encodeURIComponent(slug)}/book`, payload),

  updatePublicBookingStatus: (id: string, payload: { status: string }) =>
    reqJson<{ ok: boolean; booking: unknown; state: AppState }>(
      `/api/clinic-pro/bookings/${encodeURIComponent(id)}/status`,
      payload,
      'PATCH'
    ),

  updateDentalTooth: (payload: {
    patientName: string;
    dentition: 'ADULT' | 'CHILD';
    toothNumber: number;
    condition: string;
    note?: string;
  }) => reqJson<{ ok: boolean; record: unknown; state: AppState }>('/api/clinic-pro/dental/tooth', payload),

  createDentalLabOrder: (payload: {
    patientName: string;
    toothNumber: number;
    prosthesisType: string;
    shade: string;
    labName: string;
    dueDate: string;
    costDzd: number;
  }) => reqJson<{ ok: boolean; labOrder: unknown; state: AppState }>('/api/clinic-pro/dental/lab-orders', payload),

  updateDentalLabStatus: (id: string, payload: { status: string }) =>
    reqJson<{ ok: boolean; labOrder: unknown; state: AppState }>(
      `/api/clinic-pro/dental/lab-orders/${encodeURIComponent(id)}/status`,
      payload,
      'PATCH'
    ),

  createClinicPrescription: (payload: {
    patientName: string;
    patientPhone?: string;
    doctorName: string;
    items: { medication: string; dosage: string; duration: string; instructions: string }[];
    notes?: string;
  }) => reqJson<{ ok: boolean; prescription: unknown; state: AppState }>('/api/clinic-pro/prescriptions', payload),

  sendClinicReminder: (payload: {
    patientName: string;
    phone: string;
    channel: 'whatsapp' | 'sms';
    bookingCode?: string;
    visitDate?: string;
    visitTime?: string;
    customMessage?: string;
  }) => reqJson<{ ok: boolean; reminder: Record<string, unknown>; state: AppState }>('/api/clinic-pro/reminders/send', payload),

  // Phase 6 Wave 6D: Wassalni 58 Heritage Delivery & Drivers Engine
  getDeliveryOverview: () =>
    fetch('/api/delivery/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<Record<string, unknown> & { ok: boolean }>(r)
    ),

  quoteDeliveryFare: (payload: {
    pickupWilaya: string;
    dropoffWilaya: string;
    vehicleType?: string;
    pickupLat?: number;
    pickupLng?: number;
    dropoffLat?: number;
    dropoffLng?: number;
    manualDistanceKm?: number;
    promoCode?: string;
  }) => reqJson<{ ok: boolean; quote: Record<string, unknown> }>('/api/delivery/quote', payload),

  createDeliveryDriver: (payload: {
    fullName: string;
    phone: string;
    vehicleType: 'bike' | 'moto' | 'car' | 'van';
    wilayaCode: string;
    commune: string;
  }) => reqJson<{ ok: boolean; driver: unknown; state: AppState }>('/api/delivery/drivers', payload),

  createDeliveryOrder: (payload: {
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
    paymentMethod?: string;
    promoCode?: string;
    manualDistanceKm?: number;
  }) => reqJson<{ ok: boolean; order: unknown; quote?: Record<string, unknown>; state: AppState }>('/api/delivery/orders', payload),

  assignDeliveryDriver: (orderId: string, payload: { driverId: string }) =>
    reqJson<{ ok: boolean; order: unknown; driver: unknown; state: AppState }>(
      `/api/delivery/orders/${encodeURIComponent(orderId)}/assign`,
      payload,
      'PATCH'
    ),

  updateDeliveryOrderStatus: (orderId: string, payload: { status: string; currentLat?: number; currentLng?: number }) =>
    reqJson<{ ok: boolean; order: unknown; routeCheck?: Record<string, unknown>; state: AppState }>(
      `/api/delivery/orders/${encodeURIComponent(orderId)}/status`,
      payload,
      'PATCH'
    ),

  createDeliveryPromo: (payload: {
    code: string;
    discountType: 'percent' | 'flat';
    value: number;
    maxDiscountDzd?: number;
    usageLimit?: number;
  }) => reqJson<{ ok: boolean; promo: unknown; state: AppState }>('/api/delivery/promos', payload),

  updateDeliveryPricing: (payload: {
    baseFareDzd?: number;
    perKmRateDzd?: number;
    minFareDzd?: number;
    intercityBaseDzd?: number;
    driverSharePct?: number;
  }) => reqJson<{ ok: boolean; pricing: Record<string, unknown>; state?: AppState }>('/api/delivery/pricing', payload, 'PUT'),

  // Phase 6: Bookstore & Supermarket Pro (Barcode + Weighable Units + DLC Radar + Promos + Seasonal School Lists + Smart Reorder)
  getMarketProOverview: () =>
    fetch('/api/market-pro/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<Record<string, unknown> & { ok: boolean }>(r)
    ),

  createMarketBatch: (payload: {
    sku: string;
    barcode?: string;
    nameAr: string;
    category: 'books' | 'stationery' | 'grocery' | 'produce' | 'dairy';
    unit: 'unit' | 'kg' | 'g' | 'pack';
    lotNo?: string;
    expiryDate?: string | null;
    stockQty: number;
    minStockAlert?: number;
    costPriceDzd: number;
    sellPriceDzd: number;
    meta?: { isbn?: string; author?: string; publisher?: string };
  }) => reqJson<{ ok: boolean; batch: unknown; state: AppState }>('/api/market-pro/batches', payload),

  createMarketQuickSale: (payload: {
    barcodeOrSku: string;
    qty?: number;
    weightGrams?: number;
    promoCode?: string;
    clientName?: string;
  }) => reqJson<{ ok: boolean; sale: Record<string, unknown>; state: AppState }>('/api/market-pro/quick-sale', payload),

  applySeasonalSchoolList: (payload: { listName: string; clientName: string; promoCode?: string }) =>
    reqJson<{ ok: boolean; schoolListSale: Record<string, unknown>; state: AppState }>('/api/market-pro/school-list', payload),

  createMarketPromotion: (payload: {
    promoCode: string;
    nameAr: string;
    sku?: string;
    discountPct: number;
    promoPriceDzd?: number;
    startDate?: string;
    endDate?: string;
  }) => reqJson<{ ok: boolean; promotion: unknown; state: AppState }>('/api/market-pro/promotions', payload),

  createMarketSupplier: (payload: {
    nameAr: string;
    phone: string;
    category: 'publisher' | 'grocery' | 'stationery' | 'dairy';
    wilayaCode?: string;
    balanceDzd?: number;
    leadDays?: number;
  }) => reqJson<{ ok: boolean; supplier: unknown; state: AppState }>('/api/market-pro/suppliers', payload),

  createSmartReorderPo: (payload: { supplierId: string; sku: string; qty: number }) =>
    reqJson<{ ok: boolean; po: Record<string, unknown>; state: AppState }>('/api/market-pro/reorder-po', payload),

  // Phase 6 Wave 6E: School SaaS Pro + Safe CSV/Excel Import + AI Supplier Invoice Scanner
  getSchoolSaasOverview: () =>
    fetch('/api/school-saas/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<Record<string, unknown> & { ok: boolean }>(r)
    ),

  createSchoolTuitionFee: (payload: {
    studentName: string;
    classNameAr: string;
    termAr: string;
    amountDzd: number;
    paidDzd: number;
    paymentMethod?: string;
  }) => reqJson<{ ok: boolean; receipt: unknown; tafqeetAr: string; state: AppState }>('/api/school-saas/tuition', payload),

  previewSafeImport: (payload: { dataset: 'students' | 'products' | 'invoices'; fileName: string; rawCsvText: string }) =>
    reqJson<{ ok: boolean; batch: Record<string, unknown>; readyToCommit: boolean; state: AppState }>(
      '/api/school-saas/import/preview',
      payload
    ),

  commitSafeImport: (id: string, payload: { confirmCommit: boolean }) =>
    reqJson<{ ok: boolean; batch: Record<string, unknown>; importedCount: number; state: AppState }>(
      `/api/school-saas/import/commit/${encodeURIComponent(id)}`,
      payload
    ),

  exportSafeCsv: (dataset: 'students' | 'products') =>
    fetch(`/api/school-saas/export/csv?dataset=${encodeURIComponent(dataset)}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; fileName: string; csv: string; rowCount: number }>(r)
    ),

  scanAiSupplierInvoice: (payload: { rawInvoiceText: string; fileName?: string; supplierNameHint?: string }) =>
    reqJson<{ ok: boolean; invoice: Record<string, unknown>; tafqeetAr: string; state: AppState }>(
      '/api/ai-invoices/scan',
      payload
    ),

  saveSupplierProductAlias: (payload: {
    supplierName: string;
    rawLabel: string;
    mappedSku: string;
    mappedProductNameAr: string;
  }) => reqJson<{ ok: boolean; alias: unknown; state: AppState }>('/api/ai-invoices/aliases', payload),

  applyAiSupplierInvoice: (id: string, payload: { confirmApply: boolean }) =>
    reqJson<{ ok: boolean; invoice: Record<string, unknown>; purchaseNo: string; state: AppState }>(
      `/api/ai-invoices/${encodeURIComponent(id)}/apply`,
      payload
    ),

  // Phase 7 Wave 7A: Field Launch Center (Go-Live Readiness + Acer Capacity + 15-Pilot Program)
  getLaunchCenter: () =>
    fetch('/api/platform/launch-center', { headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        readiness: LaunchCenterResult;
        pilots: LaunchPilotRecord[];
        pilotSummary: LaunchPilotSummary;
        isHqPilotViewer: boolean;
      }>(r)
    ),

  createLaunchPilot: (payload: {
    orgNameAr: string;
    orgNameEn?: string;
    contactName: string;
    email: string;
    phone: string;
    sector: string;
    city?: string;
    wilaya?: string;
    targetGoLive?: string | null;
    notesAr?: string;
  }) => reqJson<{ ok: boolean; pilot: LaunchPilotRecord; pilotSummary: LaunchPilotSummary; state: AppState }>('/api/platform/launch-pilots', payload),

  updateLaunchPilot: (
    id: string,
    payload: { status?: string; checklist?: Partial<LaunchPilotRecord['checklist']>; targetGoLive?: string | null; notesAr?: string }
  ) =>
    fetch(`/api/platform/launch-pilots/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    }).then((r) => handleJson<{ ok: boolean; pilot: LaunchPilotRecord; pilotSummary: LaunchPilotSummary; state: AppState }>(r)),

  runLaunchPreflight: () =>
    reqJson<{ ok: boolean; preflight: LaunchPreflightResult }>('/api/platform/launch-preflight', {}),

  // Phase 7 Wave 7B: Pilot Operations (HQ monitoring / tenant own-summary)
  getPilotOps: () =>
    fetch('/api/platform/pilot-ops', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; ops: PilotOpsResult; isHqPilotViewer: boolean }>(r)
    ),

  // Phase 7 Wave 7C: WhatsApp/SMS Notification Gateway
  getNotificationChannels: () =>
    fetch('/api/notifications/channels/status', { headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        channels: NotificationChannelsStatus;
        templates: NotificationTemplateInfo[];
        outbox: NotificationOutboxRecord[];
      }>(r)
    ),

  previewNotification: (payload: { templateKey: string; locale: string; variables: Record<string, string>; phone?: string }) =>
    reqJson<{ ok: boolean; preview: { templateKey: string; locale: string; body: string }; waMeLink: string | null }>(
      '/api/notifications/preview',
      payload
    ),

  sendNotification: (payload: {
    channel: 'whatsapp' | 'sms';
    phone: string;
    templateKey: string;
    locale: string;
    variables: Record<string, string>;
    idempotencyKey?: string;
  }) => reqJson<{ ok: boolean; record: NotificationOutboxRecord; deduped: boolean }>('/api/notifications/send', payload),

  optOutNotification: (payload: { phone: string; channel?: string }) =>
    reqJson<{ ok: boolean; suppression: Record<string, unknown> }>('/api/notifications/opt-out', payload),

  // Phase 8A: Offline-First Sync Engine
  pushSyncOperations: (operations: SyncOperationInput[]) =>
    reqJson<{ ok: boolean; receipts: SyncReceipt[]; applied: number; duplicates: number; failed: number; state: AppState }>(
      '/api/sync/push',
      { operations }
    ),

  getSyncStatus: () =>
    fetch('/api/sync/status', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; status: SyncStatusInfo; kinds: string[] }>(r)
    ),

  // Phase 8D: request/renew the signed 7-day offline license for this device.
  requestOfflineLicense: () =>
    reqJson<{ ok: boolean; license: OfflineLicenseInfo; serverTime: string }>('/api/sync/license', {}),

  // Phase 8G: Support AI (grounded answers) + human ticket escalation.
  askSupportAi: (message: string, lang: Language, context: { screen?: string; category?: string }) =>
    reqJson<SupportAnswer & { ok: boolean }>('/api/support/ask', { message, lang, context }),

  createSupportTicket: (payload: {
    category: SupportCategory;
    message: string;
    transcript?: Array<{ role: string; text: string }>;
    context?: { screen?: string; lang?: string; userAgent?: string; lastError?: string };
  }) => reqJson<{ ok: boolean; ticket: SupportTicket }>('/api/support/tickets', payload),

  getSupportTickets: () =>
    fetch('/api/support/tickets', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; isHQ: boolean; tickets: SupportTicket[] }>(r)
    ),

  updateSupportTicket: (id: string, patch: { status?: SupportTicketStatus; resolutionNote?: string }) =>
    reqJson<{ ok: boolean; ticket: SupportTicket }>(`/api/support/tickets/${id}`, patch, 'PATCH'),

  // Phase 8H: Local AI Company — agent registry, cycles, findings (HQ only).
  getAiAgents: () =>
    fetch('/api/ai-company/agents', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; agents: AiAgent[]; findingsSummary: { total: number; new: number; criticalNew: number } }>(r)
    ),

  runAiCompanyCycle: (agentId?: string) =>
    reqJson<{ ok: boolean; agentsRun: number; findingsCreated: number; skippedDisabled: string[]; findings: AiFinding[]; agents: AiAgent[] }>(
      '/api/ai-company/run',
      agentId ? { agentId } : {}
    ),

  getAiFindings: (status?: string) =>
    fetch(`/api/ai-company/findings${status ? `?status=${encodeURIComponent(status)}` : ''}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; findings: AiFinding[] }>(r)
    ),

  updateAiFinding: (id: string, status: AiFindingStatus) =>
    reqJson<{ ok: boolean; finding: AiFinding }>(`/api/ai-company/findings/${id}`, { status }, 'PATCH'),
  setAiAgentEnabled: (id: string, enabled: boolean) =>
    reqJson<{ ok: boolean; agent: AiAgent }>(`/api/ai-company/agents/${id}`, { enabled }, 'PATCH'),
  getAiEngineeringStatus: () =>
    fetch('/api/ai-engineering/status', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean } & AiEngineeringStatus>(r)
    ),
  getStorefrontPrograms: () =>
    fetch('/api/storefront/programs', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; programs: StoreProgram[]; categories: string[]; trialDays: number }>(r)
    ),
  startProgramTrial: (programId: string, identity?: { phone?: string; deviceFingerprint?: string }) =>
    reqJson<{ ok: boolean; license: ProgramLicense }>(
      `/api/storefront/programs/${programId}/trial`,
      {
        ...(identity?.phone ? { phone: identity.phone } : {}),
        ...(identity?.deviceFingerprint ? { deviceFingerprint: identity.deviceFingerprint } : {}),
      },
      'POST'
    ),
  getMyLicenses: () =>
    fetch('/api/storefront/my-licenses', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; licenses: MyProgramLicense[]; transferLimit: number }>(r)
    ),
  linkLicenseDevice: (licenseId: string, deviceLabel: string) =>
    reqJson<{ ok: boolean; license: ProgramLicense; transferLimit: number }>(`/api/storefront/licenses/${licenseId}/device`, { deviceLabel }, 'POST'),
  transferLicenseDevice: (licenseId: string, deviceLabel: string) =>
    reqJson<{ ok: boolean; license: ProgramLicense; transferLimit: number }>(`/api/storefront/licenses/${licenseId}/transfer`, { deviceLabel }, 'POST'),
  // Wave 10 — founder-only entitlement administration (inventory / owner
  // grants with written reason / enforcement switch / trial exceptions).
  getEntitlementInventory: () =>
    fetch('/api/admin/entitlement/inventory', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; inventory: EntitlementInventory }>(r)
    ),
  grantEntitlement: (payload: { tenantId: string; days: number; reason: string }) =>
    reqJson<{ ok: boolean; grant: EntitlementGrant }>('/api/admin/entitlement/grants', payload, 'POST'),
  enforceEntitlement: (graceDays: number) =>
    reqJson<{ ok: boolean; policy: { graceDays: number; enforcedAt: string | null } }>(
      '/api/admin/entitlement/enforce',
      { graceDays },
      'POST'
    ),
  regrantTrial: (payload: { programId: string; userEmail?: string; phone?: string; deviceFingerprint?: string; reason: string }) =>
    reqJson<{ ok: boolean; grant: TrialExceptionGrant }>('/api/storefront/owner/trial-grants/regrant', payload, 'POST'),
  getOwnerLicensingOverview: () =>
    fetch('/api/storefront/owner/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; overview: OwnerLicensingOverview }>(r)
    ),
  purchaseProgram: (programId: string, months: 12 | 24 = 12) =>
    reqJson<{ ok: boolean; checkoutUrl: string; status: string; mode: string; amountDzd: number; months: number; invoiceNo: string }>(`/api/storefront/programs/${programId}/purchase`, { months }, 'POST'),
  getMyInvoices: () =>
    fetch('/api/storefront/my-invoices', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; invoices: ProgramInvoice[] }>(r)
    ),
  getStorefrontSettings: () =>
    fetch('/api/storefront/settings').then((r) => handleJson<{ ok: boolean; settings: StorefrontPublicSettings }>(r)),
  updateOwnerStoreSettings: (patch: { whatsappNumber?: string; salesPhone?: string; noteAr?: string; noteEn?: string; noteFr?: string }) =>
    reqJson<{ ok: boolean; settings: StorefrontPublicSettings }>('/api/storefront/owner/settings', patch, 'PATCH'),
  addOwnerTestimonial: (payload: { name: string; shop?: string; wilaya?: string; textAr: string; textEn?: string; textFr?: string }) =>
    reqJson<{ ok: boolean; testimonial: StoreTestimonial }>('/api/storefront/owner/testimonials', payload, 'POST'),
  removeOwnerTestimonial: (id: string) =>
    reqJson<{ ok: boolean }>(`/api/storefront/owner/testimonials/${id}`, {}, 'DELETE'),
  activateProgramLicense: (payload: { programId: string; deviceFingerprint: string; deviceLabel?: string }) =>
    reqJson<{ ok: boolean; activation: DesktopActivation }>('/api/storefront/licenses/activate', payload, 'POST'),
  getInstallerManifest: (programId: string) =>
    fetch(`/api/storefront/programs/${programId}/installer`).then((r) =>
      handleJson<{ ok: boolean; manifest: InstallerManifest }>(r)
    ),
  updateOwnerProgram: (id: string, patch: { priceDzd?: number; version?: string; installerSha256?: string; installerUrl?: string; installerSizeMb?: number | string }) =>
    reqJson<{ ok: boolean; program: StoreProgram }>(`/api/storefront/owner/programs/${id}`, patch, 'PATCH'),
  issueOwnerLicense: (payload: { programId: string; tenantId: string; months?: number; deviceLabel?: string }) =>
    reqJson<{ ok: boolean; license: ProgramLicense; mode: string }>('/api/storefront/owner/licenses/issue', payload, 'POST'),

  // Phase 8I: cloud AI provider configuration (HQ; key is write-only).
  getAiProviderConfig: () =>
    fetch('/api/ai-provider/config', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; config: AiProviderPublicConfig }>(r)
    ),

  updateAiProviderConfig: (payload: { provider: string; endpoint?: string; model?: string; apiKey?: string; clearKey?: boolean }) =>
    reqJson<{ ok: boolean; config: AiProviderPublicConfig }>('/api/ai-provider/config', payload, 'PUT'),

  clearAiProviderConfig: () =>
    fetch('/api/ai-provider/config', { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; config: AiProviderPublicConfig }>(r)
    ),

  testAiProviderConfig: (candidate?: { provider: string; endpoint?: string; model?: string; apiKey?: string }) =>
    reqJson<{ ok: boolean; latencyMs?: number; sample?: string; error?: string }>(
      '/api/ai-provider/test',
      candidate ? { candidate } : {}
    ),

  // Phase 8N: real notification providers (HQ; secrets are write-only).
  getNotifyProviderConfig: () =>
    fetch('/api/notify-provider/config', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; config: NotifyProviderPublicConfig }>(r)
    ),

  saveNotifyChannelConfig: (channel: string, payload: Record<string, unknown>) =>
    reqJson<{ ok: boolean; config: NotifyProviderPublicConfig }>(`/api/notify-provider/${channel}`, payload, 'PUT'),

  clearNotifyChannelConfig: (channel: string) =>
    fetch(`/api/notify-provider/${channel}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; config: NotifyProviderPublicConfig }>(r)
    ),

  testNotifyChannelConfig: (channel: string, target: string) =>
    reqJson<{ ok: boolean; ref?: string; error?: string; latencyMs?: number; provider?: string; source?: string }>(
      `/api/notify-provider/${channel}/test`,
      { target }
    ),

  // Phase 8P: Developer Center (HQ-only observability + audit explorer + backup).
  getDevCenterOverview: () =>
    fetch('/api/dev-center/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; overview: DevCenterOverview }>(r)
    ),

  getDevAudit: (params: { q?: string; action?: string; status?: string; tenantId?: string; limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    }
    return fetch(`/api/dev-center/audit?${qs.toString()}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean } & DevAuditPage>(r)
    );
  },

  downloadDevBackup: async (): Promise<Blob> => {
    const res = await fetch('/api/dev-center/backup', { headers: buildHeaders() });
    if (!res.ok) throw new Error(`backup failed (${res.status})`);
    return res.blob();
  },

  // Phase 8Q: customer portal (own subscription self-service).
  getMySubscription: () =>
    fetch('/api/portal/my-subscription', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; portal: PortalSubscription }>(r)
    ),

  // Phase 8R: auto parts & machinery store.
  getAutoPartsOverview: () =>
    fetch('/api/auto-parts/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean } & AutoPartsOverview>(r)
    ),

  searchAutoParts: (params: { q?: string; category?: string; vehicleType?: string; make?: string; model?: string; year?: string; engine?: string }) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, String(v));
    return fetch(`/api/auto-parts/search?${qs.toString()}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; parts: AutoPart[] }>(r)
    );
  },

  createAutoPart: (payload: Record<string, unknown>) =>
    reqJson<{ ok: boolean; part: AutoPart }>('/api/auto-parts/parts', payload, 'POST'),

  patchAutoPart: (id: string, payload: Record<string, unknown>) =>
    reqJson<{ ok: boolean; part: AutoPart }>(`/api/auto-parts/parts/${id}`, payload, 'PATCH'),

  createAutoVehicle: (payload: Record<string, unknown>) =>
    reqJson<{ ok: boolean; vehicle: AutoVehicle }>('/api/auto-parts/vehicles', payload, 'POST'),

  createAutoPartSale: (payload: { lines: Array<{ partId: string; qty: number }>; vehicleId?: string | null; clientName?: string; paymentMethod?: string }) =>
    reqJson<{ ok: boolean; sale: AutoPartSale }>('/api/auto-parts/sales', payload, 'POST'),

  recordAutoCoreReturn: (payload: { saleId: string; partId: string; qty: number; grade: string; idempotencyKey?: string }) =>
    reqJson<{ ok: boolean; deduped: boolean; coreReturn: Record<string, unknown>; outstandingDzd?: number }>('/api/auto-parts/core-returns', payload, 'POST'),

  hasSessionToken: (): boolean => {
    try {
      return Boolean(localStorage.getItem('bizflow_vip_token') || localStorage.getItem('nokhba_vip_token'));
    } catch {
      return false;
    }
  },

  // Phase 8J: pricing catalog, quotes, finance summary, platform promos (HQ only).
  getPricingCatalog: () =>
    fetch('/api/platform/pricing/catalog', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; catalog: PricingCatalog }>(r)
    ),

  quotePricing: (payload: { planCode?: string; baseDzdMonthly?: number; addonKeys?: string[]; promoCode?: string }) =>
    reqJson<{ ok: boolean; quote: PricingQuote }>('/api/platform/pricing/quote', payload),

  getFinanceSummary: () =>
    fetch('/api/platform/finance', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; finance: FinanceSummary }>(r)
    ),

  getPlatformPromos: () =>
    fetch('/api/platform/promos', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; promos: PlatformPromo[] }>(r)
    ),

  createPlatformPromo: (payload: { code: string; percent: number; expiresInDays?: number; maxUses?: number; note?: string }) =>
    reqJson<{ ok: boolean; promo: PlatformPromo }>('/api/platform/promos', payload),

  togglePlatformPromo: (code: string, active: boolean) =>
    reqJson<{ ok: boolean; promo: PlatformPromo }>(`/api/platform/promos/${encodeURIComponent(code)}/toggle`, { active }),

  applyPlatformPromo: (payload: { code: string; tenantId: string }) =>
    reqJson<{ ok: boolean; promo: PlatformPromo; pricing: unknown }>('/api/platform/promos/apply', payload),

  setTenantAddons: (tenantId: string, addonKeys: string[]) =>
    reqJson<{ ok: boolean; pricing: unknown }>(`/api/platform/tenants/${encodeURIComponent(tenantId)}/addons`, { addonKeys }, 'PUT'),

  // Phase 8K: public customer pricing (catalog, comparison, quote, advisor). No auth needed.
  getPublicProducts: () =>
    fetch('/api/pricing/products').then((r) => handleJson<{ ok: boolean; products: ProductSummary[] }>(r)),

  getPublicProduct: (key: string) =>
    fetch(`/api/pricing/products/${encodeURIComponent(key)}`).then((r) =>
      handleJson<{ ok: boolean; comparison: ProductComparison }>(r)
    ),

  quotePublicPricing: (payload: { productKey: string; tierKey?: string; addonKeys?: string[]; promoCode?: string }) =>
    reqJson<{ ok: boolean; quote: PricingQuote & { tierKey?: string; productKey?: string } }>('/api/pricing/quote', payload),

  recommendPlan: (payload: { productKey: string; needs: { users?: number; branches?: number; invoicesMonthly?: number; desiredAddonKeys?: string[] } }) =>
    reqJson<{ ok: boolean; recommendation: PlanRecommendation }>('/api/pricing/recommend', payload),

  // Phase 8L: checkout intents (pricing page -> billing payment).
  createCheckoutIntent: (payload: { productKey: string; tierKey?: string; addonKeys?: string[]; promoCode?: string; period?: string; gateway?: string }) =>
    reqJson<{ ok: boolean; intent: CheckoutIntent }>('/api/pricing/checkout-intent', payload),

  getCheckoutIntents: () =>
    fetch('/api/pricing/checkout-intents', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; intents: CheckoutIntent[] }>(r)
    ),

  getCheckoutIntent: (id: string) =>
    fetch(`/api/pricing/checkout-intent/${encodeURIComponent(id)}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; intent: CheckoutIntent }>(r)
    ),
};
