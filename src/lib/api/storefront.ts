// Wave 12C — storefront API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { LicenseTier, StoreProgram, ProgramLicense, MyProgramLicense, OwnerLicensingOverview, EntitlementInventory, EntitlementGrant, TrialExceptionGrant, DesktopActivation, InstallerManifest, ProgramInvoice, StorefrontPublicSettings, StoreTestimonial } from '../../types';

export const storefrontApi = {
  // Personal-installer wave (2026-12-28): Google/WhatsApp sign-in on the
  // storefront + a small installer generated in the customer's name.
  // Which providers are actually configured server-side (honest UI state:
  // an unconfigured provider renders disabled, never as a fake button).
  authConfig: () =>
    fetch('/api/storefront/auth/config', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; google: boolean; whatsapp: boolean }>(r)
    ),
  whatsappRequest: (phone: string) =>
    reqJson<{ ok: boolean; expiresInSeconds?: number }>('/api/storefront/auth/whatsapp/request', { phone }, 'POST'),
  whatsappVerify: (payload: { phone: string; code: string; fullName?: string; orgNameAr?: string }) =>
    reqJson<{
      ok: boolean;
      token: string;
      tenant: { id: string; [key: string]: unknown };
      user: { id?: string; fullName?: string; email?: string; [key: string]: unknown };
    }>('/api/storefront/auth/whatsapp/verify', payload, 'POST'),
  // Consent-gated: the server mints a short-lived personal installer bound
  // to this customer + license. Error codes include license_required
  // (start the trial, then retry) — surfaced via err.code by handleJson.
  requestPersonalInstaller: (programId: string) =>
    reqJson<{
      ok: boolean;
      url: string;
      fileName: string;
      sizeBytes: number;
      sha256: string;
      customerName: string;
      expiresAt: string;
    }>(`/api/storefront/programs/${encodeURIComponent(programId)}/personal-installer`, { consent: true }, 'POST'),
  // Desktop shell one-click sign-in: the personal installer opens the app
  // with ?loginCode=… and the code is exchanged for a session here.
  desktopLogin: (code: string) =>
    reqJson<{
      ok: boolean;
      token: string;
      tenant: { id: string; [key: string]: unknown };
      user: { id?: string; fullName?: string; email?: string; [key: string]: unknown };
    }>('/api/auth/desktop-login', { code }, 'POST'),
