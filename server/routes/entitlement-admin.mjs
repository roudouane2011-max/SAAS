// Wave 11 — entitlement-admin routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { writeStore } from '../core/db.mjs';
import { EntitlementError, summarizeEntitlementInventory, recordOwnerGrant, setEntitlementEnforcement } from '../core/entitlement.mjs';
import { recordAudit } from '../core/audit.mjs';
import { ensureStorefrontStore, grantTrialException, StorefrontError } from '../services/storefront.mjs';

export function registerEntitlementAdminRoutes(app, ctx) {
  const { getClientIp, requireAiCompanyHq } = ctx;

// Wave 10 — entitlement administration (founder-only, same HQ guard):
// inventory/classification of every tenant (Phase 4), owner grants with a
// written reason (Phase 0.2), one-way enforcement switch (Phase 4 → 2),
// and exceptional trial re-grants (Phase 0.3). Customers have NO route
// here — they can only pay or request renewal.
app.get('/api/admin/entitlement/inventory', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  const hadPolicy = Boolean(store.entitlementPolicy);
  const inventory = summarizeEntitlementInventory(store);
  if (!hadPolicy) writeStore(store);
  res.json({ ok: true, inventory });
});

app.post('/api/admin/entitlement/grants', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const tenantId = String(req.body?.tenantId || '');
  const tenant = (Array.isArray(store.tenants) ? store.tenants : []).find((t) => t.id === tenantId);
  if (!tenant) return res.status(404).json({ error: 'المؤسسة غير موجودة (404)' });
  let grant;
  try {
    grant = recordOwnerGrant(store, {
      tenantId,
      reason: req.body?.reason,
      days: req.body?.days,
      grantedBy: authCtx.user?.email || 'founder',
    });
  } catch (err) {
    if (err instanceof EntitlementError && err.code === 'grant_reason_required') return res.status(400).json({ error: 'منح المالك يتطلب سببًا مكتوبًا (400)', code: 'grant_reason_required' });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'entitlement.owner_grant',
    entity: 'tenant_entitlement',
    entityId: tenantId,
    summaryAr: `منح مالك للمؤسسة ${tenantId} حتى ${grant.expiresAt.slice(0, 10)} — السبب: ${grant.reason}`,
    summaryFr: `Dérogation propriétaire pour ${tenantId} jusqu’au ${grant.expiresAt.slice(0, 10)} — raison : ${grant.reason}`,
    summaryEn: `Owner grant for ${tenantId} until ${grant.expiresAt.slice(0, 10)} — reason: ${grant.reason}`,
    details: { tenantId, grantId: grant.id, reason: grant.reason, days: grant.days, expiresAt: grant.expiresAt },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, grant });
});

app.post('/api/admin/entitlement/enforce', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const policy = setEntitlementEnforcement(store, { graceDays: req.body?.graceDays });
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'entitlement.enforcement_enabled',
    entity: 'entitlement_policy',
    entityId: 'entitlement',
    summaryAr: `تفعيل تطبيق الاستحقاق المشتق من الخادم (سماح ${policy.graceDays} أيام ثم قراءة فقط)`,
    summaryFr: `Application de l’entitlement serveur activée (grâce ${policy.graceDays} j puis lecture seule)`,
    summaryEn: `Server-derived entitlement enforcement enabled (grace ${policy.graceDays}d then read-only)`,
    details: { graceDays: policy.graceDays, enforcedAt: policy.enforcedAt },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, policy });
});

app.post('/api/storefront/owner/trial-grants/regrant', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  if (ensureStorefrontStore(store)) writeStore(store);
  const programId = String(req.body?.programId || '');
  const program = (store.storePrograms || []).find((p) => p.id === programId && p.status !== 'archived');
  if (!program) return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
  let grant;
  try {
    grant = grantTrialException(store, {
      programId,
      tenantId: req.body?.tenantId || null,
      userEmail: req.body?.userEmail || '',
      phone: req.body?.phone || null,
      deviceFingerprint: req.body?.deviceFingerprint || null,
      reason: req.body?.reason,
      grantedBy: authCtx.user?.email || 'founder',
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'invalid_reason') return res.status(400).json({ error: 'إعادة منح التجربة تتطلب سببًا مكتوبًا (400)', code: 'invalid_reason' });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.trial_regranted',
    entity: 'trial_grant',
    entityId: grant.id,
    summaryAr: `استثناء مالك: إعادة منح تجربة ${programId} — السبب: ${grant.reason}`,
    summaryFr: `Exception propriétaire : essai ${programId} réaccordé — raison : ${grant.reason}`,
    summaryEn: `Owner exception: trial re-granted for ${programId} — reason: ${grant.reason}`,
    details: { grantId: grant.id, programId, tenantId: grant.tenantId, phone: grant.phone, reason: grant.reason },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, grant });
});

}
