// Wave 12C — auth-org API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson, getAuthToken, setAuthCredentials } from './core';
import type { AppState, AuditLogEntry, Branch, CommerceVerticalId, OrgMember, SaasSettings, Tenant, CheckoutIntent } from '../../types';

export const authOrgApi = {
getState: async (): Promise<AppState> => {
    const res = await fetch('/api/state', { headers: buildHeaders() });
    if (res.status === 401 && getAuthToken()) {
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

  // The server bumps tokenVersion on success, revoking this session too.
  // Clear the now-dead local credentials before the UI returns to login.
  changePassword: async (currentPassword: string, newPassword: string) => {
    const res = await reqJson<{ ok: boolean; messageAr?: string }>('/api/auth/change-password', {
      currentPassword,
      newPassword,
    });
    setAuthCredentials(null, null);
    return res;
  },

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
  hasSessionToken: (): boolean => {
    try {
      return Boolean(localStorage.getItem('bizflow_vip_token') || localStorage.getItem('nokhba_vip_token'));
    } catch {
      return false;
    }
  },

  // Phase 8J: pricing catalog, quotes, finance summary, platform promos (HQ only).
  };