getStorefrontPrograms: () =>
    fetch('/api/storefront/programs', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; programs: StoreProgram[]; categories: string[]; trialDays: number }>(r)
    ),
  startProgramTrial: (programId: string, identity?: { phone?: string; deviceFingerprint?: string }) =>
    reqJson<{ ok: boolean; license: ProgramLicense }>(
      `/api/storefront/programs/${programId}/trial`,
      {
        ...(identity?.phone ? { phone: identity.phone } : {}),
        ...(identity?.deviceFingerprint ? { deviceFingerprint: identity.deviceFingerprint } : {}),
      },
      'POST'
    ),
  getMyLicenses: () =>
    fetch('/api/storefront/my-licenses', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; licenses: MyProgramLicense[]; transferLimit: number }>(r)
    ),
  linkLicenseDevice: (licenseId: string, deviceLabel: string) =>
    reqJson<{ ok: boolean; license: ProgramLicense; transferLimit: number }>(`/api/storefront/licenses/${licenseId}/device`, { deviceLabel }, 'POST'),
  transferLicenseDevice: (licenseId: string, deviceLabel: string) =>
    reqJson<{ ok: boolean; license: ProgramLicense; transferLimit: number }>(`/api/storefront/licenses/${licenseId}/transfer`, { deviceLabel }, 'POST'),
  // Wave 10 — founder-only entitlement administration (inventory / owner
  // grants with written reason / enforcement switch / trial exceptions).
  getEntitlementInventory: () =>
    fetch('/api/admin/entitlement/inventory', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; inventory: EntitlementInventory }>(r)
    ),
  grantEntitlement: (payload: { tenantId: string; days: number; reason: string }) =>
    reqJson<{ ok: boolean; grant: EntitlementGrant }>('/api/admin/entitlement/grants', payload, 'POST'),
  enforceEntitlement: (graceDays: number) =>
    reqJson<{ ok: boolean; policy: { graceDays: number; enforcedAt: string | null } }>(
      '/api/admin/entitlement/enforce',
      { graceDays },
      'POST'
    ),
  regrantTrial: (payload: { programId: string; userEmail?: string; phone?: string; deviceFingerprint?: string; reason: string }) =>
    reqJson<{ ok: boolean; grant: TrialExceptionGrant }>('/api/storefront/owner/trial-grants/regrant', payload, 'POST'),
  getOwnerLicensingOverview: () =>
    fetch('/api/storefront/owner/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; overview: OwnerLicensingOverview }>(r)
    ),
  purchaseProgram: (programId: string, months: 12 | 24 = 12, tier: LicenseTier = 'base', upgrade = false) =>
    reqJson<{ ok: boolean; checkoutUrl: string; status: string; mode: string; amountDzd: number; months: number; tier: LicenseTier; invoiceNo: string }>(`/api/storefront/programs/${programId}/purchase`, { months, tier, upgrade }, 'POST'),
  getMyTier: () =>
    fetch('/api/storefront/my-tier', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; access: { hasLiveLicense: boolean; trial: boolean; premium: boolean; tier: string | null }; premiumFeatures: { key: string; labelAr: string; status: string }[]; licenses: { id: string; programId: string; programName: string; status: string; tier: string; endsAt: string; daysRemaining: number; upgradeQuote: import('../../types').PremiumUpgradeQuote | null; trialWarning: { daysRemaining: number; messageAr: string } | null }[] }>(r)
    ),
  getMyInvoices: () =>
    fetch('/api/storefront/my-invoices', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; invoices: ProgramInvoice[] }>(r)
    ),
  getStorefrontSettings: () =>
    fetch('/api/storefront/settings').then((r) => handleJson<{ ok: boolean; settings: StorefrontPublicSettings }>(r)),
  updateOwnerStoreSettings: (patch: { whatsappNumber?: string; salesPhone?: string; noteAr?: string; noteEn?: string; noteFr?: string }) =>
    reqJson<{ ok: boolean; settings: StorefrontPublicSettings }>('/api/storefront/owner/settings', patch, 'PATCH'),
  addOwnerTestimonial: (payload: { name: string; shop?: string; wilaya?: string; textAr: string; textEn?: string; textFr?: string }) =>
    reqJson<{ ok: boolean; testimonial: StoreTestimonial }>('/api/storefront/owner/testimonials', payload, 'POST'),
  removeOwnerTestimonial: (id: string) =>
    reqJson<{ ok: boolean }>(`/api/storefront/owner/testimonials/${id}`, {}, 'DELETE'),
  activateProgramLicense: (payload: { programId: string; deviceFingerprint: string; deviceLabel?: string }) =>
    reqJson<{ ok: boolean; activation: DesktopActivation }>('/api/storefront/licenses/activate', payload, 'POST'),
  getInstallerManifest: (programId: string) =>
    fetch(`/api/storefront/programs/${programId}/installer`).then((r) =>
      handleJson<{ ok: boolean; manifest: InstallerManifest }>(r)
    ),
  updateOwnerProgram: (id: string, patch: { priceDzd?: number; version?: string; installerSha256?: string; installerUrl?: string; installerSizeMb?: number | string }) =>
    reqJson<{ ok: boolean; program: StoreProgram }>(`/api/storefront/owner/programs/${id}`, patch, 'PATCH'),
  issueOwnerLicense: (payload: { programId: string; tenantId: string; months?: number; deviceLabel?: string; tier?: LicenseTier }) =>
    reqJson<{ ok: boolean; license: ProgramLicense; mode: string }>('/api/storefront/owner/licenses/issue', payload, 'POST'),
  // Signed native-download link: founder/licensed gets a 10-minute URL and
  // the browser downloads with progress (no giant JS blob).
  requestDownloadLink: (programId: string) =>
    reqJson<{ ok: boolean; url: string; fileName: string; sizeBytes: number | null; version: string | null; founder: boolean; entitlementState: string }>(
      `/api/storefront/programs/${encodeURIComponent(programId)}/download-link`, {}, 'POST'
    ),
  // Wave 14B — permanent gated download: authenticated fetch (the license is
  // re-checked server-side on every request), saved via object URL.
  downloadProgramInstaller: async (programId: string): Promise<{ blob: Blob; fileName: string }> => {
    const res = await fetch(`/api/storefront/programs/${encodeURIComponent(programId)}/download`, { headers: buildHeaders() });
    if (!res.ok) {
      const body = await res.json().catch(() => ({} as { error?: string }));
      throw new Error(body.error || `Download failed (${res.status})`);
    }
    const disposition = res.headers.get('content-disposition') || '';
    const match = /filename="([^"]+)"/.exec(disposition);
    return { blob: await res.blob(), fileName: match?.[1] || `${programId}-installer.exe` };
  },
  uploadOwnerRelease: (programId: string, file: File, version?: string) => {
    const q = new URLSearchParams({ fileName: file.name });
    if (version?.trim()) q.set('version', version.trim());
    return fetch(`/api/storefront/owner/programs/${encodeURIComponent(programId)}/release?${q.toString()}`, {
      method: 'POST',
      headers: buildHeaders({ 'Content-Type': 'application/octet-stream' }),
      body: file,
    }).then((r) => handleJson<{ ok: boolean; program: StoreProgram; maxBytes: number }>(r));
  },
  deleteOwnerRelease: (programId: string) =>
    reqJson<{ ok: boolean; program: StoreProgram }>(`/api/storefront/owner/programs/${encodeURIComponent(programId)}/release`, {}, 'DELETE'),

  // Phase 8I: cloud AI provider configuration (HQ; key is write-only).
  };
