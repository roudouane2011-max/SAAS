import crypto from 'node:crypto';
import { hasPermission, normalizeRole } from './rbac.mjs';

const IS_PROD = process.env.NODE_ENV === 'production';

/**
 * Session signing secret (Wave 8T security hardening):
 * - Production: SESSION_SECRET env var is MANDATORY (min 16 chars) — the
 *   server refuses to start with a forgeable fallback secret.
 * - Development: an ephemeral per-process secret is generated, so tokens
 *   cannot be forged with any published/default value (they die on restart).
 */
const SESSION_SECRET = (() => {
  const fromEnv = process.env.SESSION_SECRET || '';
  if (fromEnv.length >= 16) return fromEnv;
  if (IS_PROD) {
    throw new Error('[security] SESSION_SECRET (min 16 chars) is required in production — refusing to start with a default secret.');
  }
  console.warn('[security] SESSION_SECRET not set — using an ephemeral per-process secret (development only; tokens invalidate on restart).');
  return crypto.randomBytes(32).toString('hex');
})();

// Instant-demo fallback (no-token founder session) is a DEV convenience only.
// Production disables it unless ALLOW_DEMO_MODE=true is set explicitly.
const DEMO_MODE_ENABLED = process.env.ALLOW_DEMO_MODE === 'true' || !IS_PROD;
export function isDemoModeEnabled() {
  return DEMO_MODE_ENABLED;
}
if (IS_PROD && DEMO_MODE_ENABLED) {
  console.warn('[security] WARNING: demo mode is ENABLED in production (ALLOW_DEMO_MODE=true) — unauthenticated visitors receive a founder demo session. Disable before exposing this server.');
}
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.startsWith('scrypt$')) return false;
  const [, salt, keyHex] = storedHash.split('$');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function createSignedToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + TOKEN_TTL_MS })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifySignedToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

/**
 * Wave 8X: session revocation. Every user carries a tokenVersion; tokens embed
 * it as `tv` at issuance. Bumping the version (password change, role change,
 * member removal) instantly invalidates ALL previously issued tokens for that
 * user — they must sign in again with current credentials.
 */
export function bumpTokenVersion(user) {
  if (!user) return 0;
  user.tokenVersion = (Number(user.tokenVersion) || 0) + 1;
  return user.tokenVersion;
}

/**
 * Short-lived signed program-download token (2026-12-28 field fix).
 * Large installers (100MB+) fetched as a JS blob show no progress and
 * appear dead; the browser's native download manager needs a plain URL.
 * This token rides in that URL for 10 minutes, is bound to one user +
 * tenant + program + tokenVersion (a session revocation kills it too),
 * and the download route re-checks the licence/founder gate on use.
 */
