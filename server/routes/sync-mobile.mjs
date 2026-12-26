// Wave 11 — sync-mobile routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore } from '../core/db.mjs';
import { computeSubscriptionLifecycle } from '../core/rbac.mjs';
import { recordAudit } from '../core/audit.mjs';
import { ensureSyncStore, pushSyncOperations, getSyncStatus, SYNC_OPERATION_KINDS } from '../sync/offlineSync.mjs';
import { issueOfflineLicense } from '../sync/offlineLicense.mjs';

export function registerSyncMobileRoutes(app, ctx) {
  const { getClientIp, authorizeRequest, getOrgApps, buildHydratedResponse } = ctx;

// Phase 8A — Offline-First Sync Engine (idempotent push of queued device operations)
app.post('/api/sync/push', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Sync push requires an authenticated session (401).' });
  const operations = Array.isArray(req.body?.operations) ? req.body.operations : [];
  if (operations.length === 0) return res.status(400).json({ error: 'operations array is required (1..50)' });
  if (operations.length > 50) return res.status(400).json({ error: 'operations batch exceeds 50 — split the push' });
  ensureSyncStore(store);
  const receipts = pushSyncOperations(store, authCtx.tenant.id, operations, authCtx.user.email);
  const applied = receipts.filter((r) => r.status === 'applied').length;
  const duplicates = receipts.filter((r) => r.deduped).length;
  const failed = receipts.filter((r) => r.status === 'failed').length;
  const auditAction = failed > 0 && applied === 0 ? 'sync.push_failed' : failed > 0 ? 'sync.push_partial' : 'sync.push_applied';
  const auditStatus = failed > 0 && applied === 0 ? 'failed' : failed > 0 ? 'partial' : 'success';
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: auditAction,
    entity: 'sync_batch',
    entityId: `syncbatch-${Date.now()}`,
    summaryAr: `مزامنة دون اتصال: ${applied} طُبّقت، ${duplicates} مكررة (تجاهلت)، ${failed} فشلت`,
    summaryFr: `Synchro offline : ${applied} appliquées, ${duplicates} doublons ignorés, ${failed} échecs`,
    summaryEn: `Offline sync push: ${applied} applied, ${duplicates} duplicates skipped, ${failed} failed`,
    details: { total: operations.length, applied, duplicates, failed },
    status: auditStatus,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, receipts, applied, duplicates, failed, state: buildHydratedResponse(store, authCtx, req) });
});

app.get('/api/sync/status', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Sync status requires an authenticated session (401).' });
  ensureSyncStore(store);
  res.json({ ok: true, status: getSyncStatus(store, authCtx.tenant.id), kinds: SYNC_OPERATION_KINDS });
});

// Phase 8C — Flutter Mobile Config: the app is configured by the PURCHASED
// modules of the signed-in tenant (server-authoritative module map). Each
// module declares which mobile screen it unlocks and which offline sync
// operation kinds it may queue ('market_quick_sale' | 'school_tuition').
const MOBILE_MODULE_MAP = {
  'app-pos-saas': { screen: 'pos_quick_sale', queueKinds: ['market_quick_sale'] },
  'app-school-saas': { screen: 'school_tuition', queueKinds: ['school_tuition'] },
  'app-booking-saas': { screen: 'clinic_agenda', queueKinds: [] },
  'app-bizflow': { screen: 'business_dashboard', queueKinds: [] },
  'app-ai-builder': { screen: 'ai_builder', queueKinds: [] },
};

app.get('/api/mobile/config', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Mobile config requires an authenticated session (401).' });
  const catalog = Array.isArray(store.appsCatalog) ? store.appsCatalog : [];
  const subs = getOrgApps(store, authCtx.tenant.id);
  const modules = subs.map((sub) => {
    const def = catalog.find((a) => a.id === sub.appId) || {};
    return {
      appId: sub.appId,
      slug: def.slug || sub.appId,
      nameAr: def.nameAr || sub.appId,
      nameEn: def.nameEn || sub.appId,
      status: sub.status,
      enabledModules: Array.isArray(sub.enabledModules) ? sub.enabledModules : [],
      mobile: MOBILE_MODULE_MAP[sub.appId] || { screen: 'business_dashboard', queueKinds: [] },
    };
  });
  res.json({
    ok: true,
    device: 'flutter',
    tenant: { id: authCtx.tenant.id, nameAr: authCtx.tenant.orgNameAr || authCtx.tenant.nameAr || '' },
    sync: {
      source: 'flutter',
      batchSize: 50,
      pushPath: '/api/sync/push',
      statusPath: '/api/sync/status',
      kinds: SYNC_OPERATION_KINDS,
    },
    modules,
  });
});

// Phase 8D — Offline License: 7-day grace for downloaded devices (PWA/Tauri/
// Flutter). Any authenticated session may activate/renew the license of its
// OWN tenant; the signed token is verified on-device. Server-side writes stay
// protected by RBAC + subscription lifecycle on every sync push regardless.
app.post('/api/sync/license', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Offline license requires an authenticated session (401).' });
  const lifecycle = computeSubscriptionLifecycle(authCtx.tenant, store);
  const license = issueOfflineLicense({
    tenantId: authCtx.tenant.id,
    userEmail: authCtx.user.email,
    role: authCtx.user.role,
    subscriptionStatus: lifecycle.effectiveStatus,
  });
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'sync.license_issued',
    entity: 'offline_license',
    entityId: `lic-${authCtx.tenant.id}`,
    summaryAr: `إصدار/تجديد ترخيص دون اتصال لمدة ${license.graceDays} أيام (ينتهي ${license.expiresAt})`,
    summaryFr: `Licence hors-ligne de ${license.graceDays} jours émise (expire le ${license.expiresAt})`,
    summaryEn: `Issued/renewed ${license.graceDays}-day offline license (expires ${license.expiresAt})`,
    details: { graceDays: license.graceDays, expiresAt: license.expiresAt, subscriptionStatus: lifecycle.effectiveStatus },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    ok: true,
    license: {
      token: license.token,
      issuedAt: license.issuedAt,
      expiresAt: license.expiresAt,
      graceDays: license.graceDays,
      tenantId: authCtx.tenant.id,
    },
    serverTime: new Date().toISOString(),
  });
});

}
