// Wave 12C — platform API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AiAdvisorResponse, AppState, CommerceVerticalId, MarketplaceAppItem, NoCodeCustomField, PlatformOverview, SubscriptionLifecycle, Tenant, TenantAppSubscription } from '../../types';

export const platformApi = {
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
  };