const DOWNLOAD_TOKEN_TTL_MS = 10 * 60 * 1000;
export function createDownloadToken({ userId, tenantId, programId, tv }) {
  const body = Buffer.from(JSON.stringify({
    purpose: 'program-download', userId, tenantId, programId,
    tv: Number(tv) || 0, exp: Date.now() + DOWNLOAD_TOKEN_TTL_MS,
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET)
    .update(`download:${body}`).digest('base64url');
  return `${body}.${sig}`;
}
export function verifyDownloadToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET)
    .update(`download:${body}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (payload.purpose !== 'program-download' || !payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch { return null; }
}

/**
 * Derive a purpose-bound 32-byte server key from the session secret
 * (HMAC-SHA256 key separation). Callers get key material for ONE purpose
 * (e.g. personal-installer payload encryption) without the session secret
 * itself ever leaving this module, and rotating SESSION_SECRET rotates
 * every derived key with it.
 */
export function deriveServerKey(purpose) {
  return crypto.createHmac('sha256', SESSION_SECRET)
    .update(`elg-derive-v1:${String(purpose || '')}`)
    .digest();
}

/**
 * Short-lived purpose-bound signed token (same shape as the download
 * token, generalized): the purpose string is part of the signed body AND
 * the HMAC input, so a token minted for one purpose (personal-installer
 * download, Google OAuth state, …) can never verify for another.
 */
export function createPurposeToken({ purpose, ttlMs = DOWNLOAD_TOKEN_TTL_MS, ...claims }) {
  const body = Buffer.from(JSON.stringify({
    purpose, ...claims, exp: Date.now() + ttlMs,
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET)
    .update(`purpose:${purpose}:${body}`).digest('base64url');
  return `${body}.${sig}`;
}
export function verifyPurposeToken(token, purpose) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET)
    .update(`purpose:${purpose}:${body}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (payload.purpose !== purpose || !payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch { return null; }
}

/**
 * Returns all organizations a user is allowed to access along with their effective role in each.
 * A single user can belong to MULTIPLE organizations (Requirement A5).
 */
export function getUserAccessibleOrganizations(store, user) {
  if (!user) return [];
  const allTenants = store.tenants || [];
  const memberships = store.organizationMemberships || [];

  if (user.role === 'founder') {
    return allTenants.map((org) => ({
      organization: org,
      role: org.id === 'tnt-founder' ? 'founder' : 'owner',
      isCurrent: false,
      viaMembership: true,
    }));
  }

  const directMemberOrgIds = new Set(
    memberships
      .filter((m) => m.userId === user.id && m.status !== 'removed')
      .map((m) => m.organizationId)
  );
  if (user.tenantId) directMemberOrgIds.add(user.tenantId);

  const result = [];
  for (const org of allTenants) {
    if (!directMemberOrgIds.has(org.id)) continue;
    const membership = memberships.find(
      (m) => m.userId === user.id && m.organizationId === org.id && m.status !== 'removed'
    );
    const effectiveRole = membership
      ? normalizeRole(membership.role)
      : org.id === user.tenantId
        ? normalizeRole(user.role)
        : 'viewer';
    result.push({
      organization: org,
      role: effectiveRole,
      isCurrent: false,
      viaMembership: true,
    });
  }
  return result;
}

/**
 * Extracts & strictly enforces authentication + tenant isolation on every API request.
 * If a non-founder user attempts to spoof X-Organization-Id / X-Tenant-Id to an org
 * they do NOT belong to, authCtx.forbidden = true -> HTTP 403 Forbidden!
 */
export function extractAuthContext(req, store) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const requestedOrgId = String(
    req.headers['x-organization-id'] || req.headers['x-tenant-id'] || ''
  ).trim();

  let user = null;
  let tenant = null;
  let effectiveRole = 'founder';
  let forbidden = false;
  let forbiddenReason = null;
  let unauthorized = false;

  if (token) {
    const payload = verifySignedToken(token);
    const foundUserRaw =
      payload && payload.userId ? (store.users || []).find((u) => u.id === payload.userId) || null : null;
    const tokenTv = Number(payload?.tv ?? 0) || 0;
    const foundUser = foundUserRaw && tokenTv === (Number(foundUserRaw.tokenVersion) || 0) ? foundUserRaw : null;
    if (foundUser) {
      user = {
        id: foundUser.id,
        tenantId: foundUser.tenantId,
        fullName: foundUser.fullName,
        fullNameFr: foundUser.fullNameFr || foundUser.fullName,
        fullNameEn: foundUser.fullNameEn || foundUser.fullName,
        email: foundUser.email,
        role: normalizeRole(foundUser.role),
        // Raw founder identity survives effective-role rewriting below
        // (founder browsing another tenant reads as 'owner' there, but is
        // still the founder for owner gates like direct download).
        isFounder: normalizeRole(foundUser.role) === 'founder',
        locale: foundUser.locale || 'ar',
        tokenVersion: Number(foundUser.tokenVersion) || 0,
      };

      const accessible = getUserAccessibleOrganizations(store, user);
      const isFounder = user.role === 'founder';

      if (requestedOrgId) {
        const allowedEntry = accessible.find((a) => a.organization.id === requestedOrgId);
        if (allowedEntry) {
          tenant = allowedEntry.organization;
          effectiveRole = allowedEntry.role;
        } else if (isFounder) {
          tenant = (store.tenants || []).find((t) => t.id === requestedOrgId) || null;
          effectiveRole = 'founder';
        } else {
          forbidden = true;
          forbiddenReason =
            'عزل أمني صارم (403 Forbidden): غير مصرح لك بالوصول إلى بيانات مؤسسة لا تنتمي إليها / Accès interdit (403) : vous n’appartenez pas à cette organisation';
        }
      } else {
        const tokenOrgId = payload.tenantId || user.tenantId;
        const matched = accessible.find((a) => a.organization.id === tokenOrgId) || accessible[0] || null;
        if (matched) {
          tenant = matched.organization;
          effectiveRole = matched.role;
        }
      }

      if (tenant) {
        user.tenantId = tenant.id;
        user.role = effectiveRole;
      }
    } else {
      unauthorized = true;
      forbiddenReason = 'انتهت صلاحية جلسة الدخول أو أُعيد ضبط البيانات — يرجى تسجيل الدخول مجدداً (401 Unauthorized)';
    }
  }

  // Instant Demo Mode Fallback (DEV ONLY — see DEMO_MODE_ENABLED; in
  // production an unauthenticated request is rejected, never promoted).
  if (!token && !forbidden && DEMO_MODE_ENABLED) {
    const defaultTenant =
      (requestedOrgId && (store.tenants || []).find((t) => t.id === requestedOrgId)) ||
      (store.tenants || []).find((t) => t.id === 'tnt-founder') ||
      (store.tenants || [])[0] || {
        id: 'tnt-founder',
        slug: 'bizflow-vip',
        orgNameAr: 'BizFlow VIP — المنظومة المركزية',
        orgNameFr: 'BizFlow VIP — Siège Exécutif',
        orgNameEn: 'BizFlow VIP — Executive HQ',
        industry: 'all-in-one',
        planCode: 'VIP_DIAMOND_ALL',
        subscriptionStatus: 'active',
        paymentProvider: 'chargily',
      };
    tenant = defaultTenant;
    user = {
      id: 'usr-founder-demo',
      tenantId: tenant.id,
      fullName: store.settings?.founderName || 'الرئيس التنفيذي — المؤسس VIP',
      fullNameFr: store.settings?.founderNameFr || 'Directeur Général — Fondateur VIP',
      fullNameEn: store.settings?.founderNameEn || 'Executive Founder VIP',
      email: store.settings?.founderEmail || 'founder@nokhba.vip',
      role: 'founder',
      locale: store.settings?.language || 'ar',
      isDemoSession: true,
    };
  } else if (!token && !forbidden) {
    unauthorized = true;
    forbiddenReason = 'Authentication required — please sign in to continue (401)';
  }

  const userOrganizations = getUserAccessibleOrganizations(store, user).map((entry) => ({
    id: entry.organization.id,
    slug: entry.organization.slug,
    orgNameAr: entry.organization.orgNameAr,
    orgNameFr: entry.organization.orgNameFr || entry.organization.orgNameEn,
    orgNameEn: entry.organization.orgNameEn,
    industry: entry.organization.industry,
    subscriptionStatus: entry.organization.subscriptionStatus,
    role: entry.role,
    isCurrent: tenant ? entry.organization.id === tenant.id : false,
  }));

  return {
    user,
    tenant,
    token,
    forbidden,
    unauthorized,
    forbiddenReason,
    userOrganizations,
    accessScope: user && hasPermission(user.role, 'org.manage') ? 'full' : 'scoped',
  };
}

// ---------- Wave 8V: login failure rate limiting (in-memory, per-process) ----------
// Credential-stuffing brake: after LOGIN_FAILURE_LIMIT failed attempts for the
// same (IP, email) within the window. Further attempts get 429 until the lock
// expires — even with the correct password. A successful login clears the
// counter. Single-node deployment matches the JSON store model; a multi-node
// deployment would move this to Redis/DB.
const LOGIN_FAILURE_LIMIT = 10;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_LOCK_MS = 10 * 60 * 1000;
const loginFailures = new Map();

export function loginRateLimitKey(ip, email) {
  return `${ip || 'unknown'}|${String(email || '').toLowerCase()}`;
}

export function checkLoginRateLimit(key) {
  const entry = loginFailures.get(key);
  if (!entry) return { limited: false };
  const now = Date.now();
  if (entry.lockedUntil > now) {
    return { limited: true, retryAfterSec: Math.ceil((entry.lockedUntil - now) / 1000) };
  }
  if (entry.lockedUntil && entry.lockedUntil <= now) loginFailures.delete(key);
  return { limited: false };
}

export const LOGIN_EMAIL_FAILURE_LIMIT = 30;

export function recordLoginFailure(key, limit = LOGIN_FAILURE_LIMIT) {
  const now = Date.now();
  let entry = loginFailures.get(key);
  if (!entry || now - entry.firstAt > LOGIN_WINDOW_MS) {
    entry = { count: 0, firstAt: now, lockedUntil: 0 };
  }
  entry.count += 1;
  if (entry.count >= limit) entry.lockedUntil = now + LOGIN_LOCK_MS;
  loginFailures.set(key, entry);
  if (loginFailures.size > 10000) {
    for (const [k, v] of loginFailures) {
      if (v.lockedUntil < now && now - v.firstAt > LOGIN_WINDOW_MS) loginFailures.delete(k);
    }
  }
  return entry;
}

export function clearLoginFailures(key) {
  loginFailures.delete(key);
}
