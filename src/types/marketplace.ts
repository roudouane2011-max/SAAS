// Wave 12C — marketplace types, split verbatim from the former types.ts monolith (ADR-046).
import type { AppCatalogCategory, IsolationTier, NavTab } from './primitives';

export interface NoCodeCustomField {
  key: string;
  labelAr: string;
  labelFr?: string;
  labelEn: string;
  type: 'text' | 'number' | 'date';
  required: boolean;
}

export interface SaasAppDefinition {
  id: string;
  slug: string;
  nameAr: string;
  nameFr: string;
  nameEn: string;
  taglineAr: string;
  taglineFr: string;
  taglineEn: string;
  descriptionAr: string;
  descriptionFr: string;
  descriptionEn: string;
  category: AppCatalogCategory;
  version: string;
  status: 'available' | 'beta' | 'coming_soon';
  isFlagship: boolean;
  monthlyPriceUsd: number;
  yearlyPriceUsd: number;
  trialDays: number;
  supportedModules: { id: string; labelAr: string; labelFr: string; labelEn: string; defaultOn: boolean }[];
  launchTab?: NavTab;
  legacyServerNote?: { ar: string; fr: string; en: string };
  name?: string;
  programId?: string;
  storeProgramId?: string;
  sectorKey?: string;
  shopVertical?: string | null;
  entitlementKey?: string;
  downloadPath?: string;
  priceDzd?: number;
  sample?: boolean;
}

export interface TenantAppSubscription {
  id: string;
  organizationId: string;
  appId: string;
  status: 'trial' | 'active' | 'suspended' | 'cancelled' | 'expired';
  version: string;
  isolationTier: IsolationTier;
  enabledModules: string[];
  customFields: NoCodeCustomField[];
  provisionedAt: string;
  trialEndsAt?: string;
  expiresAt?: string;
  endsAt?: string;
  entitlementState?: string;
  access?: string;
  programId?: string;
  programName?: string;
  licenseId?: string;
  entitlementKey?: string;
  sectorKey?: string;
  shopVertical?: string | null;
  downloadPath?: string;
}

export interface MarketplaceAppItem extends SaasAppDefinition {
  isEnabled: boolean;
  entitlement: TenantAppSubscription | null;
  trialDaysLeft: number;
}

export interface PlatformOverview {
  platformName: string;
  platformLocation: string;
  totalOrganizations: number;
  totalProvisionedApps: number;
  availableCatalogApps: number;
  legacySchoolServerIsolated: boolean;
  database: {
    configured: boolean;
    connected: boolean;
    mode: string;
    orm: string;
    version?: string;
    rlsReady: boolean;
    schemaTables: number;
    lastCheckedAt?: string;
    lastSync?: {
      synced: boolean;
      executedAt: string;
      rlsPoliciesActive?: number;
      note?: string;
      reason?: string;
    } | null;
    message: string;
  };
  acerHostingGuardrails: {
    ramTotalGb: number;
    diskTotalGb: number;
    recommendedMaxContainers: number;
    localOllamaAllowedNow: boolean;
    ollamaRecommendationAr: string;
    ollamaRecommendationFr: string;
    ollamaRecommendationEn: string;
    tailscaleReady: boolean;
    offsiteBackupScript: string;
    monitoringScript: string;
    caddySubdomainPattern: string;
  };
}
