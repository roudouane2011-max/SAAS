// Wave 12C — launch-sync API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AppState, LaunchCenterResult, LaunchPilotRecord, LaunchPilotSummary, LaunchPreflightResult, PilotOpsResult, NotificationChannelsStatus, NotificationOutboxRecord, OfflineLicenseInfo, NotificationTemplateInfo, SyncConflictInfo, SyncOperationInput, SyncPullResult, SyncReceipt, SyncStatusInfo } from '../../types';

export const launchSyncApi = {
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
  pushSyncOperations: (operations: SyncOperationInput[], deviceId?: string) =>
    reqJson<{ ok: boolean; receipts: SyncReceipt[]; applied: number; duplicates: number; conflicts: number; failed: number; serverCursor: number; state: AppState }>(
      '/api/sync/push',
      { operations, deviceId }
    ),

  // Phase 23: per-device cursor pull + conflict review queue.
  pullSyncChanges: (deviceId: string, since?: number) =>
    fetch(`/api/sync/pull?deviceId=${encodeURIComponent(deviceId)}${since !== undefined ? `&since=${since}` : ''}`, { headers: buildHeaders() }).then((r) =>
      handleJson<SyncPullResult>(r)
    ),

  getSyncConflicts: (status: 'pending' | 'resolved' | 'discarded' | 'all' = 'pending') =>
    fetch(`/api/sync/conflicts?status=${encodeURIComponent(status)}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; conflicts: SyncConflictInfo[] }>(r)
    ),

  resolveSyncConflict: (id: string, action: 'retry' | 'discard') =>
    reqJson<{ ok: boolean; conflict: SyncConflictInfo; receipt: SyncReceipt | null }>(`/api/sync/conflicts/${encodeURIComponent(id)}/resolve`, { action }),

  getSyncStatus: () =>
    fetch('/api/sync/status', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; status: SyncStatusInfo; kinds: string[] }>(r)
    ),

  // Phase 8D: request/renew the signed 7-day offline license for this device.
  requestOfflineLicense: () =>
    reqJson<{ ok: boolean; license: OfflineLicenseInfo; serverTime: string }>('/api/sync/license', {}),

  // Supplier invoice OCR (cloud vision): extract proposes, approval moves stock.
  getInvoiceOcrJobs: () =>
    fetch('/api/invoice-ocr/jobs', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; jobs: InvoiceOcrJob[]; products: InvoiceOcrProduct[]; providerConfigured: boolean }>(r)
    ),

  extractInvoiceOcr: (imageBase64: string, mimeType: string) =>
    reqJson<{ ok: boolean; job: InvoiceOcrJob; products: InvoiceOcrProduct[] }>('/api/invoice-ocr/extract', { imageBase64, mimeType }),

  approveInvoiceOcr: (jobId: string, decisions: InvoiceOcrDecision[]) =>
    reqJson<{ ok: boolean; job: InvoiceOcrJob; applied: unknown[] }>(`/api/invoice-ocr/jobs/${encodeURIComponent(jobId)}/approve`, { decisions }),

  // Phase 8G: Support AI (grounded answers) + human ticket escalation.
  };

export interface InvoiceOcrProduct { id: string; kind: string; name: string; sku: string; barcode: string; stock: number }
export interface InvoiceOcrLine {
  lineId: string; name: string; barcode: string; qty: number; unitPriceDzd: number; lineTotalDzd: number;
  productId: string | null; productKind: string | null; confidence: number; matchType: string;
}
export interface InvoiceOcrJob {
  id: string; status: string; supplierName: string; invoiceDate: string; totalDzd: number;
  lines: InvoiceOcrLine[]; createdAt: string; approvedAt: string | null;
  metrics: { latencyMs: number | null; provider: string | null; model: string | null; usage: unknown; estimatedCostUsd: number | null };
}
export interface InvoiceOcrDecision { lineId: string; productId?: string; createNew?: boolean; qty: number; unitPriceDzd: number }
