import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  readStore,
  writeStore,
  resetStore,
  computeSummaryMetrics,
  filterByTenant,
  getTenantSettings,
  saveTenantSettings,
  initStoreBackend,
  getStoreBackendStatus,
} from './core/db.mjs';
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
  isDemoModeEnabled,
} from './core/auth.mjs';
import {
  EntitlementError,
  classifyTenantEntitlement,
  summarizeEntitlementInventory,
  recordOwnerGrant,
  setEntitlementEnforcement,
} from './core/entitlement.mjs';
import {
  ROLE_META,
  ROLE_PERMISSIONS,
  VALID_ROLES,
  normalizeRole,
  hasPermission,
  requirePermission,
  computeSubscriptionLifecycle,
} from './core/rbac.mjs';
import { recordAudit, getOrgAuditLogs } from './core/audit.mjs';
import { getDatabaseStatus, initPostgresConnection, syncStoreToPostgres } from './core/pg-store.mjs';
import { startEtlScheduler } from './services/etlScheduler.mjs';
import {
  ensurePhase6Store,
  formatArabicTafqeet,
  getFlexyOperatorsForTenant,
  computeZakatPreview,
  getSupermarketRadar,
  generateCode,
  randomId,
} from './domain/phase6Suite.mjs';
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
} from './domain/clinicProSuite.mjs';
import {
  ALGERIA_WILAYAS_58,
  findWilaya,
  projectOnRoute,
  ensureDeliveryStore,
  getDeliveryPricing,
  computeDeliveryQuote,
  randomDeliveryId,
  genDeliveryCode,
} from './domain/deliveryWassalni.mjs';
import {
  ensureMarketProStore,
  buildMarketOverview,
  computeMarketLinePrice,
  computeDlcStatus,
  randomMarketId,
  genMarketCode,
} from './domain/bookstoreMarketSuite.mjs';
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
} from './domain/schoolAndAiInvoiceSuite.mjs';
import {
  VALID_SHOP_VERTICALS,
  SHOP_VERTICAL_META,
  createStarterProductsForVertical,
  computeCommerceAnalytics,
  recordStockMovement,
  createInstallmentPlan,
} from './domain/commerce.mjs';
import {
  getGatewayConfig,
  verifyHmacSignature,
  verifyStripeSignature,
  createChargilyCheckout,
  createStripeCheckout,
  GatewayNotConfiguredError,
} from './services/billing.mjs';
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
} from './services/aiBuilder.mjs';
import {
  syncTenantOperationalNotifications,
  pushTenantNotification,
  buildSaasSubscriptionInvoice,
  computeOnboardingChecklistScore,
  buildAcerDiagnostics,
  buildTenantBackupSnapshot,
} from './services/opsLaunch.mjs';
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
} from './services/launchCenter.mjs';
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
} from './services/notifications.mjs';
import {
  NOTIFY_CHANNELS,
  ensureNotifyStore,
  getPublicNotifyConfig,
  saveNotifyChannelConfig,
  clearNotifyChannel,
  testNotifyChannel,
} from './services/notifyProvider.mjs';
import {
  getDevCenterOverview,
  listDevAudit,
  buildDevBackup,
} from './services/devCenter.mjs';
import { getMySubscription } from './services/customerPortal.mjs';
import {
  AutoPartsError,
  buildAutoPartsOverview,
  createAutoPart,
  createAutoPartSale,
  createAutoVehicle,
  patchAutoPart,
  recordCoreReturn,
  searchAutoParts,
} from './domain/autoPartsSuite.mjs';
import {
  applyMarketQuickSale,
  applySchoolTuition,
  ensureSyncStore,
  pushSyncOperations,
  getSyncStatus,
  SYNC_OPERATION_KINDS,
} from './sync/offlineSync.mjs';
import { issueOfflineLicense, OFFLINE_GRACE_DAYS } from './sync/offlineLicense.mjs';
import {
  answerSupportQuestion,
  createSupportTicket,
  listSupportTickets,
  updateSupportTicket,
  ensureSupportStore,
  getKnowledgeBaseSize,
} from './services/supportAi.mjs';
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
} from './services/aiCompany.mjs';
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
  applyPremiumUpgrade,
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
} from './services/storefront.mjs';
import {
  AI_PROVIDERS,
  PROVIDER_DEFAULTS,
  ensureAiProviderStore,
  getEffectiveProviderConfig,
  getPublicAiProviderConfig,
  saveAiProviderConfig,
  clearAiProviderConfig,
  callAiProvider,
} from './services/aiProvider.mjs';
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
} from './services/pricing.mjs';

