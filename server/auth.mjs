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
    const foundUser =
      payload && payload.userId ? (store.users || []).find((u) => u.id === payload.userId) || null : null;
    if (foundUser) {
      user = {
        id: foundUser.id,
        tenantId: foundUser.tenantId,
        fullName: foundUser.fullName,
        fullNameFr: foundUser.fullNameFr || foundUser.fullName,
        fullNameEn: foundUser.fullNameEn || foundUser.fullName,
        email: foundUser.email,
        role: normalizeRole(foundUser.role),
        locale: foundUser.locale || 'ar',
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
