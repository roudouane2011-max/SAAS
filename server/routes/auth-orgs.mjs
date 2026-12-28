// Wave 11 — auth-orgs routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { default as path } from 'node:path';
import { readStore, writeStore, getTenantSettings, saveTenantSettings } from '../core/db.mjs';
import { hashPassword, verifyPassword, createSignedToken, extractAuthContext, getUserAccessibleOrganizations, loginRateLimitKey, checkLoginRateLimit, recordLoginFailure, clearLoginFailures, LOGIN_EMAIL_FAILURE_LIMIT, bumpTokenVersion } from '../core/auth.mjs';
import { ROLE_META, ROLE_PERMISSIONS, VALID_ROLES, normalizeRole, computeSubscriptionLifecycle } from '../core/rbac.mjs';
import { recordAudit, getOrgAuditLogs } from '../core/audit.mjs';
import { VALID_SHOP_VERTICALS } from '../domain/commerce.mjs';
import { consumeDesktopLoginCode } from '../services/personalInstaller.mjs';

export function registerAuthOrgRoutes(app, ctx) {
  const { getClientIp, authorizeRequest, assertSameTenantOrHq, buildOrgOverview, buildHydratedResponse, provisionNewOrganization } = ctx;

// ========================
// PHASE 1: MULTI-TENANT AUTH & MULTI-ORGANIZATION MEMBERSHIP API
// ========================
app.post('/api/auth/login', (req, res) => {
  const store = readStore();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' });
  }

  const user = (store.users || []).find((u) => u.email.toLowerCase() === email);

  // Wave 8V: credential-stuffing brake — too many recent failures for this
  // (IP, email) pair -> 429 until the lock expires, audited.
  const rateKey = loginRateLimitKey(getClientIp(req), email);
  const emailRateKey = loginRateLimitKey('email-only', email);
  const ipRate = checkLoginRateLimit(rateKey);
  const emailRate = checkLoginRateLimit(emailRateKey);
  const rate = ipRate.limited ? ipRate : emailRate;
  if (rate.limited) {
    recordAudit(store, {
      organizationId: user?.tenantId || 'tnt-founder',
      user: { id: user?.id || 'system', fullName: user?.fullName || 'النظام', role: user?.role || 'system' },
      action: 'auth.login_rate_limited',
      entity: 'session',
      entityId: email,
      summaryAr: `حُظر تسجيل الدخول مؤقتًا لكثرة المحاولات الفاشلة (${email})`,
      summaryFr: `Connexion temporairement bloquée (échecs répétés) — ${email}`,
      summaryEn: `Login temporarily locked after repeated failures — ${email}`,
      details: { email, retryAfterSec: rate.retryAfterSec },
      status: 'failed',
      ip: getClientIp(req),
    });
    writeStore(store);
    return res.status(429).json({ error: 'تم تجاوز محاولات تسجيل الدخول المؤقت — حاول بعد قليل (429)', retryAfterSec: rate.retryAfterSec });
  }

  if (!user || !verifyPassword(password, user.passwordHash)) {
    recordLoginFailure(rateKey);
    recordLoginFailure(emailRateKey, LOGIN_EMAIL_FAILURE_LIMIT);
    return res.status(401).json({ error: 'بيانات الدخول غير صحيحة — تأكد من البريد وكلمة المرور' });
  }
  clearLoginFailures(rateKey);
  clearLoginFailures(emailRateKey);

  const safeUser = {
    id: user.id,
    tenantId: user.tenantId,
    fullName: user.fullName,
    fullNameFr: user.fullNameFr || user.fullName,
    fullNameEn: user.fullNameEn || user.fullName,
    email: user.email,
    role: normalizeRole(user.role),
    locale: user.locale || 'ar',
  };

  const accessible = getUserAccessibleOrganizations(store, safeUser);
  const requestedOrgId = String(req.body.organizationId || '').trim();
  const chosen = requestedOrgId
    ? accessible.find((a) => a.organization.id === requestedOrgId)
    : accessible.find((a) => a.organization.id === user.tenantId) || accessible[0];

  if (requestedOrgId && !chosen && safeUser.role !== 'founder') {
    return res.status(403).json({ error: 'غير مصرح لك بالدخول إلى هذه المؤسسة (403 Forbidden)' });
  }

  const tenant = chosen?.organization || (store.tenants || []).find((t) => t.id === user.tenantId);
  const effectiveRole = chosen?.role || safeUser.role;
  safeUser.tenantId = tenant.id;
  safeUser.role = effectiveRole;

  const token = createSignedToken({ userId: safeUser.id, tenantId: tenant.id, role: effectiveRole, tv: Number(user.tokenVersion) || 0 });

  recordAudit(store, {
    organizationId: tenant.id,
    user: safeUser,
    action: 'auth.login',
    entity: 'session',
    entityId: tenant.id,
    summaryAr: `تسجيل دخول ناجح للمستخدم ${safeUser.fullName} (${effectiveRole}) إلى ${tenant.orgNameAr}`,
    summaryFr: `Connexion réussie — ${safeUser.fullName} (${effectiveRole})`,
    summaryEn: `Successful sign-in for ${safeUser.fullName} (${effectiveRole}) into ${tenant.orgNameEn}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  const authCtx = extractAuthContext(
    { headers: { authorization: `Bearer ${token}` }, body: {} },
    store
  );

  res.json({
    ok: true,
    token,
    user: authCtx.user,
    tenant: authCtx.tenant,
    userOrganizations: authCtx.userOrganizations,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

// Phase 27 — desktop login code redemption. The personal-installer claim
// mints a one-time 10-minute code and the stub opens the cloud host with
// ?desktop=<programId>&loginCode=<code>; the SPA posts it here for a real
// session. Cloud host only (hostSeparation does not allowlist it on the
// storefront), IP-limited, code consumed exactly once, audited.
const desktopLoginAttempts = new Map();
app.post('/api/auth/desktop-login', (req, res) => {
  const ip = getClientIp(req) || 'unknown';
  const now = Date.now();
  const recent = (desktopLoginAttempts.get(ip) || []).filter((t) => t > now - 10 * 60000);
  if (recent.length >= 30) {
    return res.status(429).json({ error: 'محاولات كثيرة — حاول بعد قليل (429)', code: 'too_many_attempts' });
  }
  recent.push(now);
  desktopLoginAttempts.set(ip, recent);

  const store = readStore();
  const record = consumeDesktopLoginCode(store, req.body?.code);
  const user = record ? (store.users || []).find((u) => u.id === record.userId) || null : null;
  const tenant = record ? (store.tenants || []).find((t) => t.id === record.tenantId) || null : null;
  if (!record || !user || !tenant) {
    recordAudit(store, {
      organizationId: record?.tenantId || 'unknown',
      user: user || null,
      action: 'auth.desktop_login_denied',
      entity: 'session',
      entityId: record?.tenantId || 'unknown',
      summaryAr: 'رفض كود دخول سطح مكتب (غير صالح/منتهٍ/مستعمل)',
      summaryFr: 'Code de connexion desktop refusé (invalide/expiré/utilisé)',
      summaryEn: 'Desktop login code denied (invalid/expired/used)',
      details: { programId: record?.programId || null },
      ip,
      status: 'denied',
    });
    writeStore(store);
    return res.status(401).json({
      error: 'كود الدخول غير صالح أو انتهت صلاحيته (10 دقائق) — شغّل المثبّت الشخصي من جديد أو ادخل بالبريد (401)',
      code: 'desktop_code_invalid',
    });
  }

  const token = createSignedToken({
    userId: user.id, tenantId: tenant.id, role: normalizeRole(user.role),
    tv: Number(user.tokenVersion) || 0,
  });
  recordAudit(store, {
    organizationId: tenant.id,
    user,
    action: 'auth.desktop_login',
    entity: 'session',
    entityId: tenant.id,
    summaryAr: `دخول سطح مكتب بكود المثبّت الشخصي: ${user.fullName} (${record.programId || '—'})`,
    summaryFr: `Connexion desktop par code installateur : ${user.fullName}`,
    summaryEn: `Desktop sign-in via installer code: ${user.fullName} (${record.programId || '—'})`,
    details: { programId: record.programId || null },
    ip,
  });
  writeStore(store);
  const authCtx = extractAuthContext({ headers: { authorization: `Bearer ${token}` }, body: {} }, store);
  return res.json({
    ok: true,
    token,
    user: authCtx.user,
    tenant: authCtx.tenant,
    userOrganizations: authCtx.userOrganizations,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

app.post('/api/auth/register', (req, res) => {
  const store = readStore();
  const {
    orgNameAr,
    orgNameFr,
    orgNameEn,
    fullName,
    email,
    password,
    industry = 'business',
    paymentProvider = 'chargily',
    shopVertical,
    shopVerticalCustomName,
  } = req.body;

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanOrgAr = String(orgNameAr || '').trim();
  const cleanName = String(fullName || '').trim();
  const cleanPassword = String(password || '');

  if (!cleanOrgAr || !cleanName || !cleanEmail || cleanPassword.length < 4) {
    return res.status(400).json({
      error: 'يرجى إكمال اسم المؤسسة، اسم المدير، البريد الإلكتروني، وكلمة مرور (4 أحرف على الأقل)',
    });
  }

  if ((store.users || []).some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({ error: 'هذا البريد الإلكتروني مسجل مسبقاً — جرّب تسجيل الدخول' });
  }

  const userId = `usr-${Date.now()}`;
  const newUser = {
    id: userId,
    tenantId: null,
    fullName: cleanName,
    fullNameFr: cleanName,
    fullNameEn: cleanName,
    email: cleanEmail,
    passwordHash: hashPassword(cleanPassword),
    role: 'owner',
    locale: 'ar',
  };

  const { newTenant } = provisionNewOrganization(store, {
    orgNameAr: cleanOrgAr,
    orgNameFr,
    orgNameEn,
    industry,
    paymentProvider,
    user: newUser,
    shopVertical,
    shopVerticalCustomName,
  });

  newUser.tenantId = newTenant.id;
  store.users.push(newUser);

  recordAudit(store, {
    organizationId: newTenant.id,
    user: newUser,
    action: 'auth.register_org',
    entity: 'organization',
    entityId: newTenant.id,
    summaryAr: `تأسيس مؤسسة جديدة "${newTenant.orgNameAr}" بفترة تجريبية 14 يوماً`,
    summaryFr: `Création d’une nouvelle organisation "${newTenant.orgNameFr}" (Essai 14 jours)`,
    summaryEn: `Provisioned new organization "${newTenant.orgNameEn}" with 14-day free trial`,
    ip: getClientIp(req),
  });
  writeStore(store);

  const token = createSignedToken({ userId, tenantId: newTenant.id, role: 'owner' });
  const authCtx = extractAuthContext({ headers: { authorization: `Bearer ${token}` }, body: {} }, store);

  res.status(201).json({
    ok: true,
    token,
    user: authCtx.user,
    tenant: authCtx.tenant,
    userOrganizations: authCtx.userOrganizations,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

/**
 * Allows an ALREADY logged-in user to create an ADDITIONAL organization under the same login!
 * Directly demonstrates Requirement A5 (Multi-Organization User Ownership & Membership).
 */
app.post('/api/organizations/create', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;

  const orgNameAr = String(req.body.orgNameAr || '').trim();
  if (!orgNameAr) return res.status(400).json({ error: 'اسم المؤسسة مطلوب' });

  const { newTenant } = provisionNewOrganization(store, {
    orgNameAr,
    orgNameFr: req.body.orgNameFr,
    orgNameEn: req.body.orgNameEn,
    industry: req.body.industry || 'business',
    paymentProvider: req.body.paymentProvider || 'chargily',
    shopVertical: req.body.shopVertical,
    shopVerticalCustomName: req.body.shopVerticalCustomName,
    user: authCtx.user,
  });

  recordAudit(store, {
    organizationId: newTenant.id,
    user: authCtx.user,
    action: 'org.created_additional',
    entity: 'organization',
    entityId: newTenant.id,
    summaryAr: `إنشاء شركة إضافية "${newTenant.orgNameAr}" ضمن حساب المستخدم ${authCtx.user.fullName}`,
    summaryFr: `Création d’une organisation supplémentaire "${newTenant.orgNameFr}"`,
    summaryEn: `Created additional organization "${newTenant.orgNameEn}" under user ${authCtx.user.fullName}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  const token = createSignedToken({ userId: authCtx.user.id, tenantId: newTenant.id, role: 'owner' });
  const nextAuth = extractAuthContext({ headers: { authorization: `Bearer ${token}` }, body: {} }, store);

  res.status(201).json({
    ok: true,
    token,
    tenant: newTenant,
    user: nextAuth.user,
    state: buildHydratedResponse(store, nextAuth, req),
  });
});

/**
 * Switch organization workspace — STRICTLY VERIFIES MEMBERSHIP ON SERVER!
 * Returns 403 Forbidden if a non-founder tries to switch to an organization they do not belong to.
 */
// Wave 8X: authenticated password change — rotates the credential AND bumps
// tokenVersion, revoking every previously issued session for this user.
app.post('/api/auth/change-password', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Change-password requires an authenticated session (401)' });
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (!currentPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'كلمة المرور الحالية مطلوبة والجديدة يجب أن تكون 8 أحرف على الأقل (400)' });
  }
  const storedUser = (store.users || []).find((u) => u.id === authCtx.user.id);
  if (!storedUser) return res.status(404).json({ error: 'المستخدم غير موجود (404)' });
  if (!verifyPassword(currentPassword, storedUser.passwordHash)) {
    recordLoginFailure(loginRateLimitKey(getClientIp(req), storedUser.email));
    recordLoginFailure(loginRateLimitKey('email-only', storedUser.email), LOGIN_EMAIL_FAILURE_LIMIT);
    return res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة (401)' });
  }
  storedUser.passwordHash = hashPassword(newPassword);
  bumpTokenVersion(storedUser);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'auth.password_changed',
    entity: 'session',
    entityId: storedUser.id,
    summaryAr: `غيّر المستخدم ${storedUser.fullName} كلمة المرور — أُلغيت كل الجلسات السابقة`,
    summaryFr: `Mot de passe modifié — toutes les sessions précédentes révoquées (${storedUser.fullName})`,
    summaryEn: `Password changed — all previous sessions revoked (${storedUser.fullName})`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, messageAr: 'تم تغيير كلمة المرور بنجاح — سجّل الدخول مجددًا' });
});