// Wave 11 — route modules (extracted verbatim; mounted below in original order).
import { registerAuthOrgRoutes } from './routes/auth-orgs.mjs';
import { registerMarketplaceRoutes } from './routes/marketplace.mjs';
import { registerNotifyGatewayRoutes } from './routes/notify-gateway.mjs';
import { registerSyncMobileRoutes } from './routes/sync-mobile.mjs';
import { registerAiPlatformRoutes } from './routes/ai-platform.mjs';
import { registerStorefrontRoutes } from './routes/storefront.mjs';
import { registerEntitlementAdminRoutes } from './routes/entitlement-admin.mjs';
import { registerOwnerConsoleRoutes } from './routes/owner-console.mjs';
import { registerAiProviderRoutes } from './routes/ai-provider.mjs';
import { registerInvoiceOcrRoutes } from './routes/invoice-ocr.mjs';
import { registerNotifyProviderRoutes } from './routes/notify-provider.mjs';
import { registerDevCenterRoutes } from './routes/dev-center.mjs';
import { registerAutoPartsRoutes } from './routes/auto-parts.mjs';
import { registerGamingRoutes } from './routes/gaming.mjs';
import { registerPricingRoutes } from './routes/pricing.mjs';
import { registerHeritageCommerceRoutes } from './routes/heritage-commerce.mjs';
import { registerHeritageClinicRoutes } from './routes/heritage-clinic.mjs';
import { registerHeritageDeliveryRoutes } from './routes/heritage-delivery.mjs';
import { registerHeritageBookstoreRoutes } from './routes/heritage-bookstore.mjs';
import { registerHeritageSchoolRoutes } from './routes/heritage-school.mjs';
import { registerBillingRoutes } from './routes/billing.mjs';
import { registerVerticalsRoutes } from './routes/verticals.mjs';
import { registerBizflowErpRoutes } from './routes/bizflow-erp.mjs';
import { registerAccountantsRoutes } from './routes/accountants.mjs';
import { registerClinicsExtraRoutes } from './routes/clinics-extra.mjs';
import { registerOpsRoutes } from './routes/ops.mjs';
import { registerCoreKernelRoutes } from './routes/core-kernel.mjs';
import { hostSeparationMiddleware } from './security/hostSeparation.mjs';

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
// Invoice OCR carries one base64 photo — route-scoped larger limit only.
app.use('/api/invoice-ocr', express.json({ limit: '14mb' }));
app.use(express.json({
  limit: '1mb',
  // Wave 8V: capture the RAW body for webhook signature verification —
  // HMAC over a re-serialized JSON object is not the bytes the gateway signed.
  verify: (req, res, buf) => {
    if (req.path.startsWith('/api/billing/webhooks/')) req.rawBody = buf.toString('utf-8');
  },
}));
// Wave 14A-hardening: server-side host separation. Storefront hosts
// (apex/www) expose only the public/customer API allowlist; control-plane
// routes answer 404 there as if unregistered. See security/hostSeparation.mjs.
app.use(hostSeparationMiddleware);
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
  /^\/api\/storefront\/programs\/[^/]+\/trial$/,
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

function appEntitlementLive(a, now = Date.now()) {
  if (!a || a.status === 'cancelled' || a.status === 'expired' || a.status === 'suspended') return false;
  const endsMs = Date.parse(a.endsAt || a.expiresAt || a.trialEndsAt || '');
  // Wave 14B/10: full access through endsAt + 7-day grace, then read-only.
  return !Number.isFinite(endsMs) || now <= endsMs + 7 * 86400000;
}

