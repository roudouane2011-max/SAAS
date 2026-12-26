// Wave 12C — tenant-auth types, split verbatim from the former types.ts monolith (ADR-046).
import type { CommerceVerticalId, Currency, IsolationTier, Language, OrgRole, TenantIndustry } from './primitives';

export interface Tenant {
  id: string;
  slug: string;
  orgNameAr: string;
  orgNameFr?: string;
  orgNameEn: string;
  industry: TenantIndustry;
  planCode: string;
  subscriptionStatus: 'trial' | 'active' | 'past_due' | 'suspended' | 'cancelled';
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  paymentProvider: 'chargily' | 'stripe' | 'manual';
  customDomain?: string;
  countryCode?: 'DZ' | 'MA' | 'TN' | 'FR' | 'AE' | 'US';
  timezone?: string;
  taxLabel?: string;
  isolationTier?: IsolationTier;
  nif?: string;
  rc?: string;
  nis?: string;
  ai?: string;
  tvaRate?: number;
  defaultCurrency?: Currency;
  defaultLocale?: Language;
  phone?: string;
  address?: string;
  shopVertical?: CommerceVerticalId | 'all_commerce';
  shopVerticalCustomName?: string;
  shopCustomFieldLabel?: string;
  createdAt: string;
}

export interface UserOrgMembership {
  id: string;
  slug: string;
  orgNameAr: string;
  orgNameFr?: string;
  orgNameEn: string;
  industry: TenantIndustry;
  subscriptionStatus: string;
  role: OrgRole;
  isCurrent: boolean;
}

export interface Branch {
  id: string;
  organizationId: string;
  code: string;
  nameAr: string;
  nameFr?: string;
  nameEn: string;
  city: string;
  address: string;
  phone: string;
  isMain: boolean;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface OrgMember {
  id: string;
  organizationId: string;
  userId: string | null;
  fullName: string;
  email: string;
  role: OrgRole;
  branchId: string | null;
  status: 'active' | 'invited' | 'removed';
  joinedAt: string;
}

export interface AuditLogEntry {
  id: string;
  organizationId: string;
  userId: string;
  userName: string;
  userRole: string;
  action: string;
  entity: string;
  entityId: string | null;
  summaryAr: string;
  summaryFr?: string;
  summaryEn: string;
  details?: Record<string, unknown> | null;
  ip: string;
  status: 'success' | 'blocked' | 'denied';
  timestamp: string;
}

export interface RoleMetaItem {
  id: OrgRole;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  descAr: string;
  descFr: string;
  descEn: string;
  badgeClass: string;
}

// Wave 10 — server-derived entitlement (Phase 4 inventory + owner grants)
export interface EntitlementTenantRow {
  tenantId: string;
  orgNameAr?: string;
  orgNameEn?: string;
  classification: string;
  state: string;
  access: string;
  endsAt?: string | null;
  daysRemaining?: number | null;
}

export interface EntitlementInventory {
  generatedAt: string;
  policy: { graceDays?: number; enforcedAt?: string | null };
  summary: {
    total: number;
    byClassification: Record<string, number>;
    byAccess: Record<string, number>;
    needsClassification: number;
  };
  tenants: EntitlementTenantRow[];
}

export interface EntitlementGrant {
  id: string;
  tenantId: string;
  reason: string;
  days: number;
  expiresAt: string;
}

export interface TrialExceptionGrant {
  id: string;
  programId: string;
  reason: string;
}

export interface SubscriptionLifecycle {
  status: 'trial' | 'active' | 'past_due' | 'suspended' | 'cancelled';
  rawStatus: string;
  trialDaysLeft: number;
  daysRemaining: number;
  isReadOnlySuspended: boolean;
  gracePolicyDays: number;
  // Wave 10 entitlement (server-derived; optional for older payloads)
  classification?: string;
  accessLevel?: 'full' | 'readonly' | string;
  entitlementState?: string;
  graceDaysRemaining?: number;
  entitlementEnforced?: boolean;
  proofKind?: string;
  retentionDaysAfterSuspend: number;
  limits: {
    maxUsers: number;
    maxBranches: number;
    maxInvoicesMonthly: number;
    priceDzd: number;
    priceUsd: number;
  };
  usage: {
    users: number;
    branches: number;
  };
  quotaReached: {
    users: boolean;
    branches: boolean;
  };
}

export interface AuthUser {
  id: string;
  tenantId: string;
  fullName: string;
  fullNameFr?: string;
  fullNameEn?: string;
  email: string;
  role: OrgRole;
  locale?: Language;
  isDemoSession?: boolean;
}

export interface AuthInfo {
  user: AuthUser;
  tenant: Tenant;
  isAuthenticated: boolean;
  userOrganizations: UserOrgMembership[];
  permissions: string[];
  roleMeta: Record<string, RoleMetaItem>;
  rolePermissions: Record<string, string[]>;
  subscriptionLifecycle: SubscriptionLifecycle;
}

export interface BillingConfig {
  chargily: {
    configured: boolean;
    mode: 'live' | 'sandbox';
    currency: string;
    methods: string[];
    webhookUrl: string;
    hasWebhookSecret: boolean;
  };
  stripe: {
    configured: boolean;
    mode: 'live' | 'sandbox';
    currency: string;
    methods: string[];
    webhookUrl: string;
    hasWebhookSecret: boolean;
  };
  database: {
    postgresConfigured: boolean;
    supabaseConfigured: boolean;
    mode: string;
  };
}
