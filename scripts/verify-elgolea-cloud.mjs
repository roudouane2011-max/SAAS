#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Phase 2 Functional Verification Suite
 * Verifies Central Control Plane, Multi-App Marketplace, Automated Trial Provisioning,
 * App Entitlement Enforcement (403), No-Code AI Builder Track 1, Global-Ready Org Profile,
 * PostgreSQL 16 + Drizzle ORM Schema & RLS Sync, and Acer Server Guardrails.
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
  console.log(`\n☁️ Running EL GOLEA CLOUD (Phase 2) Functional Verification against ${BASE_URL}\n`);

  // Reset baseline
  await req('/api/reset', { method: 'POST' });

  // 1. Central Control Plane Overview & Legacy School Server Isolation
  console.log('1. EL GOLEA CLOUD Central Control Plane & Governance');
  const hqLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'founder@nokhba.vip', password: 'vip2026' },
  });
  const hqToken = hqLogin.data.token;
  const overview = await req('/api/platform/overview', { token: hqToken, orgId: 'tnt-founder' });
  assert(overview.status === 200 && overview.data.platformOverview?.platformName === 'EL GOLEA CLOUD', 'GET /api/platform/overview reports EL GOLEA CLOUD platform');
  assert(overview.data.platformOverview?.legacySchoolServerIsolated === true, 'Legacy EL NAJAH SCHOOL server isolation is enforced & verified');
  assert(
    overview.data.platformOverview?.acerHostingGuardrails?.localOllamaAllowedNow === false &&
      overview.data.platformOverview?.acerHostingGuardrails?.ramTotalGb === 8,
    'Acer 8GB RAM guardrails disable local Ollama by default to prevent OOM'
  );

  // 2. PostgreSQL 16 + Drizzle ORM + RLS Status & Sync Endpoint
  console.log('\n2. PostgreSQL 16 + Drizzle ORM + RLS Data Layer');
  const dbStatus = await req('/api/platform/db-status', { token: hqToken, orgId: 'tnt-founder' });
  assert(
    dbStatus.status === 200 && dbStatus.data.database?.schemaTables >= 12 && dbStatus.data.database?.rlsReady === true,
    `GET /api/platform/db-status confirms ${dbStatus.data.database?.schemaTables} Drizzle tables & RLS readiness`
  );
  const dbSync = await req('/api/platform/db-sync', { method: 'POST', token: hqToken, orgId: 'tnt-founder' });
  assert(
    dbSync.status === 200 && dbSync.data.sync?.rlsPolicyCount >= 9,
    `POST /api/platform/db-sync validates schema & ${dbSync.data.sync?.rlsPolicyCount} PostgreSQL RLS policies and logs audit event`
  );

  // 3. Multi-App Catalog & Tenant-Isolated Marketplace View
  console.log('\n3. Multi-App Marketplace Catalog & Per-Org Entitlements');
  const cpaLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'cpa@nokhba.vip', password: 'vip2026' },
  });
  const cpaToken = cpaLogin.data.token;
  const cpaApps = await req('/api/marketplace/apps', { token: cpaToken, orgId: 'tnt-almizan-cpa' });
  assert(cpaApps.status === 200 && cpaApps.data.apps?.length === 16, 'Marketplace exposes 16 applications (5 platform + 11 same-named catalog programs, Wave 14B)');
  const bizflowItem = cpaApps.data.apps.find((a) => a.id === 'app-bizflow');
  const schoolItem = cpaApps.data.apps.find((a) => a.id === 'app-school-saas');
  assert(bizflowItem?.isEnabled === true && bizflowItem?.isFlagship === true, 'BizFlow is enabled & marked as Flagship Commercial Product');
  assert(schoolItem?.isEnabled === false, 'School SaaS is NOT provisioned yet for CPA office (tenant-scoped entitlement)');

  // 4. Server-Side App Entitlement Enforcement (403 when app not provisioned)
  console.log('\n4. Server-Side App Entitlement Guard (403)');
  const unprovisionedStudent = await req('/api/schools/students', {
    method: 'POST',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
    body: { name: 'طالب بدون ترخيص مدرسة', classNameAr: 'قسم 1' },
  });
  assert(
    unprovisionedStudent.status === 403 && unprovisionedStudent.data.appNotProvisioned === true,
    'CPA org attempting POST /api/schools/students without School SaaS entitlement receives 403 App Not Provisioned'
  );

  // 5. 1-Click Automated Trial Provisioning & Dedicated Org Provisioning
  console.log('\n5. 1-Click Automated Trial Provisioning');
  const provSameOrg = await req('/api/marketplace/provision', {
    method: 'POST',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
    body: { appId: 'app-school-saas', createDedicatedOrg: false },
  });
  assert(
    provSameOrg.status === 201 && provSameOrg.data.subscription?.status === 'trial',
    'POST /api/marketplace/provision activates isolated 14-day trial of School SaaS inside CPA org'
  );

  // Duplicate provision rejected with 409
  const dupProv = await req('/api/marketplace/provision', {
    method: 'POST',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
    body: { appId: 'app-school-saas', createDedicatedOrg: false },
  });
  assert(dupProv.status === 409, 'Provisioning an already active app returns 409 Conflict');

  // Provisioning a brand-new dedicated isolated workspace for POS SaaS
  const provDedicated = await req('/api/marketplace/provision', {
    method: 'POST',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
    body: { appId: 'app-pos-saas', createDedicatedOrg: true, orgNameAr: 'مؤسسة الأصيل 2 — مساحة POS معزولة' },
  });
  assert(
    provDedicated.status === 201 &&
      provDedicated.data.provisionedForNewOrg === true &&
      Boolean(provDedicated.data.tenant?.id) &&
      provDedicated.data.tenant.id !== 'tnt-almizan-cpa',
    '1-Click Dedicated Org Provisioning creates brand-new isolated workspace for POS SaaS'
  );

  // 6. No-Code Customization Engine (AI Builder — Track 1) & Cross-Tenant RBAC Guard
  console.log('\n6. No-Code Customization Engine (AI Builder Track 1) & Isolation');
  const noCodeSave = await req('/api/marketplace/apps/app-bizflow/config', {
    method: 'PUT',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
    body: {
      enabledModules: ['crm', 'accounting', 'depreciation', 'branches_rbac'],
      customFields: [
        { key: 'nif_secondary', labelAr: 'رقم جبائي ثانوي للفروع', labelFr: 'NIF Secondaire', labelEn: 'Secondary Branch NIF', type: 'text', required: false },
        { key: 'payroll_employees', labelAr: 'عدد الموظفين المصرح', labelFr: 'Nombre Salariés', labelEn: 'Authorized Headcount', type: 'number', required: true },
      ],
      isolationTier: 'dedicated_db',
    },
  });
  assert(
    noCodeSave.status === 200 &&
      noCodeSave.data.subscription.enabledModules.length === 4 &&
      noCodeSave.data.subscription.customFields.length === 2 &&
      noCodeSave.data.subscription.isolationTier === 'dedicated_db',
    'PUT /api/marketplace/apps/:appId/config saves No-Code modules, custom fields & isolationTier'
  );

  // Viewer RBAC user (consultant in retail) cannot customize No-Code config (403)
  const consultantLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'consultant@bizflow.dz', password: 'vip2026' },
  });
  const viewerNoCode = await req('/api/marketplace/apps/app-bizflow/config', {
    method: 'PUT',
    token: consultantLogin.data.token,
    orgId: 'tnt-alaseel-retail',
    body: { enabledModules: ['crm'] },
  });
  assert(viewerNoCode.status === 403, 'Viewer role receives 403 Forbidden when attempting No-Code app customization');

  // Deactivate optional app & verify entitlement enforcement returns 403 again
  const deact = await req('/api/marketplace/subscriptions/app-school-saas', {
    method: 'DELETE',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
  });
  assert(deact.status === 200, 'DELETE /api/marketplace/subscriptions/:appId cleanly deactivates optional app');

  const blockedAgain = await req('/api/schools/students', {
    method: 'POST',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
    body: { name: 'طالب بعد الإيقاف', classNameAr: 'قسم 1' },
  });
  assert(blockedAgain.status === 403, 'After deactivating School SaaS, vertical write endpoint returns 403 again');

  // 7. Global-Ready Org Profile (Country / Timezone / Tax Label / Isolation Tier)
  console.log('\n7. Algeria First, Global-Ready Organization Profile Settings');
  const globalProfile = await req('/api/org/profile', {
    method: 'PUT',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
    body: {
      countryCode: 'DZ',
      timezone: 'Africa/Algiers',
      taxLabel: 'TVA',
      isolationTier: 'dedicated_db',
    },
  });
  assert(
    globalProfile.status === 200 &&
      globalProfile.data.organization.countryCode === 'DZ' &&
      globalProfile.data.organization.timezone === 'Africa/Algiers' &&
      globalProfile.data.organization.taxLabel === 'TVA' &&
      globalProfile.data.organization.isolationTier === 'dedicated_db',
    'PUT /api/org/profile persists countryCode, timezone, taxLabel & isolationTier'
  );

  // 8. Non-Destructive Additive Migration Verification
  console.log('\n8. Non-Destructive Persistence & Clean Reset');
  const resetEnd = await req('/api/reset', { method: 'POST' });
  assert(resetEnd.status === 200 && resetEnd.data.appsCatalog.length === 16, 'POST /api/reset cleanly restores full EL GOLEA CLOUD seed (incl. 11 program apps)');

  console.log(`\n📊 EL GOLEA CLOUD Phase 2 QA Summary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
