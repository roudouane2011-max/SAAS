#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Phase 4 Functional Verification Suite
 * AI Builder Track 1 Advanced (التخصيص الذكي):
 * - 19 Drizzle/PG16 Tables & 16 PostgreSQL RLS Policies
 * - No-Code AI Blueprint Assistant (AR / FR / EN + Track 2 Sandbox Governance)
 * - Custom Reports Builder & Live Tenant-Isolated Execution (8 Datasets, CSV/A4 Ready)
 * - Automated No-Code Workflows & Execution Engine (Live Tasks & VIP Concierge Tickets)
 * - 14 Extended Vertical Smart Template Bundles (Auto Parts, Pharmacy, Furniture & Decor + 11 Existing)
 * - Strict Multi-Tenant Isolation, App Entitlement 403 & RBAC Enforcement
 */

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${message}`);
  } else {
    failed += 1;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

async function req(path, { method = 'GET', token, orgId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (orgId) headers['X-Organization-Id'] = orgId;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function run() {
  console.log(`\n🧠 Running Phase 4 — AI Builder Track 1 Advanced Verification against ${BASE_URL}\n`);

  // Reset clean baseline
  await req('/api/reset', { method: 'POST' });

  // Auth logins
  const hqLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'founder@nokhba.vip', password: 'vip2026' },
  });
  const hqToken = hqLogin.data.token;

  const retailLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'retail@nokhba.vip', password: 'vip2026' },
  });
  const retailToken = retailLogin.data.token;
  const retailOrgId = 'tnt-alaseel-retail';

  const cpaLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'cpa@nokhba.vip', password: 'vip2026' },
  });
  const cpaToken = cpaLogin.data.token;
  const cpaOrgId = 'tnt-almizan-cpa';

  // 1. Health, 19 Drizzle/PG16 Tables & 16 RLS Policies + Hydration
  console.log('1. Platform Health, 19 Drizzle/PG16 Tables & Phase 4 State Hydration');
  const health = await req('/api/health');
  assert(health.status === 200 && health.data.ok === true && /Phase [456]/.test(health.data.phase || ''), 'GET /api/health reports Phase 4+ platform readiness');

  const dbStatus = await req('/api/platform/db-status', { token: hqToken, orgId: 'tnt-founder' });
  assert(
    dbStatus.status === 200 && dbStatus.data.database?.schemaTables >= 19 && dbStatus.data.database?.rlsReady === true,
    `GET /api/platform/db-status confirms ${dbStatus.data.database?.schemaTables} Drizzle/PG16 tables & RLS readiness`
  );

  const dbSync = await req('/api/platform/db-sync', { method: 'POST', token: hqToken, orgId: 'tnt-founder' });
  assert(
    dbSync.status === 200 && dbSync.data.sync?.rlsPolicyCount >= 16,
    `POST /api/platform/db-sync validates schema & ${dbSync.data.sync?.rlsPolicyCount} PostgreSQL RLS policies`
  );

  const retailInit = await req('/api/state', { token: retailToken, orgId: retailOrgId });
  assert(
    retailInit.status === 200 &&
      Array.isArray(retailInit.data.bizflowCustomReports) &&
      retailInit.data.bizflowCustomReports.length >= 2 &&
      Array.isArray(retailInit.data.bizflowWorkflows) &&
      retailInit.data.bizflowWorkflows.length >= 2,
    'GET /api/state hydrates seeded bizflowCustomReports & bizflowWorkflows for retail tenant'
  );

  const cpaInit = await req('/api/state', { token: cpaToken, orgId: cpaOrgId });
  assert(
    cpaInit.status === 200 &&
      (cpaInit.data.bizflowCustomReports || []).length === 0 &&
      (cpaInit.data.bizflowWorkflows || []).length === 0,
    'Strict tenant isolation: CPA org does NOT see retail custom reports or workflows'
  );

  // 2. App Entitlement Guard (403 when app-ai-builder not provisioned -> 1-click provision)
  console.log('\n2. App Entitlement Guard (403 app-ai-builder) & Trial Provisioning');
  const unprovReports = await req('/api/ai-builder/reports', { token: cpaToken, orgId: cpaOrgId });
  assert(
    unprovReports.status === 403 && unprovReports.data.appNotProvisioned === true,
    'Unprovisioned org (CPA) calling /api/ai-builder/reports receives 403 appNotProvisioned'
  );

  const provAi = await req('/api/marketplace/provision', {
    method: 'POST',
    token: cpaToken,
    orgId: cpaOrgId,
    body: { appId: 'app-ai-builder', createDedicatedOrg: false },
  });
  assert(
    provAi.status === 201 && provAi.data.subscription?.appId === 'app-ai-builder' && provAi.data.subscription?.status === 'trial',
    'CPA org activates 14-day isolated AI Builder trial via Marketplace'
  );

  const cpaReportsAfter = await req('/api/ai-builder/reports', { token: cpaToken, orgId: cpaOrgId });
  assert(
    cpaReportsAfter.status === 200 && Array.isArray(cpaReportsAfter.data.reports) && cpaReportsAfter.data.reports.length === 0,
    'After activation, CPA accesses /api/ai-builder/reports cleanly with 0 isolated reports'
  );

  // 3. AI No-Code Blueprint Assistant (AR / FR / EN + Track 2 Governance)
  console.log('\n3. AI No-Code Blueprint Assistant (Trilingual AR / FR / EN & Governance)');
  const bpAr = await req('/api/ai-builder/generate-blueprint', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { prompt: 'أريد محل قطع غيار سيارات وميكانيك مع رقم القطعة OEM ونظام تقسيط وتنبيه نقص المخزون' },
  });
  assert(
    bpAr.status === 201 &&
      bpAr.data.blueprint?.recommendedVertical === 'auto_parts' &&
      bpAr.data.blueprint?.detectedLanguage === 'ar',
    'Arabic prompt generates governed No-Code blueprint for auto_parts with detectedLanguage=ar'
  );
  assert(
    bpAr.data.blueprint?.recommendedCustomFields?.some((f) => f.key === 'oem_ref') &&
      bpAr.data.blueprint?.recommendedCustomFields?.some((f) => f.key === 'max_install_months'),
    'Arabic blueprint detects OEM part field + installment module custom field'
  );
  assert(
    typeof bpAr.data.blueprint?.governanceNoteAr === 'string' &&
      bpAr.data.blueprint?.governanceNoteAr.includes('RLS'),
    'Blueprint explicitly embeds Track 2 RLS & non-direct-production-mutation governance note'
  );

  const bpFr = await req('/api/ai-builder/generate-blueprint', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { prompt: 'Je veux créer une pharmacie avec suivi date DLC et alerte stock critique' },
  });
  assert(
    bpFr.status === 201 &&
      bpFr.data.blueprint?.recommendedVertical === 'pharmacy' &&
      bpFr.data.blueprint?.detectedLanguage === 'fr',
    'French prompt generates No-Code blueprint for pharmacy with detectedLanguage=fr'
  );

  const bpEn = await req('/api/ai-builder/generate-blueprint', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { prompt: 'Launch a luxury furniture and decor showroom with delivery tracking' },
  });
  assert(
    bpEn.status === 201 &&
      bpEn.data.blueprint?.recommendedVertical === 'furniture_decor' &&
      bpEn.data.blueprint?.detectedLanguage === 'en',
    'English prompt generates No-Code blueprint for furniture_decor with detectedLanguage=en'
  );

  const bpEmpty = await req('/api/ai-builder/generate-blueprint', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { prompt: '   ' },
  });
  assert(bpEmpty.status === 400, 'Empty blueprint prompt rejected with 400 Bad Request');

  // 4. Extended 14 Verticals & 1-Click Smart Template Bundle Apply
  console.log('\n4. Extended 14 Commerce Verticals & 1-Click Smart Template Bundles');
  const applyAuto = await req('/api/ai-builder/apply-template', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      verticalId: 'auto_parts',
      customFields: bpAr.data.blueprint.recommendedCustomFields,
      recommendedModules: bpAr.data.blueprint.recommendedModules,
      recommendedReport: bpAr.data.blueprint.recommendedReport,
      recommendedWorkflow: bpAr.data.blueprint.recommendedWorkflow,
      seedStarterProducts: true,
      createStarterReport: true,
      createStarterWorkflow: true,
    },
  });
  assert(
    applyAuto.status === 200 &&
      applyAuto.data.applied?.verticalId === 'auto_parts' &&
      applyAuto.data.state?.auth?.tenant?.shopVertical === 'auto_parts',
    'POST /api/ai-builder/apply-template switches retail tenant to auto_parts vertical'
  );
  assert(
    applyAuto.data.applied?.starterProductsAdded >= 4 && applyAuto.data.applied?.customFieldsAdded >= 3,
    `Auto parts bundle seeded ${applyAuto.data.applied?.starterProductsAdded} SKUs & added ${applyAuto.data.applied?.customFieldsAdded} custom fields`
  );
  assert(
    Boolean(applyAuto.data.applied?.reportCreatedId) && Boolean(applyAuto.data.applied?.workflowCreatedId),
    'Auto parts 1-click bundle also generated starter custom report & automated workflow'
  );

  const switchPharm = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { shopVertical: 'pharmacy', seedStarterCatalog: true },
  });
  const pharmItem = (switchPharm.data.state?.retailProducts || []).find((p) => p.verticalType === 'pharmacy');
  assert(
    switchPharm.status === 200 && Boolean(pharmItem) && Boolean(pharmItem.batchExpiry),
    'Pharmacy vertical seeds pharmaceutical SKUs with DLC batchExpiry tracking'
  );

  const switchFurn = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { shopVertical: 'furniture_decor', seedStarterCatalog: true },
  });
  assert(
    switchFurn.status === 200 &&
      (switchFurn.data.state?.retailProducts || []).filter((p) => p.verticalType === 'furniture_decor').length >= 4,
    'Furniture & Decor vertical seeds 4 luxury furniture SKUs with dimensions'
  );

  const badTemplate = await req('/api/ai-builder/apply-template', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { verticalId: 'invalid_space_shop' },
  });
  assert(badTemplate.status === 400, 'Invalid verticalId on apply-template rejected with 400');

  // 5. Custom Reports Builder & Live Tenant-Isolated Execution
  console.log('\n5. Custom Reports Builder & Live Execution (Tenant-Isolated)');
  const listReports = await req('/api/ai-builder/reports', { token: retailToken, orgId: retailOrgId });
  assert(
    listReports.status === 200 &&
      listReports.data.reports?.length >= 3 &&
      listReports.data.schema?.datasets?.length === 8,
    `GET /api/ai-builder/reports returns ${listReports.data.reports?.length} custom reports across 8 supported datasets`
  );

  const previewSales = await req('/api/ai-builder/reports/preview', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { titleAr: 'معاينة مبيعات حية', dataset: 'sales', groupBy: 'paymentMethod', metric: 'sum_total' },
  });
  assert(
    previewSales.status === 200 &&
      previewSales.data.result?.organization?.id === retailOrgId &&
      previewSales.data.result?.summary?.recordCount >= 1 &&
      previewSales.data.result?.rows?.length >= 1,
    `POST /api/ai-builder/reports/preview runs live (${previewSales.data.result?.summary?.recordCount} records, $${previewSales.data.result?.summary?.primaryValue})`
  );

  const createRep = await req('/api/ai-builder/reports', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      titleAr: 'تقرير تقييم المخزون حسب القطاع',
      titleEn: 'Inventory Valuation by Vertical',
      dataset: 'inventory',
      groupBy: 'vertical',
      metric: 'sum_value',
      dateRange: 'all',
    },
  });
  const newRepId = createRep.data.report?.id;
  assert(
    createRep.status === 201 && Boolean(newRepId) && String(createRep.data.report?.reportCode || '').startsWith('RPT-'),
    `POST /api/ai-builder/reports creates custom report (${createRep.data.report?.reportCode})`
  );

  const runRep = await req(`/api/ai-builder/reports/${newRepId}/run`, {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {},
  });
  assert(
    runRep.status === 200 &&
      runRep.data.result?.summary?.recordCount >= 5 &&
      runRep.data.result?.summary?.primaryValue > 0,
    `POST /api/ai-builder/reports/:id/run computes live inventory valuation ($${runRep.data.result?.summary?.primaryValue})`
  );

  const patchRep = await req(`/api/ai-builder/reports/${newRepId}`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { groupBy: 'category', metric: 'count' },
  });
  assert(patchRep.status === 200 && patchRep.data.report?.groupBy === 'category' && patchRep.data.report?.metric === 'count', 'PATCH /api/ai-builder/reports/:id updates groupBy & metric');

  // Cross-tenant isolation: CPA trying to run or delete retail's report -> 403
  const crossRunRep = await req(`/api/ai-builder/reports/${newRepId}/run`, {
    method: 'POST',
    token: cpaToken,
    orgId: cpaOrgId,
    body: {},
  });
  assert(crossRunRep.status === 403, 'Cross-tenant isolation: CPA cannot run retail custom report (403)');

  const delRep = await req(`/api/ai-builder/reports/${newRepId}`, {
    method: 'DELETE',
    token: retailToken,
    orgId: retailOrgId,
  });
  assert(delRep.status === 200 && delRep.data.deletedId === newRepId, 'DELETE /api/ai-builder/reports/:id removes custom report');

  // 6. Automated No-Code Workflows & Live Execution Engine
  console.log('\n6. Automated No-Code Workflows & Live Execution Engine');
  const listWf = await req('/api/ai-builder/workflows', { token: retailToken, orgId: retailOrgId });
  assert(
    listWf.status === 200 &&
      listWf.data.workflows?.length >= 3 &&
      listWf.data.schema?.triggerEvents?.length === 6 &&
      listWf.data.schema?.actionTypes?.length === 4,
    `GET /api/ai-builder/workflows returns ${listWf.data.workflows?.length} workflows (6 triggers, 4 actions)`
  );

  // Ensure a low-stock SKU (stock=2 <= 5) exists in retail org for live workflow verification
  await req('/api/retail/products', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      nameAr: 'فلتر زيت أصلي — مخزون منخفض',
      nameEn: 'Low-Stock OEM Oil Filter',
      sku: 'LOW-AUT-01',
      sellPriceUsd: 12,
      costPriceUsd: 6,
      stock: 2,
      minStockAlert: 5,
      unit: 'قطعة',
    },
  });

  const createLowStockWf = await req('/api/ai-builder/workflows', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      nameAr: 'تنبيه فوري لنقص المخزون وإنشاء مهمة عمليات',
      nameEn: 'Low Stock Ops Task Rule',
      triggerEvent: 'low_stock_detected',
      actionType: 'create_operations_task',
      thresholdValue: 5,
    },
  });
  const wfId1 = createLowStockWf.data.workflow?.id;
  assert(createLowStockWf.status === 201 && Boolean(wfId1), `POST /api/ai-builder/workflows creates rule (${createLowStockWf.data.workflow?.workflowCode})`);

  const runWf1 = await req(`/api/ai-builder/workflows/${wfId1}/run`, {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {},
  });
  assert(
    runWf1.status === 200 &&
      runWf1.data.execution?.matchedCount >= 1 &&
      runWf1.data.createdEntity?.type === 'operation_task' &&
      (runWf1.data.state?.tasks || []).some((t) => t.id === runWf1.data.createdEntity.id),
    `Live workflow run detected ${runWf1.data.execution?.matchedCount} low-stock SKUs and created real tenant-scoped operations task`
  );

  const createInstWf = await req('/api/ai-builder/workflows', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      nameAr: 'متابعة تحصيل الأقساط عبر كونسيرج VIP',
      nameEn: 'Installment VIP Concierge Follow-Up',
      triggerEvent: 'installment_overdue',
      actionType: 'create_concierge_task',
      thresholdValue: 50,
    },
  });
  const wfId2 = createInstWf.data.workflow?.id;
  const runWf2 = await req(`/api/ai-builder/workflows/${wfId2}/run`, {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {},
  });
  assert(
    runWf2.status === 200 &&
      runWf2.data.execution?.matchedCount >= 1 &&
      runWf2.data.createdEntity?.type === 'concierge_ticket' &&
      (runWf2.data.state?.conciergeTickets || []).some((c) => c.id === runWf2.data.createdEntity.id),
    `Live installment workflow matched ${runWf2.data.execution?.matchedCount} plans & opened real VIP concierge ticket`
  );

  // Pause workflow then attempt run -> 400
  await req(`/api/ai-builder/workflows/${wfId2}`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { enabled: false },
  });
  const runPausedWf = await req(`/api/ai-builder/workflows/${wfId2}/run`, {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {},
  });
  assert(runPausedWf.status === 400, 'Running a paused workflow rule is rejected cleanly (400)');

  // Cross-tenant isolation: CPA trying to run retail workflow -> 403
  const crossRunWf = await req(`/api/ai-builder/workflows/${wfId1}/run`, {
    method: 'POST',
    token: cpaToken,
    orgId: cpaOrgId,
    body: {},
  });
  assert(crossRunWf.status === 403, 'Cross-tenant isolation: CPA cannot execute retail workflow (403)');

  // 7. RBAC Strict Enforcement (Viewer Role) & Audit Trail & Acer Guardrails
  console.log('\n7. RBAC Enforcement, Audit Trail & Acer Server Guardrails');
  const viewerLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'consultant@bizflow.dz', password: 'vip2026' },
  });
  const viewerToken = viewerLogin.data.token;
  assert(
    viewerLogin.status === 200 &&
      Boolean(viewerToken) &&
      (viewerLogin.data.userOrganizations || []).some((o) => o.id === retailOrgId && o.role === 'viewer'),
    'Multi-org consultant authenticated with viewer role in retail org'
  );

  const viewerCanRead = await req('/api/ai-builder/reports', { token: viewerToken, orgId: retailOrgId });
  assert(viewerCanRead.status === 200, 'Viewer role CAN read & run custom reports (reports.export)');

  const viewerCreateRep = await req('/api/ai-builder/reports', {
    method: 'POST',
    token: viewerToken,
    orgId: retailOrgId,
    body: { titleAr: 'تقرير ممنوع للمشاهد', dataset: 'sales', groupBy: 'none', metric: 'sum_total' },
  });
  assert(viewerCreateRep.status === 403, 'Viewer role is BLOCKED from creating custom reports (403 Forbidden)');

  const viewerCreateWf = await req('/api/ai-builder/workflows', {
    method: 'POST',
    token: viewerToken,
    orgId: retailOrgId,
    body: { nameAr: 'سير ممنوع', triggerEvent: 'weekly_digest', actionType: 'log_audit_alert' },
  });
  assert(viewerCreateWf.status === 403, 'Viewer role is BLOCKED from creating automated workflows (403 Forbidden)');

  const auditLogs = await req('/api/org/audit-logs', { token: retailToken, orgId: retailOrgId });
  const actions = new Set((auditLogs.data.logs || []).map((a) => a.action));
  assert(
    actions.has('ai_builder.blueprint_generated') &&
      actions.has('ai_builder.template_applied') &&
      actions.has('ai_builder.report_created') &&
      actions.has('ai_builder.workflow_executed'),
    'Audit log records all AI Builder governance & execution events'
  );

  const overview = await req('/api/platform/overview', { token: hqToken, orgId: 'tnt-founder' });
  assert(
    overview.data.platformOverview?.legacySchoolServerIsolated === true &&
      overview.data.platformOverview?.acerHostingGuardrails?.localOllamaAllowedNow === false,
    'Legacy school server isolation & Acer 8GB RAM guardrails remain strictly enforced'
  );

  // Clean up test workflow
  await req(`/api/ai-builder/workflows/${wfId1}`, { method: 'DELETE', token: retailToken, orgId: retailOrgId });
  await req(`/api/ai-builder/workflows/${wfId2}`, { method: 'DELETE', token: retailToken, orgId: retailOrgId });

  console.log(`\n========================================`);
  console.log(`Phase 4 Verification Summary: ${passed} passed, ${failed} failed`);
  console.log(`========================================\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
