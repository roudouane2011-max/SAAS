// Wave 12C — sync types, split verbatim from the former types.ts monolith (ADR-046).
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
