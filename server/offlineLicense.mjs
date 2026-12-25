import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * EL GOLEA CLOUD — Phase 8D: Offline License (7-day grace period)
 * --------------------------------------------------------------------------
 * A downloaded device (PWA / Tauri desktop / Flutter mobile) may keep
 * queueing cashier operations offline for GRACE days after activation.
 * The server issues a signed license token at activation (login / sync);
 * devices store it locally and refresh it whenever they are online.
 * After expiry the device blocks NEW offline queueing until renewal —
 * already-queued operations are never deleted, they sync after renewal.
 *
 * This is an anti-casual-piracy / trial-boundary mechanism, NOT DRM:
 * the server still enforces RBAC + subscription lifecycle on every push.
 * A tampered device clock can only extend the DEVICE-side grace; it cannot
 * forge server writes (all writes are authenticated at /api/sync/push).
 */

export const OFFLINE_GRACE_DAYS = 7;
export const OFFLINE_LICENSE_PREFIX = 'elglic1';

let ephemeralLicenseSecret = null;

/**
 * Wave 8X: the published hardcoded fallback secret is GONE (same doctrine as
 * auth.mjs). Production requires OFFLINE_LICENSE_SECRET (or SESSION_SECRET,
 * which production boot already mandates) and fails closed at use; development
 * uses an ephemeral per-process secret.
 */
export function resolveLicenseSecret() {
  const envSecret = String(process.env.OFFLINE_LICENSE_SECRET || process.env.SESSION_SECRET || '').trim();
  if (envSecret) return envSecret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('[security] OFFLINE_LICENSE_SECRET (or SESSION_SECRET) is required in production for offline licenses');
  }
  if (!ephemeralLicenseSecret) ephemeralLicenseSecret = randomBytes(32).toString('base64url');
  return ephemeralLicenseSecret;
}

function sign(payloadB64, secret) {
  return createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

export function issueOfflineLicense(
  { tenantId, userEmail, role = '', subscriptionStatus = 'active', programId = null, licenseId = null, deviceFingerprint = null },
  { now = Date.now(), graceDays = OFFLINE_GRACE_DAYS, secret = resolveLicenseSecret() } = {}
) {
  const payload = {
    v: 1,
    tenantId,
    userEmail,
    role,
    subscriptionStatus,
    // Wave 9D: program-device activation context (additive — absent on 8D tokens)
    ...(programId ? { programId } : {}),
    ...(licenseId ? { licenseId } : {}),
    ...(deviceFingerprint ? { deviceFingerprint } : {}),
    graceDays,
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + graceDays * 86400000).toISOString(),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const token = `${OFFLINE_LICENSE_PREFIX}.${payloadB64}.${sign(payloadB64, secret)}`;
  return {
    token,
    payload,
    issuedAt: payload.issuedAt,
    expiresAt: payload.expiresAt,
    graceDays: payload.graceDays,
  };
}

export function verifyOfflineLicense(
  token,
  { now = Date.now(), secret = resolveLicenseSecret() } = {}
) {
  const fail = (reason) => ({ valid: false, reason, payload: null });
  const parts = String(token || '').split('.');
  if (parts.length !== 3 || parts[0] !== OFFLINE_LICENSE_PREFIX) return fail('malformed');
  const [, payloadB64, sig] = parts;
  const expected = sign(payloadB64, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return fail('bad_signature');
  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return fail('malformed');
  }
  const expMs = Date.parse(payload.expiresAt || '');
  if (!Number.isFinite(expMs)) return fail('malformed');
  if (now > expMs) return { valid: false, reason: 'expired', payload };
  return { valid: true, reason: 'ok', payload };
}

export function licenseDaysLeft(payload, now = Date.now()) {
  const expMs = Date.parse(payload?.expiresAt || '');
  if (!Number.isFinite(expMs)) return 0;
  return Math.max(0, Math.ceil((expMs - now) / 86400000));
}