app.post('/api/auth/switch-tenant', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;

  const targetTenantId = String(req.body.tenantId || req.body.organizationId || '').trim();
  const targetTenant = (store.tenants || []).find((t) => t.id === targetTenantId);
  if (!targetTenant) return res.status(404).json({ error: 'المؤسسة غير موجودة' });

  const accessible = getUserAccessibleOrganizations(store, authCtx.user);
  const allowed = accessible.find((a) => a.organization.id === targetTenantId);

  if (!allowed && authCtx.user.role !== 'founder' && !authCtx.user.isDemoSession) {
    recordAudit(store, {
      organizationId: targetTenantId,
      user: authCtx.user,
      action: 'security.switch_tenant_blocked',
      entity: 'organization',
      entityId: targetTenantId,
      summaryAr: `محاولة تبديل غير مصرح بها إلى "${targetTenant.orgNameAr}" — تم الحظر (403)`,
      summaryFr: `Tentative de basculement non autorisée vers "${targetTenant.orgNameFr}" (403)`,
      summaryEn: `Blocked unauthorized workspace switch attempt to "${targetTenant.orgNameEn}" (403)`,
      ip: getClientIp(req),
      status: 'blocked',
    });
    writeStore(store);
    return res.status(403).json({
      error: 'عزل أمني صارم (403 Forbidden): أنت لست عضواً في هذه المؤسسة ولا يمكنك فتح بياناتها!',
    });
  }

  const effectiveRole = allowed
    ? allowed.role
    : authCtx.user.role === 'founder'
      ? 'founder'
      : 'admin';

  if (authCtx.user.isDemoSession) {
    recordAudit(store, {
      organizationId: targetTenant.id,
      user: { ...authCtx.user, tenantId: targetTenant.id, role: effectiveRole },
      action: 'org.switch',
      entity: 'organization',
      entityId: targetTenant.id,
      summaryAr: `تبديل مساحة العمل التجريبية إلى "${targetTenant.orgNameAr}" بصلاحية (${effectiveRole})`,
      summaryFr: `Basculement démo vers "${targetTenant.orgNameFr}" (${effectiveRole})`,
      summaryEn: `Switched demo workspace to "${targetTenant.orgNameEn}" (${effectiveRole})`,
      ip: getClientIp(req),
    });
    writeStore(store);
    const nextAuth = extractAuthContext({ headers: { 'x-organization-id': targetTenant.id } }, store);
    return res.json({
      ok: true,
      token: null,
      user: nextAuth.user,
      tenant: nextAuth.tenant,
      userOrganizations: nextAuth.userOrganizations,
      state: buildHydratedResponse(store, nextAuth, req),
    });
  }

  const token = createSignedToken({
    userId: authCtx.user.id,
    tenantId: targetTenant.id,
    role: effectiveRole,
    tv: Number(authCtx.user.tokenVersion) || 0,
  });

  recordAudit(store, {
    organizationId: targetTenant.id,
    user: { ...authCtx.user, tenantId: targetTenant.id, role: effectiveRole },
    action: 'org.switch',
    entity: 'organization',
    entityId: targetTenant.id,
    summaryAr: `تبديل مساحة العمل إلى "${targetTenant.orgNameAr}" بصلاحية (${effectiveRole})`,
    summaryFr: `Basculement vers l’espace "${targetTenant.orgNameFr}" (${effectiveRole})`,
    summaryEn: `Switched workspace to "${targetTenant.orgNameEn}" (${effectiveRole})`,
    ip: getClientIp(req),
  });
  writeStore(store);

  const nextAuth = extractAuthContext(
    { headers: { authorization: `Bearer ${token}`, 'x-organization-id': targetTenant.id } },
    store
  );

  res.json({
    ok: true,
    token,
    user: nextAuth.user,
    tenant: nextAuth.tenant,
    userOrganizations: nextAuth.userOrganizations,
    state: buildHydratedResponse(store, nextAuth, req),
  });
});

