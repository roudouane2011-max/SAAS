import crypto from 'node:crypto';

const SESSION_SECRET = process.env.SESSION_SECRET || 'nokhba-vip-saas-secret-key-2026-dz';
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

export function extractAuthContext(req, store) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const tenantOverride = String(req.headers['x-tenant-id'] || '').trim();

  let user = null;
  let tenant = null;

  if (token) {
    const payload = verifySignedToken(token);
    if (payload && payload.userId) {
      user = (store.users || []).find((u) => u.id === payload.userId) || null;
      if (user) {
        // Founder can switch into any tenant workspace
        if (user.role === 'founder' && tenantOverride) {
          tenant = (store.tenants || []).find((t) => t.id === tenantOverride) || null;
        }
        if (!tenant) {
          tenant = (store.tenants || []).find((t) => t.id === user.tenantId) || null;
        }
      }
    }
  }

  // Instant demo mode fallback: if user is not explicitly logged in yet, allow Founder Executive view
  // and honor X-Tenant-Id override so user can test tenant isolation immediately!
  if (!tenant) {
    const defaultTenant =
      (tenantOverride && (store.tenants || []).find((t) => t.id === tenantOverride)) ||
      (store.tenants || []).find((t) => t.id === 'tnt-founder') ||
      (store.tenants || [])[0] || {
        id: 'tnt-founder',
        slug: 'nokhba-vip',
        orgNameAr: 'نُخبة الشاملة VIP',
        orgNameEn: 'NOKHBA ALL-IN-ONE VIP',
        industry: 'all-in-one',
        planCode: 'VIP_DIAMOND_ALL',
        subscriptionStatus: 'active',
        paymentProvider: 'chargily',
      };
    tenant = defaultTenant;
    if (!user) {
      user = {
        id: 'usr-founder-demo',
        tenantId: tenant.id,
        fullName: store.settings?.founderName || 'الرئيس التنفيذي — المؤسس',
        email: store.settings?.founderEmail || 'founder@nokhba.vip',
        role: 'founder',
        isDemoSession: true,
      };
    }
  }

  return { user, tenant, token };
}
