import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  readStore,
  writeStore,
  resetStore,
  computeSummaryMetrics,
  filterByTenant,
  getTenantSettings,
  saveTenantSettings,
} from './db.mjs';
import {
  hashPassword,
  verifyPassword,
  createSignedToken,
  extractAuthContext,
  getUserAccessibleOrganizations,
  loginRateLimitKey,
  checkLoginRateLimit,
  recordLoginFailure,
  clearLoginFailures,
  LOGIN_EMAIL_FAILURE_LIMIT,
  bumpTokenVersion,
} from './auth.mjs';
import {
  EntitlementError,
  classifyTenantEntitlement,
  summarizeEntitlementInventory,
  recordOwnerGrant,
  setEntitlementEnforcement,
} from './entitlement.mjs';
import {
  ROLE_META,
  ROLE_PERMISSIONS,
  VALID_ROLES,
  normalizeRole,
  hasPermission,
  requirePermission,
  computeSubscriptionLifecycle,
} from './rbac.mjs';
import { recordAudit, getOrgAuditLogs } from './audit.mjs';
import { getDatabaseStatus, initPostgresConnection, syncStoreToPostgres } from './pg-store.mjs';
import {
  ensurePhase6Store,
  formatArabicTafqeet,
  getFlexyOperatorsForTenant,
  computeZakatPreview,
  getSupermarketRadar,
  generateCode,
  randomId,
} from './phase6Suite.mjs';
import {
  BOOKING_WINDOW_DAYS,
  MAX_ACTIVE_BOOKINGS_PER_DAY,
  FDI_ADULT_TEETH,
  FDI_CHILD_TEETH,
  VALID_TOOTH_CONDITIONS,
  normalizeAlgerianMobile,
  algerianWaMeLink,
  isValidFdiTooth,
  dateWithinBookingWindow,
  ensureClinicProStore,
  getOrCreateClinicSlug,
  randomClinicId,
  genClinicCode,
} from './clinicProSuite.mjs';
import {
  ALGERIA_WILAYAS_58,
  findWilaya,
  projectOnRoute,
  ensureDeliveryStore,
  getDeliveryPricing,
  computeDeliveryQuote,
  randomDeliveryId,
  genDeliveryCode,
} from './deliveryWassalni.mjs';
import {
  ensureMarketProStore,
  buildMarketOverview,
  computeMarketLinePrice,
  computeDlcStatus,
  randomMarketId,
  genMarketCode,
} from './bookstoreMarketSuite.mjs';
import {
  ensureSchoolAndAiStore,
  sanitizeCsvCell,
  escapeCsvExportCell,
  validateAndStageCsvImport,
  computeInvoiceSha256,
  normalizeLabelKey,
  parseAlgerianSupplierInvoiceText,
  randomSchoolAiId,
  genSchoolAiCode,
} from './schoolAndAiInvoiceSuite.mjs';
import {
  VALID_SHOP_VERTICALS,
  SHOP_VERTICAL_META,
  createStarterProductsForVertical,
  computeCommerceAnalytics,
  recordStockMovement,
  createInstallmentPlan,
} from './commerce.mjs';
import {
  getGatewayConfig,
  verifyHmacSignature,
  verifyStripeSignature,
  createChargilyCheckout,
  createStripeCheckout,
  GatewayNotConfiguredError,
} from './billing.mjs';
import {
  VALID_REPORT_DATASETS,
  VALID_REPORT_GROUPS,
  VALID_REPORT_METRICS,
  VALID_WORKFLOW_TRIGGERS,
  VALID_WORKFLOW_ACTIONS,
  generateNoCodeBlueprint,
  getVerticalBundleSpec,
  executeCustomReport,
  executeWorkflowRule,
  buildSandboxProposal,
} from './aiBuilder.mjs';
import {
  syncTenantOperationalNotifications,
  pushTenantNotification,
  buildSaasSubscriptionInvoice,
  computeOnboardingChecklistScore,
  buildAcerDiagnostics,
  buildTenantBackupSnapshot,
} from './opsLaunch.mjs';
import {
  ensureLaunchStore,
  buildLaunchReadiness,
  buildAcerCapacity,
  pilotSummary,
  getPilotsForView,
  createLaunchPilot,
  updateLaunchPilot,
  runLaunchPreflight,
  buildPilotOps,
  getPilotOpsForView,
  VALID_PILOT_SECTORS,
} from './launchCenter.mjs';
import {
  getChannelsConfig,
  NOTIFICATION_TEMPLATES,
  renderNotificationTemplate,
  buildWaMeLink,
  normalizeAlgerianPhone as normalizePhoneForNotify,
  ensureNotificationsStore,
  addSuppression,
  dispatchNotification,
  listOutboxForTenant,
} from './notifications.mjs';
import {
  NOTIFY_CHANNELS,
  ensureNotifyStore,
  getPublicNotifyConfig,
  saveNotifyChannelConfig,
  clearNotifyChannel,
  testNotifyChannel,
} from './notifyProvider.mjs';
import {
  getDevCenterOverview,
  listDevAudit,
  buildDevBackup,
} from './devCenter.mjs';
import { getMySubscription } from './customerPortal.mjs';
import {
  AutoPartsError,
  buildAutoPartsOverview,
  createAutoPart,
  createAutoPartSale,
  createAutoVehicle,
  patchAutoPart,
  recordCoreReturn,
  searchAutoParts,
} from './autoPartsSuite.mjs';
import {
  applyMarketQuickSale,
  applySchoolTuition,
  ensureSyncStore,
  pushSyncOperations,
  getSyncStatus,
  SYNC_OPERATION_KINDS,
} from './offlineSync.mjs';
import { issueOfflineLicense, OFFLINE_GRACE_DAYS } from './offlineLicense.mjs';
import {
  answerSupportQuestion,
  createSupportTicket,
  listSupportTickets,
  updateSupportTicket,
  ensureSupportStore,
  getKnowledgeBaseSize,
} from './supportAi.mjs';
import {
  ensureAiAgents,
  runAgentCycle,
  listAiFindings,
  updateAiFinding,
  ensureAiCompanyStore,
  enrichFindingsWithAi,
  setAgentEnabled,
  summarizeAgents,
  getAgentScheduleConfig,
  runScheduledCycle,
} from './aiCompany.mjs';
import {
  ensureStorefrontStore,
  listStorefrontPrograms,
  getStorefrontProgram,
  startProgramTrial,
  listTenantLicenses,
  linkLicenseDevice,
  transferLicenseDevice,
  updateStoreProgram,
  issueManualLicense,
  summarizeOwnerLicensing,
  activateProgramLicense,
  installerManifestFor,
  programPurchasePrice,
  activateProgramPurchase,
  listTenantProgramInvoices,
  updateStorefrontSettings,
  getPublicStorefrontSettings,
  addStoreTestimonial,
  removeStoreTestimonial,
  grantTrialException,
  LICENSE_TRANSFER_LIMIT,
  StorefrontError,
  STORE_CATEGORIES,
  TRIAL_DAYS,
} from './storefront.mjs';
import {
  AI_PROVIDERS,
  PROVIDER_DEFAULTS,
  ensureAiProviderStore,
  getEffectiveProviderConfig,
  getPublicAiProviderConfig,
  saveAiProviderConfig,
  clearAiProviderConfig,
  callAiProvider,
} from './aiProvider.mjs';
import {
  PricingError,
  applyPromoToTenant,
  computeQuote,
  createPlatformPromo,
  ensurePricingStore,
  findPromo,
  listPlatformPromos,
  normalizeAddonKeys,
  promoUsable,
  pricingCatalog,
  quoteForPlan,
  setPromoActive,
  setTenantAddons,
  summarizeFinance,
  getProductComparison,
  listProducts,
  recommendPlan,
  ANNUAL_BILLING_MONTHS,
  applyIntentToTenant,
  createCheckoutIntent,
  ensureCheckoutStore,
  getCheckoutIntent,
  listCheckoutIntents,
  planBasePriceDzdMonthly,
  planBasePriceUsdMonthly,
} from './pricing.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
// Wave 8X: X-Forwarded-For is honored ONLY when TRUST_PROXY hops are
// explicitly configured (production sits behind Caddy = 1 hop). Direct
// deployments ignore the header entirely, so login-throttling keys cannot
// be spoofed by rotating it.
const TRUST_PROXY_HOPS = Number(process.env.TRUST_PROXY || 0);
app.set('trust proxy', Number.isFinite(TRUST_PROXY_HOPS) && TRUST_PROXY_HOPS > 0 ? TRUST_PROXY_HOPS : 0);
// Wave 8V: CORS is an allowlist, not wildcard. Same-origin deployments need
// no CORS at all; localhost dev servers and the Tauri/Capacitor shells are
// always allowed, and operators can add public origins via
// CORS_ALLOWED_ORIGINS (comma-separated). Disallowed origins simply receive
// no CORS headers (browsers block the read; non-browser clients unaffected).
const CORS_EXTRA_ORIGINS = String(process.env.CORS_ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (CORS_EXTRA_ORIGINS.includes(origin)) return true;
  if (origin === 'tauri://localhost' || origin === 'http://tauri.localhost' || origin === 'https://tauri.localhost') return true;
  if (origin === 'capacitor://localhost') return true;
  return /^(tauri|capacitor)?https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);
}
app.use(cors({ origin: (origin, cb) => cb(null, isAllowedOrigin(origin)) }));
app.use(express.json({
  limit: '1mb',
  // Wave 8V: capture the RAW body for webhook signature verification —
  // HMAC over a re-serialized JSON object is not the bytes the gateway signed.
  verify: (req, res, buf) => {
    if (req.path.startsWith('/api/billing/webhooks/')) req.rawBody = buf.toString('utf-8');
  },
}));
// Wave 8V: baseline security headers on every API response.
app.use('/api', (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
// Wave 8W: serialize mutating API requests. The operational store is one JSON
// file read-modify-written per request; without serialization, two handlers
// that await mid-flight (e.g. gateway checkout) can interleave and the last
// writer silently drops the other's update. A safety timeout releases the
// slot if a handler ever wedges, preserving liveness over perfection.
let mutationQueue = Promise.resolve();
app.use('/api', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const run = mutationQueue.then(() => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    res.once('finish', finish);
    res.once('close', finish);
    setTimeout(finish, 120000).unref();
    next();
  }));
  mutationQueue = run.then(() => undefined, () => undefined);
  return run;
});

// Wave 10 — entitlement guard (server-derived access, Phase 1+2):
//  - readonly tenants (expired past grace) keep reads, writes get 403 and
//    the attempt is audited;
//  - non-founder tenants can never self-set lifecycle fields in a request
//    body (subscriptionStatus/subscriptionEndsAt/trialEndsAt/trialDays, and
//    planCode under /api/org) — refused + audited. Payment paths stay open
//    (checkout/webhooks/purchase) because paying is the way OUT of readonly.
const ENTITLEMENT_WRITE_EXEMPT = [
  /^\/api\/auth\//,
  /^\/api\/billing\/checkout$/,
  /^\/api\/billing\/webhooks\//,
  /^\/api\/storefront\/programs\/[^/]+\/purchase$/,
];
const LIFECYCLE_BODY_KEYS = ['subscriptionStatus', 'subscriptionEndsAt', 'trialEndsAt', 'trialDays'];
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const path = req.path || '';
  if (ENTITLEMENT_WRITE_EXEMPT.some((rx) => rx.test(path))) return next();
  const store = readStore();
  const authCtx = extractAuthContext(req, store);
  if (!authCtx || authCtx.forbidden || authCtx.unauthorized || !authCtx.tenant || !authCtx.user) return next();
  if (authCtx.tenant.id === 'tnt-founder') return next();
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const lifecycleKeys = LIFECYCLE_BODY_KEYS.filter((k) => Object.prototype.hasOwnProperty.call(body, k));
  if (path.startsWith('/api/org/') && Object.prototype.hasOwnProperty.call(body, 'planCode')) lifecycleKeys.push('planCode');
  if (lifecycleKeys.length > 0) {
    recordAudit(store, {
      organizationId: authCtx.tenant.id,
      user: authCtx.user,
      action: 'entitlement.self_service_blocked',
      entity: 'subscription',
      entityId: authCtx.tenant.id,
      summaryAr: `محاولة ضبط اشتراك ذاتي مرفوضة (${lifecycleKeys.join(', ')}) عبر ${path}`,
      summaryFr: `Auto-configuration d’abonnement refusée (${lifecycleKeys.join(', ')}) via ${path}`,
      summaryEn: `Self-service subscription change refused (${lifecycleKeys.join(', ')}) via ${path}`,
      details: { path, keys: lifecycleKeys },
      ip: getClientIp(req),
      status: 'blocked',
    });
    writeStore(store);
    return res.status(403).json({ error: 'الاشتراك يُدار من المالك/النظام فقط — لا يمكنك ضبط حالته أو باقة أو تواريخه (403)', code: 'entitlement_self_service_blocked' });
  }
  const classification = classifyTenantEntitlement(store, authCtx.tenant);
  if (classification.access === 'readonly') {
    recordAudit(store, {
      organizationId: authCtx.tenant.id,
      user: authCtx.user,
      action: 'entitlement.write_blocked',
      entity: 'subscription',
      entityId: authCtx.tenant.id,
      summaryAr: `كتابة مرفوضة في وضع القراءة فقط (${classification.classification}) عبر ${path}`,
      summaryFr: `Écriture refusée en lecture seule (${classification.classification}) via ${path}`,
      summaryEn: `Write refused in read-only mode (${classification.classification}) via ${path}`,
      details: { path, classification: classification.classification, state: classification.state },
      ip: getClientIp(req),
      status: 'blocked',
    });
    writeStore(store);
    return res.status(403).json({
      error: 'الحساب في وضع القراءة فقط لانتهاء الاستحقاق — جدّد الاشتراك للمتابعة (بياناتك محفوظة) (403)',
      code: 'subscription_readonly',
      classification: classification.classification,
      entitlementState: classification.state,
    });
  }
  return next();
});

// Wave 8Y: background mutations (AI Engineering scheduler) join the same
// serialized queue as HTTP mutations so they can never interleave with a
// request's read-modify-write cycle.
function enqueueBackgroundMutation(fn) {
  const run = mutationQueue.then(async () => {
    try { await fn(); } catch (err) { console.error('[ai-engineering] background mutation failed:', err?.message || err); }
  });
  mutationQueue = run.then(() => undefined, () => undefined);
  return run;
}

function getBaseUrl(req) {
  if (process.env.APP_BASE_URL) return process.env.APP_BASE_URL;
  // Wave 10.1 security: forwarded headers are proxy assertions — honor them
  // ONLY when a trusted proxy hop is configured (same gate as getClientIp),
  // otherwise any client could spoof proto/host (webhook URLs, redirects).
  const trustProxy = TRUST_PROXY_HOPS > 0;
  const forwardedProto = trustProxy ? String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() : '';
  const forwardedHost = trustProxy ? String(req.headers['x-forwarded-host'] || '').split(',')[0].trim() : '';
  const proto = forwardedProto || req.protocol || 'http';
  const host = forwardedHost || req.headers.host || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function getClientIp(req) {
  if (TRUST_PROXY_HOPS > 0 && req.ip) return String(req.ip).replace(/^::ffff:/, '');
  return String(req.socket?.remoteAddress || '127.0.0.1').split(',')[0].trim().replace(/^::ffff:/, '');
}

function pushActivity(store, tenantId, type, textAr, textEn) {
  store.activity = store.activity || [];
  store.activity.unshift({
    id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    tenantId,
    type,
    textAr,
    textEn,
    timeAr: 'الآن',
    timeEn: 'Just now',
  });
  store.activity = store.activity.slice(0, 30);
}

/**
 * Strict Security & Tenant Guard Helper (Defense in Depth).
 * Enforces:
 * 1. Cross-tenant header spoofing block (403 Forbidden)
 * 2. RBAC permission check (403 Forbidden)
 * 3. Suspended subscription Read-Only policy (402 Payment Required)
 */
function authorizeRequest(req, res, store, options = {}) {
  const authCtx = extractAuthContext(req, store);
  if (authCtx.forbidden) {
    recordAudit(store, {
      organizationId: req.headers['x-organization-id'] || req.headers['x-tenant-id'] || 'unknown',
      user: authCtx.user,
      action: 'security.cross_tenant_blocked',
      entity: 'security',
      summaryAr: 'محاولة وصول غير مصرح بها لمؤسسة أخرى — تم الحظر (403)',
      summaryFr: 'Tentative d’accès inter-organisation bloquée (403)',
      summaryEn: 'Blocked unauthorized cross-tenant API request (403)',
      ip: getClientIp(req),
      status: 'blocked',
    });
    writeStore(store);
    res.status(403).json({ error: authCtx.forbiddenReason });
    return null;
  }

  if (authCtx.unauthorized) {
    res.status(401).json({
      error: authCtx.forbiddenReason || 'انتهت صلاحية الجلسة — يرجى تسجيل الدخول مجدداً (401)',
      sessionExpired: true,
    });
    return null;
  }

  if (!authCtx.tenant || !authCtx.user) {
    res.status(404).json({ error: 'المؤسسة غير موجودة / Organization not found' });
    return null;
  }

  if (options.permission) {
    const permCheck = requirePermission(authCtx, options.permission);
    if (!permCheck.ok) {
      recordAudit(store, {
        organizationId: authCtx.tenant.id,
        user: authCtx.user,
        action: 'security.rbac_denied',
        entity: 'permission',
        summaryAr: `تم رفض العملية لعدم كفاية الصلاحية (${options.permission})`,
        summaryFr: `Action refusée — permission insuffisante (${options.permission})`,
        summaryEn: `Permission denied for role ${authCtx.user.role} (${options.permission})`,
        ip: getClientIp(req),
        status: 'denied',
      });
      writeStore(store);
      res.status(permCheck.status).json({ error: permCheck.error });
      return null;
    }
  }

  if (options.requireWriteActive) {
    const lifecycle = computeSubscriptionLifecycle(authCtx.tenant, store);
    if (lifecycle.isReadOnlySuspended && authCtx.user.role !== 'founder') {
      res.status(402).json({
        error:
          'تم تعليق الحساب في وضع القراءة فقط لانتهاء الاشتراك — يرجى تجديد الباقة للاستمرار / Compte suspendu en lecture seule — veuillez renouveler l’abonnement',
        lifecycle,
      });
      return null;
    }
  }

  return authCtx;
}

function assertSameTenantOrHq(req, res, authCtx, record) {
  if (!record) {
    res.status(404).json({ error: 'السجل غير موجود / Record not found' });
    return false;
  }
  const recTenant = record.tenantId || record.organizationId || 'tnt-founder';
  const activeTenant = authCtx.tenant.id;
  if (activeTenant !== 'tnt-founder' && recTenant !== activeTenant) {
    recordAudit(req._store || readStore(), {
      organizationId: activeTenant,
      user: authCtx.user,
      action: 'security.cross_tenant_record_blocked',
      entity: 'record',
      entityId: record.id,
      summaryAr: 'محاولة تعديل سجل يخص مؤسسة أخرى — تم الحظر (403)',
      summaryFr: 'Tentative de modification d’un enregistrement externe (403)',
      summaryEn: 'Blocked cross-tenant record mutation attempt (403)',
      ip: getClientIp(req),
      status: 'blocked',
    });
    res.status(403).json({
      error: 'عزل أمني صارم (403 Forbidden): هذا السجل يتبع مؤسسة أخرى!',
    });
    return false;
  }
  return true;
}

function getOrgApps(store, orgId) {
  return (store.tenantAppSubscriptions || []).filter((a) => a.organizationId === orgId && a.status !== 'cancelled');
}

function isOrgAppEnabled(store, orgId, appId) {
  const sub = (store.tenantAppSubscriptions || []).find(
    (a) => a.organizationId === orgId && a.appId === appId && a.status !== 'cancelled'
  );
  return Boolean(sub);
}

function assertAppProvisioned(req, res, store, authCtx, appId) {
  if (authCtx.tenant.id === 'tnt-founder' || authCtx.user.role === 'founder') return true;
  if (isOrgAppEnabled(store, authCtx.tenant.id, appId)) return true;
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'security.app_not_provisioned',
    entity: 'application',
    entityId: appId,
    summaryAr: `تم رفض الطلب: التطبيق (${appId}) غير مفعّل لهذه المؤسسة (403)`,
    summaryFr: `Accès bloqué : l’application (${appId}) n’est pas activée pour cette organisation (403)`,
    summaryEn: `Blocked request: application (${appId}) is not provisioned for this organization (403)`,
    ip: getClientIp(req),
    status: 'denied',
  });
  writeStore(store);
  res.status(403).json({
    error: `التطبيق (${appId}) غير مفعّل لمؤسستك — فعّله أولاً من متجر برامج EL GOLEA CLOUD (403 Forbidden) / Application non activée sur votre organisation`,
    appNotProvisioned: true,
    appId,
  });
  return false;
}

function buildSyncPlatformOverview(store) {
  const totalOrganizations = (store.tenants || []).length;
  const totalProvisionedApps = (store.tenantAppSubscriptions || []).filter((a) => a.status !== 'cancelled').length;
  const availableCatalogApps = (store.appsCatalog || []).length;
  const hasDbUrl = Boolean(String(process.env.DATABASE_URL || '').trim());

  return {
    platformName: 'EL GOLEA CLOUD',
    platformLocation: 'El Goléa / Ghardaïa, Algeria (Algeria First · Global Ready)',
    totalOrganizations,
    totalProvisionedApps,
    availableCatalogApps,
    legacySchoolServerIsolated: true,
    database: {
      configured: hasDbUrl,
      connected: false,
      mode: hasDbUrl ? 'postgresql_configured_check_required' : 'preview_local_acid',
      orm: 'Drizzle ORM + node-postgres (PostgreSQL 16)',
      rlsReady: true,
      schemaTables: 41,
      rlsPolicyCount: 38,
      message: hasDbUrl
        ? 'تم ضبط DATABASE_URL — انقر "فحص الاتصال والمزامنة" للتحقق من PostgreSQL 16 + RLS'
        : 'وضع المعاينة السريع نشط (Local ACID Store) — أضف DATABASE_URL أو شغّل docker-compose.yml لتفعيل PostgreSQL 16 + RLS حياً.',
    },
    acerHostingGuardrails: {
      ramTotalGb: 8,
      diskTotalGb: 128,
      recommendedMaxContainers: 5,
      localOllamaAllowedNow: false,
      ollamaRecommendationAr:
        'ذاكرة خادم Acer (8GB) لا تكفي لتشغيل Ollama المحلي مع PostgreSQL والتطبيقات — نعتمد Cloud AI APIs أولاً ونفعّل Ollama لاحقاً بعد ترقية الرام إلى 16–32GB.',
      ollamaRecommendationFr:
        '8 GB RAM sur le serveur Acer ne suffisent pas pour Ollama local avec PostgreSQL — utiliser Cloud AI APIs d’abord et activer Ollama après upgrade 16–32 GB.',
      ollamaRecommendationEn:
        '8GB RAM on the Acer server cannot safely host local Ollama alongside PostgreSQL — use Cloud AI APIs first and enable Ollama after upgrading RAM to 16–32GB.',
      tailscaleReady: true,
      offsiteBackupScript: 'scripts/backup-offsite.sh',
      monitoringScript: 'scripts/acer-health-monitor.sh',
      caddySubdomainPattern: '*.elgoleacloud.dz',
    },
  };
}

function buildOrgOverview(store, authCtx) {
  const org = authCtx.tenant;
  const orgId = org.id;
  const isHq = orgId === 'tnt-founder';
  const branches = (store.branches || []).filter((b) => b.organizationId === orgId);
  const members = (store.organizationMemberships || []).filter(
    (m) => m.organizationId === orgId && m.status !== 'removed'
  );
  const auditLogs = getOrgAuditLogs(store, orgId, isHq, 60);
  const lifecycle = computeSubscriptionLifecycle(org, store);
  const tenantApps = getOrgApps(store, orgId);

  return {
    organization: org,
    currentUserRole: authCtx.user.role,
    currentPermissions: ROLE_PERMISSIONS[normalizeRole(authCtx.user.role)] || [],
    roleMeta: ROLE_META,
    rolePermissions: ROLE_PERMISSIONS,
    branches,
    members,
    auditLogs,
    tenantApps,
    lifecycle,
    userOrganizations: authCtx.userOrganizations,
  };
}

function buildHydratedResponse(store, authCtx, req) {
  const tenantId = authCtx.tenant.id;
  const isHq = tenantId === 'tnt-founder';
  const settings = getTenantSettings(store, tenantId);
  const clients = filterByTenant(store.clients, tenantId);
  const plans = store.plans || [];
  const tasks = store.tasks || [];
  const roadmap = store.roadmap || [];
  const conciergeTickets = store.conciergeTickets || [];
  const activity = isHq
    ? (store.activity || []).filter((a) => !a.tenantId || a.tenantId === 'tnt-founder')
    : filterByTenant(store.activity, tenantId);
  const schoolClasses = filterByTenant(store.schoolClasses, tenantId);
  const schoolStudents = filterByTenant(store.schoolStudents, tenantId);
  const retailProducts = filterByTenant(store.retailProducts, tenantId);
  const retailSales = filterByTenant(store.retailSales, tenantId);
  const accountingEntries = filterByTenant(store.accountingEntries, tenantId);
  const accountantFilings = filterByTenant(store.accountantFilings, tenantId);
  const accountingBudgets = filterByTenant(store.accountingBudgets, tenantId);
  const fixedAssets = filterByTenant(store.fixedAssets, tenantId);
  const clinicAppointments = filterByTenant(store.clinicAppointments, tenantId);
  const customSectors = filterByTenant(store.customSectors, tenantId);
  const bizflowQuotes = filterByTenant(store.bizflowQuotes, tenantId);
  const bizflowPurchases = filterByTenant(store.bizflowPurchases, tenantId);
  const bizflowInstallments = filterByTenant(store.bizflowInstallments, tenantId);
  const bizflowPhoneRepairs = filterByTenant(store.bizflowPhoneRepairs, tenantId);
  const bizflowStockMovements = filterByTenant(store.bizflowStockMovements, tenantId);
  const bizflowCustomReports = filterByTenant(store.bizflowCustomReports, tenantId);
  const bizflowWorkflows = filterByTenant(store.bizflowWorkflows, tenantId);
  const prevNtfCount = (store.bizflowNotifications || []).length;
  syncTenantOperationalNotifications(store, tenantId);
  if ((store.bizflowNotifications || []).length !== prevNtfCount) {
    writeStore(store);
  }
  const bizflowNotifications = filterByTenant(store.bizflowNotifications, tenantId).slice(0, 50);
  const aiSandboxProposals = filterByTenant(store.aiSandboxProposals, tenantId);
  ensurePhase6Store(store);
  const bizflowParkedSales = filterByTenant(store.bizflowParkedSales, tenantId);
  const bizflowCashSessions = filterByTenant(store.bizflowCashSessions, tenantId);
  const bizflowReturns = filterByTenant(store.bizflowReturns, tenantId);
  const bizflowApprovals = filterByTenant(store.bizflowApprovals, tenantId);
  const bizflowFlexyOperators = getFlexyOperatorsForTenant(store, tenantId);
  const bizflowFlexyLedger = filterByTenant(store.bizflowFlexyLedger, tenantId).slice(0, 80);
  const bizflowProRecords = filterByTenant(store.bizflowProRecords, tenantId).slice(0, 120);
  ensureClinicProStore(store);
  ensureDeliveryStore(store);
  ensureMarketProStore(store);
  ensureSchoolAndAiStore(store);
  const clinicPublicBookings = filterByTenant(store.clinicPublicBookings, tenantId).slice(0, 80);
  const clinicDentalRecords = filterByTenant(store.clinicDentalRecords, tenantId).slice(0, 150);
  const clinicDentalLabOrders = filterByTenant(store.clinicDentalLabOrders, tenantId).slice(0, 80);
  const clinicPrescriptions = filterByTenant(store.clinicPrescriptions, tenantId).slice(0, 80);
  const clinicRemindersLog = filterByTenant(store.clinicRemindersLog, tenantId).slice(0, 80);
  const deliveryDrivers = filterByTenant(store.deliveryDrivers, tenantId);
  const deliveryOrders = filterByTenant(store.deliveryOrders, tenantId).slice(0, 100);
  const deliveryPromos = filterByTenant(store.deliveryPromos, tenantId);
  const marketBatches = filterByTenant(store.marketBatches, tenantId).map((b) => ({ ...b, ...computeDlcStatus(b.expiryDate) }));
  const marketPromotions = filterByTenant(store.marketPromotions, tenantId);
  const marketSuppliers = filterByTenant(store.marketSuppliers, tenantId);
  const schoolImportBatches = filterByTenant(store.schoolImportBatches, tenantId).slice(0, 40);
  const schoolTuitionFees = filterByTenant(store.schoolTuitionFees, tenantId).slice(0, 80);
  const aiSupplierInvoices = filterByTenant(store.aiSupplierInvoices, tenantId).slice(0, 60);
  const supplierProductAliases = filterByTenant(store.supplierProductAliases, tenantId).slice(0, 100);
  ensureLaunchStore(store);
  const launchPilots = getPilotsForView(store, tenantId, authCtx.user?.role, Boolean(authCtx.token));
  const commerceAnalytics = computeCommerceAnalytics(store, tenantId);
  const paymentTransactions = isHq
    ? store.paymentTransactions || []
    : filterByTenant(store.paymentTransactions, tenantId);
  const branches = (store.branches || []).filter((b) => b.organizationId === tenantId);
  const members = (store.organizationMemberships || []).filter(
    (m) => m.organizationId === tenantId && m.status !== 'removed'
  );
  const auditLogs = getOrgAuditLogs(store, tenantId, isHq, 60);
  const subscriptionLifecycle = computeSubscriptionLifecycle(authCtx.tenant, store);

  const demoAccounts = (store.users || []).slice(0, 8).map((u) => ({
    email: u.email,
    role: u.role,
    tenantId: u.tenantId,
    fullName: u.fullName,
    tenant: (store.tenants || []).find((t) => t.id === u.tenantId) || null,
  }));

  return {
    auth: {
      user: authCtx.user,
      tenant: authCtx.tenant,
      isAuthenticated: Boolean(authCtx.token),
      userOrganizations: authCtx.userOrganizations || [],
      permissions: ROLE_PERMISSIONS[normalizeRole(authCtx.user?.role)] || [],
      roleMeta: ROLE_META,
      rolePermissions: ROLE_PERMISSIONS,
      subscriptionLifecycle,
    },
    tenants: store.tenants || [],
    demoAccounts,
    billingConfig: getGatewayConfig(getBaseUrl(req)),
    settings,
    branches,
    members,
    auditLogs,
    appsCatalog: store.appsCatalog || [],
    tenantApps: getOrgApps(store, tenantId),
    platformOverview: buildSyncPlatformOverview(store),
    database: buildSyncPlatformOverview(store).database,
    clients,
    plans,
    tasks,
    roadmap,
    conciergeTickets,
    activity,
    monthlyHistory: store.monthlyHistory || [],
    schoolClasses,
    schoolStudents,
    retailProducts,
    retailSales,
    accountingEntries,
    accountantFilings,
    accountingBudgets,
    fixedAssets,
    clinicAppointments,
    customSectors,
    bizflowQuotes,
    bizflowPurchases,
    bizflowInstallments,
    bizflowPhoneRepairs,
    bizflowStockMovements,
    bizflowCustomReports,
    bizflowWorkflows,
    bizflowNotifications,
    aiSandboxProposals,
    bizflowParkedSales,
    bizflowCashSessions,
    bizflowReturns,
    bizflowApprovals,
    bizflowFlexyOperators,
    bizflowFlexyLedger,
    bizflowProRecords,
    clinicPublicBookings,
    clinicDentalRecords,
    clinicDentalLabOrders,
    clinicPrescriptions,
    clinicRemindersLog,
    deliveryDrivers,
    deliveryOrders,
    deliveryPromos,
    marketBatches,
    marketPromotions,
    marketSuppliers,
    schoolImportBatches,
    schoolTuitionFees,
    aiSupplierInvoices,
    supplierProductAliases,
    launchPilots,
    commerceAnalytics,
    paymentTransactions,
    metrics: computeSummaryMetrics(store, tenantId),
  };
}

function provisionNewOrganization(store, { orgNameAr, orgNameFr, orgNameEn, industry, paymentProvider, user, planCode, shopVertical, shopVerticalCustomName }) {
  const tenantId = `tnt-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;
  const slug = `org-${Math.floor(1000 + Math.random() * 8999)}`;
  const nowIso = new Date().toISOString();
  const trialEndsAt = new Date(Date.now() + 14 * 86400000).toISOString();

  const resolvedIndustry = ['schools', 'retail', 'accounting', 'clinics', 'business', 'all-in-one'].includes(industry)
    ? industry
    : 'business';
  const resolvedShopVertical = VALID_SHOP_VERTICALS.includes(shopVertical)
    ? shopVertical
    : resolvedIndustry === 'retail'
      ? 'grocery'
      : resolvedIndustry === 'all-in-one'
        ? 'all_commerce'
        : 'custom_shop';

  const resolvedPlan =
    planCode ||
    (resolvedIndustry === 'schools'
      ? 'VIP_SCHOOLS'
      : resolvedIndustry === 'retail'
        ? 'VIP_RETAIL'
        : resolvedIndustry === 'accounting'
          ? 'VIP_ACCOUNTING'
          : 'BUSINESS');

  const newTenant = {
    id: tenantId,
    slug,
    orgNameAr,
    orgNameFr: String(orgNameFr || orgNameEn || orgNameAr).trim(),
    orgNameEn: String(orgNameEn || orgNameAr).trim(),
    industry: resolvedIndustry,
    planCode: planCode || resolvedPlan,
    subscriptionStatus: 'trial',
    trialEndsAt,
    paymentProvider: paymentProvider === 'stripe' ? 'stripe' : 'chargily',
    customDomain: `${slug}.elgoleacloud.dz`,
    countryCode: 'DZ',
    timezone: 'Africa/Algiers',
    taxLabel: 'TVA',
    isolationTier: 'shared_rls',
    shopVertical: resolvedShopVertical,
    shopVerticalCustomName: String(shopVerticalCustomName || '').trim(),
    nif: '',
    rc: '',
    nis: '',
    ai: '',
    tvaRate: 19,
    defaultCurrency: 'DZD',
    defaultLocale: 'ar',
    phone: '',
    address: 'الجزائر',
    createdAt: nowIso.slice(0, 10),
  };

  const mainBranch = {
    id: `br-${Date.now()}`,
    organizationId: tenantId,
    code: 'HQ-01',
    nameAr: 'الفرع الرئيسي — المقر العام',
    nameFr: 'Siège Principal',
    nameEn: 'Main Headquarters Branch',
    city: 'الجزائر',
    address: 'المقر الرئيسي',
    phone: '',
    isMain: true,
    status: 'active',
    createdAt: nowIso.slice(0, 10),
  };

  const ownerMembership = {
    id: `mem-${Date.now()}`,
    organizationId: tenantId,
    userId: user.id,
    fullName: user.fullName,
    email: user.email,
    role: 'owner',
    branchId: mainBranch.id,
    status: 'active',
    joinedAt: nowIso.slice(0, 10),
  };

  store.tenants.unshift(newTenant);
  store.branches = store.branches || [];
  store.branches.push(mainBranch);
  store.organizationMemberships = store.organizationMemberships || [];
  store.organizationMemberships.push(ownerMembership);

  // Automated EL GOLEA CLOUD Trial Provisioning: grant BizFlow + vertical app for chosen industry
  store.tenantAppSubscriptions = store.tenantAppSubscriptions || [];
  const defaultAppIds = ['app-bizflow'];
  if (resolvedIndustry === 'schools') defaultAppIds.push('app-school-saas');
  if (resolvedIndustry === 'retail') defaultAppIds.push('app-pos-saas');
  if (resolvedIndustry === 'clinics') defaultAppIds.push('app-booking-saas');
  for (const appId of defaultAppIds) {
    const appDef = (store.appsCatalog || []).find((a) => a.id === appId);
    store.tenantAppSubscriptions.push({
      id: `tapp-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
      organizationId: tenantId,
      appId,
      status: 'trial',
      version: appDef?.version || '1.0.0',
      isolationTier: 'shared_rls',
      enabledModules: (appDef?.supportedModules || []).filter((m) => m.defaultOn).map((m) => m.id),
      customFields: [],
      provisionedAt: nowIso.slice(0, 10),
      trialEndsAt,
    });
  }

  store.tenantSettings = store.tenantSettings || {};
  store.tenantSettings[tenantId] = {
    ...getTenantSettings(store, 'tnt-founder'),
    brandNameAr: orgNameAr,
    brandNameFr: newTenant.orgNameFr,
    brandNameEn: newTenant.orgNameEn,
    founderName: user.fullName,
    founderNameFr: user.fullNameFr || user.fullName,
    founderNameEn: user.fullNameEn || user.fullName,
    founderEmail: user.email,
    theme:
      resolvedIndustry === 'schools' || resolvedIndustry === 'clinics'
        ? 'emerald'
        : resolvedIndustry === 'accounting'
          ? 'sapphire'
          : 'gold',
    language: 'ar',
    currency: 'DZD',
  };

  if (resolvedIndustry === 'schools') {
    store.schoolClasses.push({
      id: `cls-${Date.now()}`,
      tenantId,
      nameAr: 'القسم الأول — VIP',
      nameEn: 'First Class — VIP',
      teacherAr: user.fullName,
      teacherEn: user.fullName,
      room: 'VIP-01',
      monthlyFeeUsd: 50,
    });
  } else if (resolvedIndustry === 'retail' || (shopVertical && VALID_SHOP_VERTICALS.includes(shopVertical))) {
    const verticalToSeed = resolvedShopVertical === 'all_commerce' ? 'grocery' : resolvedShopVertical;
    const starters = createStarterProductsForVertical(
      verticalToSeed,
      tenantId,
      shopVerticalCustomName || SHOP_VERTICAL_META[verticalToSeed]?.labelAr || ''
    );
    store.retailProducts.unshift(...starters);
  } else if (resolvedIndustry === 'accounting') {
    store.accountingBudgets.push({
      id: `bdg-${Date.now()}`,
      tenantId,
      categoryAr: 'مصاريف التأسيس والتشغيل',
      categoryEn: 'Setup & Operations',
      plannedUsd: 600,
      actualUsd: 150,
      period: '2026-Q4',
    });
  }

  pushActivity(
    store,
    tenantId,
    'vip',
    `تم تأسيس مؤسسة SaaS جديدة "${orgNameAr}" بفترة تجريبية 14 يوماً وعزل بيانات تام ✓`,
    `New SaaS organization "${newTenant.orgNameEn}" created with 14-day free trial ✓`
  );

  return { newTenant, mainBranch, ownerMembership };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'bizflow-vip-saas',
    phase: 'Phase 6 — Waves 6A+6B+6C+6D+6E + Bookstore & Supermarket Pro (41 Tables, 38 RLS Policies) + Phase 7 Field Launch Center',
    time: new Date().toISOString(),
  });
});

// PostgreSQL / Supabase SQL schema viewer endpoint
app.get('/api/cloud/schema-sql', (req, res) => {
  // Wave 8U: the full DDL map is reconnaissance material — founder session only.
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Schema viewer requires a signed-in founder session (401)' });
  if (authCtx.tenant.id !== 'tnt-founder') return res.status(403).json({ error: 'Schema viewer is restricted to the founder HQ tenant (403)' });
  try {
    const sql = fs.readFileSync(path.join(ROOT_DIR, 'database/schema.sql'), 'utf-8');
    res.json({ ok: true, sql });
  } catch {
    res.status(500).json({ error: 'Failed to load schema.sql' });
  }
});

// Full hydrated tenant-scoped state
app.get('/api/state', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  res.json(buildHydratedResponse(store, authCtx, req));
});

// Reset demo data
app.post('/api/reset', (req, res) => {
  // Wave 8T: reset wipes the whole store — production requires a founder
  // session AND ALLOW_RESET=true. Development keeps the unauthenticated
  // convenience for local testing (audited either way).
  let caller = null;
  if (IS_PROD) {
    const preStore = readStore();
    const authCtx = extractAuthContext(req, preStore);
    if (!authCtx.token) {
      return res.status(401).json({ error: 'Reset requires a founder session in production (401)' });
    }
    if (authCtx.user?.role !== 'founder') {
      return res.status(403).json({ error: 'Reset is restricted to the founder account in production (403)' });
    }
    if (process.env.ALLOW_RESET !== 'true') {
      return res.status(403).json({ error: 'Reset is disabled in production (set ALLOW_RESET=true to enable)' });
    }
    caller = authCtx.user;
  }
  const store = resetStore();
  recordAudit(store, {
    organizationId: 'tnt-founder',
    user: caller || { id: 'anonymous-dev', email: 'anonymous@dev', role: 'founder' },
    action: 'security.store_reset',
    entity: 'store',
    summaryAr: caller ? `إعادة تعيين المتجر بواسطة المؤسس ${caller.email}` : 'إعادة تعيين المتجر (وضع التطوير — اتصال مجهول)',
    summaryFr: 'Réinitialisation du store',
    summaryEn: 'Store reset',
    details: { production: IS_PROD },
    ip: getClientIp(req),
  });
  writeStore(store);
  const authCtx = extractAuthContext(req, store);
  res.json(buildHydratedResponse(store, authCtx, req));
});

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

// ========================
// EL GOLEA CLOUD CENTRAL CONTROL PLANE & MULTI-APP MARKETPLACE API
// ========================

app.get('/api/platform/overview', async (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const overview = buildSyncPlatformOverview(store);
  const dbStatus = await getDatabaseStatus();
  overview.database = {
    configured: dbStatus.configured,
    connected: dbStatus.connected,
    mode: dbStatus.mode,
    orm: dbStatus.orm,
    version: dbStatus.version,
    rlsReady: dbStatus.rlsReady,
    schemaTables: dbStatus.schemaTables,
    lastCheckedAt: dbStatus.lastCheckedAt,
    lastSync: dbStatus.lastSync,
    message: dbStatus.message,
  };
  res.json({ ok: true, platformOverview: overview });
});

app.get('/api/platform/db-status', async (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const status = await getDatabaseStatus();
  res.json({ ok: true, database: status });
});

app.post('/api/platform/db-sync', async (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage' });
  if (!authCtx) return;
  const summary = await syncStoreToPostgres(store);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'platform.db_sync_checked',
    entity: 'database',
    entityId: summary.mode,
    summaryAr: `فحص جاهزية ومزامنة قاعدة البيانات (${summary.mode}) — Drizzle ORM & RLS`,
    summaryFr: `Vérification & synchronisation base de données (${summary.mode}) — Drizzle ORM & RLS`,
    summaryEn: `Checked & synced PostgreSQL/Drizzle database layer (${summary.mode})`,
    details: summary,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({
    ok: true,
    sync: summary,
    platformOverview: {
      ...buildSyncPlatformOverview(store),
      database: {
        configured: summary.synced,
        connected: summary.synced,
        mode: summary.mode,
        orm: 'Drizzle ORM + node-postgres (PostgreSQL 16)',
        rlsReady: true,
        schemaTables: 41,
        rlsPolicyCount: 38,
        lastCheckedAt: summary.executedAt,
        lastSync: summary,
        message: summary.note || summary.reason,
      },
    },
  });
});

app.get('/api/marketplace/apps', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const orgId = authCtx.tenant.id;
  const catalog = store.appsCatalog || [];
  const orgSubs = getOrgApps(store, orgId);
  const apps = catalog.map((app) => {
    const entitlement = orgSubs.find((s) => s.appId === app.id) || null;
    let trialDaysLeft = 0;
    if (entitlement?.status === 'trial' && entitlement.trialEndsAt) {
      trialDaysLeft = Math.max(0, Math.ceil((new Date(entitlement.trialEndsAt).getTime() - Date.now()) / 86400000));
    }
    return {
      ...app,
      isEnabled: Boolean(entitlement),
      entitlement,
      trialDaysLeft,
    };
  });
  res.json({ ok: true, apps, organizationId: orgId });
});

/**
 * 1-Click Automated Trial Provisioning on EL GOLEA CLOUD Marketplace.
 * Provisions an isolated app trial for the current organization OR creates a brand-new
 * dedicated isolated organization for that application.
 */
app.post('/api/marketplace/provision', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;

  const appId = String(req.body.appId || '').trim();
  const appDef = (store.appsCatalog || []).find((a) => a.id === appId || a.slug === appId);
  if (!appDef) return res.status(404).json({ error: 'التطبيق غير موجود في متجر EL GOLEA CLOUD' });
  if (appDef.status === 'coming_soon') {
    return res.status(400).json({ error: 'هذا التطبيق قيد التطوير وسيتوفر قريباً في المتجر' });
  }

  const createDedicatedOrg = Boolean(req.body.createDedicatedOrg);
  const trialEndsAt = new Date(Date.now() + (appDef.trialDays || 14) * 86400000).toISOString();

  if (createDedicatedOrg) {
    const industryMap = {
      'app-bizflow': 'business',
      'app-school-saas': 'schools',
      'app-pos-saas': 'retail',
      'app-booking-saas': 'clinics',
      'app-ai-builder': 'business',
    };
    const defaultNameAr = req.body.orgNameAr?.trim() || `${appDef.nameAr.split('—')[0].trim()} — ${authCtx.tenant.orgNameAr}`;
    const { newTenant } = provisionNewOrganization(store, {
      orgNameAr: defaultNameAr,
      orgNameFr: req.body.orgNameFr || `${appDef.nameFr.split('—')[0].trim()} — ${authCtx.user.fullName}`,
      orgNameEn: req.body.orgNameEn || `${appDef.nameEn.split('—')[0].trim()} — ${authCtx.user.fullNameEn}`,
      industry: req.body.industry || industryMap[appDef.id] || 'business',
      paymentProvider: authCtx.tenant.paymentProvider || 'chargily',
      shopVertical: req.body.shopVertical,
      shopVerticalCustomName: req.body.shopVerticalCustomName,
      user: authCtx.user,
      planCode: `ELGOLEA_${appDef.slug.toUpperCase()}`,
    });
    // Ensure the requested app is explicitly set in trial
    const existingSub = (store.tenantAppSubscriptions || []).find(
      (s) => s.organizationId === newTenant.id && s.appId === appDef.id
    );
    if (existingSub) {
      existingSub.status = 'trial';
      existingSub.trialEndsAt = trialEndsAt;
    }

    recordAudit(store, {
      organizationId: newTenant.id,
      user: authCtx.user,
      action: 'app.provisioned_dedicated_workspace',
      entity: 'application',
      entityId: appDef.id,
      summaryAr: `إنشاء مساحة معزولة جديدة وتفعيل تجربة ${appDef.trialDays} يوماً لتطبيق "${appDef.nameAr}"`,
      summaryFr: `Création d’un espace isolé et essai ${appDef.trialDays}j pour "${appDef.nameFr}"`,
      summaryEn: `Provisioned new isolated workspace & ${appDef.trialDays}-day trial for "${appDef.nameEn}"`,
      details: { appId: appDef.id, organizationId: newTenant.id },
      ip: getClientIp(req),
    });
    writeStore(store);

    const token = authCtx.user.isDemoSession
      ? null
      : createSignedToken({ userId: authCtx.user.id, tenantId: newTenant.id, role: 'owner' });
    const nextAuth = extractAuthContext(
      token
        ? { headers: { authorization: `Bearer ${token}`, 'x-organization-id': newTenant.id } }
        : { headers: { 'x-organization-id': newTenant.id } },
      store
    );

    return res.status(201).json({
      ok: true,
      provisionedForNewOrg: true,
      tenant: newTenant,
      token,
      appId: appDef.id,
      state: buildHydratedResponse(store, nextAuth, req),
    });
  }

  // Provision app inside current organization
  const orgId = authCtx.tenant.id;
  store.tenantAppSubscriptions = store.tenantAppSubscriptions || [];
  const existing = store.tenantAppSubscriptions.find((s) => s.organizationId === orgId && s.appId === appDef.id);
  if (existing && existing.status !== 'cancelled') {
    return res.status(409).json({ error: `تطبيق "${appDef.nameAr}" مفعّل بالفعل لمؤسستك ✓` });
  }

  const newSub = {
    id: `tapp-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    organizationId: orgId,
    appId: appDef.id,
    status: 'trial',
    version: appDef.version || '1.0.0',
    isolationTier: authCtx.tenant.isolationTier || 'shared_rls',
    enabledModules: (appDef.supportedModules || []).filter((m) => m.defaultOn).map((m) => m.id),
    customFields: [],
    provisionedAt: new Date().toISOString().slice(0, 10),
    trialEndsAt,
  };
  store.tenantAppSubscriptions.push(newSub);

  recordAudit(store, {
    organizationId: orgId,
    user: authCtx.user,
    action: 'app.provisioned',
    entity: 'application',
    entityId: appDef.id,
    summaryAr: `تفعيل تجربة معزولة (${appDef.trialDays} يوماً) لتطبيق "${appDef.nameAr}" على EL GOLEA CLOUD`,
    summaryFr: `Activation d’un essai isolé (${appDef.trialDays}j) pour "${appDef.nameFr}" sur EL GOLEA CLOUD`,
    summaryEn: `Provisioned isolated ${appDef.trialDays}-day trial for "${appDef.nameEn}" on EL GOLEA CLOUD`,
    details: { appId: appDef.id, version: appDef.version, trialEndsAt },
    ip: getClientIp(req),
  });
  writeStore(store);

  res.status(201).json({
    ok: true,
    provisionedForNewOrg: false,
    subscription: newSub,
    appId: appDef.id,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

app.delete('/api/marketplace/subscriptions/:appId', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const appId = String(req.params.appId || '').trim();
  if (appId === 'app-bizflow') {
    return res.status(400).json({ error: 'لا يمكن إلغاء تفعيل BizFlow الأساسي للمؤسسة أثناء نشاطها.' });
  }
  const orgId = authCtx.tenant.id;
  const sub = (store.tenantAppSubscriptions || []).find(
    (s) => s.organizationId === orgId && s.appId === appId && s.status !== 'cancelled'
  );
  if (!sub) return res.status(404).json({ error: 'التطبيق غير مفعّل أصلاً في هذه المؤسسة' });

  sub.status = 'cancelled';
  recordAudit(store, {
    organizationId: orgId,
    user: authCtx.user,
    action: 'app.deactivated',
    entity: 'application',
    entityId: appId,
    summaryAr: `إيقاف تفعيل التطبيق (${appId}) مع الاحتفاظ الكامل ببيانات المؤسسة`,
    summaryFr: `Désactivation de l’application (${appId}) — données conservées`,
    summaryEn: `Deactivated application (${appId}) — all organization data preserved`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, state: buildHydratedResponse(store, authCtx, req) });
});

/**
 * No-Code Customization Engine (AI Builder — Track 1)
 * Strictly tenant-scoped: toggle modules, manage Custom Fields, choose isolationTier.
 */
app.put('/api/marketplace/apps/:appId/config', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;

  const appId = String(req.params.appId || '').trim();
  const orgId = authCtx.tenant.id;
  const sub = (store.tenantAppSubscriptions || []).find(
    (s) => s.organizationId === orgId && s.appId === appId && s.status !== 'cancelled'
  );
  if (!sub) {
    return res.status(404).json({ error: 'يجب تفعيل التطبيق أولاً قبل تخصيصه بدون برمجة' });
  }

  if (Array.isArray(req.body.enabledModules)) {
    sub.enabledModules = req.body.enabledModules.map((m) => String(m).trim()).filter(Boolean);
  }
  if (Array.isArray(req.body.customFields)) {
    sub.customFields = req.body.customFields
      .slice(0, 25)
      .map((cf) => ({
        key: String(cf.key || `cf_${Date.now()}`).trim().replace(/[^a-zA-Z0-9_]/g, '_'),
        labelAr: String(cf.labelAr || '').trim(),
        labelFr: String(cf.labelFr || cf.labelEn || cf.labelAr || '').trim(),
        labelEn: String(cf.labelEn || cf.labelAr || '').trim(),
        type: ['text', 'number', 'date'].includes(cf.type) ? cf.type : 'text',
        required: Boolean(cf.required),
      }))
      .filter((cf) => cf.labelAr);
  }
  if (req.body.isolationTier && ['shared_rls', 'dedicated_db'].includes(req.body.isolationTier)) {
    sub.isolationTier = req.body.isolationTier;
  }

  recordAudit(store, {
    organizationId: orgId,
    user: authCtx.user,
    action: 'app.customized_nocode',
    entity: 'application',
    entityId: appId,
    summaryAr: `تخصيص بدون برمجة (AI Builder Track 1) للتطبيق (${appId}): ${sub.enabledModules.length} وحدات و ${sub.customFields.length} حقول مخصصة`,
    summaryFr: `Personnalisation No-Code (AI Builder Volet 1) pour (${appId}) : ${sub.enabledModules.length} modules, ${sub.customFields.length} champs`,
    summaryEn: `No-Code customization (AI Builder Track 1) for (${appId}): ${sub.enabledModules.length} modules, ${sub.customFields.length} custom fields`,
    details: { enabledModules: sub.enabledModules, customFieldsCount: sub.customFields.length, isolationTier: sub.isolationTier },
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    subscription: sub,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

/**
 * ============================================================================
 * PHASE 4 — AI BUILDER TRACK 1 ADVANCED (التخصيص الذكي)
 * - No-Code AI Blueprint Assistant (Acer 8GB-safe deterministic NLU, Track 2 governed)
 * - Custom Reports Builder & Live Tenant-Isolated Execution
 * - Automated No-Code Workflows Engine
 * - 1-Click 14-Vertical Smart Template Bundles
 * ============================================================================
 */

// 1) AI No-Code Blueprint Assistant (reviewable only — never mutates prod DB directly)
app.post('/api/ai-builder/generate-blueprint', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const prompt = String(req.body?.prompt || '').trim();
  if (!prompt) {
    return res.status(400).json({ error: 'يرجى كتابة وصف النشاط أو التخصيص المطلوب / Please enter a prompt' });
  }
  const blueprint = generateNoCodeBlueprint(prompt, authCtx.tenant);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_builder.blueprint_generated',
    entity: 'ai_blueprint',
    entityId: blueprint.id,
    summaryAr: `توليد مخطط تخصيص ذكي بدون كود (${blueprint.recommendedVertical}) — المسار 1 محكوم وقابل للمراجعة`,
    summaryFr: `Génération d’un blueprint No-Code (${blueprint.recommendedVertical}) — Volet 1 gouverné`,
    summaryEn: `Generated governed No-Code AI blueprint (${blueprint.recommendedVertical}) — Track 1 reviewable`,
    details: { detectedLanguage: blueprint.detectedLanguage, recommendedVertical: blueprint.recommendedVertical },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, blueprint });
});

// 2) 1-Click Vertical Template & Blueprint Bundle Apply (strictly RBAC org.manage + audit)
app.post('/api/ai-builder/apply-template', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const orgId = authCtx.tenant.id;
  const verticalId = String(req.body?.verticalId || req.body?.recommendedVertical || 'custom_shop').trim();
  if (!VALID_SHOP_VERTICALS.includes(verticalId)) {
    return res.status(400).json({ error: `قالب القطاع غير صالح (${verticalId})` });
  }
  const bundle = getVerticalBundleSpec(verticalId);
  const settings = getTenantSettings(store, orgId);
  const targetAppId = String(req.body?.targetAppId || bundle.appId || 'app-pos-saas').trim();
  const appliedItems = {
    verticalId,
    customFieldsAdded: 0,
    starterProductsAdded: 0,
    reportCreatedId: null,
    workflowCreatedId: null,
  };

  // Update tenant commerce vertical on BOTH tenant record & settings
  const tenantRecord = (store.tenants || []).find((t) => t.id === orgId);
  if (tenantRecord) {
    tenantRecord.shopVertical = verticalId;
  }
  settings.shopVertical = verticalId;
  settings.verticalEnabledModules = Array.isArray(req.body?.recommendedModules)
    ? req.body.recommendedModules.map((m) => String(m).trim()).filter(Boolean)
    : [...bundle.modules];
  saveTenantSettings(store, orgId, settings);

  // Apply custom fields & modules onto target app subscription (auto-activate trial if POS/Builder requested & missing)
  let targetSub = (store.tenantAppSubscriptions || []).find(
    (s) => s.organizationId === orgId && s.appId === targetAppId && s.status !== 'cancelled'
  );
  if (!targetSub && ['app-pos-saas', 'app-ai-builder', 'app-booking-saas'].includes(targetAppId)) {
    const appDef = (store.appsCatalog || []).find((a) => a.id === targetAppId);
    if (appDef) {
      targetSub = {
        id: `tapp-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
        organizationId: orgId,
        appId: targetAppId,
        status: 'trial',
        version: appDef.version || '1.0.0',
        isolationTier: authCtx.tenant.isolationTier || 'shared_rls',
        enabledModules: settings.verticalEnabledModules,
        customFields: [],
        provisionedAt: new Date().toISOString().slice(0, 10),
        trialEndsAt: new Date(Date.now() + 14 * 86400000).toISOString(),
      };
      store.tenantAppSubscriptions.push(targetSub);
    }
  }
  if (targetSub) {
    const incomingFields = Array.isArray(req.body?.customFields)
      ? req.body.customFields
      : bundle.customFields;
    const existingKeys = new Set((targetSub.customFields || []).map((f) => f.key));
    for (const cf of incomingFields.slice(0, 20)) {
      const key = String(cf.key || `cf_${Date.now()}`).trim().replace(/[^a-zA-Z0-9_]/g, '_');
      if (!existingKeys.has(key) && cf.labelAr) {
        targetSub.customFields.push({
          key,
          labelAr: String(cf.labelAr).trim(),
          labelFr: String(cf.labelFr || cf.labelEn || cf.labelAr).trim(),
          labelEn: String(cf.labelEn || cf.labelAr).trim(),
          type: ['text', 'number', 'date'].includes(cf.type) ? cf.type : 'text',
          required: Boolean(cf.required),
        });
        existingKeys.add(key);
        appliedItems.customFieldsAdded += 1;
      }
    }
    const mods = new Set([...(targetSub.enabledModules || []), ...settings.verticalEnabledModules]);
    targetSub.enabledModules = Array.from(mods);
  }

  // Seed starter products for the vertical if requested or tenant has none
  const existingProds = (store.retailProducts || []).filter((p) => p.tenantId === orgId);
  if (req.body?.seedStarterProducts === true || existingProds.length === 0) {
    const starter = createStarterProductsForVertical(verticalId, orgId, SHOP_VERTICAL_META[verticalId]?.labelAr || '');
    const existingSkus = new Set(existingProds.map((p) => p.sku));
    const mainBranch = (store.branches || []).find((b) => b.organizationId === orgId && b.isMain) || (store.branches || []).find((b) => b.organizationId === orgId);
    for (const sp of starter) {
      if (!existingSkus.has(sp.sku)) {
        if (mainBranch) sp.branchStocks = { [mainBranch.id]: sp.stock };
        store.retailProducts.push(sp);
        appliedItems.starterProductsAdded += 1;
      }
    }
  }

  // Create starter custom report if requested
  if (req.body?.createStarterReport !== false && bundle.report) {
    store.bizflowCustomReports = store.bizflowCustomReports || [];
    const repSpec = req.body?.recommendedReport || bundle.report;
    const newReport = {
      id: `rpt-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
      tenantId: orgId,
      reportCode: `RPT-${Math.floor(200 + Math.random() * 799)}`,
      titleAr: String(repSpec.titleAr || bundle.report.titleAr).trim(),
      titleEn: String(repSpec.titleEn || bundle.report.titleEn).trim(),
      dataset: VALID_REPORT_DATASETS.includes(repSpec.dataset) ? repSpec.dataset : bundle.report.dataset,
      groupBy: VALID_REPORT_GROUPS.includes(repSpec.groupBy) ? repSpec.groupBy : bundle.report.groupBy,
      metric: VALID_REPORT_METRICS.includes(repSpec.metric) ? repSpec.metric : bundle.report.metric,
      dateRange: 'all',
      currency: settings.currency || 'DZD',
      createdAt: new Date().toISOString(),
    };
    store.bizflowCustomReports.unshift(newReport);
    appliedItems.reportCreatedId = newReport.id;
  }

  // Create starter automated workflow if requested
  if (req.body?.createStarterWorkflow !== false && bundle.workflow) {
    store.bizflowWorkflows = store.bizflowWorkflows || [];
    const wfSpec = req.body?.recommendedWorkflow || bundle.workflow;
    const newWf = {
      id: `wf-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
      tenantId: orgId,
      workflowCode: `WF-${Math.floor(200 + Math.random() * 799)}`,
      nameAr: String(wfSpec.nameAr || bundle.workflow.nameAr).trim(),
      nameEn: String(wfSpec.nameEn || bundle.workflow.nameEn).trim(),
      triggerEvent: VALID_WORKFLOW_TRIGGERS.includes(wfSpec.triggerEvent) ? wfSpec.triggerEvent : bundle.workflow.triggerEvent,
      actionType: VALID_WORKFLOW_ACTIONS.includes(wfSpec.actionType) ? wfSpec.actionType : bundle.workflow.actionType,
      thresholdValue: Number(wfSpec.thresholdValue ?? bundle.workflow.thresholdValue ?? 5),
      enabled: true,
      runCount: 0,
      executionLog: [],
      createdAt: new Date().toISOString(),
    };
    store.bizflowWorkflows.unshift(newWf);
    appliedItems.workflowCreatedId = newWf.id;
  }

  recordAudit(store, {
    organizationId: orgId,
    user: authCtx.user,
    action: 'ai_builder.template_applied',
    entity: 'vertical_template',
    entityId: verticalId,
    summaryAr: `تطبيق قالب القطاع الذكي (${verticalId}) عبر AI Builder: +${appliedItems.customFieldsAdded} حقول، +${appliedItems.starterProductsAdded} أصناف، تقرير وسير عمل آلي جاهزان`,
    summaryFr: `Application du modèle sectoriel (${verticalId}) via AI Builder : +${appliedItems.customFieldsAdded} champs, +${appliedItems.starterProductsAdded} articles, rapport & workflow prêts`,
    summaryEn: `Applied vertical template bundle (${verticalId}) via AI Builder: +${appliedItems.customFieldsAdded} custom fields, +${appliedItems.starterProductsAdded} starter products, custom report & auto workflow ready`,
    details: appliedItems,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(200).json({
    ok: true,
    applied: appliedItems,
    verticalMeta: SHOP_VERTICAL_META[verticalId] || null,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

// 3) Custom Reports Builder — List
app.get('/api/ai-builder/reports', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const reports = filterByTenant(store.bizflowCustomReports, authCtx.tenant.id);
  res.json({
    ok: true,
    reports,
    schema: {
      datasets: VALID_REPORT_DATASETS,
      groupByOptions: VALID_REPORT_GROUPS,
      metricOptions: VALID_REPORT_METRICS,
    },
  });
});

// 4) Custom Reports Builder — Create
app.post('/api/ai-builder/reports', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export', requireWriteActive: true });
  if (!authCtx) return;
  if (authCtx.user.role === 'viewer') {
    return res.status(403).json({ error: 'دور المشاهد (Viewer) للقراءة والتصدير فقط ولا يمكنه إنشاء تقارير جديدة (403 Forbidden)' });
  }
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const titleAr = String(req.body?.titleAr || '').trim();
  const titleEn = String(req.body?.titleEn || titleAr).trim();
  const dataset = String(req.body?.dataset || '').trim();
  const groupBy = String(req.body?.groupBy || 'none').trim();
  const metric = String(req.body?.metric || 'sum_total').trim();
  const dateRange = ['all', '30d', '90d'].includes(req.body?.dateRange) ? req.body.dateRange : 'all';

  if (!titleAr) return res.status(400).json({ error: 'يرجى إدخال عنوان التقرير المخصص' });
  if (!VALID_REPORT_DATASETS.includes(dataset)) return res.status(400).json({ error: `مصدر بيانات غير صالح (${dataset})` });
  if (!VALID_REPORT_GROUPS.includes(groupBy)) return res.status(400).json({ error: `تجميع غير صالح (${groupBy})` });
  if (!VALID_REPORT_METRICS.includes(metric)) return res.status(400).json({ error: `مؤشر قياس غير صالح (${metric})` });

  const settings = getTenantSettings(store, authCtx.tenant.id);
  const newReport = {
    id: `rpt-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    tenantId: authCtx.tenant.id,
    reportCode: `RPT-${Math.floor(100 + Math.random() * 899)}`,
    titleAr,
    titleEn,
    dataset,
    groupBy,
    metric,
    dateRange,
    currency: settings.currency || authCtx.tenant.defaultCurrency || 'DZD',
    createdAt: new Date().toISOString(),
  };
  store.bizflowCustomReports = store.bizflowCustomReports || [];
  store.bizflowCustomReports.unshift(newReport);

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_builder.report_created',
    entity: 'custom_report',
    entityId: newReport.id,
    summaryAr: `إنشاء تقرير مخصص بدون كود (${newReport.reportCode}): ${titleAr}`,
    summaryFr: `Création d’un rapport personnalisé No-Code (${newReport.reportCode}) : ${titleAr}`,
    summaryEn: `Created No-Code custom report (${newReport.reportCode}): ${titleEn}`,
    details: { dataset, groupBy, metric, dateRange },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, report: newReport, state: buildHydratedResponse(store, authCtx, req) });
});

// 5) Custom Reports Builder — Update
app.patch('/api/ai-builder/reports/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export', requireWriteActive: true });
  if (!authCtx) return;
  if (authCtx.user.role === 'viewer') {
    return res.status(403).json({ error: 'دور المشاهد لا يمكنه تعديل التقارير (403 Forbidden)' });
  }
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const report = (store.bizflowCustomReports || []).find((r) => r.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, report)) return;

  if (req.body.titleAr) report.titleAr = String(req.body.titleAr).trim();
  if (req.body.titleEn) report.titleEn = String(req.body.titleEn).trim();
  if (req.body.dataset && VALID_REPORT_DATASETS.includes(req.body.dataset)) report.dataset = req.body.dataset;
  if (req.body.groupBy && VALID_REPORT_GROUPS.includes(req.body.groupBy)) report.groupBy = req.body.groupBy;
  if (req.body.metric && VALID_REPORT_METRICS.includes(req.body.metric)) report.metric = req.body.metric;
  if (req.body.dateRange && ['all', '30d', '90d'].includes(req.body.dateRange)) report.dateRange = req.body.dateRange;

  writeStore(store);
  res.json({ ok: true, report, state: buildHydratedResponse(store, authCtx, req) });
});

// 6) Custom Reports Builder — Delete
app.delete('/api/ai-builder/reports/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const idx = (store.bizflowCustomReports || []).findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'التقرير غير موجود' });
  if (!assertSameTenantOrHq(req, res, authCtx, store.bizflowCustomReports[idx])) return;

  const [removed] = store.bizflowCustomReports.splice(idx, 1);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_builder.report_deleted',
    entity: 'custom_report',
    entityId: removed.id,
    summaryAr: `حذف التقرير المخصص (${removed.reportCode})`,
    summaryFr: `Suppression du rapport personnalisé (${removed.reportCode})`,
    summaryEn: `Deleted custom report (${removed.reportCode})`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, deletedId: removed.id, state: buildHydratedResponse(store, authCtx, req) });
});

// 7) Custom Reports Builder — Run Saved Report Live (strictly tenant-isolated!)
app.post('/api/ai-builder/reports/:id/run', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const report = (store.bizflowCustomReports || []).find((r) => r.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, report)) return;

  const effectiveReport = {
    ...report,
    groupBy: req.body?.groupBy && VALID_REPORT_GROUPS.includes(req.body.groupBy) ? req.body.groupBy : report.groupBy,
    metric: req.body?.metric && VALID_REPORT_METRICS.includes(req.body.metric) ? req.body.metric : report.metric,
    dateRange: req.body?.dateRange && ['all', '30d', '90d'].includes(req.body.dateRange) ? req.body.dateRange : report.dateRange,
  };
  const result = executeCustomReport(store, authCtx.tenant.id, effectiveReport);
  res.json({ ok: true, result });
});

// 8) Custom Reports Builder — Ad-Hoc Preview Live (no save required)
app.post('/api/ai-builder/reports/preview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const dataset = VALID_REPORT_DATASETS.includes(req.body?.dataset) ? req.body.dataset : 'sales';
  const groupBy = VALID_REPORT_GROUPS.includes(req.body?.groupBy) ? req.body.groupBy : 'category';
  const metric = VALID_REPORT_METRICS.includes(req.body?.metric) ? req.body.metric : 'sum_total';
  const dateRange = ['all', '30d', '90d'].includes(req.body?.dateRange) ? req.body.dateRange : 'all';
  const previewSpec = {
    id: 'preview',
    titleAr: String(req.body?.titleAr || 'معاينة تقرير مخصص مباشر').trim(),
    titleEn: String(req.body?.titleEn || 'Live Custom Report Preview').trim(),
    dataset,
    groupBy,
    metric,
    dateRange,
  };
  const result = executeCustomReport(store, authCtx.tenant.id, previewSpec);
  res.json({ ok: true, result });
});

// 9) Automated No-Code Workflows — List
app.get('/api/ai-builder/workflows', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const workflows = filterByTenant(store.bizflowWorkflows, authCtx.tenant.id);
  res.json({
    ok: true,
    workflows,
    schema: {
      triggerEvents: VALID_WORKFLOW_TRIGGERS,
      actionTypes: VALID_WORKFLOW_ACTIONS,
    },
  });
});

// 10) Automated No-Code Workflows — Create
app.post('/api/ai-builder/workflows', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const nameAr = String(req.body?.nameAr || '').trim();
  const nameEn = String(req.body?.nameEn || nameAr).trim();
  const triggerEvent = String(req.body?.triggerEvent || '').trim();
  const actionType = String(req.body?.actionType || '').trim();
  const thresholdValue = Number(req.body?.thresholdValue ?? 5);

  if (!nameAr) return res.status(400).json({ error: 'يرجى إدخال اسم قاعدة سير العمل الآلي' });
  if (!VALID_WORKFLOW_TRIGGERS.includes(triggerEvent)) return res.status(400).json({ error: `حدث تشغيل غير صالح (${triggerEvent})` });
  if (!VALID_WORKFLOW_ACTIONS.includes(actionType)) return res.status(400).json({ error: `إجراء آلي غير صالح (${actionType})` });

  const newWf = {
    id: `wf-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    tenantId: authCtx.tenant.id,
    workflowCode: `WF-${Math.floor(100 + Math.random() * 899)}`,
    nameAr,
    nameEn,
    triggerEvent,
    actionType,
    thresholdValue: Number.isFinite(thresholdValue) ? thresholdValue : 5,
    enabled: req.body?.enabled !== false,
    runCount: 0,
    executionLog: [],
    createdAt: new Date().toISOString(),
  };
  store.bizflowWorkflows = store.bizflowWorkflows || [];
  store.bizflowWorkflows.unshift(newWf);

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_builder.workflow_created',
    entity: 'workflow',
    entityId: newWf.id,
    summaryAr: `إنشاء سير عمل آلي بدون كود (${newWf.workflowCode}): ${nameAr}`,
    summaryFr: `Création d’un workflow automatisé No-Code (${newWf.workflowCode}) : ${nameAr}`,
    summaryEn: `Created automated No-Code workflow (${newWf.workflowCode}): ${nameEn}`,
    details: { triggerEvent, actionType, thresholdValue: newWf.thresholdValue },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, workflow: newWf, state: buildHydratedResponse(store, authCtx, req) });
});

// 11) Automated No-Code Workflows — Toggle / Update
app.patch('/api/ai-builder/workflows/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const wf = (store.bizflowWorkflows || []).find((w) => w.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, wf)) return;

  if (req.body.nameAr) wf.nameAr = String(req.body.nameAr).trim();
  if (req.body.nameEn) wf.nameEn = String(req.body.nameEn).trim();
  if (req.body.triggerEvent && VALID_WORKFLOW_TRIGGERS.includes(req.body.triggerEvent)) wf.triggerEvent = req.body.triggerEvent;
  if (req.body.actionType && VALID_WORKFLOW_ACTIONS.includes(req.body.actionType)) wf.actionType = req.body.actionType;
  if (req.body.thresholdValue !== undefined && Number.isFinite(Number(req.body.thresholdValue))) {
    wf.thresholdValue = Number(req.body.thresholdValue);
  }
  if (req.body.enabled !== undefined) wf.enabled = Boolean(req.body.enabled);

  writeStore(store);
  res.json({ ok: true, workflow: wf, state: buildHydratedResponse(store, authCtx, req) });
});

// 12) Automated No-Code Workflows — Delete
app.delete('/api/ai-builder/workflows/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const idx = (store.bizflowWorkflows || []).findIndex((w) => w.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'قاعدة سير العمل غير موجودة' });
  if (!assertSameTenantOrHq(req, res, authCtx, store.bizflowWorkflows[idx])) return;

  const [removed] = store.bizflowWorkflows.splice(idx, 1);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_builder.workflow_deleted',
    entity: 'workflow',
    entityId: removed.id,
    summaryAr: `حذف قاعدة سير العمل الآلي (${removed.workflowCode})`,
    summaryFr: `Suppression du workflow automatisé (${removed.workflowCode})`,
    summaryEn: `Deleted automated workflow (${removed.workflowCode})`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, deletedId: removed.id, state: buildHydratedResponse(store, authCtx, req) });
});

// 13) Automated No-Code Workflows — Execute Now Live (creates real VIP ticket/task + audit)
app.post('/api/ai-builder/workflows/:id/run', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const wf = (store.bizflowWorkflows || []).find((w) => w.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, wf)) return;
  if (!wf.enabled) {
    return res.status(400).json({ error: 'قاعدة سير العمل معطّلة — فعّلها أولاً قبل التشغيل' });
  }

  const { workflow, execution, createdEntity } = executeWorkflowRule(store, authCtx.tenant.id, wf, authCtx.user);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_builder.workflow_executed',
    entity: 'workflow',
    entityId: workflow.id,
    summaryAr: `تشغيل سير العمل الآلي (${workflow.workflowCode}): ${execution.summaryAr}`,
    summaryFr: `Exécution du workflow automatisé (${workflow.workflowCode}) : ${execution.summaryFr || execution.summaryEn}`,
    summaryEn: `Executed automated workflow (${workflow.workflowCode}): ${execution.summaryEn}`,
    details: { matchedCount: execution.matchedCount, actionTaken: execution.actionTaken, createdEntityId: createdEntity?.id },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({
    ok: true,
    workflow,
    execution,
    createdEntity,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

/**
 * ============================================================================
 * PHASE 5 — OPERATIONS, NOTIFICATIONS HUB, OFFICIAL SAAS INVOICING,
 * ACER DIAGNOSTICS & BACKUPS, AND AI BUILDER TRACK 2 SANDBOX GOVERNANCE
 * ============================================================================
 */

// 1) VIP Notifications & Operational Alerts Hub (strictly tenant-scoped)
app.get('/api/notifications', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const beforeCount = (store.bizflowNotifications || []).length;
  syncTenantOperationalNotifications(store, authCtx.tenant.id);
  if ((store.bizflowNotifications || []).length !== beforeCount) {
    writeStore(store);
  }
  const notifications = filterByTenant(store.bizflowNotifications, authCtx.tenant.id).slice(0, 60);
  const unreadCount = notifications.filter((n) => !n.read).length;
  res.json({ ok: true, notifications, unreadCount });
});

app.post('/api/notifications', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { requireWriteActive: true });
  if (!authCtx) return;
  if (authCtx.user.role === 'viewer') {
    return res.status(403).json({ error: 'دور المشاهد لا يمكنه إرسال تنبيهات تشغيلية (403 Forbidden)' });
  }
  const titleAr = String(req.body?.titleAr || '').trim();
  const messageAr = String(req.body?.messageAr || '').trim();
  if (!titleAr || !messageAr) {
    return res.status(400).json({ error: 'عنوان ونص الإشعار مطلوبان' });
  }
  const notification = pushTenantNotification(store, authCtx.tenant.id, {
    titleAr,
    titleEn: req.body?.titleEn || titleAr,
    messageAr,
    messageEn: req.body?.messageEn || messageAr,
    severity: ['info', 'warning', 'critical', 'success'].includes(req.body?.severity) ? req.body.severity : 'info',
    category: ['inventory', 'installments', 'repairs', 'billing', 'ai_builder', 'ops'].includes(req.body?.category)
      ? req.body.category
      : 'ops',
    targetTab: req.body?.targetTab || 'dashboard',
  });
  writeStore(store);
  res.status(201).json({ ok: true, notification, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/notifications/:id/read', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const ntf = (store.bizflowNotifications || []).find((n) => n.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, ntf)) return;
  ntf.read = true;
  writeStore(store);
  res.json({ ok: true, notification: ntf, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/notifications/mark-all-read', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  syncTenantOperationalNotifications(store, authCtx.tenant.id);
  let markedCount = 0;
  for (const n of store.bizflowNotifications || []) {
    if (n.tenantId === authCtx.tenant.id && !n.read) {
      n.read = true;
      markedCount += 1;
    }
  }
  writeStore(store);
  res.json({ ok: true, markedCount, state: buildHydratedResponse(store, authCtx, req) });
});

// 2) Official Printable A4 SaaS Subscription Invoicing (Algerian NIF/RC/TVA + Global Tax Label)
app.get('/api/billing/invoice/current', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  const latestTx =
    (store.paymentTransactions || []).find((p) => p.tenantId === tenantId && p.status === 'paid') ||
    (store.paymentTransactions || []).find((p) => p.tenantId === tenantId) ||
    null;
  const invoice = buildSaasSubscriptionInvoice(store, tenantId, latestTx);
  res.json({ ok: true, invoice });
});

app.get('/api/billing/invoice/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const tx = (store.paymentTransactions || []).find((p) => p.id === req.params.id || p.invoiceNo === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, tx)) return;
  const invoice = buildSaasSubscriptionInvoice(store, tx.tenantId || authCtx.tenant.id, tx);
  res.json({ ok: true, invoice });
});

// 3) Acer Server Live Diagnostics & Tenant-Isolated SHA-256 Backup Snapshot Export
app.get('/api/platform/acer-diagnostics', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const diagnostics = buildAcerDiagnostics(store, authCtx.tenant.id);
  res.json({ ok: true, diagnostics });
});

app.post('/api/platform/backup-snapshot', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const snapshot = buildTenantBackupSnapshot(store, authCtx);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ops.backup_snapshot_created',
    entity: 'backup_snapshot',
    entityId: snapshot.snapshotId,
    summaryAr: `إنشاء نسخة احتياطية معزولة (${snapshot.scope} · ${snapshot.sizeKb}KB · SHA-256: ${snapshot.checksumSha256.slice(0, 12)}...)`,
    summaryFr: `Création d’un instantané de sauvegarde isolé (${snapshot.scope} · ${snapshot.sizeKb}KB)`,
    summaryEn: `Created isolated backup snapshot (${snapshot.scope} · ${snapshot.sizeKb}KB · SHA-256 verified)`,
    details: { scope: snapshot.scope, sizeKb: snapshot.sizeKb, checksumSha256: snapshot.checksumSha256 },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, snapshot });
});

// 4) Pilot Onboarding Readiness Checklist
app.get('/api/onboarding/checklist', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const checklist = computeOnboardingChecklistScore(store, authCtx.tenant.id);
  res.json({ ok: true, checklist });
});

// 4b) Phase 7 Wave 7A — Field Launch Center (Go-Live Readiness, Acer Capacity, 15-Pilot Program)
app.get('/api/platform/launch-center', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Launch Center requires an authenticated session (401).' });
  ensureLaunchStore(store);
  const readiness = buildLaunchReadiness(store, authCtx.tenant.id);
  const isHqPilotViewer = authCtx.tenant.id === 'tnt-founder' && (authCtx.user.role === 'founder' || authCtx.user.role === 'owner');
  const pilots = isHqPilotViewer ? store.launchPilots : getPilotsForView(store, authCtx.tenant.id, authCtx.user.role, true);
  res.json({ ok: true, readiness, pilots, pilotSummary: pilotSummary(store.launchPilots), isHqPilotViewer });
});

app.get('/api/platform/launch-pilots', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Pilot program requires an authenticated session (401).' });
  ensureLaunchStore(store);
  const isHqPilotViewer = authCtx.tenant.id === 'tnt-founder' && (authCtx.user.role === 'founder' || authCtx.user.role === 'owner');
  if (!isHqPilotViewer) {
    return res.status(403).json({ error: 'Pilot contacts are HQ-only. Tenant users receive masked summaries via /api/platform/launch-center.' });
  }
  res.json({ ok: true, pilots: store.launchPilots, pilotSummary: pilotSummary(store.launchPilots) });
});

app.post('/api/platform/launch-pilots', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Pilot program requires an authenticated session (401).' });

  if (authCtx.tenant.id !== 'tnt-founder') {
    return res.status(403).json({ error: 'Pilot program management is HQ-only.' });
  }
  const { errors, pilot, duplicateId } = createLaunchPilot(store, req.body || {}, authCtx.user);
  if (errors.includes('duplicate_pilot_contact')) {
    return res.status(409).json({ error: 'A pilot with the same email or phone already exists.', duplicateId });
  }
  if (errors.includes('pilot_program_full')) {
    return res.status(409).json({ error: 'Pilot program is full (15 active slots). Convert or pause a pilot first.' });
  }
  if (errors.length || !pilot) {
    return res.status(400).json({ error: `Invalid pilot payload: ${errors.join('; ')}`, errors });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'launch.pilot_created',
    entity: 'launch_pilot',
    entityId: pilot.id,
    summaryAr: `إضافة مؤسسة تجريبية جديدة «${pilot.orgNameAr}» (${pilot.sector} · ${pilot.wilaya || pilot.city})`,
    summaryFr: `Nouvelle organisation pilote «${pilot.orgNameEn}» (${pilot.sector})`,
    summaryEn: `Created field pilot «${pilot.orgNameEn}» (${pilot.sector} · ${pilot.wilaya || pilot.city})`,
    details: { pilotId: pilot.id, sector: pilot.sector, status: pilot.status },
    ip: getClientIp(req),
  });
  writeStore(store);
  const state = buildHydratedResponse(store, authCtx, req);
  res.status(201).json({ ok: true, pilot, pilotSummary: pilotSummary(store.launchPilots), state });
});

app.patch('/api/platform/launch-pilots/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Pilot program requires an authenticated session (401).' });

  if (authCtx.tenant.id !== 'tnt-founder') {
    return res.status(403).json({ error: 'Pilot program management is HQ-only.' });
  }
  const { error, pilot } = updateLaunchPilot(store, req.params.id, req.body || {});
  if (error === 'not_found') return res.status(404).json({ error: 'Pilot not found.' });
  if (error === 'pilot_program_full') return res.status(409).json({ error: 'Pilot program is full (15 active slots).' });
  if (error) return res.status(400).json({ error: `Invalid pilot update: ${error}` });
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'launch.pilot_updated',
    entity: 'launch_pilot',
    entityId: pilot.id,
    summaryAr: `تحديث مؤسسة تجريبية «${pilot.orgNameAr}» — الحالة: ${pilot.status}`,
    summaryFr: `Pilote mis à jour «${pilot.orgNameEn}» — ${pilot.status}`,
    summaryEn: `Updated field pilot «${pilot.orgNameEn}» — status ${pilot.status}`,
    details: { pilotId: pilot.id, status: pilot.status, checklist: pilot.checklist },
    ip: getClientIp(req),
  });
  writeStore(store);
  const state = buildHydratedResponse(store, authCtx, req);
  res.json({ ok: true, pilot, pilotSummary: pilotSummary(store.launchPilots), state });
});

app.get('/api/platform/pilot-ops', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Pilot Ops requires an authenticated session (401).' });
  ensureLaunchStore(store);
  const ops = getPilotOpsForView(store, authCtx.tenant.id, authCtx.user.role, true);
  const isHqPilotViewer = authCtx.tenant.id === 'tnt-founder' && (authCtx.user.role === 'founder' || authCtx.user.role === 'owner');
  res.json({ ok: true, ops, isHqPilotViewer });
});

// Phase 7 Wave 7C — Real WhatsApp/SMS Notification Gateway (honest sandbox when unconfigured)
app.get('/api/notifications/channels/status', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Notification channels require an authenticated session (401).' });
  ensureNotificationsStore(store);
  res.json({
    ok: true,
    channels: getChannelsConfig(store),
    templates: NOTIFICATION_TEMPLATES.map((t) => ({ key: t.key, labelAr: t.labelAr, labelEn: t.labelEn, labelFr: t.labelFr, variables: t.variables })),
    outbox: listOutboxForTenant(store, authCtx.tenant.id),
  });
});

app.post('/api/notifications/preview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Notification preview requires an authenticated session (401).' });
  const { templateKey, locale = 'ar', variables = {}, phone } = req.body || {};
  const rendered = renderNotificationTemplate(templateKey, locale, variables);
  if (!rendered) return res.status(400).json({ error: `unknown templateKey: ${templateKey}` });
  const waMeLink = phone ? buildWaMeLink(phone, rendered.body) : null;
  res.json({ ok: true, preview: rendered, waMeLink });
});

app.post('/api/notifications/send', async (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Notification sending requires an authenticated session (401).' });
  const { channel, phone, email, subject, templateKey, locale = 'ar', variables = {}, idempotencyKey } = req.body || {};
  const result = await dispatchNotification(store, {
    tenantId: authCtx.tenant.id,
    channel,
    phoneRaw: phone,
    email,
    subject,
    templateKey,
    locale,
    variables,
    idempotencyKey,
    createdBy: authCtx.user.email,
  });
  if (result.error) return res.status(result.httpStatus || 400).json({ error: result.error });
  const { record, deduped } = result;
  const auditAction = deduped ? 'notification.deduped' : record.status === 'blocked_optout' ? 'notification.blocked_optout' : record.status === 'sent' ? 'notification.sent' : record.status === 'failed' ? 'notification.failed' : 'notification.sandbox_queued';
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: auditAction,
    entity: 'notification_outbox',
    entityId: record.id,
    summaryAr: `إشعار ${channel} (${templateKey}) — الحالة: ${record.status}${deduped ? ' (مكرر — أُعيد السجل نفسه)' : ''}`,
    summaryFr: `Notification ${channel} (${templateKey}) — ${record.status}`,
    summaryEn: `Notification ${channel} (${templateKey}) — status ${record.status}${deduped ? ' (deduped)' : ''}`,
    details: { outboxId: record.id, channel, templateKey, status: record.status, deduped, phoneMasked: `***${String(record.phone || '').slice(-2)}`, recipientMasked: record.email ? `***@${String(record.email).split('@')[1] || ''}` : `***${String(record.phone || '').slice(-2)}`, providerName: record.providerName, providerSource: record.providerSource },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(deduped ? 200 : 201).json({ ok: true, record, deduped });
});

app.post('/api/notifications/opt-out', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Opt-out management requires an authenticated session (401).' });
  const { phone, channel = 'all' } = req.body || {};
  const national = normalizePhoneForNotify(phone);
  if (!national) return res.status(400).json({ error: 'valid Algerian mobile required (05/06/07 + 8 digits)' });
  if (!['whatsapp', 'sms', 'all'].includes(channel)) return res.status(400).json({ error: 'channel must be whatsapp, sms or all' });
  const suppression = addSuppression(store, authCtx.tenant.id, national, channel);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'notification.opt_out_added',
    entity: 'notification_suppression',
    entityId: suppression.id,
    summaryAr: `تسجيل إلغاء اشتراك إشعارات (${channel}) للرقم ***${national.slice(-2)}`,
    summaryFr: `Opt-out enregistré (${channel})`,
    summaryEn: `Recorded notification opt-out (${channel}) for ***${national.slice(-2)}`,
    details: { suppressionId: suppression.id, channel },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, suppression });
});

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

// Phase 8G — Support AI: grounded answers (KB or configured provider) +
// human ticket escalation. HQ (tnt-founder) sees/manages ALL tickets;
// tenants see and create only their own. Every create/update is audited.
app.post('/api/support/ask', async (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Support AI requires an authenticated session (401).' });
  const message = String(req.body?.message || '').trim();
  if (!message) return res.status(400).json({ error: 'message is required (400)' });
  const settings = getTenantSettings(store, authCtx.tenant.id);
  const lang = ['ar', 'fr', 'en'].includes(req.body?.lang) ? req.body.lang : settings.language || 'ar';
  const context = {
    screen: String(req.body?.context?.screen || ''),
    category: String(req.body?.context?.category || 'question'),
    tenantId: authCtx.tenant.id,
    role: authCtx.user.role,
    lang,
  };
  const result = await answerSupportQuestion({ message, lang, context, providerConfig: getEffectiveProviderConfig(store) });
  res.json({ ok: true, ...result });
});

app.post('/api/support/tickets', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Support tickets require an authenticated session (401).' });
  const message = String(req.body?.message || '').trim();
  if (!message) return res.status(400).json({ error: 'message is required (400)' });
  ensureSupportStore(store);
  const ticket = createSupportTicket(store, {
    tenantId: authCtx.tenant.id,
    userEmail: authCtx.user.email,
    userRole: authCtx.user.role,
    category: String(req.body?.category || 'question'),
    message,
    transcript: Array.isArray(req.body?.transcript) ? req.body.transcript : [],
    context: {
      screen: String(req.body?.context?.screen || ''),
      lang: String(req.body?.context?.lang || ''),
      userAgent: String(req.body?.context?.userAgent || '').slice(0, 300),
      lastError: req.body?.context?.lastError ? String(req.body.context.lastError).slice(0, 1000) : '',
    },
  });
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'support.ticket_created',
    entity: 'support_ticket',
    entityId: ticket.id,
    summaryAr: `تذكرة دعم جديدة (${ticket.category}) من ${authCtx.user.email} — شاشة: ${ticket.context.screen || '—'}`,
    summaryFr: `Nouveau ticket support (${ticket.category}) de ${authCtx.user.email}`,
    summaryEn: `New support ticket (${ticket.category}) from ${authCtx.user.email} — screen: ${ticket.context.screen || '—'}`,
    details: { ticketId: ticket.id, category: ticket.category },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, ticket });
});

app.get('/api/support/tickets', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Support tickets require an authenticated session (401).' });
  ensureSupportStore(store);
  const isHq = authCtx.tenant.id === 'tnt-founder';
  const filterTenant = isHq && req.query.tenantId ? String(req.query.tenantId) : null;
  let tickets = listSupportTickets(store, authCtx.tenant.id, { allTenants: isHq });
  if (filterTenant) tickets = tickets.filter((t) => t.tenantId === filterTenant);
  res.json({ ok: true, isHQ: isHq, tickets });
});

app.patch('/api/support/tickets/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Support tickets require an authenticated session (401).' });
  if (authCtx.tenant.id !== 'tnt-founder') {
    return res.status(403).json({ error: 'معالجة التذاكر من صلاحيات فريق EL GOLEA فقط (403)' });
  }
  ensureSupportStore(store);
  const ticket = updateSupportTicket(store, req.params.id, {
    status: String(req.body?.status || ''),
    resolutionNote: req.body?.resolutionNote,
  });
  if (!ticket) return res.status(404).json({ error: 'التذكرة غير موجودة (404)' });
  recordAudit(store, {
    organizationId: ticket.tenantId,
    user: authCtx.user,
    action: 'support.ticket_updated',
    entity: 'support_ticket',
    entityId: ticket.id,
    summaryAr: `تحديث تذكرة دعم ${ticket.id} ← ${ticket.status}`,
    summaryFr: `Ticket support ${ticket.id} ← ${ticket.status}`,
    summaryEn: `Support ticket ${ticket.id} ← ${ticket.status}`,
    details: { ticketId: ticket.id, status: ticket.status },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, ticket });
});

// Phase 8H — Local AI Company control plane (HQ-only): specialist agents
// watch health/errors/tickets/sync/growth/improvements and file findings.
// Deterministic skills run today; an LLM provider plugs in later (8G hook).
function requireAiCompanyHq(req, res) {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return null;
  if (!authCtx.token) {
    res.status(401).json({ error: 'AI Company requires an authenticated session (401).' });
    return null;
  }
  if (authCtx.tenant.id !== 'tnt-founder') {
    res.status(403).json({ error: 'غرفة عمليات الشركة الذكية لفريق EL GOLEA فقط (403)' });
    return null;
  }
  return { store, authCtx };
}

app.get('/api/ai-company/agents', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensureAiAgents(store);
  writeStore(store);
  const findingsNew = store.aiFindings.filter((f) => f.status === 'new').length;
  const findingsCritical = store.aiFindings.filter((f) => f.status === 'new' && f.severity === 'critical').length;
  res.json({ ok: true, agents: store.aiAgents, findingsSummary: { total: store.aiFindings.length, new: findingsNew, criticalNew: findingsCritical } });
});

app.post('/api/ai-company/run', async (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const agentId = req.body?.agentId ? String(req.body.agentId) : null;
  const result = runAgentCycle(store, { agentId });
  if (result.error === 'agent_not_found') {
    return res.status(404).json({ error: 'الوكيل غير موجود (404)' });
  }
  // Phase 8I: cloud-AI triage enrichment when a provider is configured.
  const aiEnriched = (await enrichFindingsWithAi(store, { providerConfig: getEffectiveProviderConfig(store) }).catch(() => 0)) || 0;
  result.findingsCreated += aiEnriched;
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_company.cycle_run',
    entity: 'ai_agent',
    entityId: agentId || 'all',
    summaryAr: `تشغيل دورة وكلاء الشركة الذكية (${result.agentsRun} وكيل) — نتائج جديدة: ${result.findingsCreated}`,
    summaryFr: `Cycle agents IA (${result.agentsRun}) — nouvelles découvertes : ${result.findingsCreated}`,
    summaryEn: `AI company agent cycle (${result.agentsRun} agent(s)) — new findings: ${result.findingsCreated}`,
    details: { agentsRun: result.agentsRun, findingsCreated: result.findingsCreated, aiEnriched, agentId },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, agentsRun: result.agentsRun, findingsCreated: result.findingsCreated, aiEnriched, skippedDisabled: result.skippedDisabled || [], findings: result.findings, agents: store.aiAgents });
});

app.get('/api/ai-company/findings', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensureAiCompanyStore(store);
  const findings = listAiFindings(store, { status: req.query.status ? String(req.query.status) : null, limit: req.query.limit });
  res.json({ ok: true, findings });
});

app.patch('/api/ai-company/findings/:id', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const item = updateAiFinding(store, req.params.id, { status: String(req.body?.status || '') });
  if (!item) return res.status(404).json({ error: 'النتيجة غير موجودة (404)' });
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_company.finding_updated',
    entity: 'ai_finding',
    entityId: item.id,
    summaryAr: `تحديث نتيجة الوكيل ${item.agentId} ← ${item.status}`,
    summaryFr: `Découverte agent ${item.agentId} ← ${item.status}`,
    summaryEn: `AI finding ${item.agentId} ← ${item.status}`,
    details: { findingId: item.id, status: item.status, agentId: item.agentId },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, finding: item });
});

// Wave 8Y — AI Engineering: per-agent pause/resume (HQ-only).
app.patch('/api/ai-company/agents/:id', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const enabled = Boolean(req.body?.enabled);
  const agent = setAgentEnabled(store, req.params.id, enabled);
  if (!agent) return res.status(404).json({ error: 'الوكيل غير موجود (404)' });
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_company.agent_toggled',
    entity: 'ai_agent',
    entityId: agent.id,
    summaryAr: `${enabled ? 'تفعيل' : 'إيقاف'} الوكيل ${agent.id}`,
    summaryFr: `${enabled ? 'Activation' : 'Pause'} de l’agent ${agent.id}`,
    summaryEn: `${enabled ? 'Enabling' : 'Pausing'} agent ${agent.id}`,
    details: { agentId: agent.id, enabled },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, agent });
});

// Wave 8Y — AI Engineering unified status (HQ-only): agents + findings +
// support AI + AI Builder + LLM provider posture in one payload. Counts and
// masked provider state only — never secrets, never tenant payloads.
app.get('/api/ai-engineering/status', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensureAiAgents(store);
  ensureSupportStore(store);
  ensureAiProviderStore(store);
  writeStore(store); // persist enablement backfill for pre-8Y agents
  const agents = summarizeAgents(store);
  const findingsNew = store.aiFindings.filter((f) => f.status === 'new').length;
  const findingsCritical = store.aiFindings.filter((f) => f.status === 'new' && f.severity === 'critical').length;
  const tickets = Array.isArray(store.supportTickets) ? store.supportTickets : [];
  const provider = getPublicAiProviderConfig(store);
  let endpointHost = '';
  try { endpointHost = provider.endpoint ? new URL(provider.endpoint).host : ''; } catch { endpointHost = ''; }
  const schedule = getAgentScheduleConfig();
  res.json({
    ok: true,
    generatedAt: new Date().toISOString(),
    scheduling: {
      enabled: schedule.enabled,
      intervalMinutes: schedule.intervalMinutes,
      lastScheduledRunAt: store.aiCompanyMeta?.lastScheduledRunAt || null,
      lastScheduledAgentsRun: store.aiCompanyMeta?.lastScheduledAgentsRun ?? null,
      lastScheduledSkippedDisabled: store.aiCompanyMeta?.lastScheduledSkippedDisabled || [],
    },
    agents,
    agentsSummary: {
      total: agents.length,
      enabled: agents.filter((a) => a.enabled).length,
      paused: agents.filter((a) => !a.enabled).length,
    },
    findingsSummary: { total: store.aiFindings.length, new: findingsNew, criticalNew: findingsCritical },
    supportAi: {
      knowledgeBaseEntries: getKnowledgeBaseSize(),
      ticketsTotal: tickets.length,
      ticketsOpen: tickets.filter((t) => t.status === 'open').length,
      ticketsInProgress: tickets.filter((t) => t.status === 'in_progress').length,
      ticketsResolved: tickets.filter((t) => t.status === 'resolved').length,
      providerMode: provider.configured ? 'llm' : 'knowledge-base',
    },
    aiBuilder: {
      customReports: Array.isArray(store.bizflowCustomReports) ? store.bizflowCustomReports.length : 0,
      workflows: Array.isArray(store.bizflowWorkflows) ? store.bizflowWorkflows.length : 0,
      sandboxProposals: Array.isArray(store.aiSandboxProposals) ? store.aiSandboxProposals.length : 0,
    },
    provider: {
      configured: provider.configured,
      provider: provider.provider,
      model: provider.model,
      endpointHost,
      apiKeyMasked: provider.apiKeyMasked,
      hasKey: provider.hasKey,
      source: provider.source,
    },
  });
});

// Wave 9A — EL GOLEA DEV storefront: public catalog (browsing needs no
// account, like /api/pricing/products) + trial starts (signed-in users).
// A trial is a real programLicenses record for 9B/9C to read; buying stays
// honest — real checkout arrives with 9E behind the 8W production guard.
app.get('/api/storefront/programs', (req, res) => {
  const store = readStore();
  if (ensureStorefrontStore(store)) writeStore(store);
  res.json({ ok: true, programs: listStorefrontPrograms(store), categories: STORE_CATEGORIES, trialDays: TRIAL_DAYS });
});

app.get('/api/storefront/programs/:id', (req, res) => {
  const store = readStore();
  if (ensureStorefrontStore(store)) writeStore(store);
  const program = getStorefrontProgram(store, req.params.id);
  if (!program) return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
  res.json({ ok: true, program });
});

app.get('/api/storefront/programs/:id/installer', (req, res) => {
  const store = readStore();
  if (ensureStorefrontStore(store)) writeStore(store);
  try {
    res.json({ ok: true, manifest: installerManifestFor(store, req.params.id) });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'program_not_found') return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    throw err;
  }
});

app.post('/api/storefront/programs/:id/trial', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'بدء التجريب يتطلب تسجيل الدخول (401)' });
  let license;
  try {
    license = startProgramTrial(store, {
      programId: req.params.id,
      tenantId: authCtx.tenant.id,
      userEmail: authCtx.user?.email || '',
      phone: req.body?.phone || authCtx.user?.phone || null,
      deviceFingerprint: req.body?.deviceFingerprint || null,
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'program_not_found') return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    if (err instanceof StorefrontError && err.code === 'trial_exists') return res.status(409).json({ error: 'لديك تجريب نشط لهذا البرنامج (409)', license: err.license });
    if (err instanceof StorefrontError && err.code === 'trial_already_used') return res.status(409).json({ error: 'لقد استُهلكت تجربتك المجانية لهذا البرنامج سابقًا (حساب/هاتف/جهاز) — اشترِ الآن من المتجر أو تواصل معنا (409)', code: 'trial_already_used', programId: req.params.id, alreadyUsed: true });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.trial_started',
    entity: 'program_license',
    entityId: license.id,
    summaryAr: `بدء تجريب ${license.programId} — ${TRIAL_DAYS} يومًا`,
    summaryFr: `Essai démarré ${license.programId} — ${TRIAL_DAYS} jours`,
    summaryEn: `Trial started for ${license.programId} — ${TRIAL_DAYS} days`,
    details: { programId: license.programId, licenseId: license.id },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, license });
});

// Wave 9B — customer account: my licenses (tenant-scoped), device link and
// capped device transfer. Guests get 401; another tenant's license reads as
// not-found (no existence leak). Invoices/downloads sections read the same
// license set; real purchases flip records to 'active' in 9E.
app.get('/api/storefront/my-licenses', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'حساب الزبون يتطلب تسجيل الدخول (401)' });
  if (ensureStorefrontStore(store)) writeStore(store);
  res.json({ ok: true, licenses: listTenantLicenses(store, authCtx.tenant.id), transferLimit: LICENSE_TRANSFER_LIMIT });
});

function handleStorefrontDeviceAction(req, res, mode) {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'حساب الزبون يتطلب تسجيل الدخول (401)' });
  const deviceLabel = String(req.body?.deviceLabel || '').trim();
  let license;
  try {
    license = mode === 'link'
      ? linkLicenseDevice(store, { licenseId: req.params.id, tenantId: authCtx.tenant.id, deviceLabel })
      : transferLicenseDevice(store, { licenseId: req.params.id, tenantId: authCtx.tenant.id, deviceLabel });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'device_label_required') return res.status(400).json({ error: 'اسم الجهاز مطلوب (400)' });
    if (err instanceof StorefrontError && err.code === 'license_not_found') return res.status(404).json({ error: 'الترخيص غير موجود (404)' });
    if (err instanceof StorefrontError && (err.code === 'device_already_bound' || err.code === 'device_not_bound')) return res.status(409).json({ error: 'حالة الجهاز الحالية لا تسمح بهذا الإجراء (409)', license: err.license || null });
    if (err instanceof StorefrontError && err.code === 'transfer_limit_reached') return res.status(409).json({ error: 'بلغت حد نقل الترخيص (409)', license: err.license, transferLimit: LICENSE_TRANSFER_LIMIT });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: mode === 'link' ? 'storefront.device_linked' : 'storefront.device_transferred',
    entity: 'program_license',
    entityId: license.id,
    summaryAr: mode === 'link' ? `ربط الترخيص ${license.programId} بالجهاز «${license.deviceLabel}»` : `نقل ترخيص ${license.programId} إلى الجهاز «${license.deviceLabel}» (${license.transferCount}/${LICENSE_TRANSFER_LIMIT})`,
    summaryFr: mode === 'link' ? `Licence ${license.programId} liée à « ${license.deviceLabel} »` : `Licence ${license.programId} transférée vers « ${license.deviceLabel} » (${license.transferCount}/${LICENSE_TRANSFER_LIMIT})`,
    summaryEn: mode === 'link' ? `Licensed ${license.programId} bound to "${license.deviceLabel}"` : `License ${license.programId} transferred to "${license.deviceLabel}" (${license.transferCount}/${LICENSE_TRANSFER_LIMIT})`,
    details: { programId: license.programId, licenseId: license.id, deviceLabel: license.deviceLabel, transferCount: license.transferCount },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, license, transferLimit: LICENSE_TRANSFER_LIMIT });
}

app.post('/api/storefront/licenses/:id/device', (req, res) => handleStorefrontDeviceAction(req, res, 'link'));
app.post('/api/storefront/licenses/:id/transfer', (req, res) => handleStorefrontDeviceAction(req, res, 'transfer'));

// Wave 9D — desktop activation: binds the tenant's program license to a
// device fingerprint (SHA-256 hex sent by the client) and mints the 8D
// offline token (7-day grace) enriched with program/license/fingerprint.
// Same-device refresh never counts a transfer; a new device draws from the
// 9B LICENSE_TRANSFER_LIMIT budget. Audited as storefront.license_activated.
app.post('/api/storefront/licenses/activate', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'تفعيل سطح المكتب يتطلب تسجيل الدخول (401)' });
  const programId = String(req.body?.programId || '');
  if (!programId) return res.status(400).json({ error: 'programId مطلوب (400)' });
  let result;
  try {
    result = activateProgramLicense(store, {
      programId,
      tenantId: authCtx.tenant.id,
      userEmail: authCtx.user?.email || '',
      role: authCtx.user?.role || '',
      deviceFingerprint: req.body?.deviceFingerprint,
      deviceLabel: req.body?.deviceLabel || null,
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'invalid_fingerprint') return res.status(400).json({ error: 'بصمة الجهاز غير صالحة (400)' });
    if (err instanceof StorefrontError && err.code === 'program_not_found') return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    if (err instanceof StorefrontError && err.code === 'license_not_found') return res.status(404).json({ error: 'لا يوجد ترخيص لهذا البرنامج في حسابك (404)' });
    if (err instanceof StorefrontError && err.code === 'license_expired') return res.status(409).json({ error: 'انتهى ترخيص هذا البرنامج (409)', license: err.license || null });
    if (err instanceof StorefrontError && err.code === 'transfer_limit_reached') return res.status(409).json({ error: 'بلغت حد نقل الترخيص (409)', license: err.license, transferLimit: LICENSE_TRANSFER_LIMIT });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.license_activated',
    entity: 'program_license',
    entityId: result.license.id,
    summaryAr: `تفعيل سطح مكتب (${result.mode}): ترخيص ${result.license.programId} على جهاز «${result.license.deviceLabel || 'بدون اسم'}» — سماح دون اتصال حتى ${result.expiresAt.slice(0, 10)}`,
    summaryFr: `Activation desktop (${result.mode}) : licence ${result.license.programId} sur « ${result.license.deviceLabel || 'sans nom'} » — grâce hors ligne jusqu’au ${result.expiresAt.slice(0, 10)}`,
    summaryEn: `Desktop activation (${result.mode}): ${result.license.programId} license on "${result.license.deviceLabel || 'unnamed'}" — offline grace until ${result.expiresAt.slice(0, 10)}`,
    details: { programId: result.license.programId, licenseId: result.license.id, mode: result.mode, effectiveStatus: result.effectiveStatus, graceDays: result.graceDays, expiresAt: result.expiresAt, activationCount: result.license.activationCount },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({
    ok: true,
    activation: {
      token: result.token,
      mode: result.mode,
      effectiveStatus: result.effectiveStatus,
      issuedAt: result.issuedAt,
      expiresAt: result.expiresAt,
      graceDays: result.graceDays,
      license: result.license,
      transferLimit: LICENSE_TRANSFER_LIMIT,
    },
  });
});

// Wave 9E — EL GOLEA DEV program purchase via Chargily (CIB/Edahabia).
// Creates a program_purchase transaction through the same gateway path as
// platform checkout (8W: keyless production fails closed with 503, never a
// free "paid"). Sandbox/instant-paid in dev activates immediately via
// activatePaidTransaction's program branch; live checkouts stay pending
// until the signed Chargily webhook confirms (8O/8V route above).
app.post('/api/storefront/programs/:id/purchase', async (req, res) => {
  try {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store);
    if (!authCtx) return;
    if (!authCtx.token) return res.status(401).json({ error: 'الشراء يتطلب تسجيل الدخول (401)' });
    if (ensureStorefrontStore(store)) writeStore(store);
    const program = (store.storePrograms || []).find((p) => p.id === req.params.id && p.status !== 'archived');
    if (!program) return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    const months = req.body?.months === 24 || req.body?.months === '24' ? 24 : req.body?.months === undefined || req.body?.months === 12 || req.body?.months === '12' ? 12 : 0;
    if (!months) return res.status(400).json({ error: 'مدة الشراء يجب أن تكون 12 أو 24 شهرًا (400)' });
    const amountDzd = programPurchasePrice(program, months);
    const invoiceNo = `INV-PRG-${Math.floor(100000 + Math.random() * 899999)}`;
    const email = String(req.body?.customerEmail || authCtx.user?.email || '').trim();
    const baseUrl = getBaseUrl(req);
    const result = await createChargilyCheckout({
      amountDzd,
      planName: `${program.name} — ${months} months`,
      customerEmail: email,
      tenantId: authCtx.tenant.id,
      baseUrl,
      invoiceNo,
    });
    const now = new Date();
    const tx = {
      id: `pay-${Date.now()}`,
      tenantId: authCtx.tenant.id,
      orgNameAr: authCtx.tenant.orgNameAr,
      orgNameEn: authCtx.tenant.orgNameEn,
      invoiceNo,
      kind: 'program_purchase',
      programId: program.id,
      purchaseMonths: months,
      planCode: null,
      gateway: 'chargily',
      billingCycle: months === 24 ? 'yearly' : 'monthly',
      amountUsd: 0,
      amountDzd,
      currency: 'DZD',
      status: result.status,
      mode: result.mode,
      gatewayRef: result.gatewayRef,
      intentId: null,
      checkoutUrl: result.checkoutUrl,
      customerEmail: email,
      createdAt: `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`,
    };
    store.paymentTransactions = store.paymentTransactions || [];
    store.paymentTransactions.unshift(tx);
    recordAudit(store, {
      organizationId: authCtx.tenant.id,
      user: authCtx.user,
      action: 'storefront.purchase_started',
      entity: 'program_license',
      entityId: tx.id,
      summaryAr: `بدء شراء ${program.name} (${months} شهرًا — ${amountDzd} دج، فاتورة ${invoiceNo}، ${result.mode})`,
      summaryFr: `Achat ${program.name} commencé (${months} mois — ${amountDzd} DA, facture ${invoiceNo}, ${result.mode})`,
      summaryEn: `Purchase started: ${program.name} (${months} months — ${amountDzd} DZD, invoice ${invoiceNo}, ${result.mode})`,
      details: { programId: program.id, tenantId: authCtx.tenant.id, months, amountDzd, invoiceNo, mode: result.mode, status: result.status },
      ip: getClientIp(req),
    });
    if (result.status === 'paid') {
      activatePaidTransaction(store, tx, { actorUser: authCtx.user, ip: getClientIp(req) });
    }
    writeStore(store);
    res.json({ ok: true, transaction: tx, checkoutUrl: result.checkoutUrl, status: result.status, mode: result.mode, amountDzd, months, invoiceNo });
  } catch (err) {
    // Wave 8W doctrine: unconfigured gateway in production -> explicit 503.
    res.status(err instanceof GatewayNotConfiguredError ? 503 : 500).json({ error: err instanceof Error ? err.message : 'Purchase failed' });
  }
});

app.get('/api/storefront/my-invoices', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'الفواتير تتطلب تسجيل الدخول (401)' });
  if (ensureStorefrontStore(store)) writeStore(store);
  res.json({ ok: true, invoices: listTenantProgramInvoices(store, authCtx.tenant.id) });
});

// Wave 9F — market touches: public sales-channel settings (+ testimonials)
// and HQ-only management. The public payload only ever carries display
// values (international WhatsApp digits, phone label, notes, testimonials);
// empty channel = the storefront hides the section, never fake contacts.
app.get('/api/storefront/settings', (req, res) => {
  const store = readStore();
  if (ensureStorefrontStore(store)) writeStore(store);
  res.json({ ok: true, settings: getPublicStorefrontSettings(store) });
});

app.patch('/api/storefront/owner/settings', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let settings;
  try {
    settings = updateStorefrontSettings(store, {
      whatsappNumber: req.body?.whatsappNumber,
      salesPhone: req.body?.salesPhone,
      noteAr: req.body?.noteAr,
      noteEn: req.body?.noteEn,
      noteFr: req.body?.noteFr,
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'invalid_whatsapp') return res.status(400).json({ error: 'رقم واتساب غير صالح — يجب أن يكون رقم هاتف جزائري (400)' });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.settings_updated',
    entity: 'storefront_settings',
    entityId: 'storefront',
    summaryAr: `تحديث قناة البيع: واتساب ${settings.whatsappNumber || '—'}، هاتف ${settings.salesPhone || '—'}`,
    summaryFr: `Canal de vente mis à jour : WhatsApp ${settings.whatsappNumber || '—'}, téléphone ${settings.salesPhone || '—'}`,
    summaryEn: `Sales channel updated: WhatsApp ${settings.whatsappNumber || '—'}, phone ${settings.salesPhone || '—'}`,
    details: { whatsappNumber: settings.whatsappNumber, salesPhone: settings.salesPhone },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, settings: getPublicStorefrontSettings(store) });
});

app.post('/api/storefront/owner/testimonials', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let testimonial;
  try {
    testimonial = addStoreTestimonial(store, {
      name: req.body?.name,
      shop: req.body?.shop,
      wilaya: req.body?.wilaya,
      textAr: req.body?.textAr,
      textEn: req.body?.textEn,
      textFr: req.body?.textFr,
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'invalid_testimonial') return res.status(400).json({ error: 'الشهادة تحتاج اسمًا ونصًا عربيًا (400)' });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.testimonial_added',
    entity: 'store_testimonial',
    entityId: testimonial.id,
    summaryAr: `إضافة شهادة زبون: ${testimonial.name}${testimonial.shop ? ` (${testimonial.shop})` : ''}`,
    summaryFr: `Témoignage ajouté : ${testimonial.name}`,
    summaryEn: `Testimonial added: ${testimonial.name}`,
    details: { testimonialId: testimonial.id, name: testimonial.name, shop: testimonial.shop, wilaya: testimonial.wilaya },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, testimonial });
});

app.delete('/api/storefront/owner/testimonials/:id', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  if (!removeStoreTestimonial(store, req.params.id)) {
    return res.status(404).json({ error: 'الشهادة غير موجودة (404)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.testimonial_removed',
    entity: 'store_testimonial',
    entityId: req.params.id,
    summaryAr: `حذف شهادة زبون ${req.params.id}`,
    summaryFr: `Témoignage supprimé ${req.params.id}`,
    summaryEn: `Testimonial removed ${req.params.id}`,
    details: { testimonialId: req.params.id },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true });
});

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

// Wave 9C — owner licensing console (HQ-only, same guard family as AI
// Company): KPIs/drill-downs over programLicenses + paid DZD transactions,
// program price/version editing (reflected on the public storefront), and
// manual license issuance for cash-on-install sales.
app.get('/api/storefront/owner/overview', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  if (ensureStorefrontStore(store)) writeStore(store);
  res.json({ ok: true, overview: summarizeOwnerLicensing(store) });
});

app.patch('/api/storefront/owner/programs/:id', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let program;
  try {
    program = updateStoreProgram(store, req.params.id, {
      priceDzd: req.body?.priceDzd,
      version: req.body?.version,
      installerSha256: req.body?.installerSha256,
      installerUrl: req.body?.installerUrl,
      installerSizeMb: req.body?.installerSizeMb,
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'program_not_found') return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    if (err instanceof StorefrontError && (err.code === 'invalid_price' || err.code === 'invalid_version' || err.code === 'invalid_sha256' || err.code === 'invalid_installer_url' || err.code === 'invalid_installer_size')) return res.status(400).json({ error: 'قيمة غير صالحة (400)' });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.program_updated',
    entity: 'store_program',
    entityId: program.id,
    summaryAr: `تحديث برنامج ${program.id} — السعر ${program.priceDzd} دج، الإصدار ${program.version}`,
    summaryFr: `Programme ${program.id} mis à jour — prix ${program.priceDzd} DA, version ${program.version}`,
    summaryEn: `Program ${program.id} updated — price ${program.priceDzd} DZD, version ${program.version}`,
    details: { programId: program.id, priceDzd: program.priceDzd, version: program.version, sample: program.sample },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, program });
});

app.post('/api/storefront/owner/licenses/issue', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const programId = String(req.body?.programId || '');
  const tenantId = String(req.body?.tenantId || '');
  if (!programId) return res.status(400).json({ error: 'programId مطلوب (400)' });
  if (!tenantId) return res.status(400).json({ error: 'tenantId مطلوب (400)' });
  const tenant = (Array.isArray(store.tenants) ? store.tenants : []).find((t) => t.id === tenantId);
  if (!tenant) return res.status(404).json({ error: 'المؤسسة غير موجودة (404)' });
  let issued;
  try {
    issued = issueManualLicense(store, {
      programId,
      tenantId,
      userEmail: String(req.body?.userEmail || ''),
      months: req.body?.months,
      deviceLabel: req.body?.deviceLabel || null,
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'program_not_found') return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.license_issued',
    entity: 'program_license',
    entityId: issued.license.id,
    summaryAr: `إصدار يدوي (${issued.mode}): ${issued.license.programId} للمؤسسة ${tenantId} حتى ${issued.license.endsAt.slice(0, 10)}`,
    summaryFr: `Émission manuelle (${issued.mode}) : ${issued.license.programId} pour ${tenantId} jusqu’au ${issued.license.endsAt.slice(0, 10)}`,
    summaryEn: `Manual issuance (${issued.mode}): ${issued.license.programId} for ${tenantId} until ${issued.license.endsAt.slice(0, 10)}`,
    details: { programId: issued.license.programId, tenantId, licenseId: issued.license.id, mode: issued.mode, endsAt: issued.license.endsAt },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(issued.mode === 'created' ? 201 : 200).json({ ok: true, license: issued.license, mode: issued.mode });
});

// Phase 8I — Cloud AI Provider config (HQ-only). The API key is write-only:
// responses carry only a masked hint (••••last4) and audits never include it.
app.get('/api/ai-provider/config', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensureAiProviderStore(store);
  writeStore(store);
  res.json({ ok: true, config: getPublicAiProviderConfig(store) });
});

app.put('/api/ai-provider/config', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let saved;
  try {
    saved = saveAiProviderConfig(store, {
      provider: req.body?.provider,
      endpoint: req.body?.endpoint,
      model: req.body?.model,
      apiKey: req.body?.apiKey,
      clearKey: Boolean(req.body?.clearKey),
    });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || 'إعدادات مزود غير صالحة (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_provider.config_updated',
    entity: 'ai_provider',
    entityId: saved.provider,
    summaryAr: `تحديث إعدادات مزود الذكاء السحابي (${saved.provider}) — المفتاح محمي ولا يظهر`,
    summaryFr: `Configuration du fournisseur IA cloud (${saved.provider}) mise à jour`,
    summaryEn: `Cloud AI provider configuration updated (${saved.provider}) — key protected`,
    details: { provider: saved.provider, model: saved.model, configured: saved.configured },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, config: saved });
});

app.delete('/api/ai-provider/config', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const cleared = clearAiProviderConfig(store);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_provider.config_cleared',
    entity: 'ai_provider',
    entityId: 'none',
    summaryAr: 'مسح إعدادات مزود الذكاء السحابي — العودة لقاعدة المعرفة',
    summaryFr: 'Fournisseur IA cloud effacé — retour à la base de connaissances',
    summaryEn: 'Cloud AI provider configuration cleared — back to knowledge base',
    details: {},
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, config: cleared });
});

app.post('/api/ai-provider/test', async (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  let config = getEffectiveProviderConfig(store);
  const cand = req.body?.candidate && typeof req.body.candidate === 'object' ? req.body.candidate : null;
  if (cand) {
    const provider = String(cand.provider || 'openai-compatible');
    if (!AI_PROVIDERS.includes(provider)) {
      return res.status(400).json({ ok: false, error: 'مزود غير مدعوم (400)' });
    }
    const defaults = PROVIDER_DEFAULTS[provider];
    config = {
      provider,
      endpoint: String(cand.endpoint || '').trim() || defaults.endpoint,
      model: String(cand.model || '').trim() || defaults.model,
      apiKey: String(cand.apiKey || '').trim() || String(ensureAiProviderStore(store).apiKey || ''),
    };
  }
  if (!config || !config.apiKey) {
    return res.json({ ok: false, error: 'provider_not_configured' });
  }
  const started = Date.now();
  const called = await callAiProvider(config, { message: 'Reply with exactly: OK', lang: 'en', context: {} });
  res.json({
    ok: called.ok,
    latencyMs: Date.now() - started,
    sample: called.ok ? String(called.answer).slice(0, 120) : undefined,
    error: called.ok ? undefined : called.error,
  });
});

// Phase 8N — Real notification providers (HQ-only). Secrets are write-only:
// responses carry only masked hints (••••last4) and audits never include them.
function requireNotifyHq(req, res) {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return null;
  if (!authCtx.token) {
    res.status(401).json({ error: 'Notification providers require an authenticated session (401).' });
    return null;
  }
  if (authCtx.tenant.id !== 'tnt-founder') {
    res.status(403).json({ error: 'إعدادات قنوات الإشعارات لفريق EL GOLEA فقط (403)' });
    return null;
  }
  return { store, authCtx };
}

app.get('/api/notify-provider/config', (req, res) => {
  const ctx = requireNotifyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensureNotifyStore(store);
  writeStore(store);
  res.json({ ok: true, config: getPublicNotifyConfig(store) });
});

app.put('/api/notify-provider/:channel', (req, res) => {
  const ctx = requireNotifyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const channel = String(req.params.channel || '');
  let saved;
  try {
    saved = saveNotifyChannelConfig(store, channel, req.body || {}, authCtx.user.email || 'hq');
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || 'إعدادات قناة غير صالحة (400)' });
  }
  const pub = saved.channels[channel];
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'notify.provider_saved',
    entity: 'notify_provider',
    entityId: channel,
    summaryAr: `تحديث قناة إشعارات ${channel} (${pub.provider}/${pub.source}) — الأسرار محمية ولا تظهر`,
    summaryFr: `Canal de notification ${channel} mis à jour (${pub.provider})`,
    summaryEn: `Notification channel ${channel} updated (${pub.provider}) — secrets protected`,
    details: { channel, provider: pub.provider, configured: pub.configured, source: pub.source },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, config: saved });
});

app.delete('/api/notify-provider/:channel', (req, res) => {
  const ctx = requireNotifyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const channel = String(req.params.channel || '');
  let saved;
  try {
    saved = clearNotifyChannel(store, channel, authCtx.user.email || 'hq');
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || 'قناة غير صالحة (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'notify.provider_cleared',
    entity: 'notify_provider',
    entityId: channel,
    summaryAr: `مسح قناة الإشعارات ${channel} — العودة للوضع الصندوقي الصادق`,
    summaryFr: `Canal de notification ${channel} effacé`,
    summaryEn: `Notification channel ${channel} cleared — back to honest sandbox`,
    details: { channel },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, config: saved });
});

app.post('/api/notify-provider/:channel/test', async (req, res) => {
  const ctx = requireNotifyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const channel = String(req.params.channel || '');
  if (!NOTIFY_CHANNELS.includes(channel)) {
    return res.status(400).json({ ok: false, error: 'قناة غير معروفة (400)' });
  }
  const started = Date.now();
  const result = await testNotifyChannel(store, channel, req.body?.target);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'notify.test_sent',
    entity: 'notify_provider',
    entityId: channel,
    summaryAr: `اختبار إرسال قناة ${channel} — ${result.ok ? 'نجح' : 'فشل'}`,
    summaryFr: `Test d'envoi canal ${channel} — ${result.ok ? 'OK' : 'échec'}`,
    summaryEn: `Channel ${channel} test send — ${result.ok ? 'succeeded' : 'failed'}`,
    details: { channel, ok: result.ok, provider: result.provider || null },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: result.ok, ref: result.ref, error: result.error, latencyMs: Date.now() - started, channel, provider: result.provider, source: result.source });
});

// Phase 8P — Developer Center (HQ-only): system/providence observability, audit explorer, sanitized backup.
function requireDevCenterHq(req, res) {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return null;
  if (!authCtx.token) {
    res.status(401).json({ error: 'Developer Center requires an authenticated session (401).' });
    return null;
  }
  if (authCtx.tenant.id !== 'tnt-founder') {
    res.status(403).json({ error: 'مركز التطوير لفريق EL GOLEA فقط (403)' });
    return null;
  }
  return { store, authCtx };
}

app.get('/api/dev-center/overview', (req, res) => {
  const ctx = requireDevCenterHq(req, res);
  if (!ctx) return;
  res.json({ ok: true, overview: getDevCenterOverview(ctx.store) });
});

app.get('/api/dev-center/audit', (req, res) => {
  const ctx = requireDevCenterHq(req, res);
  if (!ctx) return;
  const page = listDevAudit(ctx.store, {
    q: String(req.query.q || ''),
    action: String(req.query.action || ''),
    status: String(req.query.status || ''),
    tenantId: String(req.query.tenantId || ''),
    limit: Number(req.query.limit || 25),
    offset: Number(req.query.offset || 0),
  });
  res.json({ ok: true, ...page });
});

app.get('/api/dev-center/backup', (req, res) => {
  const ctx = requireDevCenterHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const backup = buildDevBackup(store);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'dev.backup_downloaded',
    entity: 'dev_center',
    entityId: 'store-backup',
    summaryAr: 'تنزيل نسخة احتياطية معقّمة من مركز التطوير (الأسرار محذوفة)',
    summaryFr: 'Sauvegarde assainie téléchargée depuis le Centre Développement',
    summaryEn: 'Sanitized backup downloaded from Developer Center (secrets redacted)',
    details: { schemaVersion: backup.schemaVersion, tenants: (store.tenants || []).length },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="elgolea-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '')}.json"`);
  res.send(JSON.stringify(backup, null, 2));
});

// Phase 8R — Auto Parts & Machinery Store (fitment/supersession/core/warranty).
function handleAutoPartsError(res, err) {
  return res.status(err instanceof AutoPartsError ? err.status : 400).json({ error: err.message || 'طلب قطع غيار غير صالح (400)' });
}

app.get('/api/auto-parts/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  res.json({ ok: true, ...buildAutoPartsOverview(store, authCtx.tenant.id) });
});

app.get('/api/auto-parts/search', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  const vehicle = {
    vehicleType: String(req.query.vehicleType || ''),
    make: String(req.query.make || ''),
    model: String(req.query.model || ''),
    year: req.query.year ? Number(req.query.year) : undefined,
    engine: String(req.query.engine || ''),
  };
  const parts = searchAutoParts(store, authCtx.tenant.id, {
    q: String(req.query.q || ''),
    category: String(req.query.category || ''),
    vehicle,
  });
  res.json({ ok: true, parts });
});

app.post('/api/auto-parts/parts', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  let part;
  try {
    part = createAutoPart(store, authCtx.tenant.id, req.body || {});
  } catch (err) {
    return handleAutoPartsError(res, err);
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id, user: authCtx.user,
    action: 'auto_parts.part_created', entity: 'auto_part', entityId: part.id,
    summaryAr: `إضافة قطعة غيار ${part.sku} (${part.nameAr}) — مخزون ${part.stockQty}`,
    summaryFr: `Pièce ajoutée ${part.sku}`, summaryEn: `Auto part created ${part.sku}`,
    details: { sku: part.sku, category: part.category, stockQty: part.stockQty },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, part });
});

app.patch('/api/auto-parts/parts/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  let part;
  try {
    part = patchAutoPart(store, authCtx.tenant.id, String(req.params.id || ''), req.body || {});
  } catch (err) {
    return handleAutoPartsError(res, err);
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id, user: authCtx.user,
    action: 'auto_parts.part_updated', entity: 'auto_part', entityId: part.id,
    summaryAr: `تحديث القطعة ${part.sku} — المخزون ${part.stockQty}، السعر ${part.salePriceDzd} دج`,
    summaryFr: `Pièce mise à jour ${part.sku}`, summaryEn: `Auto part updated ${part.sku}`,
    details: { sku: part.sku, stockQty: part.stockQty, salePriceDzd: part.salePriceDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, part });
});

app.post('/api/auto-parts/vehicles', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  let vehicle;
  try {
    vehicle = createAutoVehicle(store, authCtx.tenant.id, req.body || {});
  } catch (err) {
    return handleAutoPartsError(res, err);
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id, user: authCtx.user,
    action: 'auto_parts.vehicle_created', entity: 'auto_vehicle', entityId: vehicle.id,
    summaryAr: `تسجيل مركبة ${vehicle.make} ${vehicle.model} ${vehicle.year} (${vehicle.plate || 'بدون لوحة'})`,
    summaryFr: `Véhicule enregistré ${vehicle.make} ${vehicle.model}`, summaryEn: `Vehicle registered ${vehicle.make} ${vehicle.model}`,
    details: { vehicleType: vehicle.vehicleType, plate: vehicle.plate },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, vehicle });
});

app.post('/api/auto-parts/sales', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  let sale;
  try {
    sale = createAutoPartSale(store, authCtx.tenant.id, {
      lines: req.body?.lines || [],
      vehicleId: req.body?.vehicleId || null,
      clientName: req.body?.clientName || '',
      paymentMethod: req.body?.paymentMethod || 'cash',
      createdBy: authCtx.user.email || 'system',
    });
  } catch (err) {
    return handleAutoPartsError(res, err);
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id, user: authCtx.user,
    action: 'auto_parts.sale_created', entity: 'auto_part_sale', entityId: sale.id,
    summaryAr: `بيع قطع غيار ${sale.invoiceNo} — ${sale.totalDzd} دج (منها ${sale.coreTotalDzd} دج استرجاع قلب معلّق)`,
    summaryFr: `Vente pièces ${sale.invoiceNo}`, summaryEn: `Auto parts sale ${sale.invoiceNo}`,
    details: { invoiceNo: sale.invoiceNo, totalDzd: sale.totalDzd, coreTotalDzd: sale.coreTotalDzd, profitDzd: sale.profitDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, sale });
});

app.post('/api/auto-parts/core-returns', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  let result;
  try {
    result = recordCoreReturn(store, authCtx.tenant.id, {
      saleId: req.body?.saleId || '',
      partId: req.body?.partId || '',
      qty: req.body?.qty ?? 1,
      grade: req.body?.grade || 'rebuildable',
      idempotencyKey: req.body?.idempotencyKey || null,
    });
  } catch (err) {
    return handleAutoPartsError(res, err);
  }
  if (!result.deduped) {
    recordAudit(store, {
      organizationId: authCtx.tenant.id, user: authCtx.user,
      action: 'auto_parts.core_returned', entity: 'auto_core_return', entityId: result.record.id,
      summaryAr: `استرجاع قلب ${result.record.sku} ×${result.record.qty} (${result.record.grade}) — رصيد ${result.record.creditDzd} دج`,
      summaryFr: `Retour de pièce ${result.record.sku}`, summaryEn: `Core returned ${result.record.sku}`,
      details: { sku: result.record.sku, creditDzd: result.record.creditDzd, outstandingDzd: result.outstandingDzd },
      ip: getClientIp(req),
    });
    writeStore(store);
  }
  res.status(result.deduped ? 200 : 201).json({ ok: true, deduped: result.deduped, coreReturn: result.record, outstandingDzd: result.outstandingDzd });
});

// Phase 8Q — Customer Portal: the caller's own subscription self-service view.
app.get('/api/portal/my-subscription', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Customer portal requires an authenticated session (401).' });
  }
  res.json({ ok: true, portal: getMySubscription(store, authCtx.tenant) });
});

// Phase 8K — Public customer pricing (read-only catalog + pure-math quote &
// advisor). No PII, no mutations: safe without a session for prospects.
app.get('/api/pricing/products', (req, res) => {
  res.json({ ok: true, products: listProducts() });
});

app.get('/api/pricing/products/:key', (req, res) => {
  const comparison = getProductComparison(req.params.key);
  if (!comparison) return res.status(404).json({ error: 'المنتج غير موجود (404)' });
  res.json({ ok: true, comparison });
});

app.post('/api/pricing/quote', (req, res) => {
  const comparison = getProductComparison(String(req.body?.productKey || ''));
  if (!comparison) return res.status(404).json({ error: 'المنتج غير موجود (404)' });
  const tier = comparison.tiers.find((t) => t.key === String(req.body?.tierKey || 'basic')) || comparison.tiers[0];
  const addonKeys = Array.isArray(req.body?.addonKeys) ? req.body.addonKeys : [];
  const { unknown } = normalizeAddonKeys(addonKeys);
  if (unknown.length) return res.status(400).json({ error: `إضافات غير معروفة: ${unknown.join(', ')} (400)` });
  let promoPercent = 0;
  if (req.body?.promoCode) {
    const store = readStore();
    const promo = findPromo(store, req.body.promoCode);
    if (!promo) return res.status(404).json({ error: 'كود الخصم غير موجود (404)' });
    if (!promoUsable(promo).ok) return res.status(400).json({ error: 'كود الخصم غير متاح حالياً (400)' });
    promoPercent = promo.percent;
  }
  const quote = quoteForPlan(tier.planCode, addonKeys, promoPercent);
  res.json({ ok: true, quote: { ...quote, tierKey: tier.key, productKey: comparison.product.key } });
});

app.post('/api/pricing/recommend', (req, res) => {
  const recommendation = recommendPlan(String(req.body?.productKey || ''), req.body?.needs || {});
  if (!recommendation) return res.status(404).json({ error: 'المنتج غير موجود (404)' });
  res.json({ ok: true, recommendation });
});

// Phase 8L — Checkout intents: pricing page -> billing pay (tenant self-service).
function requirePricingSession(req, res) {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return null;
  if (!authCtx.token) {
    res.status(401).json({ error: 'يلزم تسجيل الدخول لإتمام الاشتراك (401)' });
    return null;
  }
  return { store, authCtx };
}

app.post('/api/pricing/checkout-intent', (req, res) => {
  const ctx = requirePricingSession(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let intent;
  try {
    intent = createCheckoutIntent(store, {
      tenant: authCtx.tenant,
      productKey: req.body?.productKey,
      tierKey: req.body?.tierKey,
      addonKeys: req.body?.addonKeys,
      promoCode: req.body?.promoCode || null,
      period: req.body?.period,
      gateway: req.body?.gateway,
    });
  } catch (err) {
    return res.status(err instanceof PricingError ? err.status : 400).json({ error: err.message || 'خطأ (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'pricing.checkout_intent_created',
    entity: 'checkout_intent',
    entityId: intent.id,
    summaryAr: `طلب اشتراك جديد: ${intent.productNameAr} — خطة ${intent.tierNameAr} (${intent.period}) بمبلغ ${intent.amountDzd} دج`,
    summaryFr: `Nouvelle demande: ${intent.productNameEn} ${intent.tierNameEn} (${intent.period}) — ${intent.amountDzd} DA`,
    summaryEn: `New checkout intent: ${intent.productNameEn} ${intent.tierNameEn} (${intent.period}) — ${intent.amountDzd} DZD`,
    details: { intentId: intent.id, productKey: intent.productKey, tierKey: intent.tierKey, planCode: intent.planCode, addonKeys: intent.addonKeys, promoCode: intent.promoCode, period: intent.period, amountDzd: intent.amountDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, intent });
});

app.get('/api/pricing/checkout-intents', (req, res) => {
  const ctx = requirePricingSession(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const isHq = authCtx.tenant.id === 'tnt-founder';
  res.json({ ok: true, intents: listCheckoutIntents(store, isHq ? null : authCtx.tenant.id, { pendingOnly: req.query.all !== '1' }) });
});

app.get('/api/pricing/checkout-intent/:id', (req, res) => {
  const ctx = requirePricingSession(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const intent = getCheckoutIntent(store, req.params.id);
  if (!intent) return res.status(404).json({ error: 'طلب الاشتراك غير موجود (404)' });
  if (intent.tenantId !== authCtx.tenant.id && authCtx.tenant.id !== 'tnt-founder') {
    return res.status(403).json({ error: 'طلب الاشتراك يخص مؤسسة أخرى (403)' });
  }
  res.json({ ok: true, intent });
});

// Phase 8J — Pricing catalog, quotes, paid add-ons, platform promos & finance
// summary (HQ-only). Add-ons are % uplifts on the plan base; promos are % off.
app.get('/api/platform/pricing/catalog', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensurePricingStore(store);
  writeStore(store);
  res.json({ ok: true, catalog: pricingCatalog(), promos: listPlatformPromos(store) });
});

app.post('/api/platform/pricing/quote', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  const addonKeys = Array.isArray(req.body?.addonKeys) ? req.body.addonKeys : [];
  const { unknown } = normalizeAddonKeys(addonKeys);
  if (unknown.length) return res.status(400).json({ error: `إضافات غير معروفة: ${unknown.join(', ')} (400)` });
  let promoPercent = 0;
  if (req.body?.promoCode) {
    const promo = findPromo(store, req.body.promoCode);
    if (!promo) return res.status(404).json({ error: 'كود الخصم غير موجود (404)' });
    const usable = promoUsable(promo);
    if (!usable.ok) return res.status(400).json({ error: `كود الخصم غير متاح (${usable.reason}) (400)` });
    promoPercent = promo.percent;
  }
  const baseOverride = Number(req.body?.baseDzdMonthly);
  const quote = Number.isFinite(baseOverride) && baseOverride > 0
    ? { planCode: String(req.body?.planCode || 'CUSTOM'), ...computeQuote({ baseDzdMonthly: baseOverride, addonKeys, promoPercent }) }
    : quoteForPlan(String(req.body?.planCode || 'BUSINESS'), addonKeys, promoPercent);
  res.json({ ok: true, quote });
});

app.get('/api/platform/finance', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  res.json({ ok: true, finance: summarizeFinance(store) });
});

app.get('/api/platform/promos', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  res.json({ ok: true, promos: listPlatformPromos(store) });
});

app.post('/api/platform/promos', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let promo;
  try {
    promo = createPlatformPromo(store, req.body || {});
  } catch (err) {
    return res.status(err instanceof PricingError ? err.status : 400).json({ error: err.message || 'كود خصم غير صالح (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'pricing.promo_created',
    entity: 'platform_promo',
    entityId: promo.code,
    summaryAr: `إنشاء كود خصم ${promo.code} (−${promo.percent}%) — صالح حتى ${promo.expiresAt.slice(0, 10)}`,
    summaryFr: `Code promo ${promo.code} (−${promo.percent}%) créé — valide jusqu'au ${promo.expiresAt.slice(0, 10)}`,
    summaryEn: `Promo code ${promo.code} (−${promo.percent}%) created — valid until ${promo.expiresAt.slice(0, 10)}`,
    details: { code: promo.code, percent: promo.percent, maxUses: promo.maxUses, expiresAt: promo.expiresAt },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, promo });
});

app.post('/api/platform/promos/:code/toggle', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let promo;
  try {
    promo = setPromoActive(store, req.params.code, Boolean(req.body?.active));
  } catch (err) {
    return res.status(err instanceof PricingError ? err.status : 400).json({ error: err.message || 'خطأ (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'pricing.promo_toggled',
    entity: 'platform_promo',
    entityId: promo.code,
    summaryAr: `كود الخصم ${promo.code} ← ${promo.active ? 'مفعّل' : 'موقوف'}`,
    summaryFr: `Code promo ${promo.code} ← ${promo.active ? 'activé' : 'désactivé'}`,
    summaryEn: `Promo code ${promo.code} ← ${promo.active ? 'enabled' : 'disabled'}`,
    details: { code: promo.code, active: promo.active },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, promo });
});

app.post('/api/platform/promos/apply', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let result;
  try {
    result = applyPromoToTenant(store, { code: req.body?.code, tenantId: req.body?.tenantId });
  } catch (err) {
    return res.status(err instanceof PricingError ? err.status : 400).json({ error: err.message || 'خطأ (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'pricing.promo_applied',
    entity: 'platform_promo',
    entityId: result.promo.code,
    summaryAr: `تطبيق كود ${result.promo.code} (−${result.promo.percent}%) على ${result.pricing.tenantId} — السعر الشهري الآن ${result.pricing.monthlyDzd} دج`,
    summaryFr: `Code ${result.promo.code} appliqué à ${result.pricing.tenantId} — mensuel : ${result.pricing.monthlyDzd} DA`,
    summaryEn: `Promo ${result.promo.code} applied to ${result.pricing.tenantId} — monthly now ${result.pricing.monthlyDzd} DZD`,
    details: { code: result.promo.code, tenantId: result.pricing.tenantId, percent: result.promo.percent, monthlyDzd: result.pricing.monthlyDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, promo: result.promo, pricing: result.pricing });
});

app.put('/api/platform/tenants/:tenantId/addons', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let pricing;
  try {
    pricing = setTenantAddons(store, req.params.tenantId, Array.isArray(req.body?.addonKeys) ? req.body.addonKeys : []);
  } catch (err) {
    return res.status(err instanceof PricingError ? err.status : 400).json({ error: err.message || 'خطأ (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'pricing.addons_updated',
    entity: 'tenant',
    entityId: pricing.tenantId,
    summaryAr: `تحديث إضافات ${pricing.tenantId}: [${pricing.addonKeys.join(', ') || '—'}] — الشهري ${pricing.monthlyDzd} دج`,
    summaryFr: `Options ${pricing.tenantId} : [${pricing.addonKeys.join(', ') || '—'}] — mensuel ${pricing.monthlyDzd} DA`,
    summaryEn: `Add-ons for ${pricing.tenantId}: [${pricing.addonKeys.join(', ') || '—'}] — monthly ${pricing.monthlyDzd} DZD`,
    details: { tenantId: pricing.tenantId, addonKeys: pricing.addonKeys, monthlyDzd: pricing.monthlyDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, pricing });
});

app.post('/api/platform/launch-preflight', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Launch preflight requires an authenticated session (401).' });
  ensureLaunchStore(store);
  const preflight = runLaunchPreflight(store, authCtx.tenant.id);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'launch.preflight_run',
    entity: 'launch_preflight',
    entityId: preflight.preflightId,
    summaryAr: `تشغيل فحص الجاهزية للإطلاق — الدرجة ${preflight.scorePct}% · الحكم: ${preflight.verdict} · كل الفحوص: ${preflight.allChecksPassed ? 'ناجحة' : 'تحذيرات'}`,
    summaryFr: `Préflight lancement — ${preflight.scorePct}% · ${preflight.verdict}`,
    summaryEn: `Launch preflight run — score ${preflight.scorePct}% · verdict ${preflight.verdict} · allChecksPassed=${preflight.allChecksPassed}`,
    details: { preflightId: preflight.preflightId, scorePct: preflight.scorePct, verdict: preflight.verdict, counts: preflight.counts },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, preflight });
});

// 5) AI Builder Track 2 — Sandboxed Change Proposal & Human Approval Queue
app.get('/api/ai-builder/sandbox/proposals', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;
  const proposals = filterByTenant(store.aiSandboxProposals, authCtx.tenant.id);
  res.json({ ok: true, proposals });
});

app.post('/api/ai-builder/sandbox/proposals', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;
  const promptSummary = String(req.body?.promptSummary || '').trim();
  if (!promptSummary) {
    return res.status(400).json({ error: 'يرجى كتابة وصف الميزة المقترحة للـ Sandbox' });
  }
  const proposal = buildSandboxProposal({
    targetAppId: req.body?.targetAppId || 'app-ai-builder',
    titleAr: req.body?.titleAr,
    titleEn: req.body?.titleEn,
    promptSummary,
    requestedBy: authCtx.user.email,
  });
  proposal.tenantId = authCtx.tenant.id;
  store.aiSandboxProposals = store.aiSandboxProposals || [];
  store.aiSandboxProposals.unshift(proposal);

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_builder.sandbox_proposed',
    entity: 'ai_sandbox_proposal',
    entityId: proposal.id,
    summaryAr: `إنشاء مقترح ميزة معزول في المسار 2 (${proposal.proposalCode}) — بانتظار المراجعة البشرية دون تعديل الإنتاج`,
    summaryFr: `Création d’une proposition Sandbox Volet 2 (${proposal.proposalCode}) — en attente de validation humaine`,
    summaryEn: `Created Track 2 sandboxed feature proposal (${proposal.proposalCode}) — pending human approval (production DB untouched)`,
    details: { targetAppId: proposal.targetAppId, touchesProductionDbDirectly: false },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, proposal, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/ai-builder/sandbox/proposals/:id/review', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const proposal = (store.aiSandboxProposals || []).find((p) => p.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, proposal)) return;

  const nextStatus = String(req.body?.status || '').trim();
  if (!['approved', 'changes_requested', 'rejected'].includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة المراجعة يجب أن تكون approved أو changes_requested أو rejected' });
  }

  proposal.status = nextStatus;
  proposal.reviewedBy = `${authCtx.user.fullName} (${authCtx.user.role})`;
  proposal.reviewNote = String(req.body?.reviewNote || '').trim() || null;
  proposal.reviewedAt = new Date().toISOString();
  proposal.touchesProductionDbDirectly = false;

  pushTenantNotification(store, authCtx.tenant.id, {
    severity: nextStatus === 'approved' ? 'success' : nextStatus === 'rejected' ? 'warning' : 'info',
    category: 'ai_builder',
    titleAr: `تحديث مراجعة Sandbox (${proposal.proposalCode}): ${nextStatus}`,
    titleEn: `Sandbox Review Updated (${proposal.proposalCode}): ${nextStatus}`,
    messageAr: proposal.reviewNote || proposal.titleAr,
    messageEn: proposal.reviewNote || proposal.titleEn,
    targetTab: 'ai_builder',
  });

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_builder.sandbox_reviewed',
    entity: 'ai_sandbox_proposal',
    entityId: proposal.id,
    summaryAr: `مراجعة بشرية لمقترح المسار 2 (${proposal.proposalCode}): ${nextStatus} — بيئة الإنتاج لم تُمس`,
    summaryFr: `Validation humaine Sandbox Volet 2 (${proposal.proposalCode}) : ${nextStatus} — production intacte`,
    summaryEn: `Human review on Track 2 sandbox proposal (${proposal.proposalCode}): ${nextStatus} — production DB untouched`,
    details: { status: nextStatus, reviewNote: proposal.reviewNote, touchesProductionDbDirectly: false },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, proposal, state: buildHydratedResponse(store, authCtx, req) });
});

// ============================================================================
// PHASE 6 (WAVE 6A + 6B) — EL GOLEA DEV HERITAGE COMMERCE & POS PRO SUITE
// ============================================================================

app.get('/api/commerce-pro/tafqeet', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const amount = Number(req.query?.amount ?? 0);
  const currency = ['DZD', 'USD', 'EUR'].includes(String(req.query?.currency || 'DZD').toUpperCase())
    ? String(req.query.currency).toUpperCase()
    : 'DZD';
  const wordsAr = formatArabicTafqeet(amount, currency);
  res.json({ ok: true, amount, currency, wordsAr });
});

app.get('/api/commerce-pro/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const nisabDzd = Number(req.query?.nisabDzd || 120000);
  const zakatPreview = computeZakatPreview(store, tenantId, nisabDzd);
  const supermarketRadar = getSupermarketRadar(store, tenantId);
  const flexyOperators = getFlexyOperatorsForTenant(store, tenantId);
  const flexyLedger = filterByTenant(store.bizflowFlexyLedger, tenantId).slice(0, 80);
  const parkedSales = filterByTenant(store.bizflowParkedSales, tenantId);
  const cashSessions = filterByTenant(store.bizflowCashSessions, tenantId);
  const returns = filterByTenant(store.bizflowReturns, tenantId);
  const approvals = filterByTenant(store.bizflowApprovals, tenantId);
  const proRecords = filterByTenant(store.bizflowProRecords, tenantId).slice(0, 150);

  const byType = (t) => proRecords.filter((r) => r.recordType === t);
  const activeCashSession = cashSessions.find((s) => s.status === 'open') || null;
  const flexyTotalBalanceDzd = flexyOperators.reduce((a, o) => a + Number(o.balanceDzd || 0), 0);
  const flexyTotalCommissionDzd = flexyLedger.filter((l) => l.txType === 'sell').reduce((a, l) => a + Number(l.commissionDzd || 0), 0);

  const summary = {
    parkedSalesCount: parkedSales.filter((p) => p.status === 'parked').length,
    activeCashSessionNo: activeCashSession?.sessionNo || null,
    openApprovalsCount: approvals.filter((a) => a.status === 'pending').length,
    returnsCount: returns.length,
    flexyTotalBalanceDzd,
    flexyTotalCommissionDzd,
    usedPhonesCount: byType('used_phone').length,
    imeiBlacklistCount: byType('imei_blacklist').length,
    fashionVariantsCount: byType('fashion_variant').length,
    preOrdersCount: byType('pre_order').length,
    pendingCcpCount: byType('ccp_payment').filter((c) => c.status === 'PENDING_VERIFICATION').length,
    activeWarrantiesCount: byType('warranty').length,
    bookstoreServicesCount: byType('bookstore_service').length,
    zakatDueDzd: zakatPreview.zakatDueDzd,
    supermarketExpiringCount: supermarketRadar.expiringSoon.length + supermarketRadar.expired.length,
  };

  res.json({
    ok: true,
    summary,
    parkedSales,
    cashSessions,
    activeCashSession,
    returns,
    approvals,
    flexyOperators,
    flexyLedger,
    usedPhones: byType('used_phone'),
    imeiBlacklist: byType('imei_blacklist'),
    fashionVariants: byType('fashion_variant'),
    preOrders: byType('pre_order'),
    ccpPayments: byType('ccp_payment'),
    warranties: byType('warranty'),
    bookstoreServices: byType('bookstore_service'),
    loyaltyLedger: byType('loyalty_tx'),
    zakatHistory: byType('zakat_record'),
    zakatPreview,
    supermarketRadar,
  });
});

// 1) Parked Sales (Hold & Recall — QuincailleriePro heritage: ZERO stock mutation while held)
app.post('/api/commerce-pro/parked-sales', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const label = String(req.body?.label || '').trim();
  const clientName = String(req.body?.clientName || 'زبون نقدي').trim();
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  if (!label || rawItems.length === 0) {
    return res.status(400).json({ error: 'يرجى إدخال عنوان الفاتورة المعلّقة وعنصر واحد على الأقل' });
  }

  const tenantProducts = filterByTenant(store.retailProducts, tenantId);
  let subtotalUsd = 0;
  let itemCount = 0;
  const items = [];
  for (const it of rawItems) {
    const prod = tenantProducts.find((p) => p.id === it.productId);
    if (!prod) {
      return res.status(404).json({ error: `المنتج المطلوب غير موجود ضمن مؤسستك: ${it.productId}` });
    }
    const qty = Math.max(1, Number(it.qty || 1));
    const unitPriceUsd = Number(it.unitPriceUsd ?? prod.price ?? 0);
    subtotalUsd += qty * unitPriceUsd;
    itemCount += qty;
    items.push({ productId: prod.id, nameAr: prod.nameAr, qty, unitPriceUsd });
  }

  const parked = {
    id: randomId('prk'),
    tenantId,
    parkCode: generateCode('PRK'),
    label,
    clientName,
    items,
    itemCount,
    subtotalUsd: Math.round(subtotalUsd * 100) / 100,
    status: 'parked',
    stockMutated: false,
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowParkedSales.unshift(parked);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.sale_parked',
    entity: 'bizflow_parked_sale',
    entityId: parked.id,
    summaryAr: `تعليق فاتورة نقطة بيع (${parked.parkCode}) — ${parked.label} (بدون خصم من المخزون)`,
    summaryFr: `Mise en attente ticket POS (${parked.parkCode}) — ${parked.label} (stock inchangé)`,
    summaryEn: `Parked POS cart (${parked.parkCode}) — ${parked.label} (zero stock deduction)`,
    details: { itemCount: parked.itemCount, subtotalUsd: parked.subtotalUsd, stockMutated: false },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, parkedSale: parked, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/parked-sales/:id/recall', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensurePhase6Store(store);
  const tenantId = authCtx.tenant.id;
  const parked = store.bizflowParkedSales.find((p) => p.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, parked)) return;
  if (parked.status !== 'parked') {
    return res.status(400).json({ error: 'هذه الفاتورة المعلّقة مغلقة أو مسترجعة مسبقاً' });
  }

  const completeCheckout = Boolean(req.body?.completeCheckout);
  let createdSale = null;
  if (completeCheckout) {
    const tenantProducts = filterByTenant(store.retailProducts, tenantId);
    for (const it of parked.items) {
      const prod = tenantProducts.find((p) => p.id === it.productId);
      if (!prod || Number(prod.stock || 0) < it.qty) {
        return res.status(400).json({ error: `المخزون غير كافٍ لإتمام الفاتورة المعلّقة (${it.nameAr})` });
      }
    }
    for (const it of parked.items) {
      const prod = tenantProducts.find((p) => p.id === it.productId);
      prod.stock = Number(prod.stock) - it.qty;
      recordStockMovement(store, {
        tenantId,
        product: prod,
        type: 'out',
        qty: it.qty,
        reason: `إتمام فاتورة معلّقة مسترجعة ${parked.parkCode}`,
        createdBy: authCtx.user.email,
      });
    }
    const invoiceNo = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
    createdSale = {
      id: `sale-${Date.now()}`,
      tenantId,
      invoiceNo,
      clientName: parked.clientName,
      items: parked.items,
      totalUsd: parked.subtotalUsd,
      paymentMethod: req.body?.paymentMethod || 'cash',
      tafqeetAr: formatArabicTafqeet(Math.round(parked.subtotalUsd * 135), 'DZD'),
      createdAt: new Date().toISOString(),
    };
    store.retailSales.unshift(createdSale);
    parked.status = 'recalled';
  } else {
    parked.status = 'recalled';
  }

  parked.recalledAt = new Date().toISOString();
  parked.recalledBy = authCtx.user.email;
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: completeCheckout ? 'commerce_pro.parked_checked_out' : 'commerce_pro.parked_recalled',
    entity: 'bizflow_parked_sale',
    entityId: parked.id,
    summaryAr: completeCheckout
      ? `استرجاع وإتمام الفاتورة المعلّقة (${parked.parkCode}) — خُصم المخزون وصُدرت الفاتورة ${createdSale?.invoiceNo}`
      : `استرجاع الفاتورة المعلّقة (${parked.parkCode}) إلى نقطة البيع`,
    summaryFr: `Rappel ticket en attente (${parked.parkCode})`,
    summaryEn: `Recalled parked POS sale (${parked.parkCode})`,
    details: { completeCheckout, saleId: createdSale?.id || null },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, parkedSale: parked, sale: createdSale, state: buildHydratedResponse(store, authCtx, req) });
});

// 2) Cash Register Sessions (Open & Close + Variance — LibrairiePro & QuincailleriePro heritage)
app.post('/api/commerce-pro/cash-sessions/open', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const existingOpen = store.bizflowCashSessions.find((s) => s.tenantId === tenantId && s.status === 'open');
  if (existingOpen) {
    return res.status(409).json({ error: `توجد جلسة صندوق مفتوحة بالفعل (${existingOpen.sessionNo}) — أغلقها أولاً` });
  }
  const openingFloatDzd = Math.max(0, Number(req.body?.openingFloatDzd ?? 0));
  const cashierName = String(req.body?.cashierName || authCtx.user.fullName || 'أمين الصندوق').trim();
  const branchName = String(req.body?.branchName || authCtx.user.branchName || 'الفرع الرئيسي').trim();
  const now = new Date().toISOString();

  const session = {
    id: randomId('csh'),
    tenantId,
    sessionNo: generateCode('CSH'),
    cashierName,
    branchName,
    openingFloatDzd,
    cashSalesDzd: 0,
    expectedCashDzd: openingFloatDzd,
    countedCashDzd: null,
    varianceDzd: null,
    status: 'open',
    openedAt: now,
    closedAt: null,
  };
  store.bizflowCashSessions.unshift(session);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.cash_session_opened',
    entity: 'bizflow_cash_session',
    entityId: session.id,
    summaryAr: `فتح صندوق الكاشير (${session.sessionNo}) — عهدة افتتاحية ${openingFloatDzd} دج`,
    summaryFr: `Ouverture de caisse (${session.sessionNo}) — fond ${openingFloatDzd} DZD`,
    summaryEn: `Opened cash register session (${session.sessionNo}) — float ${openingFloatDzd} DZD`,
    details: { openingFloatDzd, cashierName },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, session, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/cash-sessions/:id/close', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensurePhase6Store(store);
  const session = store.bizflowCashSessions.find((s) => s.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, session)) return;
  if (session.status !== 'open') {
    return res.status(400).json({ error: 'جلسة الصندوق مغلقة مسبقاً' });
  }
  const countedCashDzd = Number(req.body?.countedCashDzd);
  if (!Number.isFinite(countedCashDzd) || countedCashDzd < 0) {
    return res.status(400).json({ error: 'يرجى إدخال المبلغ النقدي المحصي فعلياً في الصندوق (دج)' });
  }
  if (req.body?.cashSalesDzd !== undefined && Number.isFinite(Number(req.body.cashSalesDzd))) {
    session.cashSalesDzd = Math.max(0, Number(req.body.cashSalesDzd));
  }
  session.expectedCashDzd = Number(session.openingFloatDzd || 0) + Number(session.cashSalesDzd || 0);
  session.countedCashDzd = Math.round(countedCashDzd * 100) / 100;
  session.varianceDzd = Math.round((session.countedCashDzd - session.expectedCashDzd) * 100) / 100;
  session.status = 'closed';
  session.closedAt = new Date().toISOString();
  session.closedBy = authCtx.user.email;

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'commerce_pro.cash_session_closed',
    entity: 'bizflow_cash_session',
    entityId: session.id,
    summaryAr: `إغلاق صندوق الكاشير (${session.sessionNo}) — الفارق: ${session.varianceDzd} دج`,
    summaryFr: `Clôture de caisse (${session.sessionNo}) — écart: ${session.varianceDzd} DZD`,
    summaryEn: `Closed cash register session (${session.sessionNo}) — variance: ${session.varianceDzd} DZD`,
    details: { expectedCashDzd: session.expectedCashDzd, countedCashDzd: session.countedCashDzd, varianceDzd: session.varianceDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, session, state: buildHydratedResponse(store, authCtx, req) });
});

// 3) Tamper-Proof Sales Returns (LibrairiePro & QuincailleriePro heritage)
app.post('/api/commerce-pro/returns', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const idempotencyKey = String(req.body?.idempotencyKey || '').trim() || null;
  if (idempotencyKey) {
    const dup = store.bizflowReturns.find((r) => r.tenantId === tenantId && r.idempotencyKey === idempotencyKey);
    if (dup) {
      return res.status(200).json({ ok: true, idempotentReplay: true, returnRecord: dup, state: buildHydratedResponse(store, authCtx, req) });
    }
  }

  const invoiceNo = String(req.body?.invoiceNo || '').trim();
  const productId = String(req.body?.productId || '').trim();
  const qty = Math.max(1, Number(req.body?.qty || 1));
  const reason = String(req.body?.reason || '').trim();
  if (!invoiceNo || !productId || !reason) {
    return res.status(400).json({ error: 'يرجى تحديد رقم الفاتورة والمنتج وسبب الإرجاع' });
  }

  const prod = (store.retailProducts || []).find((p) => p.id === productId);
  if (!assertSameTenantOrHq(req, res, authCtx, prod)) return;
  const refundAmountUsd = Number(req.body?.refundAmountUsd ?? (Number(prod.price || 0) * qty));

  prod.stock = Number(prod.stock || 0) + qty;
  recordStockMovement(store, {
    tenantId,
    product: prod,
    type: 'in',
    qty,
    reason: `مرتجع مبيعات فاتورة ${invoiceNo} — ${reason}`,
    createdBy: authCtx.user.email,
  });

  const returnRecord = {
    id: randomId('ret'),
    tenantId,
    returnNo: generateCode('RET'),
    invoiceNo,
    saleId: req.body?.saleId || null,
    productId: prod.id,
    productNameAr: prod.nameAr,
    qty,
    refundAmountUsd: Math.round(refundAmountUsd * 100) / 100,
    reason,
    managerApproved: Boolean(req.body?.managerApproved ?? true),
    restocked: true,
    idempotencyKey,
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowReturns.unshift(returnRecord);

  // Deduct from open cash session if cash refund requested
  const activeSession = store.bizflowCashSessions.find((s) => s.tenantId === tenantId && s.status === 'open');
  if (activeSession && req.body?.refundFromCash) {
    activeSession.cashSalesDzd = Math.max(0, Number(activeSession.cashSalesDzd || 0) - Math.round(refundAmountUsd * 135));
    activeSession.expectedCashDzd = Number(activeSession.openingFloatDzd || 0) + Number(activeSession.cashSalesDzd || 0);
  }

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.return_recorded',
    entity: 'bizflow_return',
    entityId: returnRecord.id,
    summaryAr: `تسجيل مرتجع مبيعات (${returnRecord.returnNo}) لفاتورة ${invoiceNo} — إرجاع ${qty} من ${prod.nameAr} للمخزون`,
    summaryFr: `Retour enregistré (${returnRecord.returnNo}) pour facture ${invoiceNo}`,
    summaryEn: `Tamper-proof sales return recorded (${returnRecord.returnNo}) for invoice ${invoiceNo}`,
    details: { qty, refundAmountUsd: returnRecord.refundAmountUsd, reason, restocked: true },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, returnRecord, state: buildHydratedResponse(store, authCtx, req) });
});

// 4) Idempotent Manager Approvals Gate (ElectroMeublePro/ApprovalService heritage)
app.post('/api/commerce-pro/approvals', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const summaryAr = String(req.body?.summaryAr || '').trim();
  const requestType = String(req.body?.requestType || 'discount_override').trim();
  const idempotencyKey = String(req.body?.idempotencyKey || '').trim() || null;
  if (!summaryAr) {
    return res.status(400).json({ error: 'يرجى كتابة تفاصيل طلب موافقة المدير' });
  }
  if (idempotencyKey) {
    const existing = store.bizflowApprovals.find((a) => a.tenantId === tenantId && a.idempotencyKey === idempotencyKey);
    if (existing) {
      return res.status(200).json({ ok: true, idempotentReplay: true, approval: existing, state: buildHydratedResponse(store, authCtx, req) });
    }
  }
  const approval = {
    id: randomId('apr'),
    tenantId,
    requestCode: generateCode('APR'),
    requestType,
    summaryAr,
    amountUsd: Math.max(0, Number(req.body?.amountUsd || 0)),
    idempotencyKey,
    status: 'pending',
    requestedBy: authCtx.user.email,
    decidedBy: null,
    decisionNote: null,
    createdAt: new Date().toISOString(),
  };
  store.bizflowApprovals.unshift(approval);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.approval_requested',
    entity: 'bizflow_approval',
    entityId: approval.id,
    summaryAr: `طلب موافقة إدارية (${approval.requestCode}) — ${summaryAr}`,
    summaryFr: `Demande d'approbation gérant (${approval.requestCode})`,
    summaryEn: `Manager approval requested (${approval.requestCode})`,
    details: { requestType, amountUsd: approval.amountUsd, idempotencyKey },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, approval, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/commerce-pro/approvals/:id/decide', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  ensurePhase6Store(store);
  const approval = store.bizflowApprovals.find((a) => a.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, approval)) return;
  const decision = String(req.body?.status || '').trim();
  if (!['approved', 'rejected'].includes(decision)) {
    return res.status(400).json({ error: 'القرار يجب أن يكون approved أو rejected' });
  }
  approval.status = decision;
  approval.decidedBy = `${authCtx.user.fullName} (${authCtx.user.role})`;
  approval.decisionNote = String(req.body?.decisionNote || '').trim() || null;
  approval.decidedAt = new Date().toISOString();

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'commerce_pro.approval_decided',
    entity: 'bizflow_approval',
    entityId: approval.id,
    summaryAr: `بتّ المدير في الطلب (${approval.requestCode}): ${decision === 'approved' ? 'موافقة' : 'رفض'}`,
    summaryFr: `Décision gérant sur (${approval.requestCode}): ${decision}`,
    summaryEn: `Manager decided approval (${approval.requestCode}): ${decision}`,
    details: { decision, decisionNote: approval.decisionNote },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, approval, state: buildHydratedResponse(store, authCtx, req) });
});

// 5) Algerian Flexy Telecom Register (PhonePro heritage: Mobilis, Djezzy, Ooredoo, Idoom)
app.post('/api/commerce-pro/flexy/transaction', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const opCode = String(req.body?.operatorCode || '').trim().toLowerCase();
  const txType = String(req.body?.txType || 'sell').trim();
  const amountDzd = Number(req.body?.amountDzd || 0);
  const phoneNumber = String(req.body?.phoneNumber || '').trim();

  if (!['mobilis', 'djezzy', 'ooredoo', 'idoom'].includes(opCode)) {
    return res.status(400).json({ error: 'مشغّل الفليكسي غير معتمد (mobilis, djezzy, ooredoo, idoom)' });
  }
  if (!['topup', 'sell'].includes(txType)) {
    return res.status(400).json({ error: 'نوع العملية يجب أن يكون topup أو sell' });
  }
  if (!Number.isFinite(amountDzd) || amountDzd <= 0) {
    return res.status(400).json({ error: 'يرجى إدخال مبلغ صحيح بالدينار الجزائري' });
  }
  if (txType === 'sell' && !/^0[567]\d{8}$/.test(phoneNumber)) {
    return res.status(400).json({ error: 'يرجى إدخال رقم هاتف جزائري صحيح (10 أرقام يبدأ بـ 05/06/07)' });
  }

  const operators = getFlexyOperatorsForTenant(store, tenantId);
  const op = operators.find((o) => o.operatorCode === opCode);
  const commissionDzd = txType === 'sell' ? Math.round((amountDzd * Number(op.commissionPct || 2)) / 100) : 0;

  if (txType === 'sell') {
    if (Number(op.balanceDzd || 0) < amountDzd) {
      return res.status(400).json({ error: `رصيد الفليكسي غير كافٍ لدى ${op.nameAr} (المتاح: ${op.balanceDzd} دج)` });
    }
    op.balanceDzd = Math.round((Number(op.balanceDzd) - amountDzd) * 100) / 100;
    const openSession = store.bizflowCashSessions.find((s) => s.tenantId === tenantId && s.status === 'open');
    if (openSession) {
      openSession.cashSalesDzd = Math.round((Number(openSession.cashSalesDzd || 0) + amountDzd) * 100) / 100;
      openSession.expectedCashDzd = Number(openSession.openingFloatDzd || 0) + Number(openSession.cashSalesDzd || 0);
    }
    if (commissionDzd > 0) {
      store.accountingEntries.unshift({
        id: `acc-${Date.now()}`,
        tenantId,
        date: new Date().toISOString().slice(0, 10),
        label: `عمولة فليكسي ${op.nameAr} — ${phoneNumber}`,
        category: 'مبيعات خدمات',
        type: 'income',
        amount: Math.round((commissionDzd / 135) * 100) / 100,
        currency: 'USD',
        status: 'posted',
      });
    }
  } else {
    op.balanceDzd = Math.round((Number(op.balanceDzd || 0) + amountDzd) * 100) / 100;
  }
  op.updatedAt = new Date().toISOString();

  const entry = {
    id: randomId('flxt'),
    tenantId,
    operatorCode: op.operatorCode,
    operatorName: op.nameAr,
    txType,
    phoneNumber: phoneNumber || null,
    amountDzd,
    commissionDzd,
    balanceAfterDzd: op.balanceDzd,
    cashierName: authCtx.user.fullName || authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowFlexyLedger.unshift(entry);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: txType === 'sell' ? 'commerce_pro.flexy_sold' : 'commerce_pro.flexy_topup',
    entity: 'bizflow_flexy_ledger',
    entityId: entry.id,
    summaryAr:
      txType === 'sell'
        ? `بيع فليكسي ${op.nameAr} بمبلغ ${amountDzd} دج للرقم ${phoneNumber} (عمولة ${commissionDzd} دج)`
        : `تغذية رصيد فليكسي ${op.nameAr} بمبلغ ${amountDzd} دج (الرصيد الآن ${op.balanceDzd} دج)`,
    summaryFr: `Transaction Flexy ${op.nameFr}: ${txType} ${amountDzd} DZD`,
    summaryEn: `Flexy ${op.nameFr} ${txType} ${amountDzd} DZD (balance ${op.balanceDzd} DZD)`,
    details: { operatorCode: opCode, txType, amountDzd, commissionDzd, balanceAfterDzd: op.balanceDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, entry, operator: op, state: buildHydratedResponse(store, authCtx, req) });
});

// 6) Used Phones Trade-In & IMEI Blacklist Verification (PhonePro heritage)
const handleImeiCheck = (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const imei = String(req.body?.imei || req.query?.imei || '').replace(/\s+/g, '');
  if (!/^\d{15}$/.test(imei)) {
    return res.status(400).json({ error: 'رقم IMEI يجب أن يتكون من 15 رقماً بالضبط' });
  }
  const proRecords = filterByTenant(store.bizflowProRecords, tenantId);
  const blacklisted = proRecords.find((r) => r.recordType === 'imei_blacklist' && r.code === imei);
  const existingUsed = proRecords.find((r) => r.recordType === 'used_phone' && r.payload?.imei === imei);
  res.json({
    ok: true,
    imei,
    blacklisted: Boolean(blacklisted),
    safeToBuy: !blacklisted,
    matchedReason: blacklisted?.payload?.reasonAr || null,
    existingUsedPhone: existingUsed || null,
  });
};
app.get('/api/commerce-pro/imei/check', handleImeiCheck);
app.post('/api/commerce-pro/imei/check', handleImeiCheck);

app.post('/api/commerce-pro/imei/blacklist', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const imei = String(req.body?.imei || '').replace(/\s+/g, '');
  const reasonAr = String(req.body?.reasonAr || '').trim();
  if (!/^\d{15}$/.test(imei) || !reasonAr) {
    return res.status(400).json({ error: 'يرجى إدخال رقم IMEI مكوّن من 15 رقماً وسبب الإدراج في القائمة السوداء' });
  }
  const exists = store.bizflowProRecords.find((r) => r.tenantId === tenantId && r.recordType === 'imei_blacklist' && r.code === imei);
  if (exists) {
    return res.status(409).json({ error: 'رقم IMEI مُدرج بالفعل في القائمة السوداء لهذه المؤسسة' });
  }
  const rec = {
    id: randomId('ibl'),
    tenantId,
    recordType: 'imei_blacklist',
    code: imei,
    status: 'blacklisted',
    payload: {
      imei,
      reasonAr,
      reportedBy: String(req.body?.reportedBy || authCtx.user.fullName || authCtx.user.email),
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.imei_blacklisted',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `إدراج رقم IMEI (${imei}) في القائمة السوداء — ${reasonAr}`,
    summaryFr: `IMEI blacklisté (${imei})`,
    summaryEn: `Blacklisted IMEI (${imei})`,
    details: { imei, reasonAr },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, record: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/used-phones', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const imei = String(req.body?.imei || '').replace(/\s+/g, '');
  const brandModel = String(req.body?.brandModel || '').trim();
  if (!brandModel || !/^\d{15}$/.test(imei)) {
    return res.status(400).json({ error: 'يرجى إدخال اسم الهاتف المستعمل ورقم IMEI صحيح (15 رقماً)' });
  }
  const blacklisted = store.bizflowProRecords.find((r) => r.tenantId === tenantId && r.recordType === 'imei_blacklist' && r.code === imei);
  if (blacklisted) {
    return res.status(409).json({
      error: `تحذير أمني: رقم IMEI (${imei}) مُدرج في القائمة السوداء! ممنوع استلام أو بيع الجهاز.`,
      blacklisted: true,
      reasonAr: blacklisted.payload?.reasonAr,
    });
  }
  const rec = {
    id: randomId('uph'),
    tenantId,
    recordType: 'used_phone',
    code: generateCode('USD'),
    status: 'in_stock',
    payload: {
      brandModel,
      imei,
      storageGb: Number(req.body?.storageGb || 128),
      conditionAr: String(req.body?.conditionAr || 'ممتاز').trim(),
      buyPriceDzd: Math.max(0, Number(req.body?.buyPriceDzd || 0)),
      sellPriceDzd: Math.max(0, Number(req.body?.sellPriceDzd || 0)),
      testedOk: true,
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.used_phone_added',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `تسجيل هاتف مستعمل (${brandModel} — IMEI ${imei}) بعد التحقق من خلوّه من القائمة السوداء`,
    summaryFr: `Téléphone d'occasion enregistré (${brandModel}, IMEI vérifié)`,
    summaryEn: `Registered used phone (${brandModel}, IMEI ${imei} verified clean)`,
    details: { imei, brandModel },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, record: rec, state: buildHydratedResponse(store, authCtx, req) });
});

// 7) Fashion Multi-Variant Matrix & Stock-Reserved Pre-Orders + Delivery Bordereau (fashion-store heritage)
app.post('/api/commerce-pro/fashion/variants', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const productNameAr = String(req.body?.productNameAr || '').trim();
  const colorNameAr = String(req.body?.colorNameAr || '').trim();
  const colorHex = String(req.body?.colorHex || '#1E293B').trim();
  const size = String(req.body?.size || 'M').trim().toUpperCase();
  const modelCode = String(req.body?.modelCode || 'MOD-2026').trim().toUpperCase();
  const sku = String(req.body?.sku || `${modelCode}-${colorNameAr.slice(0, 3).toUpperCase()}-${size}`).trim().toUpperCase();
  if (!productNameAr || !colorNameAr) {
    return res.status(400).json({ error: 'يرجى إدخال اسم الموديل واللون والمقاس' });
  }
  const stock = Math.max(0, Number(req.body?.stock ?? 10));
  const rec = {
    id: randomId('var'),
    tenantId,
    recordType: 'fashion_variant',
    code: sku,
    status: stock > 0 ? 'active' : 'out_of_stock',
    payload: {
      productId: req.body?.productId || null,
      productNameAr,
      modelCode,
      colorNameAr,
      colorHex,
      size,
      sku,
      barcode: String(req.body?.barcode || `6134${Math.floor(100000000 + Math.random() * 899999999)}`),
      stock,
      reorderLevel: Math.max(0, Number(req.body?.reorderLevel ?? 3)),
      priceDzd: Math.max(0, Number(req.body?.priceDzd ?? 3500)),
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.fashion_variant_added',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `إضافة متغير أزياء (${productNameAr} — ${colorNameAr} / مقاس ${size} — SKU ${sku}) مخزون ${stock}`,
    summaryFr: `Variante mode ajoutée (${productNameAr}, ${colorNameAr}, T.${size})`,
    summaryEn: `Added fashion variant (${productNameAr}, ${colorNameAr}, size ${size}, SKU ${sku})`,
    details: { sku, colorHex, size, stock },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, variant: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/fashion/preorders', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const clientName = String(req.body?.clientName || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const wilaya = String(req.body?.wilaya || 'غرداية (47)').trim();
  const itemsSummary = String(req.body?.itemsSummary || '').trim();
  const totalDzd = Math.max(0, Number(req.body?.totalDzd || 0));
  const depositDzd = Math.max(0, Number(req.body?.depositDzd || 0));
  if (!clientName || !phone || !itemsSummary || totalDzd <= 0) {
    return res.status(400).json({ error: 'يرجى إدخال اسم الزبون ورقم الهاتف وتفاصيل الطلب والمبلغ الإجمالي' });
  }

  // Atomic variant stock reservation if variantId provided
  let stockReserved = false;
  if (req.body?.variantId) {
    const variant = store.bizflowProRecords.find(
      (r) => r.tenantId === tenantId && r.recordType === 'fashion_variant' && r.id === req.body.variantId
    );
    if (variant) {
      const qty = Math.max(1, Number(req.body?.qty || 1));
      const currentStock = Number(variant.payload?.stock || 0);
      if (currentStock < qty) {
        return res.status(400).json({ error: `المخزون غير كافٍ لحجز هذا المتغير (${variant.code}) — المتاح ${currentStock}` });
      }
      variant.payload.stock = currentStock - qty;
      stockReserved = true;
    }
  }

  const preOrderCode = generateCode('PRE');
  const bordereauNo = `BRD-${wilaya.match(/\d+/)?.[0] || '47'}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
  const rec = {
    id: randomId('pre'),
    tenantId,
    recordType: 'pre_order',
    code: preOrderCode,
    status: 'confirmed',
    payload: {
      clientName,
      phone,
      wilaya,
      itemsSummary,
      totalDzd,
      depositDzd,
      remainingDzd: Math.max(0, totalDzd - depositDzd),
      deliveryType: String(req.body?.deliveryType || 'wilaya_home'),
      bordereauNo,
      stockReserved,
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.preorder_created',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `تسجيل طلب مسبق للأزياء (${preOrderCode}) للزبون ${clientName} — بون تسليم ${bordereauNo}`,
    summaryFr: `Précommande mode créée (${preOrderCode}) — bordereau ${bordereauNo}`,
    summaryEn: `Created stock-reserved fashion pre-order (${preOrderCode}) — delivery bordereau ${bordereauNo}`,
    details: { bordereauNo, totalDzd, stockReserved, wilaya },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, preOrder: rec, bordereau: { bordereauNo, clientName, phone, wilaya, itemsSummary, totalDzd, depositDzd, remainingDzd: Math.max(0, totalDzd - depositDzd) }, state: buildHydratedResponse(store, authCtx, req) });
});

// 8) Electro-Furniture CCP Installment Transfer Verification & Warranties (ElectroMeublePro heritage)
const CCP_DURATION_RATES = { 3: 0.0, 6: 0.03, 12: 0.06, 24: 0.10 };

app.post('/api/commerce-pro/ccp-payments', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const clientName = String(req.body?.clientName || '').trim();
  const productNameAr = String(req.body?.productNameAr || '').trim();
  const durationMonths = [3, 6, 12, 24].includes(Number(req.body?.durationMonths)) ? Number(req.body?.durationMonths) : 12;
  const totalDzd = Math.max(1, Number(req.body?.totalDzd || 0));
  const paidAmountDzd = Math.max(1, Number(req.body?.paidAmountDzd || 0));
  const transferRef = String(req.body?.transferRef || '').trim();
  const ccpAccount = String(req.body?.ccpAccount || '0021458923 clé 41 — BNA').trim();
  if (!clientName || !productNameAr || !transferRef) {
    return res.status(400).json({ error: 'يرجى إدخال اسم الزبون والمنتج ومرجع التحويل CCP' });
  }

  const ratePct = CCP_DURATION_RATES[durationMonths] ?? 0.06;
  const surchargeDzd = Math.round(totalDzd * ratePct);
  const grandTotalDzd = totalDzd + surchargeDzd;
  const monthlyInstallmentDzd = Math.round((grandTotalDzd / durationMonths) * 100) / 100;

  const rec = {
    id: randomId('ccp'),
    tenantId,
    recordType: 'ccp_payment',
    code: generateCode('CCP'),
    status: 'PENDING_VERIFICATION',
    payload: {
      installmentCode: String(req.body?.installmentCode || 'ISL-NEW'),
      clientName,
      productNameAr,
      durationMonths,
      ratePct: Math.round(ratePct * 1000) / 10,
      totalDzd,
      surchargeDzd,
      grandTotalDzd,
      monthlyInstallmentDzd,
      paidAmountDzd,
      ccpAccount,
      transferRef,
      slipNote: String(req.body?.slipNote || 'وصل تحويل CCP بانتظار المراجعة').trim(),
      sellerName: String(req.body?.sellerName || authCtx.user.fullName || authCtx.user.email).trim(),
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.ccp_transfer_submitted',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `رفع وصل تحويل CCP (${rec.code}) للزبون ${clientName} بمبلغ ${paidAmountDzd} دج — الحالة: بانتظار التحقق`,
    summaryFr: `Virement CCP soumis (${rec.code}) — en attente de vérification`,
    summaryEn: `Submitted CCP installment transfer (${rec.code}) — PENDING_VERIFICATION`,
    details: { durationMonths, ratePct, grandTotalDzd, paidAmountDzd, transferRef },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, ccpPayment: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/commerce-pro/ccp-payments/:id/verify', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  ensurePhase6Store(store);
  const rec = store.bizflowProRecords.find((r) => r.recordType === 'ccp_payment' && r.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, rec)) return;
  const nextStatus = String(req.body?.status || '').trim().toUpperCase();
  if (!['VERIFIED', 'REJECTED'].includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة التحقق يجب أن تكون VERIFIED أو REJECTED' });
  }
  rec.status = nextStatus;
  rec.payload.verifiedBy = `${authCtx.user.fullName} (${authCtx.user.role})`;
  rec.payload.verifiedAt = new Date().toISOString();
  rec.payload.decisionNote = String(req.body?.decisionNote || '').trim() || null;

  // Update linked installment if VERIFIED
  if (nextStatus === 'VERIFIED' && rec.payload?.installmentCode) {
    const inst = (store.bizflowInstallments || []).find(
      (i) => i.tenantId === authCtx.tenant.id && i.planCode === rec.payload.installmentCode
    );
    if (inst) {
      inst.paidUsd = Math.round((Number(inst.paidUsd || 0) + Number(rec.payload.paidAmountDzd || 0) / 135) * 100) / 100;
      inst.remainingUsd = Math.max(0, Math.round((Number(inst.totalUsd || 0) - inst.paidUsd) * 100) / 100);
    }
  }

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'commerce_pro.ccp_transfer_reviewed',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `${nextStatus === 'VERIFIED' ? 'تأكيد' : 'رفض'} وصل تحويل CCP (${rec.code}) للزبون ${rec.payload?.clientName}`,
    summaryFr: `Virement CCP ${nextStatus} (${rec.code})`,
    summaryEn: `CCP transfer ${nextStatus} (${rec.code})`,
    details: { status: nextStatus, decisionNote: rec.payload.decisionNote },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, ccpPayment: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/warranties', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const serialNumber = String(req.body?.serialNumber || '').trim().toUpperCase();
  const productNameAr = String(req.body?.productNameAr || '').trim();
  const clientName = String(req.body?.clientName || '').trim();
  if (!serialNumber || !productNameAr || !clientName) {
    return res.status(400).json({ error: 'يرجى إدخال الرقم التسلسلي واسم الجهاز واسم الزبون' });
  }
  const months = Math.max(1, Number(req.body?.warrantyMonths || 24));
  const start = new Date();
  const end = new Date(start);
  end.setMonth(end.getMonth() + months);

  const rec = {
    id: randomId('wrn'),
    tenantId,
    recordType: 'warranty',
    code: generateCode('WRN'),
    status: 'active',
    payload: {
      serialNumber,
      productNameAr,
      clientName,
      supplierName: String(req.body?.supplierName || 'المورد المعتمد').trim(),
      warrantyMonths: months,
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      claimStatus: 'none',
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.warranty_issued',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `إصدار شهادة ضمان (${rec.code}) للرقم التسلسلي ${serialNumber} — ${months} شهراً`,
    summaryFr: `Garantie émise (${rec.code}) — S/N ${serialNumber}`,
    summaryEn: `Issued serial-numbered warranty (${rec.code}) — S/N ${serialNumber}`,
    details: { serialNumber, warrantyMonths: months },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, warranty: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/commerce-pro/warranties/:id/claim', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensurePhase6Store(store);
  const rec = store.bizflowProRecords.find((r) => r.recordType === 'warranty' && r.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, rec)) return;
  const claimStatus = String(req.body?.claimStatus || 'submitted').trim();
  const claimNote = String(req.body?.claimNote || '').trim();
  rec.payload.claimStatus = claimStatus;
  rec.payload.claimNote = claimNote;
  rec.payload.claimUpdatedAt = new Date().toISOString();
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'commerce_pro.warranty_claim_updated',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `تحديث مطالبة ضمان المورد (${rec.code} — ${rec.payload.serialNumber}): ${claimStatus}`,
    summaryFr: `Réclamation garantie fournisseur mise à jour (${rec.code}): ${claimStatus}`,
    summaryEn: `Updated supplier warranty claim (${rec.code}): ${claimStatus}`,
    details: { claimStatus, claimNote },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, warranty: rec, state: buildHydratedResponse(store, authCtx, req) });
});

// 9) Bookstore Counter Services + Supermarket Loyalty + Algerian Zakat Trade Calculator (LibrairiePro heritage)
app.post('/api/commerce-pro/bookstore-services', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const serviceType = String(req.body?.serviceType || 'photocopy').trim();
  const labelAr = String(req.body?.labelAr || '').trim();
  const pages = Math.max(1, Number(req.body?.pages || 1));
  const unitPriceDzd = Math.max(1, Number(req.body?.unitPriceDzd || 15));
  const totalDzd = Number(req.body?.totalDzd || pages * unitPriceDzd);
  if (!labelAr) {
    return res.status(400).json({ error: 'يرجى إدخال وصف الخدمة (تصوير / طباعة / تجليد)' });
  }
  const rec = {
    id: randomId('srv'),
    tenantId,
    recordType: 'bookstore_service',
    code: generateCode('SRV'),
    status: 'completed',
    payload: {
      serviceType,
      labelAr,
      pages,
      unitPriceDzd,
      totalDzd,
      clientName: String(req.body?.clientName || 'زبون سريع').trim(),
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  const openSession = store.bizflowCashSessions.find((s) => s.tenantId === tenantId && s.status === 'open');
  if (openSession && totalDzd > 0) {
    openSession.cashSalesDzd = Math.round((Number(openSession.cashSalesDzd || 0) + totalDzd) * 100) / 100;
    openSession.expectedCashDzd = Number(openSession.openingFloatDzd || 0) + Number(openSession.cashSalesDzd || 0);
  }
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.bookstore_service_logged',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `تسجيل خدمة مكتبية (${rec.code}) — ${labelAr} بمبلغ ${totalDzd} دج`,
    summaryFr: `Service librairie enregistré (${rec.code}) — ${totalDzd} DZD`,
    summaryEn: `Logged bookstore counter service (${rec.code}) — ${totalDzd} DZD`,
    details: { serviceType, pages, totalDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, service: rec, tafqeetAr: formatArabicTafqeet(totalDzd, 'DZD'), state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/loyalty/earn', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const clientName = String(req.body?.clientName || '').trim();
  const pointsDelta = Number(req.body?.pointsDelta || 0);
  if (!clientName || !Number.isFinite(pointsDelta) || pointsDelta === 0) {
    return res.status(400).json({ error: 'يرجى تحديد اسم الزبون وعدد نقاط الولاء (+/-)' });
  }
  const rec = {
    id: randomId('loy'),
    tenantId,
    recordType: 'loyalty_tx',
    code: generateCode('LOY'),
    status: 'active',
    payload: {
      clientName,
      pointsDelta,
      reasonAr: String(req.body?.reasonAr || (pointsDelta > 0 ? 'اكتساب نقاط ولاء' : 'استبدال نقاط ولاء كخصم')).trim(),
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  writeStore(store);
  res.status(201).json({ ok: true, loyaltyEntry: rec, radar: getSupermarketRadar(store, tenantId), state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/zakat/calculate', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const nisabDzd = Math.max(1000, Number(req.body?.nisabDzd || 120000));
  const preview = computeZakatPreview(store, tenantId, nisabDzd);
  let savedRecord = null;
  if (req.body?.saveSnapshot) {
    savedRecord = {
      id: randomId('zkt'),
      tenantId,
      recordType: 'zakat_record',
      code: generateCode('ZKT'),
      status: preview.eligible ? 'due' : 'below_nisab',
      payload: { ...preview, savedAt: new Date().toISOString(), hijriYear: String(req.body?.hijriYear || '1447 هـ') },
      createdBy: authCtx.user.email,
      createdAt: new Date().toISOString(),
    };
    store.bizflowProRecords.unshift(savedRecord);
    recordAudit(store, {
      organizationId: tenantId,
      user: authCtx.user,
      action: 'commerce_pro.zakat_snapshot_saved',
      entity: 'bizflow_pro_record',
      entityId: savedRecord.id,
      summaryAr: `حفظ كشف الزكاة التجارية (${savedRecord.code}) — الوعاء ${preview.zakatableBaseDzd} دج، الزكاة ${preview.zakatDueDzd} دج`,
      summaryFr: `Bilan Zakat commerciale enregistré (${savedRecord.code}) — ${preview.zakatDueDzd} DZD`,
      summaryEn: `Saved Zakat trade snapshot (${savedRecord.code}) — due ${preview.zakatDueDzd} DZD`,
      details: { zakatableBaseDzd: preview.zakatableBaseDzd, zakatDueDzd: preview.zakatDueDzd, eligible: preview.eligible },
      ip: getClientIp(req),
    });
    writeStore(store);
  }
  res.json({ ok: true, zakat: preview, savedRecord, state: buildHydratedResponse(store, authCtx, req) });
});

// ============================================================================
// PHASE 6 WAVE 6C — CLINICPRO HERITAGE SUITE (PUBLIC BOOKING, FDI ODONTOGRAM, LAB, RX, COMMS)
// ============================================================================

app.get('/api/public/clinic/:slug/info', (req, res) => {
  const store = readStore();
  const slug = String(req.params.slug || '').trim();
  const tenant = (store.tenants || []).find((t) => t.slug === slug || t.id === slug);
  if (!tenant) {
    return res.status(404).json({ error: 'العيادة غير موجودة' });
  }
  const settings = getTenantSettings(store, tenant.id);
  const today = new Date().toISOString().slice(0, 10);
  const maxDate = new Date(Date.now() + BOOKING_WINDOW_DAYS * 86400000).toISOString().slice(0, 10);
  res.json({
    ok: true,
    clinic: {
      tenantId: tenant.id,
      slug: getOrCreateClinicSlug(tenant),
      orgNameAr: tenant.orgNameAr,
      orgNameFr: tenant.orgNameFr || tenant.orgNameAr,
      orgNameEn: tenant.orgNameEn || tenant.orgNameAr,
      addressAr: settings?.storeAddressAr || 'غرداية، الجزائر',
      defaultFeeDzd: 2500,
      bookingWindowDays: BOOKING_WINDOW_DAYS,
      minDate: today,
      maxDate,
      maxActivePerDay: MAX_ACTIVE_BOOKINGS_PER_DAY,
      allowedPrefixes: ['05', '06', '07'],
      slots: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:30', '14:00', '14:30', '15:00', '16:00'],
    },
  });
});

app.post('/api/public/clinic/:slug/book', (req, res) => {
  const store = readStore();
  ensureClinicProStore(store);
  const slug = String(req.params.slug || '').trim();
  const tenant = (store.tenants || []).find((t) => t.slug === slug || t.id === slug);
  if (!tenant) {
    return res.status(404).json({ error: 'العيادة غير موجودة' });
  }
  const tenantId = tenant.id;

  // Honeypot anti-bot guard (ClinicPro PublicBookingController)
  if (String(req.body?.website || '').trim()) {
    return res.status(400).json({ error: 'تم رفض الطلب لأسباب أمنية (anti-bot)' });
  }

  const fullName = String(req.body?.patientName || '').trim().replace(/\s+/g, ' ');
  if (!fullName || fullName.length > 128) {
    return res.status(400).json({ error: 'يرجى إدخال الاسم الكامل للمريض' });
  }

  // Algerian mobile 05/06/07 normalization (ClinicPro PublicBookingService.normalizePhone)
  const phoneNormalized = normalizeAlgerianMobile(req.body?.phone);
  if (!phoneNormalized) {
    return res.status(400).json({ error: 'رقم الهاتف يجب أن يكون رقماً جزائرياً صحيحاً يبدأ بـ 05 أو 06 أو 07' });
  }

  // 14-day booking window check
  const visitDate = String(req.body?.visitDate || '').trim();
  if (!dateWithinBookingWindow(visitDate)) {
    const today = new Date().toISOString().slice(0, 10);
    const maxDate = new Date(Date.now() + BOOKING_WINDOW_DAYS * 86400000).toISOString().slice(0, 10);
    return res.status(400).json({
      error: `تاريخ الموعد يجب أن يكون بين ${today} و ${maxDate} (نافذة 14 يوماً)`,
      min: today,
      max: maxDate,
    });
  }

  const visitTime = String(req.body?.visitTime || '').trim();
  if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(visitTime)) {
    return res.status(400).json({ error: 'يرجى اختيار وقت صالح بنظام 24 ساعة (مثلاً 10:30)' });
  }

  // Last-9-digit patient matching (does NOT overwrite existing patient name)
  const last9 = phoneNormalized.slice(-9);
  const existingAppointments = filterByTenant(store.clinicAppointments, tenantId);
  const existingBookings = filterByTenant(store.clinicPublicBookings, tenantId);
  const matchedApt = existingAppointments.find((a) => String(a.patientPhone || '').replace(/\D/g, '').endsWith(last9));
  const matchedBooking = existingBookings.find((b) => String(b.phoneNormalized || '').endsWith(last9));
  const matchedExistingPatient = Boolean(matchedApt || matchedBooking);

  // Anti-abuse: max 3 active public bookings per patient per day
  const activeSameDay = existingBookings.filter(
    (b) =>
      b.visitDate === visitDate &&
      String(b.phoneNormalized || '').endsWith(last9) &&
      ['BOOKED', 'WAITING', 'IN_CONSULT'].includes(b.status)
  );
  if (activeSameDay.length >= MAX_ACTIVE_BOOKINGS_PER_DAY) {
    return res.status(400).json({ error: `الحد الأقصى ${MAX_ACTIVE_BOOKINGS_PER_DAY} حجوزات نشطة في اليوم الواحد` });
  }

  const bookingCode = genClinicCode('BKG');
  const reason = String(req.body?.reason || 'كشف طبي عام').trim().slice(0, 255);
  const booking = {
    id: randomClinicId('cpb'),
    tenantId,
    bookingCode,
    patientName: matchedExistingPatient ? (matchedApt?.patientName || matchedBooking?.patientName || fullName) : fullName,
    submittedName: fullName,
    phoneNormalized,
    birthDate: String(req.body?.birthDate || '').trim() || null,
    visitDate,
    visitTime,
    reason,
    matchedExistingPatient,
    bookingSource: 'PUBLIC_ONLINE',
    status: 'BOOKED',
    createdAt: new Date().toISOString(),
  };
  store.clinicPublicBookings.unshift(booking);

  // Also synchronize into clinicAppointments calendar
  store.clinicAppointments.unshift({
    id: randomClinicId('apt'),
    tenantId,
    patientName: booking.patientName,
    patientPhone: phoneNormalized,
    doctorAr: 'طبيب المناوبة / الحجز العام',
    doctorEn: 'On-Duty Doctor (Public)',
    specialtyAr: reason,
    specialtyEn: reason,
    visitDate,
    time: visitTime,
    feeUsd: 18.5,
    status: 'confirmed',
    bookingSource: 'PUBLIC_ONLINE',
    bookingCode,
  });

  pushTenantNotification(store, tenantId, {
    severity: 'info',
    category: 'clinics',
    titleAr: `حجز عام جديد أونلاين (${bookingCode}) — ${booking.patientName}`,
    titleEn: `New online public booking (${bookingCode}) — ${booking.patientName}`,
    messageAr: `موعد يوم ${visitDate} على الساعة ${visitTime} (${phoneNormalized})`,
    messageEn: `Appointment on ${visitDate} at ${visitTime} (${phoneNormalized})`,
    targetTab: 'clinics',
  });

  recordAudit(store, {
    organizationId: tenantId,
    user: { fullName: 'حجز عام أونلاين (Public Portal)', email: 'public-booking' },
    action: 'clinic_pro.public_booking_created',
    entity: 'clinic_public_booking',
    entityId: booking.id,
    summaryAr: `حجز ذاتي عام أونلاين (${bookingCode}) للمريض ${booking.patientName} (${phoneNormalized}) يوم ${visitDate} ${visitTime}`,
    summaryFr: `Réservation publique en ligne (${bookingCode}) pour ${booking.patientName}`,
    summaryEn: `Public online booking (${bookingCode}) created for ${booking.patientName} (${phoneNormalized})`,
    details: { bookingCode, phoneNormalized, visitDate, visitTime, matchedExistingPatient },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, booking, matchedExistingPatient });
});

app.get('/api/clinic-pro/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureClinicProStore(store);
  const tenant = authCtx.tenant;
  const publicBookings = filterByTenant(store.clinicPublicBookings, tenantId);
  const dentalRecords = filterByTenant(store.clinicDentalRecords, tenantId);
  const dentalLabOrders = filterByTenant(store.clinicDentalLabOrders, tenantId);
  const prescriptions = filterByTenant(store.clinicPrescriptions, tenantId);
  const remindersLog = filterByTenant(store.clinicRemindersLog, tenantId);
  res.json({
    ok: true,
    publicSlug: getOrCreateClinicSlug(tenant),
    publicBookingPath: `/api/public/clinic/${encodeURIComponent(getOrCreateClinicSlug(tenant))}/book`,
    bookingWindowDays: BOOKING_WINDOW_DAYS,
    publicBookings,
    dentalRecords,
    dentalLabOrders,
    prescriptions,
    remindersLog,
    fdiAdultTeeth: FDI_ADULT_TEETH,
    fdiChildTeeth: FDI_CHILD_TEETH,
    toothConditions: VALID_TOOTH_CONDITIONS,
    summary: {
      publicBookingsCount: publicBookings.length,
      dentalTeethLogged: dentalRecords.length,
      activeLabOrdersCount: dentalLabOrders.filter((l) => l.status !== 'delivered').length,
      prescriptionsCount: prescriptions.length,
      remindersSentCount: remindersLog.length,
    },
  });
});

app.patch('/api/clinic-pro/bookings/:id/status', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensureClinicProStore(store);
  const booking = store.clinicPublicBookings.find((b) => b.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, booking)) return;
  const nextStatus = String(req.body?.status || '').trim().toUpperCase();
  if (!['BOOKED', 'WAITING', 'IN_CONSULT', 'COMPLETED', 'CANCELLED'].includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة الحجز غير صالحة' });
  }
  booking.status = nextStatus;
  writeStore(store);
  res.json({ ok: true, booking, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/clinic-pro/dental/tooth', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureClinicProStore(store);
  const patientName = String(req.body?.patientName || '').trim();
  const dentition = req.body?.dentition === 'CHILD' ? 'CHILD' : 'ADULT';
  const toothNumber = Number(req.body?.toothNumber);
  const condition = String(req.body?.condition || 'HEALTHY').trim().toUpperCase();
  if (!patientName) {
    return res.status(400).json({ error: 'يرجى تحديد اسم المريض' });
  }
  if (!isValidFdiTooth(dentition, toothNumber)) {
    return res.status(400).json({
      error: `رقم السن FDI (${toothNumber}) غير صالح لنظام ${dentition === 'CHILD' ? 'أسنان الأطفال (51-85)' : 'أسنان البالغين (11-48)'}`,
    });
  }
  if (!VALID_TOOTH_CONDITIONS.includes(condition)) {
    return res.status(400).json({ error: `حالة السن غير صالحة (${VALID_TOOTH_CONDITIONS.join(', ')})` });
  }

  let rec = store.clinicDentalRecords.find(
    (r) => r.tenantId === tenantId && r.patientName === patientName && r.dentition === dentition && r.toothNumber === toothNumber
  );
  if (rec) {
    rec.condition = condition;
    rec.note = String(req.body?.note || '').trim() || null;
    rec.updatedBy = authCtx.user.email;
    rec.updatedAt = new Date().toISOString();
  } else {
    rec = {
      id: randomClinicId('cdr'),
      tenantId,
      patientName,
      dentition,
      toothNumber,
      condition,
      note: String(req.body?.note || '').trim() || null,
      updatedBy: authCtx.user.email,
      updatedAt: new Date().toISOString(),
    };
    store.clinicDentalRecords.unshift(rec);
  }
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'clinic_pro.dental_tooth_updated',
    entity: 'clinic_dental_record',
    entityId: rec.id,
    summaryAr: `تحديث مخطط الأسنان FDI للمريض ${patientName} — السن رقم ${toothNumber}: ${condition}`,
    summaryFr: `Odontogramme FDI mis à jour (${patientName}, dent ${toothNumber}: ${condition})`,
    summaryEn: `Updated FDI odontogram for ${patientName} — tooth ${toothNumber}: ${condition}`,
    details: { dentition, toothNumber, condition },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, record: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/clinic-pro/dental/lab-orders', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureClinicProStore(store);
  const patientName = String(req.body?.patientName || '').trim();
  const toothNumber = Number(req.body?.toothNumber);
  const prosthesisType = String(req.body?.prosthesisType || '').trim();
  const labName = String(req.body?.labName || '').trim();
  if (!patientName || !prosthesisType || !labName) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المريض ونوع التعويض واسم المخبر' });
  }
  const labOrder = {
    id: randomClinicId('cdl'),
    tenantId,
    orderCode: genClinicCode('DLAB'),
    patientName,
    toothNumber: Number.isFinite(toothNumber) ? toothNumber : 11,
    prosthesisType,
    shade: String(req.body?.shade || 'A2').trim().toUpperCase(),
    labName,
    dueDate: String(req.body?.dueDate || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)).trim(),
    status: 'ordered',
    costDzd: Math.max(0, Number(req.body?.costDzd || 5000)),
    createdAt: new Date().toISOString(),
  };
  store.clinicDentalLabOrders.unshift(labOrder);
  writeStore(store);
  res.status(201).json({ ok: true, labOrder, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/clinic-pro/dental/lab-orders/:id/status', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensureClinicProStore(store);
  const order = store.clinicDentalLabOrders.find((o) => o.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, order)) return;
  const nextStatus = String(req.body?.status || '').trim();
  if (!['ordered', 'in_lab', 'ready', 'delivered'].includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة طلب المخبر غير صالحة' });
  }
  order.status = nextStatus;
  writeStore(store);
  res.json({ ok: true, labOrder: order, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/clinic-pro/prescriptions', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureClinicProStore(store);
  const patientName = String(req.body?.patientName || '').trim();
  const doctorName = String(req.body?.doctorName || authCtx.user.fullName || 'د. مريم بوزيد').trim();
  const items = Array.isArray(req.body?.items) ? req.body.items.filter((i) => String(i?.medication || '').trim()) : [];
  if (!patientName || items.length === 0) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المريض ودواء واحد على الأقل في الوصفة الطبية' });
  }
  const rawPhone = req.body?.patientPhone ? String(req.body.patientPhone).trim() : '';
  const patientPhone = rawPhone ? normalizeAlgerianMobile(rawPhone) || rawPhone : null;
  const prescription = {
    id: randomClinicId('crx'),
    tenantId,
    rxNo: genClinicCode('RX'),
    patientName,
    patientPhone,
    doctorName,
    items: items.map((i) => ({
      medication: String(i.medication).trim(),
      dosage: String(i.dosage || 'حسب إرشادات الطبيب').trim(),
      duration: String(i.duration || '5 أيام').trim(),
      instructions: String(i.instructions || 'بعد الأكل').trim(),
    })),
    notes: String(req.body?.notes || '').trim() || null,
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.clinicPrescriptions.unshift(prescription);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'clinic_pro.prescription_issued',
    entity: 'clinic_prescription',
    entityId: prescription.id,
    summaryAr: `إصدار وصفة طبية (${prescription.rxNo}) للمريض ${patientName} (${prescription.items.length} أدوية)`,
    summaryFr: `Ordonnance médicale émise (${prescription.rxNo}) pour ${patientName}`,
    summaryEn: `Issued medical prescription (${prescription.rxNo}) for ${patientName}`,
    details: { rxNo: prescription.rxNo, itemCount: prescription.items.length },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, prescription, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/clinic-pro/reminders/send', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureClinicProStore(store);
  const patientName = String(req.body?.patientName || '').trim();
  const phoneNormalized = normalizeAlgerianMobile(req.body?.phone);
  const channel = req.body?.channel === 'sms' ? 'sms' : 'whatsapp';
  const bookingCode = String(req.body?.bookingCode || '').trim() || null;
  if (!patientName) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المريض' });
  }
  if (!phoneNormalized) {
    return res.status(400).json({ error: 'رقم الهاتف يجب أن يكون رقماً جزائرياً صحيحاً (05 / 06 / 07)' });
  }
  const dedupeKey = `${bookingCode || phoneNormalized}:${channel}`;
  const existing = store.clinicRemindersLog.find((r) => r.tenantId === tenantId && r.dedupeKey === dedupeKey && r.status === 'sent');
  if (existing && !req.body?.force) {
    return res.status(200).json({ ok: true, duplicateSuppressed: true, reminder: existing, state: buildHydratedResponse(store, authCtx, req) });
  }
  const visitDate = String(req.body?.visitDate || 'غداً').trim();
  const visitTime = String(req.body?.visitTime || '10:00').trim();
  const messageText =
    String(req.body?.customMessage || '').trim() ||
    `مرحباً ${patientName}، تذكير بموعدك الطبي (${bookingCode || 'عيادتكم VIP'}) يوم ${visitDate} على الساعة ${visitTime}. نرجو تأكيد الحضور.`;
  const waLink = channel === 'whatsapp' ? algerianWaMeLink(phoneNormalized, messageText) : null;

  const reminder = {
    id: randomClinicId('crem'),
    tenantId,
    bookingCode,
    patientName,
    phoneNormalized,
    channel,
    messageText,
    waLink,
    status: 'sent',
    dedupeKey,
    sentAt: new Date().toISOString(),
  };
  store.clinicRemindersLog.unshift(reminder);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'clinic_pro.reminder_sent',
    entity: 'clinic_reminder',
    entityId: reminder.id,
    summaryAr: `إرسال تذكير ${channel === 'whatsapp' ? 'واتساب' : 'SMS'} للمريض ${patientName} (${phoneNormalized})`,
    summaryFr: `Rappel ${channel} envoyé à ${patientName} (${phoneNormalized})`,
    summaryEn: `Sent ${channel} appointment reminder to ${patientName} (${phoneNormalized})`,
    details: { channel, phoneNormalized, bookingCode },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, reminder, state: buildHydratedResponse(store, authCtx, req) });
});

// ============================================================================
// PHASE 6 WAVE 6D — WASSALNI 58 HERITAGE DELIVERY & DRIVERS ENGINE
// ============================================================================

app.get('/api/delivery/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureDeliveryStore(store);
  const drivers = filterByTenant(store.deliveryDrivers, tenantId);
  const orders = filterByTenant(store.deliveryOrders, tenantId);
  const promos = filterByTenant(store.deliveryPromos, tenantId);
  const pricing = getDeliveryPricing(store, tenantId);
  const delivered = orders.filter((o) => o.status === 'delivered');
  const totalRevenueDzd = delivered.reduce((a, o) => a + Number(o.totalPriceDzd || 0), 0);
  const totalDriverEarningsDzd = drivers.reduce((a, d) => a + Number(d.totalEarningsDzd || 0), 0);
  res.json({
    ok: true,
    wilayasCount: ALGERIA_WILAYAS_58.length,
    pricing,
    drivers,
    orders,
    promos,
    summary: {
      driversCount: drivers.length,
      availableDriversCount: drivers.filter((d) => d.status === 'available').length,
      activeOrdersCount: orders.filter((o) => ['pending', 'assigned', 'picked_up', 'in_transit'].includes(o.status)).length,
      deliveredOrdersCount: delivered.length,
      totalRevenueDzd,
      totalDriverEarningsDzd,
      activePromosCount: promos.filter((p) => p.active).length,
    },
  });
});

app.post('/api/delivery/quote', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  ensureDeliveryStore(store);
  const quote = computeDeliveryQuote(store, authCtx.tenant.id, req.body || {});
  res.json({ ok: true, quote });
});

app.put('/api/delivery/pricing', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const pricing = getDeliveryPricing(store, authCtx.tenant.id);
  if (req.body?.baseFareDzd !== undefined) pricing.baseFareDzd = Math.max(20, Number(req.body.baseFareDzd));
  if (req.body?.perKmRateDzd !== undefined) pricing.perKmRateDzd = Math.max(5, Number(req.body.perKmRateDzd));
  if (req.body?.minFareDzd !== undefined) pricing.minFareDzd = Math.max(50, Number(req.body.minFareDzd));
  if (req.body?.intercityBaseDzd !== undefined) pricing.intercityBaseDzd = Math.max(0, Number(req.body.intercityBaseDzd));
  if (req.body?.driverSharePct !== undefined) {
    const pct = Number(req.body.driverSharePct);
    if (!Number.isFinite(pct) || pct < 50 || pct > 95) {
      return res.status(400).json({ error: 'نسبة المندوب يجب أن تكون بين 50% و 95%' });
    }
    pricing.driverSharePct = pct;
    pricing.platformFeePct = 100 - pct;
  }
  writeStore(store);
  res.json({ ok: true, pricing });
});

app.post('/api/delivery/drivers', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureDeliveryStore(store);
  const fullName = String(req.body?.fullName || '').trim();
  const phoneNormalized = normalizeAlgerianMobile(req.body?.phone);
  const vehicleType = ['bike', 'moto', 'car', 'van'].includes(req.body?.vehicleType) ? req.body.vehicleType : 'moto';
  const wilaya = findWilaya(req.body?.wilayaCode || '47');
  const commune = String(req.body?.commune || wilaya?.nameAr || 'غرداية').trim();
  if (!fullName) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المندوب الكامل' });
  }
  if (!phoneNormalized) {
    return res.status(400).json({ error: 'رقم هاتف المندوب يجب أن يكون رقماً جزائرياً صحيحاً (05 / 06 / 07)' });
  }
  const driver = {
    id: randomDeliveryId('drv'),
    tenantId,
    driverCode: genDeliveryCode('DRV'),
    fullName,
    phoneNormalized,
    vehicleType,
    wilayaCode: wilaya ? wilaya.code : '47',
    commune,
    status: 'available',
    rating: 5.0,
    completedDeliveries: 0,
    walletBalanceDzd: 0,
    totalEarningsDzd: 0,
    createdAt: new Date().toISOString(),
  };
  store.deliveryDrivers.unshift(driver);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'delivery.driver_registered',
    entity: 'delivery_driver',
    entityId: driver.id,
    summaryAr: `تسجيل مندوب توصيل جديد (${driver.driverCode}) — ${fullName} (${vehicleType} · ولاية ${driver.wilayaCode})`,
    summaryFr: `Nouveau livreur enregistré (${driver.driverCode}) — ${fullName}`,
    summaryEn: `Registered delivery driver (${driver.driverCode}) — ${fullName} (Wilaya ${driver.wilayaCode})`,
    details: { vehicleType, wilayaCode: driver.wilayaCode, phoneNormalized },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, driver, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/delivery/orders', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureDeliveryStore(store);

  const senderName = String(req.body?.senderName || authCtx.tenant.orgNameAr || '').trim();
  const senderPhone = normalizeAlgerianMobile(req.body?.senderPhone);
  const receiverName = String(req.body?.receiverName || '').trim();
  const receiverPhone = normalizeAlgerianMobile(req.body?.receiverPhone);
  const packageDesc = String(req.body?.packageDesc || '').trim();
  if (!senderName || !receiverName || !packageDesc) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المرسل والمستلم ووصف الطرد' });
  }
  if (!senderPhone || !receiverPhone) {
    return res.status(400).json({ error: 'يرجى إدخال رقمي هاتف جزائريين صحيحين (05 / 06 / 07) للمرسل والمستلم' });
  }

  const quote = computeDeliveryQuote(store, tenantId, req.body || {});
  if (quote.promoError) {
    return res.status(400).json({ error: quote.promoError });
  }
  if (quote.promoId) {
    const promo = store.deliveryPromos.find((p) => p.id === quote.promoId);
    if (promo) promo.usedCount = Number(promo.usedCount || 0) + 1;
  }

  const order = {
    id: randomDeliveryId('ord'),
    tenantId,
    orderNo: genDeliveryCode('WSN'),
    orderType: quote.orderType,
    senderName,
    senderPhone,
    pickupWilaya: quote.pickupWilaya.code,
    pickupCommune: String(req.body?.pickupCommune || quote.pickupWilaya.nameAr).trim(),
    receiverName,
    receiverPhone,
    dropoffWilaya: quote.dropoffWilaya.code,
    dropoffCommune: String(req.body?.dropoffCommune || quote.dropoffWilaya.nameAr).trim(),
    packageDesc,
    vehicleType: quote.vehicleType,
    distanceKm: quote.distanceKm,
    baseFareDzd: quote.baseFareDzd,
    perKmRateDzd: quote.perKmRateDzd,
    intercitySurchargeDzd: quote.intercitySurchargeDzd,
    promoCode: quote.promoCode,
    discountDzd: quote.discountDzd,
    totalPriceDzd: quote.totalPriceDzd,
    driverShareDzd: quote.driverShareDzd,
    etaMinutes: quote.etaMinutes,
    assignedDriverId: null,
    status: 'pending',
    paymentMethod: String(req.body?.paymentMethod || 'cash_on_delivery').trim(),
    routeWaypoints: quote.routeWaypoints,
    createdAt: new Date().toISOString(),
  };
  store.deliveryOrders.unshift(order);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'delivery.order_created',
    entity: 'delivery_order',
    entityId: order.id,
    summaryAr: `إنشاء طلب توصيل (${order.orderNo}) من ولاية ${order.pickupWilaya} إلى ${order.dropoffWilaya} — ${order.distanceKm} كم — ${order.totalPriceDzd} دج`,
    summaryFr: `Commande livraison créée (${order.orderNo}) — ${order.distanceKm} km — ${order.totalPriceDzd} DZD`,
    summaryEn: `Created delivery order (${order.orderNo}) — ${order.distanceKm} km — ${order.totalPriceDzd} DZD`,
    details: { orderType: order.orderType, distanceKm: order.distanceKm, totalPriceDzd: order.totalPriceDzd, promoCode: order.promoCode },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, order, quote, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/delivery/orders/:id/assign', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensureDeliveryStore(store);
  const order = store.deliveryOrders.find((o) => o.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, order)) return;
  const driver = store.deliveryDrivers.find((d) => d.id === req.body?.driverId);
  if (!assertSameTenantOrHq(req, res, authCtx, driver)) return;

  order.assignedDriverId = driver.id;
  order.status = 'assigned';
  driver.status = 'on_delivery';
  writeStore(store);
  res.json({ ok: true, order, driver, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/delivery/orders/:id/status', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensureDeliveryStore(store);
  const tenantId = authCtx.tenant.id;
  const order = store.deliveryOrders.find((o) => o.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, order)) return;

  const nextStatus = String(req.body?.status || '').trim();
  if (!['pending', 'assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled'].includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة طلب التوصيل غير صالحة' });
  }

  let routeCheck = null;
  if (Number.isFinite(Number(req.body?.currentLat)) && Number.isFinite(Number(req.body?.currentLng))) {
    const current = { lat: Number(req.body.currentLat), lng: Number(req.body.currentLng) };
    const proj = projectOnRoute(order.routeWaypoints || [], current);
    routeCheck = {
      ...proj,
      rerouteNeeded: proj.offRouteM > 350,
    };
  }

  const prevStatus = order.status;
  order.status = nextStatus;
  if (nextStatus === 'delivered' && prevStatus !== 'delivered') {
    const driver = store.deliveryDrivers.find((d) => d.id === order.assignedDriverId && d.tenantId === tenantId);
    if (driver) {
      driver.completedDeliveries = Number(driver.completedDeliveries || 0) + 1;
      driver.walletBalanceDzd = Math.round((Number(driver.walletBalanceDzd || 0) + Number(order.driverShareDzd || 0)) * 100) / 100;
      driver.totalEarningsDzd = Math.round((Number(driver.totalEarningsDzd || 0) + Number(order.driverShareDzd || 0)) * 100) / 100;
      driver.status = 'available';
    }
    const openSession = (store.bizflowCashSessions || []).find((s) => s.tenantId === tenantId && s.status === 'open');
    if (openSession && order.paymentMethod === 'cash_on_delivery') {
      openSession.cashSalesDzd = Math.round((Number(openSession.cashSalesDzd || 0) + Number(order.totalPriceDzd || 0)) * 100) / 100;
      openSession.expectedCashDzd = Number(openSession.openingFloatDzd || 0) + Number(openSession.cashSalesDzd || 0);
    }
    recordAudit(store, {
      organizationId: tenantId,
      user: authCtx.user,
      action: 'delivery.order_delivered',
      entity: 'delivery_order',
      entityId: order.id,
      summaryAr: `تسليم الطلب (${order.orderNo}) بنجاح — أُضيف ${order.driverShareDzd} دج لمحفظة المندوب`,
      summaryFr: `Commande livrée (${order.orderNo}) — part livreur ${order.driverShareDzd} DZD`,
      summaryEn: `Delivery order completed (${order.orderNo}) — credited ${order.driverShareDzd} DZD to driver wallet`,
      details: { orderNo: order.orderNo, driverShareDzd: order.driverShareDzd, totalPriceDzd: order.totalPriceDzd },
      ip: getClientIp(req),
    });
  } else if (nextStatus === 'cancelled') {
    const driver = store.deliveryDrivers.find((d) => d.id === order.assignedDriverId && d.tenantId === tenantId);
    if (driver && driver.status === 'on_delivery') driver.status = 'available';
  }
  writeStore(store);
  res.json({ ok: true, order, routeCheck, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/delivery/promos', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureDeliveryStore(store);
  const code = String(req.body?.code || '').trim().toUpperCase();
  const discountType = req.body?.discountType === 'flat' ? 'flat' : 'percent';
  const value = Number(req.body?.value);
  if (!code || !Number.isFinite(value) || value <= 0) {
    return res.status(400).json({ error: 'يرجى إدخال كود خصم صالح وقيمة موجبة' });
  }
  // Wassalni rule: percent <= 90
  if (discountType === 'percent' && value > 90) {
    return res.status(400).json({ error: 'نسبة الخصم لا يمكن أن تتجاوز 90%' });
  }
  const dup = store.deliveryPromos.find((p) => p.tenantId === tenantId && p.code === code);
  if (dup) {
    return res.status(409).json({ error: `كود الخصم (${code}) موجود مسبقاً لهذه المؤسسة` });
  }
  const promo = {
    id: randomDeliveryId('prm'),
    tenantId,
    code,
    discountType,
    value,
    maxDiscountDzd: Math.max(0, Number(req.body?.maxDiscountDzd || (discountType === 'percent' ? 300 : value))),
    usageLimit: Math.max(1, Number(req.body?.usageLimit || 100)),
    usedCount: 0,
    active: true,
    createdAt: new Date().toISOString(),
  };
  store.deliveryPromos.unshift(promo);
  writeStore(store);
  res.status(201).json({ ok: true, promo, state: buildHydratedResponse(store, authCtx, req) });
});

// ========================
// PHASE 6 — BOOKSTORE & SUPERMARKET PRO SUITE (LibrairiePro + Supermarket/DLC Radar + Scale POS)
// ========================

app.get('/api/market-pro/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const overview = buildMarketOverview(store, authCtx.tenant.id);
  res.json({ ok: true, ...overview });
});

app.post('/api/market-pro/batches', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureMarketProStore(store);

  const sku = String(req.body?.sku || '').trim().toUpperCase();
  const nameAr = String(req.body?.nameAr || '').trim();
  const barcode = String(req.body?.barcode || `613${Math.floor(1000000000 + Math.random() * 8999999999)}`).trim();
  const category = ['books', 'stationery', 'grocery', 'produce', 'dairy'].includes(req.body?.category) ? req.body.category : 'grocery';
  const unit = ['unit', 'kg', 'g', 'pack'].includes(req.body?.unit) ? req.body.unit : 'unit';
  const lotNo = String(req.body?.lotNo || `LOT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`).trim().toUpperCase();
  const expiryDate = req.body?.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.expiryDate)) ? String(req.body.expiryDate) : null;
  const stockQty = Number(req.body?.stockQty);
  const minStockAlert = Math.max(0, Number(req.body?.minStockAlert ?? 5));
  const costPriceDzd = Math.max(0, Number(req.body?.costPriceDzd ?? 0));
  const sellPriceDzd = Number(req.body?.sellPriceDzd);

  if (!sku || !nameAr || !Number.isFinite(stockQty) || stockQty < 0 || !Number.isFinite(sellPriceDzd) || sellPriceDzd <= 0) {
    return res.status(400).json({ error: 'يرجى إدخال الرمز SKU والاسم والكمية وسعر البيع بالدينار بشكل صحيح' });
  }

  const dup = store.marketBatches.find((b) => b.tenantId === tenantId && b.sku === sku && b.lotNo === lotNo);
  if (dup) {
    return res.status(409).json({ error: `دفعة المخزون (${sku} / ${lotNo}) موجودة مسبقاً لهذه المؤسسة` });
  }

  const batch = {
    id: randomMarketId('mb'),
    tenantId,
    sku,
    barcode,
    nameAr,
    category,
    unit,
    lotNo,
    expiryDate,
    stockQty,
    minStockAlert,
    costPriceDzd,
    sellPriceDzd,
    meta: req.body?.meta && typeof req.body.meta === 'object' ? req.body.meta : {},
    createdAt: new Date().toISOString(),
  };
  store.marketBatches.unshift(batch);

  // Sync lightweight mirror into retailProducts so unified inventory stays consistent
  const existingProd = (store.retailProducts || []).find((p) => p.tenantId === tenantId && p.sku === sku);
  if (!existingProd) {
    store.retailProducts = store.retailProducts || [];
    store.retailProducts.unshift({
      id: randomMarketId('rp'),
      tenantId,
      sku,
      nameAr,
      category: category === 'books' || category === 'stationery' ? 'مكتبة وقرطاسية' : 'سوبرماركت ومواد غذائية',
      price: Math.round((sellPriceDzd / 135) * 100) / 100,
      stock: Math.floor(stockQty),
      minStock: Math.floor(minStockAlert),
      barcode,
      expiryDate,
      unit,
    });
  } else {
    existingProd.stock = Math.floor(Number(existingProd.stock || 0) + stockQty);
  }

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'market_pro.batch_created',
    entity: 'market_batch',
    entityId: batch.id,
    summaryAr: `إضافة دفعة مخزون (${sku} / ${lotNo}) — ${nameAr} (${stockQty} ${unit})`,
    summaryFr: `Nouveau lot stock (${sku} / ${lotNo}) — ${nameAr}`,
    summaryEn: `Market/bookstore batch created (${sku} / ${lotNo}) — ${nameAr}`,
    details: { sku, category, unit, stockQty, sellPriceDzd, expiryDate },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, batch: { ...batch, ...computeDlcStatus(batch.expiryDate) }, state: buildHydratedResponse(store, authCtx, req) });
});

// Quick Barcode / Scale POS Checkout (supports weighable kg/g + unit + promotions + loyalty + open cash session)
app.post('/api/market-pro/quick-sale', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  const result = applyMarketQuickSale(store, tenantId, req.body || {});
  if (result.error) {
    return res.status(result.httpStatus || 400).json({ error: result.error });
  }
  const { sale } = result;
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'market_pro.quick_sale',
    entity: 'market_pos_sale',
    entityId: sale.id,
    summaryAr: `بيع سريع (${sale.saleNo}) — ${sale.nameAr} (${sale.billedQty} ${sale.unit}) بمبلغ ${sale.totalDzd} دج`,
    summaryFr: `Vente rapide (${sale.saleNo}) — ${sale.totalDzd} DZD`,
    summaryEn: `Market quick POS checkout (${sale.saleNo}) — ${sale.totalDzd} DZD`,
    details: { sku: sale.sku, billedQty: sale.billedQty, totalDzd: sale.totalDzd, loyaltyPointsEarned: sale.loyaltyPointsEarned },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, sale, tafqeetAr: sale.tafqeetAr, state: buildHydratedResponse(store, authCtx, req) });
});

// 1-Click Seasonal School Supplies Package (المكتبة المدرسية — LibrairiePro heritage)
app.post('/api/market-pro/school-list', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureMarketProStore(store);

  const listName = String(req.body?.listName || 'قائمة الدخول المدرسي الابتدائي').trim();
  const clientName = String(req.body?.clientName || 'ولي تلميذ').trim();
  const promoCode = req.body?.promoCode ? String(req.body.promoCode).trim().toUpperCase() : '';

  const eligible = store.marketBatches.filter(
    (b) => b.tenantId === tenantId && (b.category === 'books' || b.category === 'stationery') && Number(b.stockQty) >= 1
  );
  if (eligible.length === 0) {
    return res.status(400).json({ error: 'لا توجد كتب أو أدوات قرطاسية متوفرة في مخزون هذه المؤسسة لإعداد قائمة مدرسية' });
  }

  const items = [];
  let totalDzd = 0;
  let totalDiscountDzd = 0;
  for (const b of eligible.slice(0, 5)) {
    const priced = computeMarketLinePrice(b, { qty: 1, promoCode, promotions: store.marketPromotions });
    b.stockQty = Math.max(0, Number(b.stockQty) - 1);
    totalDzd += priced.totalDzd;
    totalDiscountDzd += priced.discountDzd;
    items.push({ sku: b.sku, nameAr: b.nameAr, priceDzd: priced.totalDzd, discountDzd: priced.discountDzd });
  }
  const roundedTotal = Math.round(totalDzd);
  const schoolListSale = {
    id: randomMarketId('scl'),
    tenantId,
    receiptNo: genMarketCode('SCL'),
    listName,
    clientName,
    items,
    totalDiscountDzd: Math.round(totalDiscountDzd),
    totalDzd: roundedTotal,
    tafqeetAr: formatArabicTafqeet(roundedTotal, 'DZD'),
    createdAt: new Date().toISOString(),
  };
  store.marketPosSales.unshift({ ...schoolListSale, saleNo: schoolListSale.receiptNo, category: 'books', loyaltyPointsEarned: Math.floor(roundedTotal / 100) });

  const openSession = (store.bizflowCashSessions || []).find((s) => s.tenantId === tenantId && s.status === 'open');
  if (openSession) {
    openSession.cashSalesDzd = Math.round((Number(openSession.cashSalesDzd || 0) + roundedTotal) * 100) / 100;
    openSession.expectedCashDzd = Number(openSession.openingFloatDzd || 0) + Number(openSession.cashSalesDzd || 0);
  }

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'market_pro.school_list_sold',
    entity: 'market_pos_sale',
    entityId: schoolListSale.id,
    summaryAr: `بيع حزمة مدرسية (${schoolListSale.receiptNo}) — ${listName} (${items.length} أصناف) بمبلغ ${roundedTotal} دج`,
    summaryFr: `Pack rentrée scolaire vendu (${schoolListSale.receiptNo}) — ${roundedTotal} DZD`,
    summaryEn: `Seasonal school supplies package sold (${schoolListSale.receiptNo}) — ${roundedTotal} DZD`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, schoolListSale, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/market-pro/promotions', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureMarketProStore(store);

  const promoCode = String(req.body?.promoCode || '').trim().toUpperCase();
  const nameAr = String(req.body?.nameAr || '').trim();
  const discountPct = Number(req.body?.discountPct ?? 10);
  if (!promoCode || !nameAr || !Number.isFinite(discountPct) || discountPct <= 0 || discountPct > 80) {
    return res.status(400).json({ error: 'يرجى إدخال رمز العرض والاسم ونسبة خصم بين 1% و 80%' });
  }
  if (store.marketPromotions.find((p) => p.tenantId === tenantId && p.promoCode === promoCode)) {
    return res.status(409).json({ error: `كود العرض (${promoCode}) موجود مسبقاً` });
  }
  const today = new Date().toISOString().slice(0, 10);
  const promotion = {
    id: randomMarketId('mpr'),
    tenantId,
    promoCode,
    nameAr,
    sku: req.body?.sku ? String(req.body.sku).trim().toUpperCase() : null,
    discountPct,
    promoPriceDzd: Math.max(0, Number(req.body?.promoPriceDzd || 0)),
    startDate: /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.startDate || '')) ? req.body.startDate : today,
    endDate: /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.endDate || '')) ? req.body.endDate : '2027-03-31',
    active: true,
    createdAt: new Date().toISOString(),
  };
  store.marketPromotions.unshift(promotion);
  writeStore(store);
  res.status(201).json({ ok: true, promotion, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/market-pro/suppliers', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureMarketProStore(store);
  const nameAr = String(req.body?.nameAr || '').trim();
  const phone = normalizeAlgerianMobile(req.body?.phone);
  const category = ['publisher', 'grocery', 'stationery', 'dairy'].includes(req.body?.category) ? req.body.category : 'grocery';
  const wilaya = findWilaya(req.body?.wilayaCode || '47');
  if (!nameAr || !phone) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المورد ورقم هاتف جزائري صالح (05/06/07)' });
  }
  const supplier = {
    id: randomMarketId('msup'),
    tenantId,
    supplierCode: genMarketCode('SUP'),
    nameAr,
    phone,
    category,
    wilayaCode: wilaya.code,
    balanceDzd: Math.max(0, Number(req.body?.balanceDzd || 0)),
    leadDays: Math.max(1, Number(req.body?.leadDays || 2)),
    createdAt: new Date().toISOString(),
  };
  store.marketSuppliers.unshift(supplier);
  writeStore(store);
  res.status(201).json({ ok: true, supplier, state: buildHydratedResponse(store, authCtx, req) });
});

// Smart Reorder Purchase Order creation (converts low-stock alert into tracked bizflowPurchases order)
app.post('/api/market-pro/reorder-po', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureMarketProStore(store);

  const supplier = store.marketSuppliers.find((s) => s.id === req.body?.supplierId && s.tenantId === tenantId);
  if (!supplier) return res.status(404).json({ error: 'المورد غير موجود ضمن مؤسستك' });
  const sku = String(req.body?.sku || '').trim().toUpperCase();
  const qty = Number(req.body?.qty || 0);
  const batch = store.marketBatches.find((b) => b.tenantId === tenantId && b.sku === sku);
  if (!batch || !Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ error: 'يرجى تحديد صنف صالح وكمية إعادة طلب موجبة' });
  }

  const totalDzd = Math.round(qty * Number(batch.costPriceDzd || 0));
  const po = {
    id: randomMarketId('po'),
    tenantId,
    purchaseNo: genMarketCode('PO'),
    supplierId: supplier.id,
    supplierName: supplier.nameAr,
    sku: batch.sku,
    productNameAr: batch.nameAr,
    qty,
    totalDzd,
    totalUsd: Math.round((totalDzd / 135) * 100) / 100,
    status: 'ordered',
    createdAt: new Date().toISOString(),
  };
  store.bizflowPurchases = store.bizflowPurchases || [];
  store.bizflowPurchases.unshift(po);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'market_pro.reorder_po_created',
    entity: 'bizflow_purchase',
    entityId: po.id,
    summaryAr: `إنشاء أمر تموين ذكي (${po.purchaseNo}) للمورد ${supplier.nameAr} — ${batch.nameAr} (${qty})`,
    summaryFr: `Bon de réapprovisionnement (${po.purchaseNo}) — ${supplier.nameAr}`,
    summaryEn: `Smart reorder PO created (${po.purchaseNo}) — ${supplier.nameAr}`,
    details: { sku, qty, totalDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, po, state: buildHydratedResponse(store, authCtx, req) });
});

// ========================
// PHASE 6 WAVE 6E — SCHOOL SAAS PRO + SAFE CSV/EXCEL IMPORT + AI SUPPLIER INVOICE SCANNER
// ========================

app.get('/api/school-saas/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);

  const students = filterByTenant(store.schoolStudents, tenantId);
  const classes = filterByTenant(store.schoolClasses, tenantId);
  const tuitions = filterByTenant(store.schoolTuitionFees, tenantId);
  const importBatches = filterByTenant(store.schoolImportBatches, tenantId);
  const aiInvoices = filterByTenant(store.aiSupplierInvoices, tenantId);
  const aliases = filterByTenant(store.supplierProductAliases, tenantId);

  const totalExpectedDzd = tuitions.reduce((a, t) => a + Number(t.amountDzd || 0), 0);
  const totalCollectedDzd = tuitions.reduce((a, t) => a + Number(t.paidDzd || 0), 0);
  const totalRemainingDzd = tuitions.reduce((a, t) => a + Number(t.remainingDzd || 0), 0);

  res.json({
    ok: true,
    legacySchoolServerIsolated: true,
    legacySystemName: 'EL NAJAH SCHOOL (خادم معزول تماماً — لا اتصال مباشر)',
    acerGuardrails: {
      localOllamaAllowedNow: false,
      minFreeRamMbRequired: 1024,
      currentStrategy: 'Cloud-Hosted Inference + Deterministic Local Parser (حماية Acer 8GB RAM / 128GB SSD)',
    },
    studentsCount: students.length,
    classesCount: classes.length,
    tuitions,
    importBatches,
    aiInvoices,
    aliases,
    summary: {
      totalStudents: students.length,
      totalClasses: classes.length,
      tuitionReceiptsCount: tuitions.length,
      totalExpectedDzd,
      totalCollectedDzd,
      totalRemainingDzd,
      importBatchesCount: importBatches.length,
      committedBatchesCount: importBatches.filter((b) => b.mode === 'committed').length,
      scannedAiInvoicesCount: aiInvoices.length,
      appliedAiInvoicesCount: aiInvoices.filter((i) => i.status === 'applied').length,
      learnedAliasesCount: aliases.length,
    },
  });
});

// School SaaS Tuition Fee Collection with Arabic Tafqeet
app.post('/api/school-saas/tuition', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  const result = applySchoolTuition(store, tenantId, req.body || {});
  if (result.error) {
    return res.status(result.httpStatus || 400).json({ error: result.error });
  }
  const { receipt, tafqeetAr } = result;
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'school_saas.tuition_collected',
    entity: 'school_tuition_fee',
    entityId: receipt.id,
    summaryAr: `تحصيل رسوم دراسية (${receipt.receiptNo}) — ${receipt.studentName} بمبلغ ${receipt.paidDzd} دج (${receipt.status})`,
    summaryFr: `Scolarité encaissée (${receipt.receiptNo}) — ${receipt.paidDzd} DZD`,
    summaryEn: `School tuition collected (${receipt.receiptNo}) — ${receipt.paidDzd} DZD`,
    details: { amountDzd: receipt.amountDzd, paidDzd: receipt.paidDzd, remainingDzd: receipt.remainingDzd, paymentMethod: receipt.paymentMethod },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, receipt, tafqeetAr, state: buildHydratedResponse(store, authCtx, req) });
});

// Safe CSV / Excel Staging Preview Import (UTF-8 BOM, ; / , / \t, Formula Injection Guard, Validation Report)
app.post('/api/school-saas/import/preview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);
  ensureMarketProStore(store);

  const dataset = String(req.body?.dataset || '').trim();
  const fileName = String(req.body?.fileName || 'import.csv').trim();
  const rawCsvText = String(req.body?.rawCsvText || '');

  if (!['students', 'products', 'invoices'].includes(dataset)) {
    return res.status(400).json({ error: 'نوع البيانات المطلوب استيرادها يجب أن يكون students أو products أو invoices' });
  }
  if (!rawCsvText.trim()) {
    return res.status(400).json({ error: 'يرجى لصق محتوى ملف CSV أو تحميل ملف أولاً' });
  }

  const result = validateAndStageCsvImport({ dataset, fileName, rawCsvText });
  if (result.totalRows === 0) {
    return res.status(400).json({ error: 'الملف فارغ أو لا يحتوي على صفوف بيانات بعد سطر العناوين' });
  }

  const batch = {
    id: randomSchoolAiId('imp'),
    tenantId,
    batchCode: genSchoolAiCode('IMP'),
    dataset,
    fileName,
    mode: 'preview',
    totalRows: result.totalRows,
    validRows: result.validRows,
    invalidRows: result.invalidRows,
    formulaInjectionBlocked: result.formulaInjectionBlocked,
    rowsPreview: result.validItems,
    errors: result.errors,
    committedBy: null,
    createdAt: new Date().toISOString(),
  };
  store.schoolImportBatches.unshift(batch);

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'school_saas.import_previewed',
    entity: 'school_import_batch',
    entityId: batch.id,
    summaryAr: `معاينة آمنة لاستيراد CSV/Excel (${batch.batchCode} — ${dataset}): ${batch.validRows} صالحة، ${batch.invalidRows} غير صالحة، تم حظر ${batch.formulaInjectionBlocked} حقن صيغ`,
    summaryFr: `Prévisualisation import sécurisé (${batch.batchCode}) — ${batch.validRows} valides`,
    summaryEn: `Safe CSV/Excel import previewed (${batch.batchCode}) — ${batch.validRows} valid, ${batch.invalidRows} invalid, ${batch.formulaInjectionBlocked} formula injections blocked`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.status(201).json({
    ok: true,
    batch,
    readyToCommit: batch.validRows > 0,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

// Atomic Commit of Staged Import Batch
app.post('/api/school-saas/import/commit/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);
  ensureMarketProStore(store);

  const batch = store.schoolImportBatches.find((b) => b.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, batch)) return;
  if (batch.mode === 'committed') {
    return res.status(409).json({ error: 'تم اعتماد وتنفيذ دفعة الاستيراد هذه مسبقاً (لا يمكن تكرارها)' });
  }
  if (!req.body?.confirmCommit) {
    return res.status(400).json({ error: 'يلزم تأكيد الاعتماد (confirmCommit: true) قبل إدراج البيانات في قاعدة البيانات' });
  }
  if (!batch.validRows || batch.validRows <= 0) {
    return res.status(400).json({ error: 'لا توجد صفوف صالحة في هذه الدفعة لاعتمادها' });
  }

  let importedCount = 0;
  const items = Array.isArray(batch.rowsPreview) ? batch.rowsPreview : [];

  if (batch.dataset === 'students') {
    store.schoolStudents = store.schoolStudents || [];
    for (const it of items) {
      const sid = randomSchoolAiId('stu');
      store.schoolStudents.unshift({
        id: sid,
        tenantId,
        name: it.name,
        classNameAr: it.className || 'القسم العام',
        guardianName: it.guardianName || 'ولي الأمر',
        guardianPhone: it.guardianPhone || '',
        feeStatus: 'unpaid',
        createdAt: new Date().toISOString(),
      });
      importedCount++;
    }
  } else if (batch.dataset === 'products') {
    store.marketBatches = store.marketBatches || [];
    store.retailProducts = store.retailProducts || [];
    for (const it of items) {
      const existingBatch = store.marketBatches.find((b) => b.tenantId === tenantId && b.sku === it.sku);
      if (existingBatch) {
        existingBatch.stockQty = Math.round((Number(existingBatch.stockQty || 0) + Number(it.stockQty || 0)) * 1000) / 1000;
        existingBatch.sellPriceDzd = Number(it.sellPriceDzd || existingBatch.sellPriceDzd);
      } else {
        store.marketBatches.unshift({
          id: randomMarketId('mb'),
          tenantId,
          sku: it.sku,
          barcode: `613${Math.floor(1000000000 + Math.random() * 8999999999)}`,
          nameAr: it.nameAr,
          category: it.category || 'grocery',
          unit: it.unit || 'unit',
          lotNo: genMarketCode('LOT'),
          expiryDate: null,
          stockQty: Number(it.stockQty || 0),
          minStockAlert: 5,
          costPriceDzd: Number(it.costPriceDzd || 0),
          sellPriceDzd: Number(it.sellPriceDzd || 0),
          meta: {},
          createdAt: new Date().toISOString(),
        });
      }
      const existingRp = store.retailProducts.find((p) => p.tenantId === tenantId && p.sku === it.sku);
      if (!existingRp) {
        store.retailProducts.unshift({
          id: randomMarketId('rp'),
          tenantId,
          sku: it.sku,
          nameAr: it.nameAr,
          category: 'مكتبة وسوبرماركت',
          price: Math.round((Number(it.sellPriceDzd || 0) / 135) * 100) / 100,
          stock: Math.floor(Number(it.stockQty || 0)),
          minStock: 5,
        });
      }
      importedCount++;
    }
  } else if (batch.dataset === 'invoices') {
    store.bizflowPurchases = store.bizflowPurchases || [];
    for (const it of items) {
      store.bizflowPurchases.unshift({
        id: randomSchoolAiId('po'),
        tenantId,
        purchaseNo: it.invoiceNo,
        supplierName: it.supplierName,
        sku: it.sku,
        qty: Number(it.qty || 1),
        totalDzd: Math.round(Number(it.qty || 1) * Number(it.unitCostDzd || 0)),
        totalUsd: Math.round((Number(it.qty || 1) * Number(it.unitCostDzd || 0) / 135) * 100) / 100,
        status: 'imported',
        createdAt: new Date().toISOString(),
      });
      importedCount++;
    }
  }

  batch.mode = 'committed';
  batch.committedBy = `${authCtx.user.fullName} (${authCtx.user.email})`;

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'school_saas.import_committed',
    entity: 'school_import_batch',
    entityId: batch.id,
    summaryAr: `اعتماد وتنفيذ استيراد آمن (${batch.batchCode}) — تم إدراج ${importedCount} سجلاً في (${batch.dataset})`,
    summaryFr: `Import validé (${batch.batchCode}) — ${importedCount} enregistrements (${batch.dataset})`,
    summaryEn: `Safe CSV import committed (${batch.batchCode}) — ${importedCount} records inserted into ${batch.dataset}`,
    details: { dataset: batch.dataset, importedCount, formulaInjectionBlocked: batch.formulaInjectionBlocked },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, batch, importedCount, state: buildHydratedResponse(store, authCtx, req) });
});

// Safe CSV Export with UTF-8 BOM & Formula Injection Escaping
app.get('/api/school-saas/export/csv', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);
  ensureMarketProStore(store);

  const dataset = String(req.query.dataset || 'students').trim();
  let headers = [];
  let rows = [];

  if (dataset === 'products') {
    headers = ['sku', 'name_ar', 'category', 'unit', 'stock_qty', 'sell_price_dzd', 'cost_price_dzd'];
    rows = filterByTenant(store.marketBatches, tenantId).map((b) => [
      b.sku, b.nameAr, b.category, b.unit, b.stockQty, b.sellPriceDzd, b.costPriceDzd,
    ]);
  } else {
    headers = ['name', 'class_name', 'guardian_name', 'guardian_phone', 'fee_status'];
    rows = filterByTenant(store.schoolStudents, tenantId).map((s) => [
      s.name, s.classNameAr || '', s.guardianName || '', s.guardianPhone || '', s.feeStatus || 'unpaid',
    ]);
  }

  const csv =
    '\uFEFF' +
    [headers.join(','), ...rows.map((r) => r.map(escapeCsvExportCell).join(','))].join('\r\n');

  res.json({
    ok: true,
    fileName: `${dataset}-${authCtx.tenant.slug}-${new Date().toISOString().slice(0, 10)}.csv`,
    csv,
    rowCount: rows.length,
  });
});

// AI Supplier Invoice Scanner (ElectroMeublePro/AiInvoiceService heritage: SHA-256 409 Dedup + Alias Auto-Mapping)
app.post('/api/ai-invoices/scan', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);
  ensureMarketProStore(store);

  const rawInvoiceText = String(req.body?.rawInvoiceText || '').trim();
  const fileName = String(req.body?.fileName || 'supplier-invoice.txt').trim();
  const supplierNameHint = String(req.body?.supplierNameHint || '').trim();

  if (!rawInvoiceText) {
    return res.status(400).json({ error: 'يرجى لصق نص فاتورة المورد أو بياناتها لمسحها وتحليلها' });
  }

  const parsed = parseAlgerianSupplierInvoiceText({
    tenantId,
    rawInvoiceText,
    supplierNameHint,
    store,
  });

  if (!parsed.parsedItems || parsed.parsedItems.length === 0) {
    return res.status(400).json({
      error: 'تعذر استخراج بنود الفاتورة — استخدم صيغة سطر واضحة مثل: اسم المنتج | الكمية | سعر الوحدة بالدينار',
    });
  }

  const sha256Hash = computeInvoiceSha256(tenantId, parsed.supplierName, parsed.invoiceNo, rawInvoiceText);
  const dup = store.aiSupplierInvoices.find((i) => i.tenantId === tenantId && i.sha256Hash === sha256Hash);
  if (dup) {
    return res.status(409).json({
      error: `تم اكتشاف فاتورة مورد مكررة (${dup.invoiceNo} — ${dup.supplierName}) عبر بصمة SHA-256 — رُفض الإدخال المكرر (409 Duplicate)`,
      duplicateInvoiceId: dup.id,
      sha256Hash,
    });
  }

  const invoice = {
    id: randomSchoolAiId('ainv'),
    tenantId,
    scanCode: genSchoolAiCode('AINV'),
    supplierName: parsed.supplierName,
    invoiceNo: parsed.invoiceNo,
    invoiceDate: parsed.invoiceDate,
    supplierNif: parsed.supplierNif,
    sha256Hash,
    subtotalHtDzd: parsed.subtotalHtDzd,
    tvaDzd: parsed.tvaDzd,
    totalTtcDzd: parsed.totalTtcDzd,
    tafqeetAr: parsed.tafqeetAr,
    parsedItems: parsed.parsedItems,
    status: 'scanned',
    appliedPurchaseNo: null,
    rawTextPreview: parsed.rawTextPreview,
    createdAt: new Date().toISOString(),
  };
  store.aiSupplierInvoices.unshift(invoice);

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'ai_invoice.scanned',
    entity: 'ai_supplier_invoice',
    entityId: invoice.id,
    summaryAr: `مسح ذكي لفاتورة مورد (${invoice.scanCode} — ${invoice.supplierName} / ${invoice.invoiceNo}) — الإجمالي ${invoice.totalTtcDzd} دج`,
    summaryFr: `Facture fournisseur analysée (${invoice.scanCode}) — ${invoice.totalTtcDzd} DZD TTC`,
    summaryEn: `AI supplier invoice scanned (${invoice.scanCode}) — ${invoice.totalTtcDzd} DZD TTC`,
    details: { fileName, itemsCount: invoice.parsedItems.length, totalTtcDzd: invoice.totalTtcDzd, sha256Hash },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, invoice, tafqeetAr: invoice.tafqeetAr, state: buildHydratedResponse(store, authCtx, req) });
});

// Self-Learning SupplierProductAlias (ElectroMeublePro heritage)
app.post('/api/ai-invoices/aliases', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);

  const supplierName = String(req.body?.supplierName || '').trim();
  const rawLabel = String(req.body?.rawLabel || '').trim();
  const mappedSku = String(req.body?.mappedSku || '').trim().toUpperCase();
  const mappedProductNameAr = String(req.body?.mappedProductNameAr || '').trim();
  const rawLabelNorm = normalizeLabelKey(rawLabel);

  if (!supplierName || !rawLabel || !mappedSku || !mappedProductNameAr) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المورد والاسم الخام في الفاتورة والرمز SKU واسم المنتج المعتمد' });
  }

  const existing = store.supplierProductAliases.find(
    (a) => a.tenantId === tenantId && normalizeLabelKey(a.supplierName) === normalizeLabelKey(supplierName) && a.rawLabelNorm === rawLabelNorm
  );
  let alias;
  if (existing) {
    existing.mappedSku = mappedSku;
    existing.mappedProductNameAr = mappedProductNameAr;
    existing.timesUsed = Number(existing.timesUsed || 1) + 1;
    existing.updatedAt = new Date().toISOString();
    alias = existing;
  } else {
    alias = {
      id: randomSchoolAiId('sal'),
      tenantId,
      supplierName,
      rawLabel,
      rawLabelNorm,
      mappedSku,
      mappedProductNameAr,
      timesUsed: 1,
      updatedAt: new Date().toISOString(),
    };
    store.supplierProductAliases.unshift(alias);
  }
  writeStore(store);
  res.status(201).json({ ok: true, alias, state: buildHydratedResponse(store, authCtx, req) });
});

// Human-Confirmed 1-Click Apply of AI Supplier Invoice (restocks inventory + creates Purchase + Accounting + Audit)
app.post('/api/ai-invoices/:id/apply', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);
  ensureMarketProStore(store);

  const invoice = store.aiSupplierInvoices.find((i) => i.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, invoice)) return;
  if (invoice.status === 'applied') {
    return res.status(409).json({ error: 'تم ترحيل وتطبيق فاتورة المورد هذه مسبقاً إلى المخزون والمشتريات' });
  }
  if (!req.body?.confirmApply) {
    return res.status(400).json({ error: 'يلزم تأكيد المراجعة البشرية (confirmApply: true) قبل ترحيل الفاتورة للمخزون' });
  }

  const purchaseNo = genSchoolAiCode('ACH');
  let restockedCount = 0;
  for (const item of invoice.parsedItems || []) {
    const batch = store.marketBatches.find((b) => b.tenantId === tenantId && b.sku === item.mappedSku);
    if (batch) {
      batch.stockQty = Math.round((Number(batch.stockQty || 0) + Number(item.qty || 0)) * 1000) / 1000;
      batch.costPriceDzd = Number(item.unitCostDzd || batch.costPriceDzd);
      restockedCount++;
    } else {
      store.marketBatches.unshift({
        id: randomMarketId('mb'),
        tenantId,
        sku: item.mappedSku,
        barcode: `613${Math.floor(1000000000 + Math.random() * 8999999999)}`,
        nameAr: item.mappedProductNameAr || item.rawLabel,
        category: 'grocery',
        unit: 'unit',
        lotNo: genMarketCode('LOT'),
        expiryDate: null,
        stockQty: Number(item.qty || 0),
        minStockAlert: 5,
        costPriceDzd: Number(item.unitCostDzd || 0),
        sellPriceDzd: Math.round(Number(item.unitCostDzd || 0) * 1.25),
        meta: { sourceInvoice: invoice.invoiceNo },
        createdAt: new Date().toISOString(),
      });
      restockedCount++;
    }
    const rp = (store.retailProducts || []).find((p) => p.tenantId === tenantId && p.sku === item.mappedSku);
    if (rp) {
      rp.stock = Math.floor(Number(rp.stock || 0) + Number(item.qty || 0));
    }
  }

  invoice.status = 'applied';
  invoice.appliedPurchaseNo = purchaseNo;

  store.bizflowPurchases = store.bizflowPurchases || [];
  store.bizflowPurchases.unshift({
    id: randomSchoolAiId('po'),
    tenantId,
    purchaseNo,
    sourceAiInvoiceId: invoice.id,
    supplierName: invoice.supplierName,
    invoiceNo: invoice.invoiceNo,
    itemsCount: (invoice.parsedItems || []).length,
    subtotalHtDzd: invoice.subtotalHtDzd,
    tvaDzd: invoice.tvaDzd,
    totalDzd: invoice.totalTtcDzd,
    totalUsd: Math.round((Number(invoice.totalTtcDzd || 0) / 135) * 100) / 100,
    status: 'received',
    createdAt: new Date().toISOString(),
  });

  store.accountingEntries = store.accountingEntries || [];
  store.accountingEntries.unshift({
    id: randomSchoolAiId('acc'),
    tenantId,
    date: invoice.invoiceDate,
    descriptionAr: `توريد بضاعة آلي من فاتورة مورد ممسوحة (${invoice.supplierName} — ${invoice.invoiceNo})`,
    descriptionEn: `AI scanned supplier purchase (${invoice.supplierName} — ${invoice.invoiceNo})`,
    debitAccount: 'المخزون والمشتريات',
    creditAccount: 'الموردون / الذمم الدائنة',
    amount: Math.round((Number(invoice.totalTtcDzd || 0) / 135) * 100) / 100,
    currency: 'USD',
    amountDzd: invoice.totalTtcDzd,
    sourceRef: purchaseNo,
    createdAt: new Date().toISOString(),
  });

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'ai_invoice.applied',
    entity: 'ai_supplier_invoice',
    entityId: invoice.id,
    summaryAr: `ترحيل فاتورة مورد مؤكدة (${invoice.scanCode} → ${purchaseNo}) — تحديث مخزون ${restockedCount} أصناف بمبلغ ${invoice.totalTtcDzd} دج`,
    summaryFr: `Facture fournisseur validée et intégrée au stock (${purchaseNo}) — ${invoice.totalTtcDzd} DZD`,
    summaryEn: `Confirmed AI supplier invoice applied to stock & accounting (${purchaseNo}) — ${invoice.totalTtcDzd} DZD`,
    details: { purchaseNo, restockedCount, totalTtcDzd: invoice.totalTtcDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, invoice, purchaseNo, restockedCount, state: buildHydratedResponse(store, authCtx, req) });
});

// Update VIP Brand & UI settings (tenant-scoped + RBAC + audit)
app.put('/api/settings', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  // Settings mutate tenant identity/theme — a real session is mandatory
  // (the demo fallback in authorizeRequest must never rewrite another tenant).
  if (!authCtx.token) return res.status(401).json({ error: 'Settings update requires an authenticated session (401).' });
  // Theme / Language / Currency can be adjusted by any member; Brand legal overrides need admin/owner/founder
  const hasBrandOverride =
    req.body.brandNameAr !== undefined ||
    req.body.brandNameEn !== undefined ||
    req.body.logoDataUrl !== undefined ||
    req.body.primaryColorHex !== undefined;
  if (hasBrandOverride && !hasPermission(authCtx.user.role, 'org.manage')) {
    return res.status(403).json({ error: 'تعديل هوية المؤسسة يتطلب صلاحية مالك أو مؤسسة (403 Forbidden)' });
  }
  // Phase 8F — tenant logo (data URL, raster only, ≤512KB) + brand color (#RRGGBB)
  if (req.body.logoDataUrl !== undefined && req.body.logoDataUrl !== '') {
    const v = String(req.body.logoDataUrl);
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) || v.length > 700000) {
      return res.status(400).json({ error: 'شعار غير صالح: صورة PNG/JPEG/WebP لا تتجاوز 512KB (400) / Logo invalide (400)' });
    }
  }
  if (req.body.primaryColorHex !== undefined && req.body.primaryColorHex !== '') {
    if (!/^#[0-9a-fA-F]{6}$/.test(String(req.body.primaryColorHex))) {
      return res.status(400).json({ error: 'لون هوية غير صالح: الصيغة #RRGGBB مطلوبة (400) / Couleur invalide (400)' });
    }
  }
  const settings = saveTenantSettings(store, authCtx.tenant.id, req.body);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'org.ui_settings_updated',
    entity: 'settings',
    summaryAr: `تحديث تفضيلات الواجهة (${settings.theme} / ${settings.language} / ${settings.currency})`,
    summaryFr: `Mise à jour des préférences (${settings.theme} / ${settings.language} / ${settings.currency})`,
    summaryEn: `Updated UI preferences (${settings.theme} / ${settings.language} / ${settings.currency})`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ settings, metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

// ========================
// CHARGILY PAY (CIB/Edahabia) & STRIPE CHECKOUT + WEBHOOKS
// ========================
app.get('/api/billing/config', (req, res) => {
  res.json(getGatewayConfig(getBaseUrl(req)));
});

app.get('/api/billing/transactions', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const list =
    authCtx.tenant.id === 'tnt-founder'
      ? store.paymentTransactions || []
      : filterByTenant(store.paymentTransactions, authCtx.tenant.id);
  res.json({ transactions: list });
});

/**
 * Wave 9E — program-purchase activation. Reached from
 * activatePaidTransaction for kind==='program_purchase' transactions on
 * BOTH paths: the synchronous checkout (sandbox/instant-paid) and the
 * signed Chargily webhook (8O). Idempotent: the webhook guards on the
 * tx.status transition, and this stamps tx.activatedLicenseId so a retry
 * never extends a license twice.
 */
function activateProgramPurchaseTx(store, tx, { actorUser, ip } = {}) {
  if (tx.activatedLicenseId) return true;
  const org = (store.tenants || []).find((o) => o.id === tx.tenantId);
  const actor = actorUser || { email: 'system@elgolea.dz', fullName: 'EL GOLEA Billing Webhook' };
  let outcome;
  try {
    outcome = activateProgramPurchase(store, tx);
  } catch (err) {
    recordAudit(store, {
      organizationId: tx.tenantId,
      user: actor,
      action: 'storefront.purchase_activation_failed',
      entity: 'program_license',
      entityId: tx.id,
      summaryAr: `فشل تفعيل شراء ${tx.programId} (فاتورة ${tx.invoiceNo}): ${err instanceof Error ? err.message : 'error'}`,
      summaryFr: `Échec d’activation ${tx.programId} (facture ${tx.invoiceNo})`,
      summaryEn: `Purchase activation failed for ${tx.programId} (invoice ${tx.invoiceNo})`,
      details: { programId: tx.programId, invoiceNo: tx.invoiceNo, error: err instanceof Error ? err.message : String(err) },
      ip: ip || '127.0.0.1',
    });
    return false;
  }
  tx.activatedLicenseId = outcome.license.id;
  tx.licenseMode = outcome.mode;
  recordAudit(store, {
    organizationId: tx.tenantId,
    user: actor,
    action: 'storefront.license_purchased',
    entity: 'program_license',
    entityId: outcome.license.id,
    summaryAr: `شراء مفعّل (${outcome.mode}): ترخيص ${tx.programId} أصبح فعّالًا حتى ${outcome.license.endsAt.slice(0, 10)} (فاتورة ${tx.invoiceNo}، ${tx.amountDzd} دج)`,
    summaryFr: `Achat activé (${outcome.mode}) : licence ${tx.programId} active jusqu’au ${outcome.license.endsAt.slice(0, 10)} (facture ${tx.invoiceNo}, ${tx.amountDzd} DA)`,
    summaryEn: `Purchase activated (${outcome.mode}): ${tx.programId} license now active until ${outcome.license.endsAt.slice(0, 10)} (invoice ${tx.invoiceNo}, ${tx.amountDzd} DZD)`,
    details: { programId: tx.programId, licenseId: outcome.license.id, mode: outcome.mode, months: outcome.months, invoiceNo: tx.invoiceNo, amountDzd: tx.amountDzd, gateway: tx.gateway, endsAt: outcome.license.endsAt },
    ip: ip || '127.0.0.1',
  });
  pushActivity(
    store,
    tx.tenantId,
    'billing',
    `تم شراء ترخيص ${tx.programId} (${outcome.months} شهرًا) — فاتورة ${tx.invoiceNo}`,
    `Program license purchased: ${tx.programId} (${outcome.months} months) — invoice ${tx.invoiceNo}`
  );
  if (org) {
    pushTenantNotification(store, org.id, {
      severity: 'success',
      category: 'billing',
      titleAr: `تم تفعيل ترخيص ${tx.programId} — فاتورة ${tx.invoiceNo} ✓`,
      titleEn: `License ${tx.programId} activated — invoice ${tx.invoiceNo} issued ✓`,
      messageAr: `سُدّد عبر Chargily Pay (CIB/الذهبية) — ترخيصك فعّال الآن حتى ${outcome.license.endsAt.slice(0, 10)}`,
      messageEn: `Paid via Chargily Pay (CIB/Edahabia) — your license is active until ${outcome.license.endsAt.slice(0, 10)}`,
      targetTab: 'my_programs',
    });
  }
  return true;
}

/**
 * Phase 8O — single activation path for a paid billing transaction, shared by
 * the synchronous checkout (sandbox/instant) and the gateway webhooks (live:
 * customer pays on Chargily/Stripe, provider confirms via webhook). Intent
 * application is idempotent via applyIntentToTenant's pending-status guard;
 * webhook callers additionally guard on the tx.status transition.
 */
function activatePaidTransaction(store, tx, { actorUser, ip } = {}) {
  const org = (store.tenants || []).find((o) => o.id === tx.tenantId);
  if (!org || !tx) return false;
  // Wave 9E: program purchases activate the EL GOLEA DEV license record,
  // never the SaaS plan state below.
  if (tx.kind === 'program_purchase') return activateProgramPurchaseTx(store, tx, { actorUser, ip });
  const actor = actorUser || { email: 'system@elgolea.dz', fullName: 'EL GOLEA Billing Webhook' };
  const plan = (store.plans || []).find((p) => p.code === tx.planCode);
  if (plan) plan.subscribers = Number(plan.subscribers || 0) + 1;
  org.subscriptionStatus = 'active';
  org.paymentProvider = tx.gateway;
  if (tx.planCode) org.planCode = tx.planCode;
  org.subscriptionEndsAt = new Date(Date.now() + (tx.billingCycle === 'yearly' ? 365 : 30) * 86400000).toISOString();

  let intent = null;
  if (tx.intentId) {
    ensureCheckoutStore(store);
    intent = store.checkoutIntents.find((i) => i.id === tx.intentId) || null;
  }
  if (intent && applyIntentToTenant(store, intent, tx)) {
    recordAudit(store, {
      organizationId: org.id,
      user: actor,
      action: 'pricing.subscription_activated',
      entity: 'checkout_intent',
      entityId: intent.id,
      summaryAr: `تفعيل اشتراك من صفحة الأسعار: ${intent.productNameAr} — ${intent.tierNameAr} (${intent.period}، ${intent.amountDzd} دج، فاتورة ${tx.invoiceNo})`,
      summaryFr: `Abonnement activé depuis la page tarifs: ${intent.productNameEn} ${intent.tierNameEn} (${intent.period}, ${intent.amountDzd} DA, facture ${tx.invoiceNo})`,
      summaryEn: `Subscription activated from pricing page: ${intent.productNameEn} ${intent.tierNameEn} (${intent.period}, ${intent.amountDzd} DZD, invoice ${tx.invoiceNo})`,
      details: { intentId: intent.id, productKey: intent.productKey, tierKey: intent.tierKey, planCode: intent.planCode, addonKeys: intent.addonKeys, promoCode: intent.promoCode, period: intent.period, amountDzd: intent.amountDzd, invoiceNo: tx.invoiceNo },
      ip: ip || '127.0.0.1',
    });
  }
  pushActivity(
    store,
    org.id,
    'billing',
    `تم تأكيد دفع إلكتروني عبر ${tx.gateway === 'stripe' ? 'Stripe الدولي' : 'Chargily Pay (CIB/الذهبية)'} — فاتورة ${tx.invoiceNo} (${tx.mode})`,
    `Payment settled via ${tx.gateway === 'stripe' ? 'Stripe Global' : 'Chargily Pay (CIB/Edahabia)'} — ${tx.invoiceNo} (${tx.mode})`
  );
  pushTenantNotification(store, org.id, {
    severity: 'success',
    category: 'billing',
    titleAr: `تم تأكيد الاشتراك وإصدار الفاتورة ${tx.invoiceNo} ✓`,
    titleEn: `Subscription Renewed & Official Invoice ${tx.invoiceNo} Issued ✓`,
    messageAr: `تم السداد بنجاح عبر ${tx.gateway === 'stripe' ? 'Stripe' : 'Chargily Pay (CIB/Edahabia)'} — فاتورة A4 جاهزة للطباعة`,
    messageEn: `Settled via ${tx.gateway === 'stripe' ? 'Stripe' : 'Chargily Pay (CIB/Edahabia)'} — Official A4 invoice ready to print`,
    targetTab: 'cloud',
  });
  recordAudit(store, {
    organizationId: org.id,
    user: actor,
    action: 'billing.checkout_paid',
    entity: 'payment',
    entityId: tx.id,
    summaryAr: `تأكيد اشتراك ${plan?.nameAr || tx.planCode} عبر ${tx.gateway} — فاتورة ${tx.invoiceNo}`,
    summaryFr: `Paiement confirmé (${plan?.nameEn || tx.planCode}) via ${tx.gateway} — ${tx.invoiceNo}`,
    summaryEn: `Subscription payment confirmed (${plan?.nameEn || tx.planCode}) via ${tx.gateway} — ${tx.invoiceNo}`,
    ip: ip || '127.0.0.1',
  });
  return true;
}

app.post('/api/billing/checkout', async (req, res) => {
  try {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store);
    if (!authCtx) return;
    if (!hasPermission(authCtx.user.role, 'billing.manage') && authCtx.user.role !== 'admin') {
      return res.status(403).json({ error: 'إتمام الاشتراك والدفع يتطلب صلاحية مالك أو مدير (403 Forbidden)' });
    }

    let { planId, planCode, gateway = 'chargily', billingCycle = 'yearly', customerEmail } = req.body;
    const intentId = req.body?.intentId ? String(req.body.intentId) : null;

    let plan =
      (store.plans || []).find((p) => p.id === planId || p.code === planCode) ||
      (store.plans || []).find((p) => p.code === 'VIP_DIAMOND_ALL');

    // Phase 8L: paying a pricing-page checkout intent charges the exact catalog amount.
    let checkoutIntent = null;
    let intentAmountDzd = null;
    let intentAmountUsd = null;
    if (intentId) {
      ensureCheckoutStore(store);
      checkoutIntent = store.checkoutIntents.find((i) => i.id === intentId) || null;
      if (!checkoutIntent) return res.status(404).json({ error: 'طلب الاشتراك غير موجود (404)' });
      if (checkoutIntent.tenantId !== authCtx.tenant.id && authCtx.tenant.id !== 'tnt-founder') {
        return res.status(403).json({ error: 'طلب الاشتراك يخص مؤسسة أخرى (403)' });
      }
      if (checkoutIntent.status !== 'pending') return res.status(400).json({ error: `طلب الاشتراك حالته ${checkoutIntent.status} (400)` });
      if (Date.parse(checkoutIntent.expiresAt || '') < Date.now()) {
        return res.status(400).json({ error: 'انتهت صلاحية طلب الاشتراك — أنشئ طلباً جديداً من صفحة الأسعار (400)' });
      }
      gateway = checkoutIntent.gateway || gateway;
      billingCycle = checkoutIntent.period;
      plan =
        (store.plans || []).find((p) => p.code === checkoutIntent.planCode) || {
          id: `catalog-${checkoutIntent.planCode}`,
          code: checkoutIntent.planCode,
          nameAr: checkoutIntent.planNameAr || checkoutIntent.planCode,
          nameEn: checkoutIntent.planNameEn || checkoutIntent.planCode,
          subscribers: 0,
        };
      intentAmountDzd = checkoutIntent.amountDzd;
      const baseDzdEq = planBasePriceDzdMonthly(checkoutIntent.planCode) || 1;
      const monthsEq = billingCycle === 'yearly' ? ANNUAL_BILLING_MONTHS : 1;
      intentAmountUsd = Math.round((planBasePriceUsdMonthly(checkoutIntent.planCode) * checkoutIntent.monthlyDzd * monthsEq) / baseDzdEq);
    }

    let amountUsd = billingCycle === 'yearly' ? plan.priceYearlyUsd * 12 : plan.priceMonthlyUsd;
    let amountDzd =
      billingCycle === 'yearly'
        ? Math.round(plan.priceMonthlyDzd * 0.8 * 12)
        : Math.round(plan.priceMonthlyDzd);
    if (checkoutIntent) {
      amountUsd = intentAmountUsd;
      amountDzd = intentAmountDzd;
    }

    const invoiceNo = `INV-VIP-${Math.floor(100000 + Math.random() * 899999)}`;
    const email = String(customerEmail || authCtx.user.email || 'client@bizflow.vip').trim();
    const baseUrl = getBaseUrl(req);

    let result;
    if (gateway === 'stripe') {
      result = await createStripeCheckout({
        amountUsd,
        planCode: plan.code,
        planName: plan.nameEn,
        billingCycle,
        invoiceNo,
        customerEmail: email,
        tenantId: authCtx.tenant.id,
        baseUrl,
      });
    } else {
      result = await createChargilyCheckout({
        amountDzd,
        planCode: plan.code,
        planName: plan.nameAr,
        customerEmail: email,
        tenantId: authCtx.tenant.id,
        baseUrl,
      });
    }

    const now = new Date();
    const tx = {
      id: `pay-${Date.now()}`,
      tenantId: authCtx.tenant.id,
      orgNameAr: authCtx.tenant.orgNameAr,
      orgNameEn: authCtx.tenant.orgNameEn,
      invoiceNo,
      planCode: plan.code,
      gateway: gateway === 'stripe' ? 'stripe' : 'chargily',
      billingCycle: billingCycle === 'yearly' ? 'yearly' : 'monthly',
      amountUsd,
      amountDzd,
      currency: gateway === 'stripe' ? 'USD' : 'DZD',
      status: result.status,
      mode: result.mode,
      gatewayRef: result.gatewayRef,
      intentId: checkoutIntent?.id || null,
      checkoutUrl: result.checkoutUrl,
      customerEmail: email,
      createdAt: `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`,
    };

    store.paymentTransactions = store.paymentTransactions || [];
    store.paymentTransactions.unshift(tx);

    if (result.status === 'paid') {
      activatePaidTransaction(store, tx, { actorUser: authCtx.user, ip: getClientIp(req) });
    }

    writeStore(store);
    res.json({
      ok: true,
      transaction: tx,
      plans: store.plans,
      paymentTransactions:
        authCtx.tenant.id === 'tnt-founder'
          ? store.paymentTransactions
          : filterByTenant(store.paymentTransactions, authCtx.tenant.id),
      activity:
        authCtx.tenant.id === 'tnt-founder'
          ? store.activity
          : filterByTenant(store.activity, authCtx.tenant.id),
      checkoutIntent: checkoutIntent || undefined,
      metrics: computeSummaryMetrics(store, authCtx.tenant.id),
    });
  } catch (err) {
    // Wave 8W: unconfigured gateway in production -> explicit 503 (never a free 'paid').
    res.status(err instanceof GatewayNotConfiguredError ? 503 : 500).json({ error: err instanceof Error ? err.message : 'Checkout failed' });
  }
});

app.post('/api/billing/webhooks/chargily', (req, res) => {
  const raw = req.rawBody ?? JSON.stringify(req.body || {}); // Wave 8V: verify over the exact gateway-signed bytes
  const sig = req.headers.signature || req.headers['x-chargily-signature'] || '';
  const secret = process.env.CHARGILY_WEBHOOK_SECRET;

  // Wave 8T: never accept an unverifiable webhook in production — an
  // unsigned forged "paid" callback must not activate subscriptions.
  if (!secret) {
    if (IS_PROD) {
      return res.status(503).json({ error: 'Chargily webhook secret is not configured on the server (503)' });
    }
    console.warn('[webhook] WARNING: accepting UNVERIFIED Chargily webhook in development mode (CHARGILY_WEBHOOK_SECRET unset)');
  } else if (!verifyHmacSignature(raw, String(sig), secret)) {
    return res.status(401).json({ error: 'Invalid Chargily webhook signature' });
  }

  // Wave 8V: an explicit non-paid provider status never activates anything
  // (absent status keeps the previous behaviour for gateways that omit it).
  const chargilyStatus = String(req.body?.data?.status || '').toLowerCase();
  if (chargilyStatus && !['paid', 'succeeded', 'success', 'completed', 'complete'].includes(chargilyStatus)) {
    return res.json({ ok: true, received: true, provider: 'chargily', ignored: 'provider_status_not_paid', providerStatus: chargilyStatus });
  }

  const store = readStore();
  const invoiceNo = req.body?.data?.metadata?.invoiceNo || req.body?.invoiceNo;
  const refId = req.body?.data?.id;
  const tx = (store.paymentTransactions || []).find(
    (t) => (invoiceNo && t.invoiceNo === invoiceNo) || (refId && t.gatewayRef === refId)
  );
  if (!tx) {
    return res.json({ ok: true, received: true, provider: 'chargily', matched: false, invoiceNo: invoiceNo || null });
  }
  if (tx.status === 'paid') {
    return res.json({ ok: true, received: true, provider: 'chargily', alreadyPaid: true, invoiceNo: tx.invoiceNo });
  }
  // Phase 8O: live confirmation fully activates (plan, intent addons/promo, audits).
  tx.status = 'paid';
  const activated = activatePaidTransaction(store, tx, { ip: getClientIp(req) });
  writeStore(store);
  res.json({ ok: true, received: true, provider: 'chargily', activated, invoiceNo: tx.invoiceNo });
});

app.post('/api/billing/webhooks/stripe', (req, res) => {
  const raw = req.rawBody ?? JSON.stringify(req.body || {}); // Wave 8V: verify over the exact gateway-signed bytes
  const sig = req.headers['stripe-signature'] || '';
  const secret = process.env.STRIPE_WEBHOOK_SECRET;

  // Wave 8T: never accept an unverifiable webhook in production.
  if (!secret) {
    if (IS_PROD) {
      return res.status(503).json({ error: 'Stripe webhook secret is not configured on the server (503)' });
    }
    console.warn('[webhook] WARNING: accepting UNVERIFIED Stripe webhook in development mode (STRIPE_WEBHOOK_SECRET unset)');
  } else if (!(String(sig).includes('v1=') ? verifyStripeSignature(raw, String(sig), secret) : (!IS_PROD && verifyHmacSignature(raw, String(sig), secret)))) {
    // Wave 10.1 security: the legacy plain-HMAC fallback (no timestamp →
    // replayable forever) is development-only. In production a signature
    // without the t/v1 scheme is invalid even if the HMAC matches —
    // no scheme downgrade.
    return res.status(401).json({ error: 'Invalid Stripe webhook signature' });
  }

  // Wave 8V: explicit non-paid provider status never activates (see Chargily guard).
  const stripeStatus = String(req.body?.data?.object?.payment_status || req.body?.data?.object?.status || '').toLowerCase();
  if (stripeStatus && !['paid', 'complete', 'completed', 'succeeded', 'success'].includes(stripeStatus)) {
    return res.json({ ok: true, received: true, provider: 'stripe', ignored: 'provider_status_not_paid', providerStatus: stripeStatus });
  }

  const store = readStore();
  const invoiceNo = req.body?.data?.object?.metadata?.invoiceNo || req.body?.invoiceNo;
  const refId = req.body?.data?.object?.id;
  const tx = (store.paymentTransactions || []).find(
    (t) => (invoiceNo && t.invoiceNo === invoiceNo) || (refId && t.gatewayRef === refId)
  );
  if (!tx) {
    return res.json({ ok: true, received: true, provider: 'stripe', matched: false, invoiceNo: invoiceNo || null });
  }
  if (tx.status === 'paid') {
    return res.json({ ok: true, received: true, provider: 'stripe', alreadyPaid: true, invoiceNo: tx.invoiceNo });
  }
  tx.status = 'paid';
  const activated = activatePaidTransaction(store, tx, { ip: getClientIp(req) });
  writeStore(store);
  res.json({ ok: true, received: true, provider: 'stripe', activated, invoiceNo: tx.invoiceNo });
});

// ========================
// UNIFIED VIP CLIENTS CRM (Tenant-Scoped + Cross-Tenant Protected + RBAC + Audit)
// ========================
app.post('/api/clients', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'crm.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const {
    name,
    nameEn,
    contact,
    contactEn,
    email,
    countryAr,
    countryEn,
    sector = 'business',
    tier = 'GOLD',
    mrrUsd = 120,
    status = 'active',
    phone = '',
    nif = '',
    rc = '',
    shopVertical,
    creditBalanceUsd = 0,
    notes = '',
  } = req.body;

  if (!name || !String(name).trim()) return res.status(400).json({ error: 'اسم العميل مطلوب' });

  const newClient = {
    id: `cli-${Date.now()}`,
    tenantId: tenant.id,
    name: String(name).trim(),
    nameEn: String(nameEn || name).trim(),
    contact: String(contact || '').trim() || 'مدير الحساب',
    contactEn: String(contactEn || contact || 'Account Director').trim(),
    email: String(email || 'vip@client.com').trim(),
    phone: String(phone || '').trim(),
    nif: String(nif || '').trim(),
    rc: String(rc || '').trim(),
    shopVertical: VALID_SHOP_VERTICALS.includes(shopVertical) ? shopVertical : undefined,
    creditBalanceUsd: Math.max(0, Number(creditBalanceUsd) || 0),
    notes: String(notes || '').trim(),
    countryAr: String(countryAr || 'الجزائر — غرداية').trim(),
    countryEn: String(countryEn || 'Algeria — Ghardaia').trim(),
    sector: String(sector || 'business'),
    tier: ['DIAMOND', 'PLATINUM', 'GOLD', 'PRO'].includes(tier) ? tier : 'GOLD',
    mrrUsd: Math.max(5, Number(mrrUsd) || 100),
    status: ['vip_concierge', 'active', 'trial'].includes(status) ? status : 'active',
    joinedAt: new Date().toISOString().slice(0, 10),
  };

  store.clients.unshift(newClient);
  pushActivity(
    store,
    tenant.id,
    'client',
    `إضافة مؤسسة جديدة "${newClient.name}" في باقة ${newClient.tier} (+$${newClient.mrrUsd} MRR)`,
    `New VIP organization "${newClient.nameEn}" onboarded on ${newClient.tier}`
  );
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'crm.client_created',
    entity: 'client',
    entityId: newClient.id,
    summaryAr: `إضافة عميل جديد "${newClient.name}"`,
    summaryFr: `Ajout d’un client "${newClient.nameEn}"`,
    summaryEn: `Created new client "${newClient.nameEn}"`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    client: newClient,
    clients: filterByTenant(store.clients, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.patch('/api/clients/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'crm.write', requireWriteActive: true });
  if (!authCtx) return;
  const idx = store.clients.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Client not found' });
  if (!assertSameTenantOrHq(req, res, authCtx, store.clients[idx])) return;

  store.clients[idx] = { ...store.clients[idx], ...req.body, id: store.clients[idx].id, tenantId: store.clients[idx].tenantId };
  writeStore(store);
  res.json({
    client: store.clients[idx],
    clients: filterByTenant(store.clients, authCtx.tenant.id),
    activity: filterByTenant(store.activity, authCtx.tenant.id),
    metrics: computeSummaryMetrics(store, authCtx.tenant.id),
  });
});

app.delete('/api/clients/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'crm.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.clients.find((c) => c.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.clients = store.clients.filter((c) => c.id !== req.params.id);
  writeStore(store);
  res.json({
    clients: filterByTenant(store.clients, authCtx.tenant.id),
    activity: filterByTenant(store.activity, authCtx.tenant.id),
    metrics: computeSummaryMetrics(store, authCtx.tenant.id),
  });
});

// ========================
// 1. PRIVATE SCHOOLS MODULE (Tenant-Scoped + Strict Isolation + RBAC + Audit)
// ========================
app.post('/api/schools/students', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-school-saas')) return;
  const { tenant } = authCtx;
  const { name, nameEn, classId, guardianName, guardianPhone, feeTotalUsd = 135, feePaidUsd = 0, attendance = 'present' } = req.body;

  if (!name || !String(name).trim()) return res.status(400).json({ error: 'اسم التلميذ مطلوب' });

  const tenantClasses = filterByTenant(store.schoolClasses, tenant.id);
  const cls =
    tenantClasses.find((c) => c.id === classId) ||
    tenantClasses[0] || { id: 'cls-default', nameAr: 'القسم العام', nameEn: 'General Class', monthlyFeeUsd: 45 };

  const student = {
    id: `stu-${Date.now()}`,
    tenantId: tenant.id,
    name: String(name).trim(),
    nameEn: String(nameEn || name).trim(),
    classId: cls.id,
    classNameAr: cls.nameAr,
    classNameEn: cls.nameEn,
    guardianName: String(guardianName || 'ولي الأمر').trim(),
    guardianPhone: String(guardianPhone || '0550-00-00-00').trim(),
    feeTotalUsd: Math.max(10, Number(feeTotalUsd) || 135),
    feePaidUsd: Math.max(0, Number(feePaidUsd) || 0),
    attendance: ['present', 'absent', 'late'].includes(attendance) ? attendance : 'present',
    enrolledAt: new Date().toISOString().slice(0, 10),
    academicYear: '2025 / 2026',
    termAr: 'الفصل الأول',
    termEn: 'Semester 1',
    grades: [
      { subjectAr: 'اللغة العربية وآدابها', subjectEn: 'Arabic Language', score: 16.0, coeff: 3 },
      { subjectAr: 'الرياضيات', subjectEn: 'Mathematics', score: 16.0, coeff: 3 },
      { subjectAr: 'العلوم الطبيعية', subjectEn: 'Natural Sciences', score: 16.0, coeff: 2 },
      { subjectAr: 'اللغة الفرنسية', subjectEn: 'French Language', score: 15.0, coeff: 2 },
      { subjectAr: 'اللغة الإنجليزية', subjectEn: 'English Language', score: 16.0, coeff: 2 },
      { subjectAr: 'التربية الإسلامية والمدنية', subjectEn: 'Islamic & Civic Ed.', score: 17.0, coeff: 1 },
    ],
  };

  store.schoolStudents.unshift(student);
  pushActivity(store, tenant.id, 'school', `تسجيل تلميذ جديد "${student.name}" في ${student.classNameAr}`, `New student "${student.nameEn}" enrolled in ${student.classNameEn}`);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'school.student_enrolled',
    entity: 'student',
    entityId: student.id,
    summaryAr: `تسجيل التلميذ "${student.name}" في ${student.classNameAr}`,
    summaryFr: `Inscription de l’élève "${student.name}"`,
    summaryEn: `Enrolled student "${student.nameEn}" in ${student.classNameEn}`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    student,
    schoolStudents: filterByTenant(store.schoolStudents, tenant.id),
    schoolClasses: filterByTenant(store.schoolClasses, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.patch('/api/schools/students/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const student = store.schoolStudents.find((s) => s.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, student)) return;

  if (req.body.attendance && ['present', 'absent', 'late'].includes(req.body.attendance)) {
    student.attendance = req.body.attendance;
  }
  if (req.body.payAmountUsd && Number(req.body.payAmountUsd) > 0) {
    const amt = Number(req.body.payAmountUsd);
    student.feePaidUsd = Math.min(student.feeTotalUsd, Number(student.feePaidUsd) + amt);
    pushActivity(store, tenant.id, 'school', `تحصيل قسط دراسي بقيمة $${amt} للتلميذ "${student.name}"`, `Tuition payment of $${amt} collected for "${student.nameEn}"`);
  }
  if (Array.isArray(req.body.grades)) {
    student.grades = req.body.grades.map((g) => ({
      subjectAr: String(g.subjectAr || ''),
      subjectEn: String(g.subjectEn || g.subjectAr || ''),
      score: Math.min(20, Math.max(0, Number(g.score) || 0)),
      coeff: Math.max(1, Number(g.coeff) || 1),
    }));
    if (req.body.termAr) student.termAr = String(req.body.termAr);
    if (req.body.termEn) student.termEn = String(req.body.termEn);
    pushActivity(store, tenant.id, 'school', `تحديث كشف النقاط المدرسي للتلميذ "${student.name}" ✓`, `Updated official report card grades for "${student.nameEn}" ✓`);
    recordAudit(store, {
      organizationId: tenant.id,
      user: authCtx.user,
      action: 'school.grades_updated',
      entity: 'student',
      entityId: student.id,
      summaryAr: `تعديل كشف نقاط التلميذ "${student.name}"`,
      summaryFr: `Mise à jour des notes de "${student.name}"`,
      summaryEn: `Updated report card grades for "${student.nameEn}"`,
      ip: getClientIp(req),
    });
  }
  writeStore(store);
  res.json({
    student,
    schoolStudents: filterByTenant(store.schoolStudents, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/schools/students/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.schoolStudents.find((s) => s.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.schoolStudents = store.schoolStudents.filter((s) => s.id !== req.params.id);
  writeStore(store);
  res.json({ schoolStudents: filterByTenant(store.schoolStudents, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.post('/api/schools/classes', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { nameAr, nameEn, teacherAr, teacherEn, room, monthlyFeeUsd = 45 } = req.body;
  if (!nameAr || !String(nameAr).trim()) return res.status(400).json({ error: 'اسم القسم مطلوب' });
  const cls = {
    id: `cls-${Date.now()}`,
    tenantId: tenant.id,
    nameAr: String(nameAr).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    teacherAr: String(teacherAr || 'أ. المعلم').trim(),
    teacherEn: String(teacherEn || teacherAr || 'Teacher').trim(),
    room: String(room || 'A-05').trim(),
    monthlyFeeUsd: Math.max(10, Number(monthlyFeeUsd) || 45),
  };
  store.schoolClasses.push(cls);
  writeStore(store);
  res.status(201).json({ schoolClasses: filterByTenant(store.schoolClasses, tenant.id) });
});

// ========================
// 2. RETAIL STORES & POS MODULE (Tenant-Scoped + Strict Isolation + RBAC + Audit)
// ========================
app.post('/api/retail/products', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-pos-saas')) return;
  const { tenant } = authCtx;
  const activeVertical =
    req.body.verticalType && VALID_SHOP_VERTICALS.includes(req.body.verticalType) && req.body.verticalType !== 'all_commerce'
      ? req.body.verticalType
      : tenant.shopVertical && tenant.shopVertical !== 'all_commerce'
        ? tenant.shopVertical
        : 'grocery';
  const vMeta = SHOP_VERTICAL_META[activeVertical] || SHOP_VERTICAL_META.grocery;

  const {
    nameAr,
    nameFr,
    nameEn,
    sku,
    categoryAr,
    categoryEn,
    sellPriceUsd = 40,
    costPriceUsd = 22,
    stock = 15,
    minStockAlert = 5,
    unit,
    variantSize = '',
    variantColor = '',
    menuSection = '',
    prepMinutes,
    wholesalePriceUsd,
    minWholesaleQty,
    barcode = '',
    batchExpiry = '',
    isbn = '',
    authorOrBrand = '',
    imei = '',
    warrantyMonths,
  } = req.body;

  if (!nameAr && !nameEn) return res.status(400).json({ error: 'اسم المنتج / الصنف مطلوب' });

  const initialStock = Math.max(0, Number(stock) || 10);
  const firstBranch = (store.branches || []).find((b) => b.organizationId === tenant.id);
  const branchStocks = {};
  if (firstBranch && initialStock > 0) branchStocks[firstBranch.id] = initialStock;

  const product = {
    id: `prd-${Date.now()}-${Math.floor(10 + Math.random() * 89)}`,
    tenantId: tenant.id,
    verticalType: activeVertical,
    nameAr: String(nameAr || nameEn).trim(),
    nameFr: String(nameFr || nameEn || nameAr).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    sku: String(sku || `${activeVertical.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`).toUpperCase().trim(),
    categoryAr: String(categoryAr || menuSection || vMeta.categoryAr).trim(),
    categoryEn: String(categoryEn || vMeta.categoryEn).trim(),
    sellPriceUsd: Math.max(0.5, Number(sellPriceUsd) || 40),
    costPriceUsd: Math.max(0, Number(costPriceUsd) || 20),
    wholesalePriceUsd: wholesalePriceUsd !== undefined && wholesalePriceUsd !== '' ? Math.max(0, Number(wholesalePriceUsd)) : undefined,
    minWholesaleQty: minWholesaleQty !== undefined && minWholesaleQty !== '' ? Math.max(1, Number(minWholesaleQty)) : undefined,
    stock: initialStock,
    minStockAlert: Math.max(1, Number(minStockAlert) || 5),
    unit: String(unit || vMeta.defaultUnit).trim(),
    variantSize: String(variantSize || '').trim(),
    variantColor: String(variantColor || '').trim(),
    menuSection: String(menuSection || '').trim(),
    prepMinutes: prepMinutes !== undefined && prepMinutes !== '' ? Math.max(1, Number(prepMinutes)) : undefined,
    barcode: String(barcode || isbn || '').trim(),
    batchExpiry: String(batchExpiry || '').trim(),
    isbn: String(isbn || '').trim() || undefined,
    authorOrBrand: String(authorOrBrand || '').trim() || undefined,
    imei: String(imei || '').trim() || undefined,
    warrantyMonths: warrantyMonths !== undefined && warrantyMonths !== '' ? Math.max(0, Number(warrantyMonths)) : undefined,
    branchStocks: Object.keys(branchStocks).length ? branchStocks : undefined,
  };
  store.retailProducts.unshift(product);
  if (initialStock > 0) {
    recordStockMovement(store, {
      tenantId: tenant.id,
      product,
      type: 'in',
      qty: initialStock,
      previousStock: 0,
      newStock: initialStock,
      branchId: firstBranch?.id,
      reason: 'إضافة صنف جديد إلى المخزون',
      unitCostUsd: product.costPriceUsd,
      createdBy: authCtx.user.fullName,
    });
  }
  writeStore(store);
  res.status(201).json({
    product,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    bizflowStockMovements: filterByTenant(store.bizflowStockMovements, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.patch('/api/retail/products/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const product = store.retailProducts.find((p) => p.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, product)) return;
  if (req.body.restockBy) product.stock += Math.max(1, Number(req.body.restockBy));
  if (req.body.sellPriceUsd !== undefined) product.sellPriceUsd = Number(req.body.sellPriceUsd);
  if (req.body.wholesalePriceUsd !== undefined) product.wholesalePriceUsd = Math.max(0, Number(req.body.wholesalePriceUsd));
  if (req.body.stock !== undefined) product.stock = Math.max(0, Number(req.body.stock));
  if (req.body.variantSize !== undefined) product.variantSize = String(req.body.variantSize).trim();
  if (req.body.variantColor !== undefined) product.variantColor = String(req.body.variantColor).trim();
  if (req.body.menuSection !== undefined) product.menuSection = String(req.body.menuSection).trim();
  if (req.body.unit !== undefined) product.unit = String(req.body.unit).trim();
  if (req.body.isbn !== undefined) product.isbn = String(req.body.isbn).trim();
  if (req.body.authorOrBrand !== undefined) product.authorOrBrand = String(req.body.authorOrBrand).trim();
  if (req.body.imei !== undefined) product.imei = String(req.body.imei).trim();
  if (req.body.warrantyMonths !== undefined) product.warrantyMonths = Math.max(0, Number(req.body.warrantyMonths));
  if (req.body.minWholesaleQty !== undefined) product.minWholesaleQty = Math.max(1, Number(req.body.minWholesaleQty));
  writeStore(store);
  res.json({
    product,
    retailProducts: filterByTenant(store.retailProducts, authCtx.tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, authCtx.tenant.id),
    metrics: computeSummaryMetrics(store, authCtx.tenant.id),
  });
});

app.delete('/api/retail/products/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.retailProducts.find((p) => p.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.retailProducts = store.retailProducts.filter((p) => p.id !== req.params.id);
  writeStore(store);
  res.json({
    retailProducts: filterByTenant(store.retailProducts, authCtx.tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, authCtx.tenant.id),
    metrics: computeSummaryMetrics(store, authCtx.tenant.id),
  });
});

/**
 * Adaptive Multi-Item POS Sale (Supports Single-Item Legacy + Multi-Item Cart,
 * Restaurants Table/OrderMode, Clothing Variants, Pastry Fractional Weight,
 * Grocery Barcode/Wholesale, and CRM Credit Balance Sync!)
 */
app.post('/api/retail/sale', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-pos-saas')) return;
  const { tenant } = authCtx;
  const settings = getTenantSettings(store, tenant.id);

  const {
    productId,
    qty = 1,
    items,
    customerName = 'زبون نقدي',
    clientId,
    paymentMethod = 'cash',
    discountPct = 0,
    tvaPct = tenant.tvaRate !== undefined ? tenant.tvaRate : 19,
    tableNumber = '',
    orderMode,
    kitchenNote = '',
    verticalType,
    branchId,
    useWholesalePrice = false,
    downPaymentUsd = 0,
    installmentsCount = 3,
    firstDueDate,
    clientPhone = '',
  } = req.body;

  // Normalize incoming cart items (supports multi-item cart OR single productId)
  const rawLines =
    Array.isArray(items) && items.length
      ? items
      : productId
        ? [{ productId, qty }]
        : [];

  if (!rawLines.length) {
    return res.status(400).json({ error: 'يرجى اختيار منتج واحد على الأقل في سلة نقطة البيع' });
  }

  const resolvedLines = [];
  for (const ln of rawLines) {
    const prod = store.retailProducts.find((p) => p.id === ln.productId);
    if (!assertSameTenantOrHq(req, res, authCtx, prod)) return;
    const lineQty = Math.max(0.1, Number(ln.qty) || 1);
    if (Number(prod.stock) < lineQty) {
      return res.status(400).json({ error: `الكمية المطلوبة للصنف "${prod.nameAr}" أكبر من المخزون المتاح (${prod.stock})` });
    }
    const useWholesale = ln.useWholesalePrice ?? useWholesalePrice;
    const defaultUnitPrice = useWholesale && Number(prod.wholesalePriceUsd) > 0
      ? Number(prod.wholesalePriceUsd)
      : Number(prod.sellPriceUsd);
    const unitPriceUsd = ln.unitPriceUsd !== undefined ? Math.max(0, Number(ln.unitPriceUsd)) : defaultUnitPrice;
    resolvedLines.push({ prod, qty: lineQty, unitPriceUsd, variantNote: String(ln.variantNote || '').trim() });
  }

  // Deduct inventory atomically + log stock movements
  let rawSubtotal = 0;
  let rawCostTotal = 0;
  let totalQty = 0;
  const saleItems = resolvedLines.map(({ prod, qty: lineQty, unitPriceUsd, variantNote }) => {
    const prevStock = Number(prod.stock || 0);
    const nextStock = Math.max(0, Math.round((prevStock - lineQty) * 1000) / 1000);
    prod.stock = nextStock;
    const lineTotalUsd = Math.round(unitPriceUsd * lineQty * 100) / 100;
    rawSubtotal += lineTotalUsd;
    rawCostTotal += Number(prod.costPriceUsd || 0) * lineQty;
    totalQty += lineQty;
    recordStockMovement(store, {
      tenantId: tenant.id,
      product: prod,
      type: 'out',
      qty: lineQty,
      previousStock: prevStock,
      newStock: nextStock,
      branchId: branchId || undefined,
      reason: 'بيع نقطة بيع (POS)',
      unitCostUsd: prod.costPriceUsd,
      createdBy: authCtx.user.fullName,
    });
    return {
      productId: prod.id,
      sku: prod.sku,
      nameAr: prod.nameAr,
      nameEn: prod.nameEn,
      qty: lineQty,
      unit: prod.unit || 'قطعة',
      unitPriceUsd,
      costPriceUsd: Number(prod.costPriceUsd || 0),
      lineTotalUsd,
      variantNote: variantNote || [prod.imei, prod.variantSize, prod.variantColor].filter(Boolean).join(' / '),
    };
  });

  const safeDiscountPct = Math.min(50, Math.max(0, Number(discountPct) || 0));
  const subtotalUsd = Math.round(rawSubtotal * (1 - safeDiscountPct / 100) * 100) / 100;
  const safeTvaPct = Math.min(35, Math.max(0, Number(tvaPct) || 0));
  const tvaAmountUsd = Math.round(subtotalUsd * (safeTvaPct / 100) * 100) / 100;
  const totalUsd = Math.round((subtotalUsd + tvaAmountUsd) * 100) / 100;
  const profitUsd = Math.round((subtotalUsd - rawCostTotal) * 100) / 100;

  const validPaymentMethods = ['cash', 'cib', 'edahabia', 'card', 'credit', 'installment'];
  const resolvedPayment = validPaymentMethods.includes(paymentMethod) ? paymentMethod : 'cash';

  let linkedClient = null;
  if (clientId) {
    linkedClient = store.clients.find((c) => c.id === clientId);
    if (linkedClient && !assertSameTenantOrHq(req, res, authCtx, linkedClient)) return;
  }
  if (resolvedPayment === 'credit' && linkedClient) {
    linkedClient.creditBalanceUsd = Math.round((Number(linkedClient.creditBalanceUsd || 0) + totalUsd) * 100) / 100;
  }

  const resolvedVertical =
    verticalType && VALID_SHOP_VERTICALS.includes(verticalType) && verticalType !== 'all_commerce'
      ? verticalType
      : resolvedLines[0]?.prod?.verticalType || (tenant.shopVertical !== 'all_commerce' ? tenant.shopVertical : 'grocery') || 'grocery';

  const invoiceNo = `POS-${Math.floor(1043 + Math.random() * 900)}`;
  const saleId = `sal-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;
  const now = new Date();
  const createdAt = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;

  const itemNameAr = saleItems.length === 1 ? saleItems[0].nameAr : `${saleItems[0].nameAr} + ${saleItems.length - 1} أصناف أخرى`;
  const itemNameEn = saleItems.length === 1 ? saleItems[0].nameEn : `${saleItems[0].nameEn} + ${saleItems.length - 1} more items`;

  let createdInstallment = null;
  if (resolvedPayment === 'installment') {
    const safeDown = Math.min(totalUsd, Math.max(0, Number(downPaymentUsd) || 0));
    createdInstallment = createInstallmentPlan(store, {
      tenantId: tenant.id,
      client: linkedClient,
      clientName: customerName || linkedClient?.name || 'عميل تقسيط',
      clientPhone,
      titleAr: `تقسيط فاتورة ${invoiceNo}`,
      productNameAr: itemNameAr,
      verticalType: resolvedVertical,
      totalAmountUsd: totalUsd,
      downPaymentUsd: safeDown,
      installmentsCount: Number(installmentsCount) || 3,
      firstDueDate,
      saleId,
      invoiceNo,
    });
    if (linkedClient && createdInstallment.remainingUsd > 0) {
      linkedClient.creditBalanceUsd = Math.round((Number(linkedClient.creditBalanceUsd || 0) + createdInstallment.remainingUsd) * 100) / 100;
    }
  }

  const sale = {
    id: createdInstallment?.saleId || saleId,
    tenantId: tenant.id,
    branchId: branchId || undefined,
    clientId: linkedClient?.id || undefined,
    verticalType: resolvedVertical,
    tableNumber: String(tableNumber || '').trim() || undefined,
    orderMode: ['dine_in', 'takeaway', 'delivery'].includes(orderMode) ? orderMode : undefined,
    kitchenNote: String(kitchenNote || '').trim() || undefined,
    invoiceNo,
    sku: saleItems.length === 1 ? saleItems[0].sku : 'MULTI',
    itemNameAr,
    itemNameEn,
    items: saleItems,
    qty: totalQty,
    unitPriceUsd: saleItems.length === 1 ? saleItems[0].unitPriceUsd : subtotalUsd,
    subtotalUsd,
    discountPct: safeDiscountPct,
    tvaPct: safeTvaPct,
    tvaAmountUsd,
    totalUsd,
    profitUsd,
    customerName: String(customerName || linkedClient?.name || (resolvedVertical === 'restaurants' && tableNumber ? `طاولة ${tableNumber}` : 'زبون نقدي')).trim(),
    paymentMethod: resolvedPayment,
    installmentPlanId: createdInstallment?.id,
    storeNameAr: settings.storeNameAr || settings.brandNameAr,
    storeNameEn: settings.storeNameEn || settings.brandNameEn,
    storeTaxId: tenant.nif || settings.storeTaxId || 'NIF 001916100234891',
    storeRc: tenant.rc || settings.storeRc || 'RC 16/00-9924315B26',
    storeAddressAr: tenant.address || settings.storeAddressAr || 'الجزائر',
    createdAt,
  };

  store.retailSales.unshift(sale);
  pushActivity(
    store,
    tenant.id,
    'retail',
    `إصدار فاتورة مبيعات (${invoiceNo}) [${SHOP_VERTICAL_META[resolvedVertical]?.labelAr || resolvedVertical}]: ${itemNameAr} — الإجمالي ${totalUsd}$${createdInstallment ? ` (خطة تقسيط ${createdInstallment.planNo})` : ''}`,
    `POS invoice (${invoiceNo}) [${SHOP_VERTICAL_META[resolvedVertical]?.labelEn || resolvedVertical}]: ${itemNameEn} — $${totalUsd}`
  );
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'retail.sale_created',
    entity: 'invoice',
    entityId: sale.id,
    summaryAr: `إصدار فاتورة مبيعات (${invoiceNo}) بقيمة ${totalUsd}$ (${resolvedPayment})`,
    summaryFr: `Facture POS émise (${invoiceNo}) — ${totalUsd}$ (${resolvedPayment})`,
    summaryEn: `Issued POS invoice (${invoiceNo}) — $${totalUsd} (${resolvedPayment})`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    sale,
    installmentPlan: createdInstallment,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    retailSales: filterByTenant(store.retailSales, tenant.id),
    clients: filterByTenant(store.clients, tenant.id),
    bizflowInstallments: filterByTenant(store.bizflowInstallments, tenant.id),
    bizflowStockMovements: filterByTenant(store.bizflowStockMovements, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

// ========================
// BIZFLOW COMMERCIAL ERP & UNIVERSAL COMMERCE API
// ========================

app.patch('/api/bizflow/shop-vertical', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;

  const nextVertical = String(req.body.shopVertical || '').trim();
  if (!VALID_SHOP_VERTICALS.includes(nextVertical)) {
    return res.status(400).json({ error: 'نوع التجارة / المحل غير مدعوم' });
  }

  const org = (store.tenants || []).find((t) => t.id === authCtx.tenant.id);
  if (!org) return res.status(404).json({ error: 'المؤسسة غير موجودة' });

  org.shopVertical = nextVertical;
  if (req.body.shopVerticalCustomName !== undefined) {
    org.shopVerticalCustomName = String(req.body.shopVerticalCustomName).trim();
  }
  if (req.body.shopCustomFieldLabel !== undefined) {
    org.shopCustomFieldLabel = String(req.body.shopCustomFieldLabel).trim();
  }

  let addedProductsCount = 0;
  if (req.body.seedStarterCatalog === true && nextVertical !== 'all_commerce') {
    const starters = createStarterProductsForVertical(
      nextVertical,
      org.id,
      org.shopVerticalCustomName || SHOP_VERTICAL_META[nextVertical]?.labelAr || ''
    );
    store.retailProducts.unshift(...starters);
    addedProductsCount = starters.length;
  }

  const vLabel = org.shopVertical === 'custom_shop' && org.shopVerticalCustomName
    ? org.shopVerticalCustomName
    : SHOP_VERTICAL_META[nextVertical]?.labelAr || nextVertical;

  recordAudit(store, {
    organizationId: org.id,
    user: authCtx.user,
    action: 'commerce.vertical_updated',
    entity: 'organization',
    entityId: nextVertical,
    summaryAr: `تحديث نشاط التجارة والمحل إلى "${vLabel}"${addedProductsCount ? ` + تحميل ${addedProductsCount} أصناف نموذجية` : ''}`,
    summaryFr: `Activité commerciale mise à jour vers "${vLabel}"`,
    summaryEn: `Updated commerce vertical to "${nextVertical}"${addedProductsCount ? ` (+${addedProductsCount} starter items)` : ''}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    tenant: org,
    addedProductsCount,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

app.get('/api/bizflow/commerce-summary', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  res.json({
    ok: true,
    analytics: computeCommerceAnalytics(store, authCtx.tenant.id),
    quotes: filterByTenant(store.bizflowQuotes, authCtx.tenant.id),
    purchases: filterByTenant(store.bizflowPurchases, authCtx.tenant.id),
    installments: filterByTenant(store.bizflowInstallments, authCtx.tenant.id),
    repairs: filterByTenant(store.bizflowPhoneRepairs, authCtx.tenant.id),
    stockMovements: filterByTenant(store.bizflowStockMovements, authCtx.tenant.id),
  });
});

// Quotes / Devis CRUD + 1-Click Convert to Official POS/Commercial Invoice
app.post('/api/bizflow/quotes', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;

  const clientName = String(req.body.clientName || '').trim();
  if (!clientName) return res.status(400).json({ error: 'اسم العميل / المؤسسة مطلوب لعرض السعر' });

  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
  if (!rawItems.length) return res.status(400).json({ error: 'أضف بنداً واحداً على الأقل في عرض السعر' });

  let subtotalUsd = 0;
  const items = rawItems.map((it) => {
    const qty = Math.max(0.5, Number(it.qty) || 1);
    const unitPriceUsd = Math.max(0.5, Number(it.unitPriceUsd) || 10);
    const lineTotalUsd = Math.round(qty * unitPriceUsd * 100) / 100;
    subtotalUsd += lineTotalUsd;
    return {
      productId: it.productId || undefined,
      nameAr: String(it.nameAr || it.nameEn || 'صنف').trim(),
      nameEn: String(it.nameEn || it.nameAr || 'Item').trim(),
      qty,
      unitPriceUsd,
      lineTotalUsd,
    };
  });

  const tvaPct = Math.min(35, Math.max(0, Number(req.body.tvaPct ?? tenant.tvaRate ?? 19)));
  const totalUsd = Math.round(subtotalUsd * (1 + tvaPct / 100) * 100) / 100;
  const validUntil =
    String(req.body.validUntil || '').trim() ||
    new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);

  const quote = {
    id: `qte-${Date.now()}`,
    organizationId: tenant.id,
    tenantId: tenant.id,
    quoteNo: `DEV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    clientId: req.body.clientId || undefined,
    clientName,
    verticalType: VALID_SHOP_VERTICALS.includes(req.body.verticalType) ? req.body.verticalType : tenant.shopVertical || 'grocery',
    items,
    subtotalUsd: Math.round(subtotalUsd * 100) / 100,
    tvaPct,
    totalUsd,
    status: ['draft', 'sent', 'accepted', 'rejected'].includes(req.body.status) ? req.body.status : 'draft',
    validUntil,
    notes: String(req.body.notes || '').trim(),
    createdAt: new Date().toISOString().slice(0, 10),
  };

  store.bizflowQuotes = store.bizflowQuotes || [];
  store.bizflowQuotes.unshift(quote);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.quote_created',
    entity: 'quote',
    entityId: quote.id,
    summaryAr: `إنشاء عرض سعر (${quote.quoteNo}) للعميل "${quote.clientName}" بقيمة ${quote.totalUsd}$`,
    summaryFr: `Devis créé (${quote.quoteNo}) pour "${quote.clientName}" — ${quote.totalUsd}$`,
    summaryEn: `Created quote (${quote.quoteNo}) for "${quote.clientName}" — $${quote.totalUsd}`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    ok: true,
    quote,
    bizflowQuotes: filterByTenant(store.bizflowQuotes, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
  });
});

app.patch('/api/bizflow/quotes/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const quote = (store.bizflowQuotes || []).find((q) => q.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, quote)) return;
  if (req.body.status && ['draft', 'sent', 'accepted', 'rejected'].includes(req.body.status)) {
    quote.status = req.body.status;
  }
  if (req.body.notes !== undefined) quote.notes = String(req.body.notes).trim();
  writeStore(store);
  res.json({ ok: true, quote, bizflowQuotes: filterByTenant(store.bizflowQuotes, authCtx.tenant.id) });
});

app.post('/api/bizflow/quotes/:id/convert', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const settings = getTenantSettings(store, tenant.id);
  const quote = (store.bizflowQuotes || []).find((q) => q.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, quote)) return;
  if (quote.status === 'converted') {
    return res.status(400).json({ error: 'تم تحويل عرض السعر هذا مسبقاً إلى فاتورة ✓' });
  }

  // Deduct stock where matching product exists
  const saleItems = quote.items.map((it) => {
    const prod = it.productId ? store.retailProducts.find((p) => p.id === it.productId && p.tenantId === tenant.id) : null;
    if (prod) {
      prod.stock = Math.max(0, Math.round((Number(prod.stock) - Number(it.qty)) * 1000) / 1000);
    }
    return {
      productId: prod?.id || it.productId || 'custom',
      sku: prod?.sku || 'DEV-QTE',
      nameAr: it.nameAr,
      nameEn: it.nameEn,
      qty: it.qty,
      unit: prod?.unit || 'قطعة',
      unitPriceUsd: it.unitPriceUsd,
      costPriceUsd: prod ? Number(prod.costPriceUsd || 0) : Math.round(it.unitPriceUsd * 0.6),
      lineTotalUsd: it.lineTotalUsd,
      variantNote: prod ? [prod.variantSize, prod.variantColor].filter(Boolean).join(' / ') : '',
    };
  });

  const invoiceNo = `FAC-${Math.floor(2000 + Math.random() * 7999)}`;
  const now = new Date();
  const createdAt = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
  const totalCost = saleItems.reduce((acc, l) => acc + l.costPriceUsd * l.qty, 0);
  const qtyTotal = saleItems.reduce((acc, l) => acc + l.qty, 0);
  const paymentMethod = ['cash', 'cib', 'edahabia', 'card', 'credit'].includes(req.body.paymentMethod)
    ? req.body.paymentMethod
    : 'cash';

  const sale = {
    id: `sal-${Date.now()}`,
    tenantId: tenant.id,
    clientId: quote.clientId || undefined,
    verticalType: quote.verticalType || tenant.shopVertical || 'grocery',
    invoiceNo,
    sku: saleItems.length === 1 ? saleItems[0].sku : 'DEV-MULTI',
    itemNameAr: saleItems.length === 1 ? saleItems[0].nameAr : `${saleItems[0].nameAr} + ${saleItems.length - 1} أصناف`,
    itemNameEn: saleItems.length === 1 ? saleItems[0].nameEn : `${saleItems[0].nameEn} + ${saleItems.length - 1} items`,
    items: saleItems,
    qty: qtyTotal,
    subtotalUsd: quote.subtotalUsd,
    discountPct: 0,
    tvaPct: quote.tvaPct,
    tvaAmountUsd: Math.round((quote.totalUsd - quote.subtotalUsd) * 100) / 100,
    totalUsd: quote.totalUsd,
    profitUsd: Math.round((quote.subtotalUsd - totalCost) * 100) / 100,
    customerName: quote.clientName,
    paymentMethod,
    storeNameAr: settings.storeNameAr || settings.brandNameAr,
    storeNameEn: settings.storeNameEn || settings.brandNameEn,
    storeTaxId: tenant.nif || settings.storeTaxId || 'NIF 001916100234891',
    storeRc: tenant.rc || settings.storeRc || 'RC 16/00-9924315B26',
    storeAddressAr: tenant.address || settings.storeAddressAr || 'الجزائر',
    createdAt,
  };

  store.retailSales.unshift(sale);
  quote.status = 'converted';
  quote.convertedInvoiceNo = invoiceNo;

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.quote_converted',
    entity: 'invoice',
    entityId: sale.id,
    summaryAr: `تحويل عرض السعر (${quote.quoteNo}) إلى فاتورة رسمية (${invoiceNo}) بقيمة ${sale.totalUsd}$`,
    summaryFr: `Devis (${quote.quoteNo}) converti en facture (${invoiceNo}) — ${sale.totalUsd}$`,
    summaryEn: `Converted quote (${quote.quoteNo}) to invoice (${invoiceNo}) — $${sale.totalUsd}`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    ok: true,
    sale,
    quote,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    retailSales: filterByTenant(store.retailSales, tenant.id),
    bizflowQuotes: filterByTenant(store.bizflowQuotes, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/bizflow/quotes/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = (store.bizflowQuotes || []).find((q) => q.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.bizflowQuotes = store.bizflowQuotes.filter((q) => q.id !== req.params.id);
  writeStore(store);
  res.json({ ok: true, bizflowQuotes: filterByTenant(store.bizflowQuotes, authCtx.tenant.id) });
});

// Supplier Purchases / Goods Receipt -> Automatically Restocks Inventory!
app.post('/api/bizflow/purchases', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;

  const supplierName = String(req.body.supplierName || '').trim();
  const productId = String(req.body.productId || '').trim();
  const qty = Math.max(1, Number(req.body.qty) || 1);
  if (!supplierName || !productId) {
    return res.status(400).json({ error: 'اسم المورد والمنتج مطلوبان لتسجيل فاتورة الشراء' });
  }

  const prod = store.retailProducts.find((p) => p.id === productId);
  if (!assertSameTenantOrHq(req, res, authCtx, prod)) return;

  const unitCostUsd = Math.max(0.1, Number(req.body.unitCostUsd) || Number(prod.costPriceUsd) || 10);
  const totalCostUsd = Math.round(unitCostUsd * qty * 100) / 100;
  const tvaPct = Math.min(35, Math.max(0, Number(req.body.tvaPct ?? 19)));

  // Restock inventory & update latest unit cost
  const prevStock = Number(prod.stock || 0);
  prod.stock = Math.round((prevStock + qty) * 1000) / 1000;
  prod.costPriceUsd = unitCostUsd;
  recordStockMovement(store, {
    tenantId: tenant.id,
    product: prod,
    type: 'in',
    qty,
    previousStock: prevStock,
    newStock: prod.stock,
    branchId: req.body.branchId || undefined,
    reason: `تزويد مخزون بموجب فاتورة شراء من ${supplierName}`,
    unitCostUsd,
    createdBy: authCtx.user.fullName,
  });

  const purchase = {
    id: `pur-${Date.now()}`,
    organizationId: tenant.id,
    tenantId: tenant.id,
    branchId: req.body.branchId || undefined,
    purchaseNo: `ACH-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    supplierName,
    productId: prod.id,
    productNameAr: prod.nameAr,
    productNameEn: prod.nameEn,
    qty,
    unitCostUsd,
    totalCostUsd,
    tvaPct,
    verticalType: prod.verticalType || tenant.shopVertical || 'grocery',
    createdAt: new Date().toISOString().slice(0, 10),
  };

  store.bizflowPurchases = store.bizflowPurchases || [];
  store.bizflowPurchases.unshift(purchase);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.purchase_received',
    entity: 'purchase',
    entityId: purchase.id,
    summaryAr: `استلام فاتورة شراء (${purchase.purchaseNo}) من "${supplierName}": +${qty} ${prod.unit || 'وحدة'} إلى مخزون "${prod.nameAr}"`,
    summaryFr: `Réception achat (${purchase.purchaseNo}) de "${supplierName}" : +${qty} en stock`,
    summaryEn: `Received purchase (${purchase.purchaseNo}) from "${supplierName}": +${qty} restocked`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    ok: true,
    purchase,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    bizflowPurchases: filterByTenant(store.bizflowPurchases, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/bizflow/purchases/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = (store.bizflowPurchases || []).find((p) => p.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.bizflowPurchases = store.bizflowPurchases.filter((p) => p.id !== req.params.id);
  writeStore(store);
  res.json({ ok: true, bizflowPurchases: filterByTenant(store.bizflowPurchases, authCtx.tenant.id) });
});

// Installment Sales / Payment Plans (البيع بالتقسيط ومتابعة الأقساط)
app.post('/api/bizflow/installments', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;

  const clientName = String(req.body.clientName || '').trim();
  const productNameAr = String(req.body.productNameAr || req.body.titleAr || '').trim();
  const totalAmountUsd = Math.max(1, Number(req.body.totalAmountUsd) || 0);
  if (!clientName || !productNameAr || !totalAmountUsd) {
    return res.status(400).json({ error: 'اسم العميل، وصف السلعة والمبلغ الإجمالي مطلوبة لعقد التقسيط' });
  }

  let linkedClient = null;
  if (req.body.clientId) {
    linkedClient = store.clients.find((c) => c.id === req.body.clientId);
    if (linkedClient && !assertSameTenantOrHq(req, res, authCtx, linkedClient)) return;
  }

  // Optional stock deduction if linked to catalog product
  if (req.body.productId && req.body.deductStock === true) {
    const prod = store.retailProducts.find((p) => p.id === req.body.productId);
    if (assertSameTenantOrHq(req, res, authCtx, prod)) {
      const qty = Math.max(1, Number(req.body.qty) || 1);
      if (Number(prod.stock) < qty) {
        return res.status(400).json({ error: `الكمية المطلوبة للصنف \"${prod.nameAr}\" تتجاوز المخزون المتاح (${prod.stock})` });
      }
      const prevStock = Number(prod.stock || 0);
      prod.stock = Math.round((prevStock - qty) * 1000) / 1000;
      recordStockMovement(store, {
        tenantId: tenant.id,
        product: prod,
        type: 'out',
        qty,
        previousStock: prevStock,
        newStock: prod.stock,
        branchId: req.body.branchId || undefined,
        reason: `بيع بالتقسيط لـ ${clientName}`,
        createdBy: authCtx.user.fullName,
      });
    } else {
      return;
    }
  }

  const plan = createInstallmentPlan(store, {
    tenantId: tenant.id,
    client: linkedClient,
    clientName,
    clientPhone: req.body.clientPhone,
    titleAr: req.body.titleAr || `تقسيط ${productNameAr}`,
    productNameAr,
    verticalType: req.body.verticalType || tenant.shopVertical || 'wholesale',
    totalAmountUsd,
    downPaymentUsd: Number(req.body.downPaymentUsd) || 0,
    installmentsCount: Number(req.body.installmentsCount) || 3,
    firstDueDate: req.body.firstDueDate,
    notes: req.body.notes,
  });

  if (linkedClient && plan.remainingUsd > 0) {
    linkedClient.creditBalanceUsd = Math.round((Number(linkedClient.creditBalanceUsd || 0) + plan.remainingUsd) * 100) / 100;
  }

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.installment_created',
    entity: 'installment',
    entityId: plan.id,
    summaryAr: `إنشاء عقد تقسيط (${plan.planNo}) للعميل \"${plan.clientName}\" — الإجمالي ${plan.totalAmountUsd}$ والمتبقي ${plan.remainingUsd}$`,
    summaryFr: `Plan de paiement créé (${plan.planNo}) pour \"${plan.clientName}\" — Reste ${plan.remainingUsd}$`,
    summaryEn: `Created installment plan (${plan.planNo}) for \"${plan.clientName}\" — Remaining $${plan.remainingUsd}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.status(201).json({
    ok: true,
    installment: plan,
    bizflowInstallments: filterByTenant(store.bizflowInstallments, tenant.id),
    clients: filterByTenant(store.clients, tenant.id),
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    bizflowStockMovements: filterByTenant(store.bizflowStockMovements, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
  });
});

app.post('/api/bizflow/installments/:id/pay', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const plan = (store.bizflowInstallments || []).find((i) => i.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, plan)) return;

  if (plan.status === 'completed' || Number(plan.remainingUsd) <= 0) {
    return res.status(400).json({ error: 'تم تسديد كامل هذا العقد بالفعل ✓' });
  }

  const requestedAmount = Math.max(0.1, Number(req.body.amountUsd) || Number(plan.installmentAmountUsd) || 0);
  const appliedAmount = Math.min(Number(plan.remainingUsd), Math.round(requestedAmount * 100) / 100);
  const method = ['cash', 'cib', 'edahabia', 'card'].includes(req.body.method) ? req.body.method : 'cash';

  plan.paidAmountUsd = Math.round((Number(plan.paidAmountUsd || 0) + appliedAmount) * 100) / 100;
  plan.remainingUsd = Math.max(0, Math.round((Number(plan.remainingUsd || 0) - appliedAmount) * 100) / 100);
  plan.paidInstallmentsCount = Number(plan.paidInstallmentsCount || 0) + 1;

  const payRec = {
    id: `ip-${Date.now()}`,
    amountUsd: appliedAmount,
    method,
    paidAt: new Date().toISOString().slice(0, 10),
    note: String(req.body.note || `دفعة رقم ${plan.paidInstallmentsCount}`).trim(),
  };
  plan.paymentHistory = Array.isArray(plan.paymentHistory) ? [...plan.paymentHistory, payRec] : [payRec];

  // Advance due date by 30 days unless completed
  if (plan.remainingUsd <= 0.009) {
    plan.remainingUsd = 0;
    plan.status = 'completed';
  } else {
    plan.status = 'active';
    plan.nextDueDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  }

  // Sync CRM client credit balance downward
  if (plan.clientId) {
    const cl = store.clients.find((c) => c.id === plan.clientId && c.tenantId === tenant.id);
    if (cl) {
      cl.creditBalanceUsd = Math.max(0, Math.round((Number(cl.creditBalanceUsd || 0) - appliedAmount) * 100) / 100);
    }
  }

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.installment_paid',
    entity: 'installment',
    entityId: plan.id,
    summaryAr: `تحصيل دفعة تقسيط (${plan.planNo}) بقيمة ${appliedAmount}$ (${method}) — المتبقي ${plan.remainingUsd}$`,
    summaryFr: `Versement reçu (${plan.planNo}) : ${appliedAmount}$ — Reste ${plan.remainingUsd}$`,
    summaryEn: `Collected installment payment (${plan.planNo}): $${appliedAmount} — Remaining $${plan.remainingUsd}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    installment: plan,
    bizflowInstallments: filterByTenant(store.bizflowInstallments, tenant.id),
    clients: filterByTenant(store.clients, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
  });
});

app.patch('/api/bizflow/installments/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const plan = (store.bizflowInstallments || []).find((i) => i.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, plan)) return;

  if (req.body.status && ['active', 'overdue', 'cancelled', 'completed'].includes(req.body.status)) {
    plan.status = req.body.status;
  }
  if (req.body.nextDueDate) plan.nextDueDate = String(req.body.nextDueDate).trim();
  if (req.body.notes !== undefined) plan.notes = String(req.body.notes).trim();
  writeStore(store);
  res.json({
    ok: true,
    installment: plan,
    bizflowInstallments: filterByTenant(store.bizflowInstallments, authCtx.tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, authCtx.tenant.id),
  });
});

// Mobile Phone Sales & Repair Workshop (محلات بيع الهواتف وتصليحها)
app.post('/api/bizflow/repairs', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;

  const clientName = String(req.body.clientName || '').trim();
  const deviceModel = String(req.body.deviceModel || '').trim();
  const faultDescription = String(req.body.faultDescription || '').trim();
  if (!clientName || !deviceModel || !faultDescription) {
    return res.status(400).json({ error: 'اسم الزبون، نوع الهاتف، ووصف العطل مطلوبة لفتح أمر التصليح' });
  }

  let linkedClient = null;
  if (req.body.clientId) {
    linkedClient = store.clients.find((c) => c.id === req.body.clientId);
    if (linkedClient && !assertSameTenantOrHq(req, res, authCtx, linkedClient)) return;
  }

  const repair = {
    id: `rep-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    organizationId: tenant.id,
    tenantId: tenant.id,
    ticketNo: `REP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    clientId: linkedClient?.id || undefined,
    clientName,
    clientPhone: String(req.body.clientPhone || linkedClient?.phone || '').trim(),
    deviceModel,
    imei: String(req.body.imei || '').trim(),
    faultDescription,
    repairCostUsd: Math.max(0, Number(req.body.repairCostUsd) || 25),
    partsCostUsd: Math.max(0, Number(req.body.partsCostUsd) || 0),
    advanceDepositUsd: Math.max(0, Number(req.body.advanceDepositUsd) || 0),
    warrantyDays: Math.max(0, Number(req.body.warrantyDays) || 30),
    technicianName: String(req.body.technicianName || 'فني الصيانة').trim(),
    status: 'received',
    spareProductId: req.body.spareProductId || undefined,
    notes: String(req.body.notes || '').trim(),
    createdAt: new Date().toISOString().slice(0, 10),
  };

  store.bizflowPhoneRepairs = store.bizflowPhoneRepairs || [];
  store.bizflowPhoneRepairs.unshift(repair);

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.repair_opened',
    entity: 'repair',
    entityId: repair.id,
    summaryAr: `فتح تذكرة صيانة هاتف (${repair.ticketNo}) للزبون \"${repair.clientName}\" — ${repair.deviceModel}`,
    summaryFr: `Ticket réparation (${repair.ticketNo}) pour \"${repair.clientName}\" — ${repair.deviceModel}`,
    summaryEn: `Opened phone repair ticket (${repair.ticketNo}) for \"${repair.clientName}\" — ${repair.deviceModel}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.status(201).json({
    ok: true,
    repair,
    bizflowPhoneRepairs: filterByTenant(store.bizflowPhoneRepairs, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
  });
});

app.patch('/api/bizflow/repairs/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const settings = getTenantSettings(store, tenant.id);
  const repair = (store.bizflowPhoneRepairs || []).find((r) => r.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, repair)) return;

  const validStatuses = ['received', 'diagnosing', 'repairing', 'ready', 'delivered', 'cancelled'];
  const prevStatus = repair.status;
  if (req.body.status && validStatuses.includes(req.body.status)) repair.status = req.body.status;
  if (req.body.technicianName !== undefined) repair.technicianName = String(req.body.technicianName).trim();
  if (req.body.repairCostUsd !== undefined) repair.repairCostUsd = Math.max(0, Number(req.body.repairCostUsd));
  if (req.body.partsCostUsd !== undefined) repair.partsCostUsd = Math.max(0, Number(req.body.partsCostUsd));
  if (req.body.advanceDepositUsd !== undefined) repair.advanceDepositUsd = Math.max(0, Number(req.body.advanceDepositUsd));
  if (req.body.warrantyDays !== undefined) repair.warrantyDays = Math.max(0, Number(req.body.warrantyDays));
  if (req.body.imei !== undefined) repair.imei = String(req.body.imei).trim();
  if (req.body.notes !== undefined) repair.notes = String(req.body.notes).trim();

  let generatedSale = null;
  if (repair.status === 'delivered' && prevStatus !== 'delivered') {
    repair.deliveredAt = new Date().toISOString().slice(0, 10);
    const netDue = Math.max(0, Math.round((Number(repair.repairCostUsd || 0) - Number(repair.advanceDepositUsd || 0)) * 100) / 100);
    if (req.body.billOnDeliver !== false && netDue > 0 && !repair.deliveredInvoiceNo) {
      const invoiceNo = `FAC-REP-${Math.floor(100 + Math.random() * 899)}`;
      repair.deliveredInvoiceNo = invoiceNo;
      const now = new Date();
      const createdAt = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
      const sale = {
        id: `sal-${Date.now()}`,
        tenantId: tenant.id,
        clientId: repair.clientId || undefined,
        verticalType: 'phones_repair',
        invoiceNo,
        sku: 'REPAIR-SRV',
        itemNameAr: `خدمة تصليح ${repair.deviceModel} (${repair.ticketNo})`,
        itemNameEn: `Phone Repair: ${repair.deviceModel} (${repair.ticketNo})`,
        items: [
          {
            productId: repair.spareProductId || 'repair-service',
            sku: repair.imei || 'REPAIR-SRV',
            nameAr: `صيانة ${repair.deviceModel} — ${repair.faultDescription}`,
            nameEn: `Repair ${repair.deviceModel}`,
            qty: 1,
            unit: 'خدمة',
            unitPriceUsd: netDue,
            costPriceUsd: Number(repair.partsCostUsd || 0),
            lineTotalUsd: netDue,
            variantNote: repair.imei ? `IMEI: ${repair.imei}` : '',
          },
        ],
        qty: 1,
        unitPriceUsd: netDue,
        subtotalUsd: netDue,
        discountPct: 0,
        tvaPct: 0,
        tvaAmountUsd: 0,
        totalUsd: netDue,
        profitUsd: Math.round((netDue - Number(repair.partsCostUsd || 0)) * 100) / 100,
        customerName: repair.clientName,
        paymentMethod: ['cash', 'cib', 'edahabia', 'card'].includes(req.body.paymentMethod) ? req.body.paymentMethod : 'cash',
        storeNameAr: settings.storeNameAr || settings.brandNameAr,
        storeNameEn: settings.storeNameEn || settings.brandNameEn,
        storeTaxId: tenant.nif || settings.storeTaxId || 'NIF 001916100234891',
        storeRc: tenant.rc || settings.storeRc || 'RC 16/00-9924315B26',
        storeAddressAr: tenant.address || settings.storeAddressAr || 'الجزائر',
        createdAt,
      };
      store.retailSales.unshift(sale);
      generatedSale = sale;

      // Deduct linked spare part if specified
      if (repair.spareProductId) {
        const spare = store.retailProducts.find((p) => p.id === repair.spareProductId && p.tenantId === tenant.id);
        if (spare && Number(spare.stock) >= 1) {
          const prevStock = Number(spare.stock || 0);
          spare.stock = prevStock - 1;
          recordStockMovement(store, {
            tenantId: tenant.id,
            product: spare,
            type: 'out',
            qty: 1,
            previousStock: prevStock,
            newStock: spare.stock,
            reason: `استعمال قطعة غيار في تذكرة صيانة ${repair.ticketNo}`,
            createdBy: authCtx.user.fullName,
          });
        }
      }
    }
  }

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.repair_updated',
    entity: 'repair',
    entityId: repair.id,
    summaryAr: `تحديث حالة صيانة الهاتف (${repair.ticketNo}) إلى ${repair.status}${generatedSale ? ` + إصدار فاتورة ${generatedSale.invoiceNo}` : ''}`,
    summaryFr: `Ticket réparation (${repair.ticketNo}) mis à jour : ${repair.status}`,
    summaryEn: `Updated repair ticket (${repair.ticketNo}) to ${repair.status}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    repair,
    sale: generatedSale,
    bizflowPhoneRepairs: filterByTenant(store.bizflowPhoneRepairs, tenant.id),
    retailSales: filterByTenant(store.retailSales, tenant.id),
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    bizflowStockMovements: filterByTenant(store.bizflowStockMovements, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/bizflow/repairs/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = (store.bizflowPhoneRepairs || []).find((r) => r.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.bizflowPhoneRepairs = store.bizflowPhoneRepairs.filter((r) => r.id !== req.params.id);
  writeStore(store);
  res.json({
    ok: true,
    bizflowPhoneRepairs: filterByTenant(store.bizflowPhoneRepairs, authCtx.tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, authCtx.tenant.id),
  });
});

// Advanced Inventory & Multi-Branch Stock Management (إدارة المخزون الشاملة وحركة الفروع)
app.get('/api/bizflow/inventory-summary', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const orgId = authCtx.tenant.id;
  const products = filterByTenant(store.retailProducts, orgId);
  const branches = (store.branches || []).filter((b) => b.organizationId === orgId);
  const movements = filterByTenant(store.bizflowStockMovements, orgId);

  const inventoryCostValueUsd = Math.round(products.reduce((a, p) => a + Number(p.costPriceUsd || 0) * Number(p.stock || 0), 0) * 100) / 100;
  const inventoryRetailValueUsd = Math.round(products.reduce((a, p) => a + Number(p.sellPriceUsd || 0) * Number(p.stock || 0), 0) * 100) / 100;
  const inventoryWholesaleValueUsd = Math.round(
    products.reduce((a, p) => a + Number(p.wholesalePriceUsd || p.sellPriceUsd || 0) * Number(p.stock || 0), 0) * 100
  ) / 100;

  const lowStockItems = products.filter((p) => Number(p.stock || 0) <= Number(p.minStockAlert || 5));
  const outOfStockItems = products.filter((p) => Number(p.stock || 0) <= 0);

  const byVertical = {};
  for (const p of products) {
    const vt = p.verticalType || 'grocery';
    if (!byVertical[vt]) byVertical[vt] = { skuCount: 0, totalUnits: 0, retailValueUsd: 0 };
    byVertical[vt].skuCount += 1;
    byVertical[vt].totalUnits += Number(p.stock || 0);
    byVertical[vt].retailValueUsd = Math.round((byVertical[vt].retailValueUsd + Number(p.sellPriceUsd || 0) * Number(p.stock || 0)) * 100) / 100;
  }

  const branchBreakdown = branches.map((b) => {
    let assignedUnits = 0;
    let assignedValueUsd = 0;
    for (const p of products) {
      const qty = Number(p.branchStocks?.[b.id] || 0);
      assignedUnits += qty;
      assignedValueUsd += qty * Number(p.sellPriceUsd || 0);
    }
    return {
      branchId: b.id,
      branchNameAr: b.nameAr,
      city: b.city,
      assignedUnits: Math.round(assignedUnits * 100) / 100,
      assignedValueUsd: Math.round(assignedValueUsd * 100) / 100,
    };
  });

  res.json({
    ok: true,
    inventoryCostValueUsd,
    inventoryRetailValueUsd,
    inventoryWholesaleValueUsd,
    totalSkus: products.length,
    lowStockCount: lowStockItems.length,
    outOfStockCount: outOfStockItems.length,
    lowStockItems,
    outOfStockItems,
    byVertical,
    branchBreakdown,
    movements: movements.slice(0, 50),
  });
});

app.post('/api/bizflow/inventory-movements', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;

  const productId = String(req.body.productId || '').trim();
  const type = String(req.body.type || '').trim();
  const reason = String(req.body.reason || '').trim();
  if (!productId || !['in', 'out', 'adjustment', 'transfer'].includes(type)) {
    return res.status(400).json({ error: 'يرجى تحديد الصنف ونوع حركة المخزون (إدخال / إخراج / جرد / تحويل فروع)' });
  }

  const prod = store.retailProducts.find((p) => p.id === productId);
  if (!assertSameTenantOrHq(req, res, authCtx, prod)) return;

  const prevStock = Number(prod.stock || 0);
  let nextStock = prevStock;
  let qty = Math.max(0, Number(req.body.qty) || 0);

  if (type === 'in') {
    if (qty <= 0) return res.status(400).json({ error: 'أدخل كمية موجبة للإدخال' });
    nextStock = Math.round((prevStock + qty) * 1000) / 1000;
    if (req.body.unitCostUsd !== undefined && Number(req.body.unitCostUsd) > 0) {
      prod.costPriceUsd = Number(req.body.unitCostUsd);
    }
    const brId = req.body.branchId || (store.branches || []).find((b) => b.organizationId === tenant.id)?.id;
    if (brId) {
      prod.branchStocks = prod.branchStocks || {};
      const existingAssigned = Object.values(prod.branchStocks).reduce((a, n) => a + Number(n || 0), 0);
      if (existingAssigned === 0 && prevStock > 0) {
        prod.branchStocks[brId] = prevStock;
      }
      prod.branchStocks[brId] = Math.round((Number(prod.branchStocks[brId] || 0) + qty) * 1000) / 1000;
    }
  } else if (type === 'out') {
    if (qty <= 0) return res.status(400).json({ error: 'أدخل كمية موجبة للإخراج' });
    if (qty > prevStock) return res.status(400).json({ error: `الكمية المطلوبة (${qty}) أكبر من الرصيد المتاح (${prevStock})` });
    nextStock = Math.round((prevStock - qty) * 1000) / 1000;
    const brId = req.body.branchId || (store.branches || []).find((b) => b.organizationId === tenant.id)?.id;
    if (brId && prod.branchStocks?.[brId] !== undefined) {
      prod.branchStocks[brId] = Math.max(0, Math.round((Number(prod.branchStocks[brId]) - qty) * 1000) / 1000);
    }
  } else if (type === 'adjustment') {
    const target = Math.max(0, Number(req.body.newStock !== undefined ? req.body.newStock : req.body.qty));
    qty = Math.round(Math.abs(target - prevStock) * 1000) / 1000;
    nextStock = Math.round(target * 1000) / 1000;
  } else if (type === 'transfer') {
    const fromBranchId = String(req.body.fromBranchId || '').trim();
    const toBranchId = String(req.body.toBranchId || '').trim();
    if (!fromBranchId || !toBranchId || fromBranchId === toBranchId || qty <= 0) {
      return res.status(400).json({ error: 'حدد فرع المصدر وفرع الوجهة وكمية التحويل بشكل صحيح' });
    }
    const fromBr = (store.branches || []).find((b) => b.id === fromBranchId);
    const toBr = (store.branches || []).find((b) => b.id === toBranchId);
    if (!assertSameTenantOrHq(req, res, authCtx, fromBr)) return;
    if (!assertSameTenantOrHq(req, res, authCtx, toBr)) return;
    prod.branchStocks = prod.branchStocks || {};
    const totalBranchAssigned = Object.values(prod.branchStocks).reduce((a, n) => a + Number(n || 0), 0);
    if (totalBranchAssigned === 0 && prevStock > 0) {
      prod.branchStocks[fromBranchId] = prevStock;
    }
    const availableFrom = Number(prod.branchStocks[fromBranchId] || 0);
    if (availableFrom < qty) {
      return res.status(400).json({ error: `رصيد فرع المصدر غير كافٍ (${availableFrom} متاح)` });
    }
    prod.branchStocks[fromBranchId] = Math.round((availableFrom - qty) * 1000) / 1000;
    prod.branchStocks[toBranchId] = Math.round((Number(prod.branchStocks[toBranchId] || 0) + qty) * 1000) / 1000;
    nextStock = prevStock; // Total org stock unchanged across branches
  }

  prod.stock = nextStock;
  const mov = recordStockMovement(store, {
    tenantId: tenant.id,
    product: prod,
    type,
    qty,
    previousStock: prevStock,
    newStock: nextStock,
    branchId: req.body.branchId || undefined,
    fromBranchId: req.body.fromBranchId || undefined,
    toBranchId: req.body.toBranchId || undefined,
    reason: reason || (type === 'transfer' ? 'تحويل مخزني بين الفروع' : type === 'adjustment' ? 'تسوية جرد مباشرة' : type === 'in' ? 'إدخال مخزون' : 'إخراج مخزون'),
    unitCostUsd: prod.costPriceUsd,
    createdBy: authCtx.user.fullName,
  });

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.stock_movement',
    entity: 'inventory',
    entityId: prod.id,
    summaryAr: `حركة مخزون (${type}) على \"${prod.nameAr}\": ${qty} — (${prevStock} ← ${nextStock})`,
    summaryFr: `Mouvement de stock (${type}) sur \"${prod.nameAr}\" : ${qty}`,
    summaryEn: `Stock movement (${type}) on \"${prod.nameAr}\": ${qty} (${prevStock} -> ${nextStock})`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.status(201).json({
    ok: true,
    movement: mov,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    bizflowStockMovements: filterByTenant(store.bizflowStockMovements, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

// ========================
// 3. ACCOUNTANTS: LEDGER, BUDGETS & FIXED ASSETS DEPRECIATION (Tenant-Scoped + RBAC + Audit)
// ========================
app.post('/api/accounting/entries', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { type = 'income', categoryAr = 'إيرادات عامة', categoryEn = 'General Income', labelAr, labelEn, amountUsd, reference } = req.body;

  if ((!labelAr && !labelEn) || !Number(amountUsd)) return res.status(400).json({ error: 'يرجى إدخال البيان والمبلغ' });

  const entry = {
    id: `acc-${Date.now()}`,
    tenantId: tenant.id,
    type: type === 'expense' ? 'expense' : 'income',
    categoryAr: String(categoryAr).trim(),
    categoryEn: String(categoryEn || categoryAr).trim(),
    labelAr: String(labelAr || labelEn).trim(),
    labelEn: String(labelEn || labelAr).trim(),
    amountUsd: Math.max(1, Number(amountUsd)),
    date: new Date().toISOString().slice(0, 10),
    reference: String(reference || `JRN-${Math.floor(1000 + Math.random() * 8999)}`).toUpperCase().trim(),
  };
  store.accountingEntries.unshift(entry);
  pushActivity(store, tenant.id, 'accounting', `قيد محاسبي جديد (${entry.type === 'income' ? 'إيراد' : 'مصروف'}): ${entry.labelAr} بقيمة $${entry.amountUsd}`, `New ledger ${entry.type}: ${entry.labelEn} ($${entry.amountUsd})`);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'accounting.entry_created',
    entity: 'ledger',
    entityId: entry.id,
    summaryAr: `تسجيل قيد يومية (${entry.type === 'income' ? 'إيراد' : 'مصروف'}) بقيمة $${entry.amountUsd}`,
    summaryFr: `Écriture comptable enregistrée ($${entry.amountUsd})`,
    summaryEn: `Recorded accounting journal ${entry.type} ($${entry.amountUsd})`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ entry, accountingEntries: filterByTenant(store.accountingEntries, tenant.id), activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.delete('/api/accounting/entries/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.accountingEntries.find((e) => e.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.accountingEntries = store.accountingEntries.filter((e) => e.id !== req.params.id);
  writeStore(store);
  res.json({ accountingEntries: filterByTenant(store.accountingEntries, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.post('/api/accounting/filings', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { clientName, filingTypeAr, filingTypeEn, dueDate, feeUsd = 95 } = req.body;
  if (!clientName || !filingTypeAr) return res.status(400).json({ error: 'اسم الزبون ونوع التصريح مطلوبان' });
  const filing = {
    id: `fil-${Date.now()}`,
    tenantId: tenant.id,
    clientName: String(clientName).trim(),
    filingTypeAr: String(filingTypeAr).trim(),
    filingTypeEn: String(filingTypeEn || filingTypeAr).trim(),
    dueDate: String(dueDate || new Date().toISOString().slice(0, 10)),
    feeUsd: Math.max(10, Number(feeUsd) || 95),
    status: 'pending',
  };
  store.accountantFilings.unshift(filing);
  writeStore(store);
  res.status(201).json({ filing, accountantFilings: filterByTenant(store.accountantFilings, tenant.id) });
});

app.patch('/api/accounting/filings/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const filing = store.accountantFilings.find((f) => f.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, filing)) return;
  filing.status =
    req.body.status && ['completed', 'in_progress', 'pending'].includes(req.body.status)
      ? req.body.status
      : filing.status === 'completed'
        ? 'pending'
        : 'completed';
  writeStore(store);
  res.json({ filing, accountantFilings: filterByTenant(store.accountantFilings, authCtx.tenant.id), activity: filterByTenant(store.activity, authCtx.tenant.id) });
});

app.post('/api/accounting/budgets', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { categoryAr, categoryEn, plannedUsd, actualUsd = 0, period = '2026-Q4' } = req.body;
  if (!categoryAr || !Number(plannedUsd)) return res.status(400).json({ error: 'يرجى إدخال بند الميزانية والمبلغ المقدر' });
  const budget = {
    id: `bdg-${Date.now()}`,
    tenantId: tenant.id,
    categoryAr: String(categoryAr).trim(),
    categoryEn: String(categoryEn || categoryAr).trim(),
    plannedUsd: Math.max(10, Number(plannedUsd)),
    actualUsd: Math.max(0, Number(actualUsd) || 0),
    period: String(period || '2026-Q4'),
  };
  store.accountingBudgets.unshift(budget);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'accounting.budget_created',
    entity: 'budget',
    entityId: budget.id,
    summaryAr: `إعداد بند ميزانية "${budget.categoryAr}" بمبلغ مخطط $${budget.plannedUsd}`,
    summaryFr: `Ajout d’une ligne budgétaire "${budget.categoryAr}" ($${budget.plannedUsd})`,
    summaryEn: `Added budget line "${budget.categoryEn}" (Planned $${budget.plannedUsd})`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ budget, accountingBudgets: filterByTenant(store.accountingBudgets, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.patch('/api/accounting/budgets/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const b = store.accountingBudgets.find((x) => x.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, b)) return;
  if (req.body.plannedUsd !== undefined) b.plannedUsd = Math.max(1, Number(req.body.plannedUsd));
  if (req.body.actualUsd !== undefined) b.actualUsd = Math.max(0, Number(req.body.actualUsd));
  writeStore(store);
  res.json({ budget: b, accountingBudgets: filterByTenant(store.accountingBudgets, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.delete('/api/accounting/budgets/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.accountingBudgets.find((b) => b.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.accountingBudgets = store.accountingBudgets.filter((b) => b.id !== req.params.id);
  writeStore(store);
  res.json({ accountingBudgets: filterByTenant(store.accountingBudgets, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.post('/api/accounting/assets', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { nameAr, nameEn, categoryAr = 'معدات وتجهيزات', categoryEn = 'Equipment', acquisitionValueUsd, salvageValueUsd = 0, usefulLifeYears = 5, method = 'straight_line', purchaseDate } = req.body;

  if (!nameAr || !Number(acquisitionValueUsd)) return res.status(400).json({ error: 'يرجى إدخال اسم الأصل الثابت وقيمة الاقتناء' });

  const asset = {
    id: `ast-${Date.now()}`,
    tenantId: tenant.id,
    nameAr: String(nameAr).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    categoryAr: String(categoryAr).trim(),
    categoryEn: String(categoryEn || categoryAr).trim(),
    acquisitionValueUsd: Math.max(50, Number(acquisitionValueUsd)),
    salvageValueUsd: Math.max(0, Number(salvageValueUsd) || 0),
    usefulLifeYears: Math.max(1, Math.min(30, Number(usefulLifeYears) || 5)),
    method: method === 'declining' ? 'declining' : 'straight_line',
    purchaseDate: String(purchaseDate || new Date().toISOString().slice(0, 10)),
    accumulatedDepreciationUsd: 0,
    postedToLedger: false,
  };
  store.fixedAssets.unshift(asset);
  writeStore(store);
  res.status(201).json({ asset, fixedAssets: filterByTenant(store.fixedAssets, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.delete('/api/accounting/assets/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.fixedAssets.find((a) => a.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.fixedAssets = store.fixedAssets.filter((a) => a.id !== req.params.id);
  writeStore(store);
  res.json({ fixedAssets: filterByTenant(store.fixedAssets, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.post('/api/accounting/assets/:id/post-depreciation', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const asset = store.fixedAssets.find((a) => a.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, asset)) return;

  const depreciableBase = Math.max(0, asset.acquisitionValueUsd - asset.salvageValueUsd);
  const currentNBV = Math.max(asset.salvageValueUsd, asset.acquisitionValueUsd - asset.accumulatedDepreciationUsd);
  const remainingDepreciable = Math.max(0, currentNBV - asset.salvageValueUsd);

  if (remainingDepreciable <= 0) {
    return res.status(400).json({ error: 'تم إهلاك هذا الأصل بالكامل ووصل للقيمة المتبقية!' });
  }

  let annualDep = asset.method === 'declining'
    ? Math.round(currentNBV * Math.min(0.6, 2 / asset.usefulLifeYears))
    : Math.round(depreciableBase / asset.usefulLifeYears);
  annualDep = Math.max(1, Math.min(remainingDepreciable, annualDep));

  asset.accumulatedDepreciationUsd += annualDep;
  asset.postedToLedger = true;

  const entry = {
    id: `acc-${Date.now()}`,
    tenantId: tenant.id,
    type: 'expense',
    categoryAr: 'اهتلاكات الأصول الثابتة',
    categoryEn: 'Fixed Assets Depreciation',
    labelAr: `قسط اهتلاك سنوي (${asset.method === 'declining' ? 'متناقص' : 'خطي'}) — ${asset.nameAr}`,
    labelEn: `Annual depreciation (${asset.method}) — ${asset.nameEn}`,
    amountUsd: annualDep,
    date: new Date().toISOString().slice(0, 10),
    reference: `DEP-${asset.id.slice(-4).toUpperCase()}`,
  };
  store.accountingEntries.unshift(entry);
  pushActivity(store, tenant.id, 'accounting', `ترحيل قسط اهتلاك الأصل "${asset.nameAr}" بقيمة $${annualDep} إلى دفتر القيود ✓`, `Posted annual depreciation of $${annualDep} for "${asset.nameEn}" to journal ✓`);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'accounting.depreciation_posted',
    entity: 'asset',
    entityId: asset.id,
    summaryAr: `ترحيل قسط اهتلاك "${asset.nameAr}" بقيمة $${annualDep} إلى اليومية`,
    summaryFr: `Amortissement annuel de "${asset.nameAr}" ($${annualDep}) comptabilisé`,
    summaryEn: `Posted annual depreciation of $${annualDep} for "${asset.nameEn}"`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    annualDep,
    asset,
    fixedAssets: filterByTenant(store.fixedAssets, tenant.id),
    accountingEntries: filterByTenant(store.accountingEntries, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

// ========================
// 4. CLINICS & 5. EXTRA SECTORS (Tenant-Scoped + Strict Isolation)
// ========================
app.post('/api/clinics/appointments', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-booking-saas')) return;
  const { tenant } = authCtx;
  const { patientName, doctorAr = 'د. مريم بوزيد', doctorEn = 'Dr. Meriem Bouzid', specialtyAr = 'كشف VIP عام', specialtyEn = 'VIP Consultation', time = '14:00', feeUsd = 40 } = req.body;
  if (!patientName || !String(patientName).trim()) return res.status(400).json({ error: 'اسم المريض مطلوب' });

  const appointment = {
    id: `apt-${Date.now()}`,
    tenantId: tenant.id,
    patientName: String(patientName).trim(),
    doctorAr: String(doctorAr).trim(),
    doctorEn: String(doctorEn || doctorAr).trim(),
    specialtyAr: String(specialtyAr).trim(),
    specialtyEn: String(specialtyEn || specialtyAr).trim(),
    time: String(time || '14:00'),
    feeUsd: Math.max(10, Number(feeUsd) || 40),
    status: 'confirmed',
  };
  store.clinicAppointments.unshift(appointment);
  pushActivity(store, tenant.id, 'clinic', `حجز موعد عيادة VIP للمريض "${appointment.patientName}"`, `New VIP clinic booking for "${appointment.patientName}"`);
  writeStore(store);
  res.status(201).json({ appointment, clinicAppointments: filterByTenant(store.clinicAppointments, tenant.id), activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.patch('/api/clinics/appointments/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const apt = store.clinicAppointments.find((a) => a.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, apt)) return;
  if (req.body.status && ['confirmed', 'waiting', 'completed', 'cancelled'].includes(req.body.status)) apt.status = req.body.status;
  writeStore(store);
  res.json({ appointment: apt, clinicAppointments: filterByTenant(store.clinicAppointments, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.delete('/api/clinics/appointments/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.clinicAppointments.find((a) => a.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.clinicAppointments = store.clinicAppointments.filter((a) => a.id !== req.params.id);
  writeStore(store);
  res.json({ clinicAppointments: filterByTenant(store.clinicAppointments, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.post('/api/sectors', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { nameAr, nameEn, descAr, descEn, iconKey = 'sparkles', monthlyRevUsd = 350, activeAccounts = 5 } = req.body;
  if (!nameAr && !nameEn) return res.status(400).json({ error: 'اسم القطاع مطلوب' });

  const sector = {
    id: `sec-${Date.now()}`,
    tenantId: tenant.id,
    nameAr: String(nameAr || nameEn).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    descAr: String(descAr || 'منظومة أعمال مخصصة بواجهة VIP').trim(),
    descEn: String(descEn || 'Custom VIP business vertical module').trim(),
    iconKey: String(iconKey || 'sparkles'),
    monthlyRevUsd: Math.max(20, Number(monthlyRevUsd) || 350),
    activeAccounts: Math.max(1, Number(activeAccounts) || 5),
    growthPct: Math.floor(14 + Math.random() * 22),
    status: 'active',
  };
  store.customSectors.unshift(sector);
  pushActivity(store, tenant.id, 'vip', `إطلاق قطاع جديد: "${sector.nameAr}"`, `Added new vertical: "${sector.nameEn}"`);
  writeStore(store);
  res.status(201).json({ sector, customSectors: filterByTenant(store.customSectors, tenant.id), activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.patch('/api/sectors/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const sec = store.customSectors.find((s) => s.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, sec)) return;
  if (req.body.status) sec.status = req.body.status;
  if (req.body.addAccount) {
    sec.activeAccounts += 1;
    sec.monthlyRevUsd += 65;
  }
  writeStore(store);
  res.json({ sector: sec, customSectors: filterByTenant(store.customSectors, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.delete('/api/sectors/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.customSectors.find((s) => s.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.customSectors = store.customSectors.filter((s) => s.id !== req.params.id);
  writeStore(store);
  res.json({ customSectors: filterByTenant(store.customSectors, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

// ========================
// PLANS, OPERATIONS, ROADMAP, CONCIERGE, AI ADVISOR
// ========================
app.post('/api/plans/:id/subscribe', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
  const plan = store.plans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: 'Plan not found' });

  plan.subscribers = Number(plan.subscribers || 0) + 1;
  const invoiceNumber = `INV-VIP-${Math.floor(100000 + Math.random() * 899999)}`;
  pushActivity(store, tenant.id, 'billing', `اشتراك جديد في "${plan.nameAr}" (${invoiceNumber})`, `New ${plan.nameEn} subscription (${invoiceNumber})`);
  writeStore(store);
  res.json({ ok: true, invoiceNumber, plan, plans: store.plans, activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.post('/api/tasks', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { titleAr, titleEn, categoryAr, categoryEn, priority = 'high', stage = 'todo' } = req.body;
  if (!titleAr && !titleEn) return res.status(400).json({ error: 'Task title required' });
  const task = {
    id: `tsk-${Date.now()}`,
    titleAr: String(titleAr || titleEn).trim(),
    titleEn: String(titleEn || titleAr).trim(),
    categoryAr: String(categoryAr || 'تنفيذ').trim(),
    categoryEn: String(categoryEn || 'Execution').trim(),
    priority: ['vip', 'high', 'medium'].includes(priority) ? priority : 'high',
    stage: ['todo', 'in_progress', 'done'].includes(stage) ? stage : 'todo',
  };
  store.tasks.unshift(task);
  writeStore(store);
  res.status(201).json({ tasks: store.tasks, metrics: computeSummaryMetrics(store, tenant.id) });
});

app.patch('/api/tasks/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
  const task = store.tasks.find((t) => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (req.body.stage && ['todo', 'in_progress', 'done'].includes(req.body.stage)) task.stage = req.body.stage;
  if (req.body.priority && ['vip', 'high', 'medium'].includes(req.body.priority)) task.priority = req.body.priority;
  if (task.stage === 'done') pushActivity(store, tenant.id, 'roadmap', `إتمام مهمة: "${task.titleAr}"`, `Completed milestone: "${task.titleEn}"`);
  writeStore(store);
  res.json({ tasks: store.tasks, activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.delete('/api/tasks/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  store.tasks = store.tasks.filter((t) => t.id !== req.params.id);
  writeStore(store);
  res.json({ tasks: store.tasks, metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.patch('/api/roadmap/step', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { stepId, done } = req.body;
  let found = false;
  for (const phase of store.roadmap) {
    for (const step of phase.steps) {
      if (step.id === stepId) {
        step.done = typeof done === 'boolean' ? done : !step.done;
        found = true;
        if (step.done) pushActivity(store, tenant.id, 'roadmap', `إنجاز خطوة: "${step.labelAr}"`, `Completed blueprint step: "${step.labelEn}"`);
        break;
      }
    }
    if (found) break;
  }
  if (!found) return res.status(404).json({ error: 'Step not found' });
  writeStore(store);
  res.json({ roadmap: store.roadmap, activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.post('/api/concierge', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
  const subject = String(req.body.subject || '').trim();
  if (!subject) return res.status(400).json({ error: 'يرجى كتابة طلب الكونسيرج' });
  const code = `VIP-${Math.floor(9050 + Math.random() * 900)}`;
  const ticket = {
    id: `vip-t-${Date.now()}`,
    code,
    subjectAr: subject,
    subjectEn: subject,
    priority: 'DIAMOND_SLA',
    status: 'in_progress',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  store.conciergeTickets.unshift(ticket);
  pushActivity(store, tenant.id, 'vip', `طلب كونسيرج VIP جديد (${code})`, `VIP Concierge ticket opened (${code})`);
  writeStore(store);
  res.status(201).json({ ticket, conciergeTickets: store.conciergeTickets, activity: filterByTenant(store.activity, tenant.id) });
});

app.post('/api/ai-advisor', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
  const m = computeSummaryMetrics(store, tenant.id);

  res.json({
    readinessScore: m.launchReadiness,
    generatedAt: new Date().toISOString(),
    recommendationsAr: [
      {
        title: 'أمان متعدد المستأجرين مفعّل بـ 3 طبقات (API Guard + RBAC + PostgreSQL RLS)',
        detail: `مؤسستك "${tenant.orgNameAr}" تعمل بعزل تام، وسجل تدقيق Audit Log يوثّق كل عملية دخول وتعديل.`,
        impact: 'أمان صارم',
      },
      {
        title: 'جاهز للإطلاق التجاري في الجزائر وشمال إفريقيا',
        detail: `دعم 3 لغات (العربية RTL / Français / English) و 3 عملات (DZD / EUR / USD) مع فواتير NIF/RC و Chargily Pay (CIB / الذهبية) و Stripe.`,
        impact: 'جاهز للسوق',
      },
    ],
    recommendationsEn: [
      {
        title: '3-Layer Multi-Tenant Security Active (API Guard + RBAC + PostgreSQL RLS)',
        detail: `Organization "${tenant.orgNameEn}" runs with strict tenant isolation and immutable per-org Audit Logs.`,
        impact: 'Strict Security',
      },
      {
        title: 'Commercial Launch Ready for Algeria, North Africa & Global',
        detail: `Trilingual (AR/FR/EN), multi-currency (DZD/EUR/USD), NIF/RC invoicing, Chargily Pay & Stripe ready.`,
        impact: 'Market Ready',
      },
    ],
  });
});

async function startServer() {
  if (!IS_PROD) {
    const vite = await createViteServer({
      root: ROOT_DIR,
      configFile: false,
      appType: 'spa',
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        allowedHosts: true,
      },
    });
    app.use((req, res, next) => {
      if (req.url === '/' || req.url.startsWith('/index.html') || (!req.url.includes('.') && !req.url.startsWith('/@'))) {
        const origEnd = res.end.bind(res);
        res.end = (chunk, ...args) => {
          if (typeof chunk === 'string') {
            chunk = chunk.replace(/<script type="module" src="\/@vite\/client"><\/script>\s*/g, '');
          } else if (Buffer.isBuffer(chunk)) {
            chunk = Buffer.from(
              chunk.toString('utf8').replace(/<script type="module" src="\/@vite\/client"><\/script>\s*/g, ''),
              'utf8'
            );
          }
          return origEnd(chunk, ...args);
        };
      }
      next();
    });
    // Phase 8S.1 — never cache the app shell or source modules: a stale
    // module graph makes UI controls (e.g. the day/night toggle) appear dead.
    app.use((req, res, next) => {
      if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html' || req.path.startsWith('/src/') || req.path.startsWith('/@fs/'))) {
        // Vite overwrites Cache-Control when it sends the file — re-force
        // no-store at writeHead time so downstream caches can never serve
        // a stale module graph.
        const origWriteHead = res.writeHead.bind(res);
        res.writeHead = (...args) => { res.setHeader('Cache-Control', 'no-store'); return origWriteHead(...args); };
        res.on('finish', () => { res.writeHead = origWriteHead; });
        res.setHeader('Cache-Control', 'no-store');
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-store');
      },
    }));
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Wave 8Y: periodic AI company cycle — enabled only when the operator sets
// AI_COMPANY_SCHEDULE_MINUTES (>0). Runs through the mutation queue so it
// can never race an HTTP handler's read-modify-write.
function startAiCompanyScheduler() {
  const cfg = getAgentScheduleConfig();
  if (!cfg.enabled) return;
  console.log(`[ai-engineering] agent scheduler ON — cycle every ${cfg.intervalMinutes} minute(s)`);
  const tick = () => enqueueBackgroundMutation(() => {
    const store = readStore();
    const result = runScheduledCycle(store);
    if (result.agentsRun > 0) {
      recordAudit(store, {
        organizationId: 'tnt-founder',
        user: { id: 'system', fullName: 'AI Engineering Scheduler', role: 'system' },
        action: 'ai_company.scheduled_run',
        entity: 'ai_agent',
        entityId: 'all',
        summaryAr: `تشغيل مجدول: ${result.agentsRun} وكيل — نتائج جديدة: ${result.findingsCreated}`,
        summaryFr: `Cycle planifié : ${result.agentsRun} agent(s) — ${result.findingsCreated} nouvelle(s) découverte(s)`,
        summaryEn: `Scheduled cycle: ${result.agentsRun} agent(s) — ${result.findingsCreated} new finding(s)`,
        details: { agentsRun: result.agentsRun, findingsCreated: result.findingsCreated, skippedDisabled: result.skippedDisabled || [] },
        ip: '127.0.0.1',
      });
    }
    writeStore(store);
  });
  setInterval(tick, cfg.intervalMs).unref();
}

app.listen(PORT, HOST, async () => {
    const pgState = await initPostgresConnection();
    console.log(`✨ EL GOLEA CLOUD Platform (Multi-App Marketplace + BizFlow VIP + RBAC + Drizzle/PG16 [${pgState.mode}]) running at http://${HOST}:${PORT}`);
    if (IS_PROD) console.log('[security] production mode — demo fallback OFF (unless ALLOW_DEMO_MODE=true), /api/reset locked, unsigned webhooks rejected, SESSION_SECRET enforced');
    else console.log('[security] development mode — demo fallback ON, unsigned webhooks accepted with warnings. Never expose this mode publicly.');
    // Wave 8W: development conveniences are dangerous off-loopback — make it unmissable.
    if (!IS_PROD && !['127.0.0.1', 'localhost', '::1'].includes(HOST)) {
      console.warn(`[security] WARNING: DEVELOPMENT mode bound to non-loopback HOST=${HOST} — demo-founder fallback, unauthenticated reset and unverified webhooks are OPEN on this address. Set NODE_ENV=production for any exposed deployment.`);
    }
    startAiCompanyScheduler();
  });
}

startServer();
