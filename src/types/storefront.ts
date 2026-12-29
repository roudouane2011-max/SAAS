// Wave 12C — storefront types, split verbatim from the former types.ts monolith (ADR-046).
export type LicenseTier = 'base' | 'premium';
export interface TierFeature {
  key: string;
  labelAr: string;
  labelEn: string;
  labelFr: string;
  status: 'available' | 'roadmap';
}
export interface ProgramTier {
  key: LicenseTier;
  nameAr: string;
  nameEn: string;
  nameFr: string;
  annualPriceDzd: number;
  deviceLimit: number | null;
  features: TierFeature[];
}
export interface StoreProgram {
  id: string;
  name: string;
  nameAr: string;
  icon: string;
  category: string;
  activityAr: string;
  activityEn: string;
  descAr: string;
  descEn: string;
  featsAr: string[];
  featsEn: string[];
  priceDzd: number;
  tiers?: { base: ProgramTier; premium: ProgramTier };
  version: string;
  installerSha256?: string | null;
  installerUrl?: string | null;
  installerSizeMb?: number | null;
  installerPublishedAt?: string | null;
  installerAvailable?: boolean;
  hasLocalActivation?: boolean;
  downloadPath?: string;
  platformAppId?: string;
  sectorKey?: string;
  shopVertical?: string | null;
  launchTab?: string;
  entitlementKey?: string;
  releaseFile?: { fileName: string; sizeBytes: number; sha256: string; uploadedAt: string; version?: string | null } | null;
  downloadCount?: number;
  sample?: boolean;
  status?: string;
  sortOrder?: number;
  requirements?: { os: string; ram: string; disk: string };
}

export interface ProgramLicense {
  id: string;
  tier?: LicenseTier;
  devices?: { label: string | null; fingerprintHint?: string | null; boundAt?: string | null; lastSeenAt?: string | null }[];
  programId: string;
  tenantId: string;
  userEmail: string;
  status: string;
  source: string;
  startedAt: string;
  endsAt: string;
  deviceLabel: string | null;
  deviceFingerprint?: string | null;
  lastActivatedAt?: string | null;
  activationCount?: number;
  createdAt: string;
}

export interface StoreTestimonial {
  id: string;
  name: string;
  shop: string;
  wilaya: string;
  textAr: string;
  textEn: string;
  textFr: string;
  createdAt: string;
}

export interface StorefrontPublicSettings {
  whatsappIntl: string | null;
  salesPhone: string;
  notes: { ar: string; en: string; fr: string };
  hasSalesChannel: boolean;
  testimonials: StoreTestimonial[];
}

export interface DesktopActivation {
  token: string;
  mode: 'bound' | 'refreshed' | 'transferred';
  effectiveStatus: string;
  issuedAt: string;
  expiresAt: string;
  graceDays: number;
  license: ProgramLicense;
  transferLimit: number;
}

export interface InstallerManifest {
  programId: string;
  name: string;
  version: string | null;
  available: boolean;
  sha256: string | null;
  url: string | null;
  downloadPath?: string;
  requiresLicense?: boolean;
  graceDays?: number;
  source?: 'server' | 'external' | null;
  fileName?: string | null;
  sizeMb: number | null;
  publishedAt: string | null;
  integrity: string;
}

export interface ProgramEntitlement {
  key: string | null;
  platformAppId: string | null;
  sectorKey: string | null;
  shopVertical: string | null;
  launchTab: string | null;
  state: string;
  access: string;
  endsAt: string | null;
  graceDays: number;
  graceDaysRemaining: number;
  downloadPath: string;
  downloadAllowed: boolean;
  licenseValid: boolean;
  tier?: LicenseTier;
  deviceLimit?: number | null;
}

export interface LocalActivation {
  key: string;
  programId: string;
  autoIssued: boolean;
  source: string;
  issuedAt: string | null;
  status: string;
  access: string;
  tier?: LicenseTier;
  deviceLimit?: number | null;
  endsAt: string | null;
  graceDays: number;
  graceDaysRemaining: number;
}

export interface PremiumUpgradeQuote {
  eligible: boolean; programId: string; licenseId: string;
  baseAnnualDzd: number; premiumAnnualDzd: number;
  remainingDays: number; endsAt: string;
  amountCentimes: number; amountDzd: number;
}
export interface MyProgramLicense extends ProgramLicense {
  upgradeQuote?: PremiumUpgradeQuote | null;
  trialWarning?: { daysRemaining: number; messageAr: string } | null;
  localActivation?: LocalActivation | null;
  program: StoreProgram | null;
  programName?: string;
  entitlement?: ProgramEntitlement;
  downloadCount?: number;
  lastDownloadAt?: string | null;
  effectiveStatus: string;
  daysRemaining: number;
  deviceBoundAt?: string | null;
  deviceFingerprintHint?: string | null;
  transferCount?: number;
  lastTransferredAt?: string | null;
}

export interface OwnerLicenseRow {
  tier?: LicenseTier;
  deviceCount?: number;
  licenseId: string;
  programId: string;
  programName: string;
  tenantId: string;
  orgName: string;
  userEmail: string;
  status: string;
  effectiveStatus: string;
  daysRemaining: number;
  startedAt: string;
  endsAt: string;
  deviceLabel: string | null;
  deviceFingerprintHint: string | null;
  lastActivatedAt: string | null;
  activationCount: number;
  transferCount: number;
  source: string;
  hasLocalActivation?: boolean;
  localKeyHint?: string | null;
  localKeyIssuedAt?: string | null;
}

export interface ProgramInvoice {
  id: string;
  invoiceNo: string | null;
  programId: string | null;
  programName: string | null;
  tier?: LicenseTier;
  months: number;
  amountDzd: number;
  gateway: string | null;
  mode: string | null;
  date: string | null;
  licenseId: string | null;
}

export interface OwnerPaymentRow {
  id: string;
  tenantId: string;
  orgName: string;
  invoiceNo: string | null;
  planCode: string | null;
  tier?: LicenseTier | null;
  kind: string | null;
  programName: string | null;
  gateway: string | null;
  amountDzd: number;
  date: string | null;
}

export interface OwnerLicensingOverview {
  generatedAt: string;
  kpis: { customers: number; activeTrials: number; activeLicenses: number; expiredLicenses: number; monthSalesDzd: number; monthSalesCount: number };
  expiringTrials: OwnerLicenseRow[];
  customers: OwnerLicenseRow[];
  recentPayments: OwnerPaymentRow[];
  programs: StoreProgram[];
}
