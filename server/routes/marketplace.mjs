// Wave 11 — marketplace routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, filterByTenant, getTenantSettings, saveTenantSettings } from '../core/db.mjs';
import { createSignedToken, extractAuthContext } from '../core/auth.mjs';
import { recordAudit } from '../core/audit.mjs';
import { getDatabaseStatus, syncStoreToPostgres } from '../core/pg-store.mjs';
import { VALID_SHOP_VERTICALS, SHOP_VERTICAL_META, createStarterProductsForVertical } from '../domain/commerce.mjs';
import { VALID_REPORT_DATASETS, VALID_REPORT_GROUPS, VALID_REPORT_METRICS, VALID_WORKFLOW_TRIGGERS, VALID_WORKFLOW_ACTIONS, generateNoCodeBlueprint, getVerticalBundleSpec, executeCustomReport, executeWorkflowRule } from '../services/aiBuilder.mjs';
import { syncTenantOperationalNotifications, pushTenantNotification, buildSaasSubscriptionInvoice, computeOnboardingChecklistScore, buildAcerDiagnostics, buildTenantBackupSnapshot } from '../services/opsLaunch.mjs';
import { ensureLaunchStore, buildLaunchReadiness, pilotSummary, getPilotsForView, createLaunchPilot, updateLaunchPilot, getPilotOpsForView } from '../services/launchCenter.mjs';
import { ensureStorefrontStore, PROGRAM_PLATFORM_MAP } from '../services/storefront.mjs';

export function registerMarketplaceRoutes(app, ctx) {
  const { getClientIp, authorizeRequest, assertSameTenantOrHq, getOrgApps, assertAppProvisioned, buildSyncPlatformOverview, buildHydratedResponse, provisionNewOrganization } = ctx;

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
  if (ensureStorefrontStore(store)) writeStore(store);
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
    const endsMs = Date.parse(entitlement?.endsAt || entitlement?.expiresAt || entitlement?.trialEndsAt || '');
    const withinGrace = !Number.isFinite(endsMs) || Date.now() <= endsMs + 7 * 86400000;
    return {
      ...app,
      isEnabled: Boolean(entitlement) && entitlement.status !== 'expired' && withinGrace,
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
  if (ensureStorefrontStore(store)) writeStore(store);
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;

  const appId = String(req.body.appId || '').trim();
  const appDef = (store.appsCatalog || []).find((a) => a.id === appId || a.slug === appId);
  if (!appDef) return res.status(404).json({ error: 'التطبيق غير موجود في متجر EL GOLEA CLOUD' });
  // Wave 14B: catalog-program entitlements open ONLY via storefront trial /
  // purchase / owner manual issue (one-trial registry + license record).
  // Generic marketplace provisioning must never mint them.
  if (appDef.programId && PROGRAM_PLATFORM_MAP[appDef.programId]) {
    return res.status(409).json({
      error: `استحقاق ${appDef.nameAr} يُفتح من المتجر (تجربة/شراء) أو بإصدار المالك — لا من تفعيل السوق العام (409)`,
      code: 'program_entitlement_via_storefront',
      programId: appDef.programId,
    });
  }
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
  if (ensureStorefrontStore(store)) writeStore(store);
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
  if (sub?.programId && PROGRAM_PLATFORM_MAP[sub.programId]) {
    return res.status(409).json({
      error: `استحقاق ${sub.programName || sub.programId} مرتبط بترخيصه ولا يُلغى من السوق العام (409)`,
      code: 'program_entitlement_via_storefront',
      programId: sub.programId,
    });
  }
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

}
