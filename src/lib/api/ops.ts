// Wave 12C — ops API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AcerDiagnosticsResult, AiSandboxProposal, AppState, BizFlowNotification, NavTab, SaasSubscriptionInvoice, TenantBackupSnapshot } from '../../types';

export const opsApi = {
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
  };
