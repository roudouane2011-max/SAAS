// Wave 12C — notifications types, split verbatim from the former types.ts monolith (ADR-046).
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
