// Wave 12C — providers API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AiProviderPublicConfig, NotifyProviderPublicConfig, DevCenterOverview, DevAuditPage, PortalSubscription } from '../../types';

export const providersApi = {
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
  };
