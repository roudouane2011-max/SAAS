// Wave 12C — storefront types, split verbatim from the former types.ts monolith (ADR-046).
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
  version: string;
  installerSha256?: string | null;
  installerUrl?: string | null;
  installerSizeMb?: number | null;
  installerPublishedAt?: string | null;
  sample?: boolean;
  status?: string;
  sortOrder?: number;
  requirements?: { os: string; ram: string; disk: string };
}

export interface ProgramLicense {
  id: string;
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
  sizeMb: number | null;
  publishedAt: string | null;
  integrity: string;
}

export interface MyProgramLicense extends ProgramLicense {
  program: StoreProgram | null;
  effectiveStatus: string;
  daysRemaining: number;
  deviceBoundAt?: string | null;
  deviceFingerprintHint?: string | null;
  transferCount?: number;
  lastTransferredAt?: string | null;
}

export interface OwnerLicenseRow {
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
}

export interface ProgramInvoice {
  id: string;
  invoiceNo: string | null;
  programId: string | null;
  programName: string | null;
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
