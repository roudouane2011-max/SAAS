/**
 * EL GOLEA CLOUD — Phase 8D: Offline License (7-day grace)
 * --------------------------------------------------------------------------
 * The server signs a license (POST /api/sync/license) valid for
 * OFFLINE_GRACE_DAYS from activation. The device stores it locally and
 * refreshes it whenever it is online (app start, manual renew).
 *
 * Device semantics:
 *  - valid / expiring (≤2 days left): offline queueing allowed.
 *  - missing (never activated): queueing allowed, activation attempted
 *    at the next opportunity (trial starts at first issuance).
 *  - expired: NEW offline operations are blocked until renewal;
 *    already-queued operations are kept and sync after renewal.
 */
import { api } from './api';
import type { OfflineLicenseInfo } from '../types';

export const OFFLINE_GRACE_DAYS = 7;
const STORAGE_KEY = 'elgolea-offline-license-v1';

export interface StoredLicense extends OfflineLicenseInfo {
  savedAt: string;
}

export function getStoredLicense(): StoredLicense | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredLicense) : null;
  } catch {
    return null;
  }
}

function storeLicense(lic: OfflineLicenseInfo): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...lic, savedAt: new Date().toISOString() }));
  } catch {
    /* storage unavailable (private mode) — license stays ephemeral */
  }
}

/** Best-effort activation/renewal. Returns the stored license (may be stale offline). */
export async function refreshOfflineLicense(): Promise<StoredLicense | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return getStoredLicense();
  const res = await api.requestOfflineLicense();
  storeLicense(res.license);
  return getStoredLicense();
}

export type LicenseStatus = 'valid' | 'expiring' | 'expired' | 'missing';

export interface LicenseState {
  status: LicenseStatus;
  license: StoredLicense | null;
  daysLeft: number;
  expiresAt: string | null;
}

export function getLicenseState(now: number = Date.now()): LicenseState {
  const lic = getStoredLicense();
  if (!lic) return { status: 'missing', license: null, daysLeft: 0, expiresAt: null };
  const exp = Date.parse(lic.expiresAt);
  if (!Number.isFinite(exp)) return { status: 'missing', license: null, daysLeft: 0, expiresAt: null };
  const daysLeft = Math.max(0, Math.ceil((exp - now) / 86400000));
  if (now > exp) return { status: 'expired', license: lic, daysLeft: 0, expiresAt: lic.expiresAt };
  if (daysLeft <= 2) return { status: 'expiring', license: lic, daysLeft, expiresAt: lic.expiresAt };
  return { status: 'valid', license: lic, daysLeft, expiresAt: lic.expiresAt };
}

/** Throws OFFLINE_LICENSE_EXPIRED when the 7-day grace has elapsed. */
export function assertOfflineQueueAllowed(): void {
  const state = getLicenseState();
  if (state.status === 'expired') {
    throw new Error(
      `OFFLINE_LICENSE_EXPIRED: انتهت مهلة الترخيص دون اتصال (${OFFLINE_GRACE_DAYS} أيام) في ${state.expiresAt} — اتصل بالإنترنت للتجديد / Délai hors-ligne échu — reconnectez-vous pour renouveler`
    );
  }
}