// ========================
// PHASE 1: ORGANIZATION SETTINGS, BRANCHES, TEAM/RBAC & AUDIT LOGS API
// ========================
app.get('/api/org/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  res.json(buildOrgOverview(store, authCtx));
});

app.put('/api/org/profile', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;

  const org = (store.tenants || []).find((t) => t.id === authCtx.tenant.id);
  if (!org) return res.status(404).json({ error: 'المؤسسة غير موجودة' });

  const allowedFields = [
    'orgNameAr',
    'orgNameFr',
    'orgNameEn',
    'nif',
    'rc',
    'nis',
    'ai',
    'tvaRate',
    'countryCode',
    'timezone',
    'taxLabel',
    'isolationTier',
    'shopVertical',
    'shopVerticalCustomName',
    'shopCustomFieldLabel',
    'customDomain',
    'defaultCurrency',
    'defaultLocale',
    'phone',
    'address',
  ];
  for (const f of allowedFields) {
    if (req.body[f] !== undefined) {
      if (f === 'tvaRate') {
        org[f] = Math.max(0, Math.min(35, Number(req.body[f]) || 0));
      } else if (f === 'countryCode') {
        const cc = String(req.body[f]).trim().toUpperCase();
        if (['DZ', 'MA', 'TN', 'FR', 'AE', 'US'].includes(cc)) org[f] = cc;
      } else if (f === 'isolationTier') {
        const tier = String(req.body[f]).trim();
        if (['shared_rls', 'dedicated_db'].includes(tier)) org[f] = tier;
      } else if (f === 'shopVertical') {
        const sv = String(req.body[f]).trim();
        if (VALID_SHOP_VERTICALS.includes(sv)) org[f] = sv;
      } else {
        org[f] = String(req.body[f]).trim();
      }
    }
  }

  if (req.body.defaultCurrency && ['DZD', 'EUR', 'USD'].includes(req.body.defaultCurrency)) {
    const cur = getTenantSettings(store, org.id);
    saveTenantSettings(store, org.id, { ...cur, currency: req.body.defaultCurrency });
  }
  if (req.body.defaultLocale && ['ar', 'fr', 'en'].includes(req.body.defaultLocale)) {
    const cur = getTenantSettings(store, org.id);
    saveTenantSettings(store, org.id, { ...cur, language: req.body.defaultLocale });
  }

  recordAudit(store, {
    organizationId: org.id,
    user: authCtx.user,
    action: 'org.profile_updated',
    entity: 'organization',
    entityId: org.id,
    summaryAr: `تحديث بيانات وهوية المؤسسة "${org.orgNameAr}" (NIF: ${org.nif || '—'})`,
    summaryFr: `Mise à jour des informations légales de "${org.orgNameFr || org.orgNameEn}"`,
    summaryEn: `Updated organization profile & legal identity for "${org.orgNameEn}"`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    organization: org,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

// Branches CRUD (Tenant-Isolated + Quota-Enforced + Audit-Logged)
app.get('/api/org/branches', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const branches = (store.branches || []).filter((b) => b.organizationId === authCtx.tenant.id);
  res.json({ branches });
});

app.post('/api/org/branches', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'branches.manage', requireWriteActive: true });
  if (!authCtx) return;

  const lifecycle = computeSubscriptionLifecycle(authCtx.tenant, store);
  if (lifecycle.usage.branches >= lifecycle.limits.maxBranches && authCtx.user.role !== 'founder') {
    return res.status(403).json({
      error: `تم بلوغ الحد الأقصى للفروع في باقتك الحالية (${lifecycle.limits.maxBranches} فرع) — يرجى الترقية لإضافة فروع جديدة`,
    });
  }

  const nameAr = String(req.body.nameAr || '').trim();
  if (!nameAr) return res.status(400).json({ error: 'اسم الفرع مطلوب' });

  const orgBranches = (store.branches || []).filter((b) => b.organizationId === authCtx.tenant.id);
  const branch = {
    id: `br-${Date.now()}`,
    organizationId: authCtx.tenant.id,
    code: String(req.body.code || `BR-${orgBranches.length + 1}`).toUpperCase().trim(),
    nameAr,
    nameFr: String(req.body.nameFr || req.body.nameEn || nameAr).trim(),
    nameEn: String(req.body.nameEn || nameAr).trim(),
    city: String(req.body.city || 'الجزائر').trim(),
    address: String(req.body.address || '').trim(),
    phone: String(req.body.phone || '').trim(),
    isMain: Boolean(req.body.isMain) && orgBranches.length === 0,
    status: 'active',
    createdAt: new Date().toISOString().slice(0, 10),
  };

  store.branches = store.branches || [];
  store.branches.push(branch);

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'org.branch_created',
    entity: 'branch',
    entityId: branch.id,
    summaryAr: `إضافة فرع جديد: "${branch.nameAr}" (${branch.code})`,
    summaryFr: `Création d’une agence : "${branch.nameFr}" (${branch.code})`,
    summaryEn: `Created new branch: "${branch.nameEn}" (${branch.code})`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.status(201).json({
    ok: true,
    branch,
    branches: store.branches.filter((b) => b.organizationId === authCtx.tenant.id),
    state: buildHydratedResponse(store, authCtx, req),
  });
});