function getOrgApps(store, orgId) {
  return (store.tenantAppSubscriptions || []).filter((a) => a.organizationId === orgId && appEntitlementLive(a));
}

function isOrgAppEnabled(store, orgId, appId) {
  const sub = (store.tenantAppSubscriptions || []).find(
    (a) => a.organizationId === orgId && a.appId === appId
  );
  return appEntitlementLive(sub);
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
  // Wave 14B: same-named program apps/entitlements are present in state.
  if (ensureStorefrontStore(store)) writeStore(store);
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

  // Demo account list is a development convenience only: never advertise
  // seed accounts (or invite demo-password attempts) in production.
  const demoAccounts = isDemoModeEnabled() ? (store.users || []).slice(0, 8).map((u) => ({
    email: u.email,
    role: u.role,
    tenantId: u.tenantId,
    fullName: u.fullName,
    tenant: (store.tenants || []).find((t) => t.id === u.tenantId) || null,
  })) : [];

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
    outcome = tx.kind === 'program_upgrade' ? applyPremiumUpgrade(store, tx) : activateProgramPurchase(store, tx);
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
  if (tx.kind === 'program_purchase' || tx.kind === 'program_upgrade') return activateProgramPurchaseTx(store, tx, { actorUser, ip });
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


// Wave 11: shared helpers/state handed to the extracted route modules.
// (requireAiCompanyHq + the billing activation pair were relocated here from
// their sections so every module can share one definition.)
const routeCtx = {
  __dirname, ROOT_DIR, PORT, HOST, IS_PROD, TRUST_PROXY_HOPS, CORS_EXTRA_ORIGINS,
  ENTITLEMENT_WRITE_EXEMPT, LIFECYCLE_BODY_KEYS,
  isAllowedOrigin, enqueueBackgroundMutation, getBaseUrl, getClientIp, pushActivity,
  authorizeRequest, assertSameTenantOrHq, getOrgApps, isOrgAppEnabled, assertAppProvisioned,
  buildSyncPlatformOverview, buildOrgOverview, buildHydratedResponse, provisionNewOrganization,
  requireAiCompanyHq, activateProgramPurchaseTx, activatePaidTransaction,
};

registerAuthOrgRoutes(app, routeCtx);
registerMarketplaceRoutes(app, routeCtx);
registerNotifyGatewayRoutes(app, routeCtx);
registerSyncMobileRoutes(app, routeCtx);
registerAiPlatformRoutes(app, routeCtx);
registerStorefrontRoutes(app, routeCtx);
registerEntitlementAdminRoutes(app, routeCtx);
registerOwnerConsoleRoutes(app, routeCtx);
registerAiProviderRoutes(app, routeCtx);
registerInvoiceOcrRoutes(app, routeCtx);
registerNotifyProviderRoutes(app, routeCtx);
registerDevCenterRoutes(app, routeCtx);
registerAutoPartsRoutes(app, routeCtx);
registerGamingRoutes(app, routeCtx);
registerPricingRoutes(app, routeCtx);
registerHeritageCommerceRoutes(app, routeCtx);
registerHeritageClinicRoutes(app, routeCtx);
registerHeritageDeliveryRoutes(app, routeCtx);
registerHeritageBookstoreRoutes(app, routeCtx);
registerHeritageSchoolRoutes(app, routeCtx);
registerBillingRoutes(app, routeCtx);
registerVerticalsRoutes(app, routeCtx);
registerBizflowErpRoutes(app, routeCtx);
registerAccountantsRoutes(app, routeCtx);
registerClinicsExtraRoutes(app, routeCtx);
registerOpsRoutes(app, routeCtx);
registerCoreKernelRoutes(app, routeCtx);

async function startServer() {
  if (!IS_PROD) {
    // Lazy import: vite is a devDependency; production must boot without it.
    const { createServer: createViteServer } = await import('vite');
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

await initStoreBackend();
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
    startEtlScheduler({ readStore });
  });
}

startServer();
