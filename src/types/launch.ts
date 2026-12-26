// Wave 12C — launch types, split verbatim from the former types.ts monolith (ADR-046).
export type LaunchPilotSector =
  | 'bookstore_supermarket'
  | 'school'
  | 'clinic'
  | 'delivery'
  | 'retail'
  | 'wholesale';
export type LaunchPilotStatus = 'invited' | 'onboarding' | 'active_pilot' | 'converted' | 'paused';

export interface LaunchPilotChecklist {
  legalIds: boolean;
  branchConfigured: boolean;
  teamInvited: boolean;
  firstTrainingDone: boolean;
  billingSandboxVerified: boolean;
}

export interface LaunchPilotRecord {
  id: string;
  tenantId?: string | null;
  orgNameAr: string;
  orgNameEn: string;
  contactName: string;
  email?: string;
  phone?: string;
  phoneMasked?: string;
  sector: LaunchPilotSector;
  city: string;
  wilaya: string;
  status: LaunchPilotStatus;
  targetGoLive?: string | null;
  checklist: LaunchPilotChecklist;
  notesAr?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LaunchPilotSummary {
  target: number;
  total: number;
  activeSlots: number;
  remainingSlots: number;
  full: boolean;
  byStatus: Record<string, number>;
  activePilots: number;
  converted: number;
}

export interface LaunchReadinessItem {
  id: string;
  category: string;
  weight: number;
  status: 'ready' | 'warning' | 'blocked';
  titleAr: string;
  titleEn: string;
  detailAr: string;
  detailEn: string;
  actionAr?: string;
  actionEn?: string;
}

export interface LaunchCenterResult {
  scorePct: number;
  verdict: 'GO' | 'GO_WITH_WARNINGS' | 'NO_GO';
  verdictAr: string;
  verdictEn: string;
  counts: { total: number; ready: number; warning: number; blocked: number };
  items: LaunchReadinessItem[];
  capacity: {
    host: string;
    totalRamMb: number;
    allocations: { service: string; memLimitMb: number; noteAr: string; noteEn: string }[];
    allocatedMb: number;
    osReserveMb: number;
    headroomMb: number;
    headroomPct: number;
    processRssMb: number;
    ramSafe: boolean;
    tenantsCount: number;
    pilotTarget: number;
    pilotFitVerdict: string;
    verdictAr: string;
    verdictEn: string;
    legacySchoolServerIsolated: boolean;
    localOllamaAllowedNow: boolean;
  };
  pilots: LaunchPilotSummary;
  gateway: {
    chargily: { configured: boolean; mode: string; hasWebhookSecret: boolean };
    stripe: { configured: boolean; mode: string; hasWebhookSecret: boolean };
    strategy?: string;
    databaseMode: string;
    postgresConfigured: boolean;
  };
  env: {
    nodeEnv: string;
    appDomain: string;
    baseDomain: string;
    publicUrlConfigured: boolean;
    publicIsHttps: boolean;
    ollamaEnabled: boolean;
    sessionSecretConfigured: boolean;
    backupRetentionDays: number;
  };
  generatedAt: string;
}

// Phase 7 Wave 7B — Pilot Operations (HQ monitoring of linked pilot tenants)
export type PilotHealth = 'on_track' | 'attention' | 'at_risk' | 'not_provisioned';

export interface PilotOpsEntry {
  pilotId: string;
  orgNameAr: string;
  orgNameEn: string;
  sector: string;
  status: string;
  tenantId: string | null;
  tenantNameAr: string | null;
  planCode: string | null;
  subscriptionStatus: string | null;
  onboardingScorePct: number | null;
  counts: {
    sales: number;
    students: number;
    clinicAppointments: number;
    deliveryOrders: number;
    products: number;
    members: number;
  } | null;
  lastActivityAt: string | null;
  unreadNotifications: number | null;
  targetGoLive: string | null;
  health: PilotHealth;
  reasonsAr: string[];
  reasonsEn: string[];
  nextActionAr: string;
  nextActionEn: string;
}

export interface PilotOpsResult {
  generatedAt: string;
  summary: { total: number; onTrack: number; attention: number; atRisk: number; notProvisioned: number };
  pilots: PilotOpsEntry[];
}

// Phase 7 Wave 7C — WhatsApp/SMS Notification Gateway

export interface LaunchPreflightResult {
  preflightId: string;
  generatedAt: string;
  verdict: string;
  scorePct: number;
  counts: { total: number; ready: number; warning: number; blocked: number };
  checks: { id: string; ok: boolean; labelAr: string; labelEn: string }[];
  allChecksPassed: boolean;
  readiness: LaunchCenterResult;
}
