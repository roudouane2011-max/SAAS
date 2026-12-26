// Wave 12C — providers types, split verbatim from the former types.ts monolith (ADR-046).
import type { AuditLogEntry } from './tenant-auth';

export interface AiProviderPublicConfig {
  configured: boolean;
  provider: string;
  endpoint: string;
  model: string;
  apiKeyMasked: string | null;
  hasKey: boolean;
  source: string;
  updatedAt: string | null;
}

// Phase 8N: real notification providers (email/sms/whatsapp). Secrets never
// reach the frontend — only masked hints (••••last4) and presence flags.
export interface NotifyChannelPublicConfig {
  configured: boolean;
  mode: string;
  provider: string;
  providerKey?: string;
  source: string;
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  from?: string;
  apiUrl?: string;
  passMasked?: string | null;
  hasPass?: boolean;
  apiKeyMasked?: string | null;
  hasApiKey?: boolean;
  accountSid?: string;
  fromNumber?: string;
  baseUrl?: string;
  apiTokenMasked?: string | null;
  hasApiToken?: boolean;
  authTokenMasked?: string | null;
  hasAuthToken?: boolean;
  phoneNumberId?: string;
  apiVersion?: string;
  tokenMasked?: string | null;
  hasToken?: boolean;
}

export interface NotifyProviderPublicConfig {
  channels: {
    email: NotifyChannelPublicConfig;
    sms: NotifyChannelPublicConfig;
    whatsapp: NotifyChannelPublicConfig;
  };
  updatedAt: string | null;
  updatedBy: string | null;
}

// Phase 8P — Developer Center (HQ-only observability; never carries secrets).
export interface DevProviderSummary {
  configured: boolean;
  mode: string;
  provider?: string;
  source?: string;
  hasWebhookSecret?: boolean;
  model?: string;
}

export interface DevSyncRecent {
  id: string;
  tenantId: string;
  kind: string;
  source: string;
  status: string;
  refNo: string | null;
  error: string | null;
  createdAt: string;
  appliedAt: string | null;
}

export interface DevAgentSummary {
  id: string;
  nameAr: string;
  nameEn: string;
  status: string;
  lastRunAt: string | null;
  lastStatus: string | null;
  openFindings: number;
}

export interface DevCenterOverview {
  generatedAt: string;
  system: {
    schemaVersion: number;
    schemaTables: number;
    rlsPolicies: number;
    dataMode: string;
    uptimeSeconds: number;
    nodeVersion: string;
    memoryMB: number;
    tenantsTotal: number;
    usersTotal: number;
    auditEntries: number;
  };
  providers: {
    billing: {
      chargily: DevProviderSummary;
      stripe: DevProviderSummary;
      databaseMode: string;
    };
    ai: DevProviderSummary;
    notify: {
      email: DevProviderSummary;
      sms: DevProviderSummary;
      whatsapp: DevProviderSummary;
    };
  };
  tenants: { total: number; byPlan: Record<string, number>; byStatus: Record<string, number> };
  collections: Record<string, number>;
  sync: {
    total: number;
    applied: number;
    failed: number;
    bySource: Record<string, number>;
    lastAt: string | null;
    recent: DevSyncRecent[];
  };
  aiCompany: {
    agentsTotal: number;
    openFindings: number;
    bySeverity: Record<string, number>;
    agents: DevAgentSummary[];
  };
  errors: {
    failedAuditCount: number;
    failedAudits: AuditLogEntry[];
    notificationFailures: { failed: number; blockedOptout: number; sandboxQueued: number };
  };
}

export interface DevAuditPage {
  total: number;
  limit: number;
  offset: number;
  entries: AuditLogEntry[];
}

// Phase 8Q — Customer Portal (tenant self-service subscription view).
