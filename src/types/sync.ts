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
  seq?: number;
  tenantId: string;
  clientOpId: string;
  kind: string;
  source?: string;
  deviceId?: string | null;
  status: 'applied' | 'failed' | 'duplicate' | 'conflict';
  conflictId?: string;
  conflictType?: string;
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

export interface SyncDeviceInfo {
  tenantId: string;
  deviceId: string;
  source: string;
  cursor: number;
  pushes: number;
  pulls: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface SyncConflictInfo {
  id: string;
  tenantId: string;
  clientOpId: string;
  kind: string;
  source?: string;
  deviceId: string | null;
  type: 'stock_conflict' | 'money_conflict';
  reason: string;
  payload?: Record<string, unknown>;
  status: 'pending' | 'resolved' | 'discarded';
  createdBy?: string;
  createdAt: string;
  resolvedBy: string | null;
  resolvedAt: string | null;
  resolutionRefNo?: string | null;
  lastRetryError?: string;
  lastRetryAt?: string;
}

export interface SyncPullResult {
  ok: boolean;
  deviceId: string | null;
  since: number;
  nextCursor: number;
  changes: Array<{ seq: number; clientOpId: string; kind: string; deviceId: string | null; own: boolean }>;
  pendingConflicts: number;
}

export interface SyncStatusInfo {
  bySource?: Record<string, number>;
  serverCursor?: number;
  devices?: SyncDeviceInfo[];
  pendingConflicts?: number;
  totalReceipts: number;
  applied: number;
  conflicts?: number;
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