app.patch('/api/org/branches/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'branches.manage', requireWriteActive: true });
  if (!authCtx) return;

  const branch = (store.branches || []).find((b) => b.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, branch)) return;

  if (req.body.status && ['active', 'inactive'].includes(req.body.status)) branch.status = req.body.status;
  if (req.body.nameAr) branch.nameAr = String(req.body.nameAr).trim();
  if (req.body.nameFr !== undefined) branch.nameFr = String(req.body.nameFr).trim();
  if (req.body.nameEn !== undefined) branch.nameEn = String(req.body.nameEn).trim();
  if (req.body.city !== undefined) branch.city = String(req.body.city).trim();
  if (req.body.address !== undefined) branch.address = String(req.body.address).trim();
  if (req.body.phone !== undefined) branch.phone = String(req.body.phone).trim();

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'org.branch_updated',
    entity: 'branch',
    entityId: branch.id,
    summaryAr: `تحديث بيانات الفرع "${branch.nameAr}" (${branch.status})`,
    summaryFr: `Mise à jour de l’agence "${branch.nameFr}"`,
    summaryEn: `Updated branch "${branch.nameEn}" (${branch.status})`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    branch,
    branches: store.branches.filter((b) => b.organizationId === authCtx.tenant.id),
    state: buildHydratedResponse(store, authCtx, req),
  });
});

