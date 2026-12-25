#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Phase 5 Functional Verification Suite
 * Operations, Notifications Hub, Official SaaS Invoicing, Acer Diagnostics & Backups,
 * and AI Builder Track 2 Sandbox Human Approval Queue.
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
  console.log(`\n🚀 Running Phase 5 — Launch Operations, Notifications, Invoicing, Acer Diagnostics & Track 2 Sandbox Verification against ${BASE_URL}\n`);

  await req('/api/reset', { method: 'POST' });

  const hqLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const hqToken = hqLogin.data.token;

  const retailLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const retailToken = retailLogin.data.token;
  const retailOrgId = 'tnt-alaseel-retail';

  const cpaLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'cpa@nokhba.vip', password: 'vip2026' } });
  const cpaToken = cpaLogin.data.token;
  const cpaOrgId = 'tnt-almizan-cpa';

  const schoolLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });
  const schoolToken = schoolLogin.data.token;
  const schoolOrgId = 'tnt-alnour-school';

  const viewerLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } });
  const viewerToken = viewerLogin.data.token;

  // 1. Schema v10, 34 Drizzle/PG16 Tables, 31 RLS Policies & State Hydration
  console.log('1. Schema v10, 34 Drizzle/PG16 Tables, 31 RLS Policies & Hydration');
  const dbStatus = await req('/api/platform/db-status', { token: hqToken, orgId: 'tnt-founder' });
  assert(
    dbStatus.status === 200 && dbStatus.data.database?.schemaTables === 34 && dbStatus.data.database?.rlsReady === true,
    'GET /api/platform/db-status confirms 34 Drizzle/PG16 tables & RLS readiness'
  );

  const dbSync = await req('/api/platform/db-sync', { method: 'POST', token: hqToken, orgId: 'tnt-founder' });
  assert(
    dbSync.status === 200 && dbSync.data.sync?.rlsPolicyCount === 31,
    'POST /api/platform/db-sync validates 34 tables & 31 PostgreSQL RLS policies'
  );

  const retailState = await req('/api/state', { token: retailToken, orgId: retailOrgId });
  assert(
    retailState.status === 200 &&
      Array.isArray(retailState.data.bizflowNotifications) &&
      retailState.data.bizflowNotifications.length >= 1 &&
      Array.isArray(retailState.data.aiSandboxProposals) &&
      retailState.data.aiSandboxProposals.length >= 1,
    'GET /api/state hydrates tenant-scoped bizflowNotifications & aiSandboxProposals'
  );

  // 2. VIP Notifications & Operational Alerts Hub
  console.log('\n2. VIP Notifications & Operational Alerts Hub');
  const notifList = await req('/api/notifications', { token: retailToken, orgId: retailOrgId });
  assert(
    notifList.status === 200 && notifList.data.notifications?.length >= 1 && notifList.data.unreadCount >= 1,
    `GET /api/notifications syncs operational alerts (${notifList.data.unreadCount} unread)`
  );

  const createNotif = await req('/api/notifications', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      titleAr: 'تأكيد جاهزية الإطلاق التجاري لمجموعة الأصيل',
      titleEn: 'Al Aseel Commercial Launch Ready',
      messageAr: 'تم التحقق من الفواتير والذمة المالية وخادم Acer',
      severity: 'success',
      category: 'ops',
      targetTab: 'marketplace',
    },
  });
  const createdNotifId = createNotif.data.notification?.id;
  assert(createNotif.status === 201 && Boolean(createdNotifId), 'POST /api/notifications creates tenant-scoped operational alert');

  const crossReadNotif = await req(`/api/notifications/${createdNotifId}/read`, {
    method: 'POST',
    token: cpaToken,
    orgId: cpaOrgId,
    body: {},
  });
  assert(crossReadNotif.status === 403, 'Cross-tenant isolation: CPA cannot mark retail notification read (403)');

  const markOne = await req(`/api/notifications/${createdNotifId}/read`, {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {},
  });
  assert(markOne.status === 200 && markOne.data.notification?.read === true, 'POST /api/notifications/:id/read marks alert read');

  const markAll = await req('/api/notifications/mark-all-read', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {},
  });
  const afterAll = await req('/api/notifications', { token: retailToken, orgId: retailOrgId });
  assert(markAll.status === 200 && afterAll.data.unreadCount === 0, 'POST /api/notifications/mark-all-read clears all unread alerts cleanly');

  const viewerNotif = await req('/api/notifications', {
    method: 'POST',
    token: viewerToken,
    orgId: retailOrgId,
    body: { titleAr: 'ممنوع', messageAr: 'ممنوع' },
  });
  assert(viewerNotif.status === 403, 'Viewer role blocked from dispatching notifications (403)');

  // 3. Official Printable A4 SaaS Subscription Invoicing (Algerian NIF/RC/TVA)
  console.log('\n3. Official A4 SaaS Subscription Invoicing (NIF / RC / TVA 19%)');
  const curInv = await req('/api/billing/invoice/current', { token: retailToken, orgId: retailOrgId });
  assert(
    curInv.status === 200 &&
      Boolean(curInv.data.invoice?.invoiceNumber) &&
      curInv.data.invoice?.seller?.nif &&
      curInv.data.invoice?.taxLabel === 'TVA' &&
      curInv.data.invoice?.tvaRate === 19,
    `GET /api/billing/invoice/current generates official A4 invoice (${curInv.data.invoice?.invoiceNumber}, ${curInv.data.invoice?.taxLabel} ${curInv.data.invoice?.tvaRate}%)`
  );
  assert(
    Math.abs(curInv.data.invoice.subtotalHt + curInv.data.invoice.tvaAmount - curInv.data.invoice.totalTtc) < 0.05,
    `A4 invoice tax math verified: HT ${curInv.data.invoice.subtotalHt} + TVA ${curInv.data.invoice.tvaAmount} = TTC ${curInv.data.invoice.totalTtc}`
  );

  const crossInv = await req('/api/billing/invoice/pay-3', { token: cpaToken, orgId: cpaOrgId });
  assert(crossInv.status === 403, 'Cross-tenant isolation: CPA cannot fetch retail payment invoice pay-3 (403)');

  // 4. Acer Diagnostics, Pilot Onboarding Checklist & SHA-256 Isolated Backup Snapshots
  console.log('\n4. Acer Server Live Diagnostics, Pilot Readiness & Isolated SHA-256 Backup');
  const acerDiag = await req('/api/platform/acer-diagnostics', { token: retailToken, orgId: retailOrgId });
  assert(
    acerDiag.status === 200 &&
      acerDiag.data.diagnostics?.hostProfile?.ramHeadroomSafe === true &&
      acerDiag.data.diagnostics?.hostProfile?.legacySchoolServerIsolated === true &&
      acerDiag.data.diagnostics?.hostProfile?.localOllamaAllowedNow === false,
    `GET /api/platform/acer-diagnostics confirms RSS=${acerDiag.data.diagnostics?.hostProfile?.rssMb}MB safe, school server isolated, Ollama disabled`
  );
  assert(
    acerDiag.data.diagnostics?.database?.schemaTables === 34 &&
      acerDiag.data.diagnostics?.database?.rlsPolicyCount === 31,
    'Acer diagnostics reports 34 Drizzle/PG16 tables & 31 RLS policies'
  );

  const checklist = await req('/api/onboarding/checklist', { token: retailToken, orgId: retailOrgId });
  assert(
    checklist.status === 200 &&
      checklist.data.checklist?.total === 6 &&
      typeof checklist.data.checklist?.scorePct === 'number',
    `GET /api/onboarding/checklist returns pilot readiness score (${checklist.data.checklist?.scorePct}%, ${checklist.data.checklist?.completed}/6)`
  );

  const retailSnap = await req('/api/platform/backup-snapshot', { method: 'POST', token: retailToken, orgId: retailOrgId, body: {} });
  assert(
    retailSnap.status === 201 &&
      retailSnap.data.snapshot?.scope === 'tenant_isolated' &&
      /^[a-f0-9]{64}$/.test(retailSnap.data.snapshot?.checksumSha256 || ''),
    `POST /api/platform/backup-snapshot exports isolated tenant archive (${retailSnap.data.snapshot?.sizeKb}KB) with SHA-256 checksum`
  );
  const leakedOrg = (retailSnap.data.snapshot?.payload?.data?.organization || []).find((o) => o.id !== retailOrgId);
  const leakedProd = (retailSnap.data.snapshot?.payload?.data?.retailProducts || []).find((p) => p.tenantId !== retailOrgId);
  assert(!leakedOrg && !leakedProd, 'Isolated tenant backup snapshot contains ZERO leaked records from other tenants');

  const hqSnap = await req('/api/platform/backup-snapshot', { method: 'POST', token: hqToken, orgId: 'tnt-founder', body: {} });
  assert(
    hqSnap.status === 201 && hqSnap.data.snapshot?.scope === 'platform_full_hq',
    'HQ founder exports full platform backup archive (scope=platform_full_hq)'
  );

  const viewerSnap = await req('/api/platform/backup-snapshot', { method: 'POST', token: viewerToken, orgId: retailOrgId, body: {} });
  assert(viewerSnap.status === 403, 'Viewer role blocked from creating backup snapshots (403)');

  // 5. AI Builder Track 2 — Sandboxed Change Proposal & Human Approval Queue
  console.log('\n5. AI Builder Track 2 — Sandboxed Change Proposal & Human Approval Queue');
  const sbxList = await req('/api/ai-builder/sandbox/proposals', { token: retailToken, orgId: retailOrgId });
  assert(
    sbxList.status === 200 &&
      sbxList.data.proposals?.length >= 1 &&
      sbxList.data.proposals.every((p) => p.touchesProductionDbDirectly === false),
    `GET /api/ai-builder/sandbox/proposals lists ${sbxList.data.proposals?.length} governed proposals (touchesProductionDbDirectly=false)`
  );

  const createSbx = await req('/api/ai-builder/sandbox/proposals', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      targetAppId: 'app-pos-saas',
      titleAr: 'ربط طابعة المطبخ اللاسلكية بنقطة البيع',
      titleEn: 'Wireless Kitchen Printer POS Integration',
      promptSummary: 'إضافة طابقة شبكة LAN لطباعة طلبات المطبخ تلقائياً مع عزل RLS واختبار Sandbox كامل',
    },
  });
  const sbxId = createSbx.data.proposal?.id;
  assert(
    createSbx.status === 201 &&
      createSbx.data.proposal?.status === 'pending_review' &&
      createSbx.data.proposal?.touchesProductionDbDirectly === false &&
      createSbx.data.proposal?.safetyChecks?.schemaSafe === true,
    `POST /api/ai-builder/sandbox/proposals creates governed Track 2 proposal (${createSbx.data.proposal?.proposalCode})`
  );

  const reviewSbx = await req(`/api/ai-builder/sandbox/proposals/${sbxId}/review`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { status: 'approved', reviewNote: 'تم التحقق من أمان المخطط والعزل والموافقة للانتقال للاختبار المعزول' },
  });
  assert(
    reviewSbx.status === 200 &&
      reviewSbx.data.proposal?.status === 'approved' &&
      Boolean(reviewSbx.data.proposal?.reviewedBy) &&
      reviewSbx.data.proposal?.touchesProductionDbDirectly === false,
    'PATCH /api/ai-builder/sandbox/proposals/:id/review approves proposal with human reviewer & audit log (production DB untouched)'
  );

  const crossReviewSbx = await req(`/api/ai-builder/sandbox/proposals/${sbxId}/review`, {
    method: 'PATCH',
    token: cpaToken,
    orgId: cpaOrgId,
    body: { status: 'rejected' },
  });
  assert(crossReviewSbx.status === 403, 'Cross-tenant isolation: CPA cannot review retail sandbox proposal (403)');

  const unprovSbx = await req('/api/ai-builder/sandbox/proposals', { token: schoolToken, orgId: schoolOrgId });
  assert(unprovSbx.status === 403 && unprovSbx.data.appNotProvisioned === true, 'Unprovisioned school org calling sandbox proposals receives 403 appNotProvisioned');

  const viewerSbx = await req('/api/ai-builder/sandbox/proposals', {
    method: 'POST',
    token: viewerToken,
    orgId: retailOrgId,
    body: { promptSummary: 'ممنوع للمشاهد' },
  });
  assert(viewerSbx.status === 403, 'Viewer role blocked from submitting Track 2 sandbox proposals (403)');

  // Audit trail verification for Phase 5 events
  const auditLogs = await req('/api/org/audit-logs', { token: retailToken, orgId: retailOrgId });
  const actions = new Set((auditLogs.data.logs || []).map((a) => a.action));
  assert(
    actions.has('ops.backup_snapshot_created') &&
      actions.has('ai_builder.sandbox_proposed') &&
      actions.has('ai_builder.sandbox_reviewed'),
    'Audit log records backup snapshot, sandbox proposal creation & human review events'
  );

  console.log(`\n========================================`);
  console.log(`Phase 5 Verification Summary: ${passed} passed, ${failed} failed`);
  console.log(`========================================\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