app.delete('/api/org/branches/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'branches.manage', requireWriteActive: true });
  if (!authCtx) return;

  const branch = (store.branches || []).find((b) => b.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, branch)) return;
  if (branch.isMain) {
    return res.status(400).json({ error: 'لا يمكن حذف الفرع الرئيسي للمؤسسة!' });
  }

  store.branches = store.branches.filter((b) => b.id !== branch.id);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'org.branch_deleted',
    entity: 'branch',
    entityId: branch.id,
    summaryAr: `حذف الفرع "${branch.nameAr}"`,
    summaryFr: `Suppression de l’agence "${branch.nameFr}"`,
    summaryEn: `Deleted branch "${branch.nameEn}"`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    branches: store.branches.filter((b) => b.organizationId === authCtx.tenant.id),
    state: buildHydratedResponse(store, authCtx, req),
  });
});

// Team Members, Invitations & RBAC Management
app.get('/api/org/members', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const members = (store.organizationMemberships || []).filter(
    (m) => m.organizationId === authCtx.tenant.id && m.status !== 'removed'
  );
  res.json({ members, roleMeta: ROLE_META, rolePermissions: ROLE_PERMISSIONS });
});

app.post('/api/org/members/invite', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'members.manage', requireWriteActive: true });
  if (!authCtx) return;

  const lifecycle = computeSubscriptionLifecycle(authCtx.tenant, store);
  if (lifecycle.usage.users >= lifecycle.limits.maxUsers && authCtx.user.role !== 'founder') {
    return res.status(403).json({
      error: `تم بلوغ الحد الأقصى للمستخدمين في باقتك (${lifecycle.limits.maxUsers} مستخدمين) — يرجى الترقية`,
    });
  }

  const fullName = String(req.body.fullName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const role = normalizeRole(req.body.role || 'viewer');
  const branchId = req.body.branchId || null;

  if (!fullName || !email) {
    return res.status(400).json({ error: 'اسم الموظف والبريد الإلكتروني مطلوبان' });
  }
  if (role === 'founder' || (role === 'owner' && authCtx.user.role !== 'owner' && authCtx.user.role !== 'founder')) {
    return res.status(403).json({ error: 'لا يمكنك منح صلاحية أعلى من صلاحيتك الحالية!' });
  }

  store.organizationMemberships = store.organizationMemberships || [];
  const existing = store.organizationMemberships.find(
    (m) => m.organizationId === authCtx.tenant.id && m.email.toLowerCase() === email && m.status !== 'removed'
  );
  if (existing) {
    return res.status(409).json({ error: 'هذا البريد الإلكتروني عضو بالفعل في هذه المؤسسة!' });
  }

  // If a user account with this email already exists in the system, link their userId so they can switch right into this org!
  const existingUser = (store.users || []).find((u) => u.email.toLowerCase() === email) || null;

  const member = {
    id: `mem-${Date.now()}`,
    organizationId: authCtx.tenant.id,
    userId: existingUser ? existingUser.id : null,
    fullName,
    email,
    role,
    branchId,
    status: existingUser ? 'active' : 'invited',
    joinedAt: new Date().toISOString().slice(0, 10),
  };
  store.organizationMemberships.push(member);

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'org.member_invited',
    entity: 'member',
    entityId: member.id,
    summaryAr: `دعوة/إضافة عضو "${fullName}" (${email}) بصلاحية ${role}`,
    summaryFr: `Invitation du membre "${fullName}" (${email}) avec le rôle ${role}`,
    summaryEn: `Invited member "${fullName}" (${email}) with role ${role}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.status(201).json({
    ok: true,
    member,
    members: store.organizationMemberships.filter(
      (m) => m.organizationId === authCtx.tenant.id && m.status !== 'removed'
    ),
    state: buildHydratedResponse(store, authCtx, req),
  });
});

app.patch('/api/org/members/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'members.manage', requireWriteActive: true });
  if (!authCtx) return;

  const member = (store.organizationMemberships || []).find((m) => m.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, member)) return;

  const prevRole = member.role;
  if (req.body.role) {
    const nextRole = normalizeRole(req.body.role);
    if (!VALID_ROLES.includes(nextRole) || nextRole === 'founder') {
      return res.status(400).json({ error: 'دور وظيفي غير صالح' });
    }
    member.role = nextRole;
  }
  if (req.body.branchId !== undefined) member.branchId = req.body.branchId;
  if (req.body.status && ['active', 'invited'].includes(req.body.status)) member.status = req.body.status;
  // Wave 8X: role/status changes revoke the member's existing sessions.
  const memberUser = (store.users || []).find((u) => u.id === member.userId);
  if (memberUser) bumpTokenVersion(memberUser);

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'org.member_role_changed',
    entity: 'member',
    entityId: member.id,
    summaryAr: `تحديث صلاحية العضو "${member.fullName}" من ${prevRole} إلى ${member.role}`,
    summaryFr: `Modification du rôle de "${member.fullName}" (${prevRole} → ${member.role})`,
    summaryEn: `Updated member "${member.fullName}" role (${prevRole} → ${member.role})`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    member,
    members: store.organizationMemberships.filter(
      (m) => m.organizationId === authCtx.tenant.id && m.status !== 'removed'
    ),
    state: buildHydratedResponse(store, authCtx, req),
  });
});

app.delete('/api/org/members/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'members.manage', requireWriteActive: true });
  if (!authCtx) return;

  const member = (store.organizationMemberships || []).find((m) => m.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, member)) return;
  if (member.role === 'owner') {
    const owners = (store.organizationMemberships || []).filter(
      (m) => m.organizationId === authCtx.tenant.id && m.role === 'owner' && m.status !== 'removed'
    );
    if (owners.length <= 1) {
      return res.status(400).json({ error: 'لا يمكن حذف المالك الوحيد للمؤسسة!' });
    }
  }

  member.status = 'removed';
  // Wave 8X: removal revokes the member's existing sessions immediately.
  const removedUser = (store.users || []).find((u) => u.id === member.userId);
  if (removedUser) bumpTokenVersion(removedUser);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'org.member_removed',
    entity: 'member',
    entityId: member.id,
    summaryAr: `إزالة العضو "${member.fullName}" (${member.email}) من المؤسسة`,
    summaryFr: `Révocation du membre "${member.fullName}"`,
    summaryEn: `Removed member "${member.fullName}" from organization`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    members: store.organizationMemberships.filter(
      (m) => m.organizationId === authCtx.tenant.id && m.status !== 'removed'
    ),
    state: buildHydratedResponse(store, authCtx, req),
  });
});

// Immutable Per-Organization Audit Logs API
app.get('/api/org/audit-logs', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'audit.read' });
  if (!authCtx) return;
  const limit = Math.min(120, Math.max(10, Number(req.query.limit) || 60));
  const logs = getOrgAuditLogs(store, authCtx.tenant.id, authCtx.tenant.id === 'tnt-founder', limit);
  res.json({ logs });
});

// Subscription Lifecycle Management API (trial / active / past_due / suspended / cancelled)
// Intentionally allowed even when suspended so an owner/admin can renew/reactivate the tenant.
app.patch('/api/org/lifecycle', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage' });
  if (!authCtx) return;
  // Wave 10 (Phase 1): subscription lifecycle is founder/system territory.
  // Customers may only request renewal or pay — self-activation is refused
  // and audited. (Defense in depth: the entitlement middleware above also
  // blocks lifecycle keys in any tenant request body.)
  if (authCtx.tenant.id !== 'tnt-founder') {
    recordAudit(store, {
      organizationId: authCtx.tenant.id,
      user: authCtx.user,
      action: 'entitlement.self_service_blocked',
      entity: 'subscription',
      entityId: authCtx.tenant.id,
      summaryAr: 'محاولة تعديل دورة اشتراك ذاتية عبر /api/org/lifecycle — مرفوضة ومسجلة',
      summaryFr: 'Tentative de modification du cycle d’abonnement refusée via /api/org/lifecycle',
      summaryEn: 'Self-service lifecycle change refused via /api/org/lifecycle',
      details: { path: '/api/org/lifecycle', keys: ['subscriptionStatus', 'planCode', 'trialEndsAt', 'subscriptionEndsAt'].filter((k) => Object.prototype.hasOwnProperty.call(req.body || {}, k)) },
      ip: getClientIp(req),
      status: 'blocked',
    });
    writeStore(store);
    return res.status(403).json({ error: 'إدارة الاشتراكات للمؤسس/النظام فقط — يمكنك الدفع أو طلب التجديد (403)', code: 'entitlement_self_service_blocked' });
  }

  const allowedStatuses = ['trial', 'active', 'past_due', 'suspended', 'cancelled'];
  const nextStatus = String(req.body.status || req.body.subscriptionStatus || '').trim();
  if (nextStatus && !allowedStatuses.includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة الاشتراك غير صالحة' });
  }

  // Wave 10: the founder (system authority) may target another tenant
  // explicitly via body.tenantId; non-founders were refused above and can
  // only ever reach this point as tnt-founder.
  const targetTenantId =
    authCtx.tenant.id === 'tnt-founder' && req.body?.tenantId ? String(req.body.tenantId) : authCtx.tenant.id;
  const org =
    (Array.isArray(store.tenants) ? store.tenants : []).find((t) => t.id === targetTenantId) || authCtx.tenant;
  if (nextStatus) org.subscriptionStatus = nextStatus;
  if (req.body.planCode) org.planCode = String(req.body.planCode).trim();
  if (req.body.trialDays && Number(req.body.trialDays) > 0) {
    org.trialEndsAt = new Date(Date.now() + Number(req.body.trialDays) * 86400 * 1000).toISOString();
  }
  if (req.body.subscriptionEndsAt) {
    org.subscriptionEndsAt = String(req.body.subscriptionEndsAt);
  }

  recordAudit(store, {
    organizationId: org.id,
    user: authCtx.user,
    action: 'org.lifecycle_updated',
    entity: 'subscription',
    entityId: org.id,
    summaryAr: `تحديث دورة الاشتراك للمؤسسة "${org.orgNameAr}" إلى (${org.subscriptionStatus}) — الباقة (${org.planCode})`,
    summaryFr: `Cycle d’abonnement mis à jour pour "${org.orgNameFr || org.orgNameEn}" : ${org.subscriptionStatus} (${org.planCode})`,
    summaryEn: `Updated subscription lifecycle for "${org.orgNameEn}" to ${org.subscriptionStatus} (${org.planCode})`,
    details: { status: org.subscriptionStatus, planCode: org.planCode, targetTenantId: org.id },
    ip: getClientIp(req),
  });
  writeStore(store);

  const lifecycle = computeSubscriptionLifecycle(org, store);
  res.json({
    ok: true,
    tenant: org,
    lifecycle,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

}
