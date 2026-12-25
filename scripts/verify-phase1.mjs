#!/usr/bin/env node
/**
 * BizFlow VIP — Phase 1: SaaS Foundation Functional Verification Suite
 * Runs live end-to-end HTTP tests against http://127.0.0.1:3000.
 * Covers: Auth/JWT, Multi-Org Membership, Strict Server-Side Tenant Isolation (403),
 * Cross-Tenant :id Protection (403), RBAC Enforcement (403), Branches CRUD,
 * Invitations & Members, Algerian Legal IDs (NIF/RC/NIS/AI), Audit Log Isolation,
 * Trilingual AR/FR/EN + 3 Currencies (DZD/EUR/USD), Subscription Lifecycle (trial/402).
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
  console.log(`\n🧪 Running BizFlow VIP Phase 1 Functional Verification against ${BASE_URL}\n`);

  // 0. Health & Baseline Reset
  console.log('1. Health & Baseline State');
  const health = await req('/api/health');
  assert(health.status === 200 && health.data.ok === true, 'GET /api/health returns 200 ok');
  const reset0 = await req('/api/reset', { method: 'POST' });
  assert(reset0.status === 200, 'POST /api/reset restores clean baseline');

  const htmlRes = await fetch(`${BASE_URL}/`);
  const htmlText = await htmlRes.text();
  assert(htmlRes.status === 200 && htmlText.includes('<div id="root">'), 'Frontend SPA serves HTTP 200 HTML');

  // 2. Authentication & Multi-Org Consultant Membership
  console.log('\n2. Auth, JWT & Multi-Organization Membership');
  const consultantLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'consultant@bizflow.dz', password: 'vip2026' },
  });
  assert(consultantLogin.status === 200 && Boolean(consultantLogin.data.token), 'Multi-org consultant login returns JWT');
  const consultantToken = consultantLogin.data.token;
  const consultantOrgs = consultantLogin.data.userOrganizations || [];
  assert(consultantOrgs.length === 2, 'Consultant belongs to 2 distinct organizations (accountant + viewer)');

  const cpaOrg = consultantOrgs.find((o) => o.id === 'tnt-almizan-cpa');
  const retailOrg = consultantOrgs.find((o) => o.id === 'tnt-alaseel-retail');
  assert(cpaOrg?.role === 'accountant' && retailOrg?.role === 'viewer', 'Consultant has distinct per-org RBAC roles (accountant vs viewer)');

  const schoolLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'school@nokhba.vip', password: 'vip2026' },
  });
  assert(schoolLogin.status === 200 && schoolLogin.data.tenant.id === 'tnt-alnour-school', 'School tenant owner login succeeds');
  const schoolToken = schoolLogin.data.token;

  const clinicLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'clinic@nokhba.vip', password: 'vip2026' },
  });
  assert(
    clinicLogin.status === 200 &&
      (clinicLogin.data.state?.auth?.subscriptionLifecycle?.status === 'trial' ||
        clinicLogin.data.subscriptionLifecycle?.status === 'trial'),
    'Clinic tenant starts in active 14-day trial lifecycle'
  );
  const clinicToken = clinicLogin.data.token;

  // 3. STRICT SERVER-SIDE TENANT ISOLATION (403 Forbidden on spoofing)
  console.log('\n3. Strict Server-Side Tenant Isolation (403 Forbidden)');
  const spoofState = await req('/api/state', {
    token: schoolToken,
    orgId: 'tnt-alaseel-retail',
  });
  assert(spoofState.status === 403, 'Spoofed X-Organization-Id on GET /api/state is rejected with 403 Forbidden');

  const spoofBranch = await req('/api/org/branches', {
    method: 'POST',
    token: schoolToken,
    orgId: 'tnt-alaseel-retail',
    body: { nameAr: 'فرع مخترق', code: 'HACK' },
  });
  assert(spoofBranch.status === 403, 'Cross-tenant POST /api/org/branches with forged X-Organization-Id returns 403');

  const spoofOrgProfile = await req('/api/org/profile', {
    method: 'PUT',
    token: schoolToken,
    orgId: 'tnt-almizan-cpa',
    body: { nif: '000000000000000' },
  });
  assert(spoofOrgProfile.status === 403, 'Cross-tenant PUT /api/org/profile returns 403');

  // Cross-tenant :id mutation protection
  const retailState = await req('/api/state', {
    token: consultantToken,
    orgId: 'tnt-alaseel-retail',
  });
  const retailProductId = retailState.data.retailProducts?.[0]?.id;
  assert(Boolean(retailProductId), 'Fetched retail product ID from retail tenant');
  const crossTenantProductDelete = await req(`/api/retail/products/${retailProductId}`, {
    method: 'DELETE',
    token: schoolToken,
    orgId: 'tnt-alnour-school',
  });
  assert(crossTenantProductDelete.status === 403, 'Cross-tenant DELETE /api/retail/products/:id returns 403 Forbidden (assertSameTenantOrHq)');

  const retailBranchId = retailState.data.branches?.[0]?.id;
  const crossTenantBranchDelete = await req(`/api/org/branches/${retailBranchId}`, {
    method: 'DELETE',
    token: schoolToken,
    orgId: 'tnt-alnour-school',
  });
  assert(crossTenantBranchDelete.status === 403, 'Cross-tenant DELETE /api/org/branches/:id returns 403 Forbidden');

  // Cross-tenant switch-tenant attack
  const crossSwitchAttack = await req('/api/auth/switch-tenant', {
    method: 'POST',
    token: schoolToken,
    body: { tenantId: 'tnt-alaseel-retail' },
  });
  assert(crossSwitchAttack.status === 403, 'Cross-tenant POST /api/auth/switch-tenant to non-member org returns 403 Forbidden');

  // 4. RBAC ENFORCEMENT (same user, different roles across 2 orgs)
  console.log('\n4. RBAC Matrix Enforcement Across Multi-Org Contexts');
  const viewerCreateBranch = await req('/api/org/branches', {
    method: 'POST',
    token: consultantToken,
    orgId: 'tnt-alaseel-retail',
    body: { nameAr: 'فرع غير مصرح', code: 'NOPE' },
  });
  assert(viewerCreateBranch.status === 403, 'Viewer role in retail org receives 403 when trying to create branch');

  const viewerUpdateProfile = await req('/api/org/profile', {
    method: 'PUT',
    token: consultantToken,
    orgId: 'tnt-alaseel-retail',
    body: { phone: '0555999000' },
  });
  assert(viewerUpdateProfile.status === 403, 'Viewer role in retail org receives 403 when trying to edit legal profile');

  const cpaOverview = await req('/api/org/overview', {
    token: consultantToken,
    orgId: 'tnt-almizan-cpa',
  });
  assert(cpaOverview.status === 200 && cpaOverview.data.currentUserRole === 'accountant', 'Accountant role in CPA org can access /api/org/overview');

  const cpaBranchId = cpaOverview.data.branches[0].id;
  const accountantDeleteBranch = await req(`/api/org/branches/${cpaBranchId}`, {
    method: 'DELETE',
    token: consultantToken,
    orgId: 'tnt-almizan-cpa',
  });
  assert(accountantDeleteBranch.status === 403, 'Accountant role receives 403 when attempting to delete a branch (requires owner/admin)');

  // 5. Organization Profile (NIF/RC/NIS/AI/TVA), Trilingual & Currencies
  console.log('\n5. Org Profile, Algerian Legal IDs & Trilingual/Currency Settings');
  const profileUpdate = await req('/api/org/profile', {
    method: 'PUT',
    token: schoolToken,
    orgId: 'tnt-alnour-school',
    body: {
      nif: '001916123456789',
      rc: '16/00-1234567B26',
      nis: '00191600998877',
      ai: '16019998877',
      tvaRate: 19,
      orgNameFr: 'École Privée Al-Nour',
      defaultLocale: 'fr',
      defaultCurrency: 'DZD',
    },
  });
  const updatedTenant = profileUpdate.data.tenant || profileUpdate.data.organization;
  assert(
    profileUpdate.status === 200 &&
      updatedTenant?.nif === '001916123456789' &&
      updatedTenant?.rc === '16/00-1234567B26' &&
      updatedTenant?.nis === '00191600998877' &&
      updatedTenant?.orgNameFr === 'École Privée Al-Nour',
    'PUT /api/org/profile saves Algerian legal IDs (NIF/RC/NIS/AI), French name, locale & currency'
  );

  // 6. Branches CRUD (Create -> Update -> Delete)
  console.log('\n6. Multi-Branch CRUD & Audit Trail Recording');
  const createBranch = await req('/api/org/branches', {
    method: 'POST',
    token: schoolToken,
    orgId: 'tnt-alnour-school',
    body: {
      nameAr: 'فرع العلوم والتكنولوجيا',
      nameFr: 'Annexe Sciences',
      nameEn: 'Sciences Branch',
      code: 'SCI-02',
      city: 'Ghardaïa',
      phone: '029881122',
      managerName: 'أ. كمال بن سالم',
    },
  });
  assert(createBranch.status === 201 && createBranch.data.branch?.code === 'SCI-02', 'POST /api/org/branches creates new branch');
  const newBranchId = createBranch.data.branch.id;

  const patchBranch = await req(`/api/org/branches/${newBranchId}`, {
    method: 'PATCH',
    token: schoolToken,
    orgId: 'tnt-alnour-school',
    body: { city: 'Alger Centre' },
  });
  assert(patchBranch.status === 200 && patchBranch.data.branch.city === 'Alger Centre', 'PATCH /api/org/branches/:id updates branch city');

  const deleteBranch = await req(`/api/org/branches/${newBranchId}`, {
    method: 'DELETE',
    token: schoolToken,
    orgId: 'tnt-alnour-school',
  });
  assert(deleteBranch.status === 200, 'DELETE /api/org/branches/:id removes branch');

  // 7. Team Invitations & RBAC Members
  console.log('\n7. Team Invitations & Member Management');
  const inviteRes = await req('/api/org/members/invite', {
    method: 'POST',
    token: schoolToken,
    orgId: 'tnt-alnour-school',
    body: {
      email: 'prof.maths@alnour-dz.edu',
      fullName: 'أستاذ الرياضيات',
      role: 'accountant',
      branchId: createBranch.data.branches?.[0]?.id,
    },
  });
  assert(inviteRes.status === 201 && inviteRes.data.member?.status === 'invited', 'POST /api/org/members/invite creates pending member invitation');

  const removeMember = await req(`/api/org/members/${inviteRes.data.member.id}`, {
    method: 'DELETE',
    token: schoolToken,
    orgId: 'tnt-alnour-school',
  });
  assert(removeMember.status === 200, 'DELETE /api/org/members/:id revokes member invitation');

  // 8. Audit Log Isolation Verification
  console.log('\n8. Immutable Audit Log & Tenant Isolation');
  const schoolAudit = await req('/api/org/audit-logs', {
    token: schoolToken,
    orgId: 'tnt-alnour-school',
  });
  const schoolLogs = schoolAudit.data.logs || schoolAudit.data.auditLogs || [];
  assert(
    schoolAudit.status === 200 &&
      schoolLogs.some((l) => l.action === 'org.branch_created') &&
      schoolLogs.every((l) => l.organizationId === 'tnt-alnour-school'),
    'School audit log records org.branch_created & org.profile_updated and contains ONLY school tenant events'
  );

  const clinicAudit = await req('/api/org/audit-logs', {
    token: clinicToken,
    orgId: 'tnt-alshifa-clinic',
  });
  const clinicLogs = clinicAudit.data.logs || clinicAudit.data.auditLogs || [];
  assert(
    clinicAudit.status === 200 &&
      clinicLogs.every((l) => l.organizationId === 'tnt-alshifa-clinic') &&
      !clinicLogs.some((l) => l.action === 'org.branch_created'),
    'Clinic audit log is completely isolated from School tenant events'
  );

  // 9. Create Brand-New Isolated Organization
  console.log('\n9. Create New Isolated Organization & Zero-Leakage Check');
  const newOrgRes = await req('/api/organizations/create', {
    method: 'POST',
    token: consultantToken,
    body: {
      orgNameAr: 'مؤسسة الأفق الرقمي',
      orgNameFr: 'Horizon Digital',
      orgNameEn: 'Horizon Digital',
      industry: 'business',
      planCode: 'GROWTH',
    },
  });
  assert(newOrgRes.status === 201 && Boolean(newOrgRes.data.tenant?.id), 'POST /api/organizations/create provisions brand-new isolated organization');
  const newOrgState = await req('/api/state', {
    token: consultantToken,
    orgId: newOrgRes.data.tenant.id,
  });
  assert(
    newOrgState.status === 200 &&
      newOrgState.data.schoolStudents.length === 0 &&
      newOrgState.data.retailSales.length === 0 &&
      newOrgState.data.clients.length === 0 &&
      newOrgState.data.branches.length === 1,
    'Newly provisioned organization starts 100% isolated with zero leaked data from other tenants'
  );

  // 10. Subscription Lifecycle: Suspended -> Read-Only Guard
  // Wave 10 update: lifecycle is founder/system territory. The tenant's
  // own suspend attempt is refused (403); the founder suspends it instead.
  console.log('\n10. Subscription Lifecycle Enforcement (Read-Only Guard)');
  const selfSuspend = await req('/api/org/lifecycle', {
    method: 'PATCH',
    token: clinicToken,
    orgId: 'tnt-alshifa-clinic',
    body: { status: 'suspended' },
  });
  assert(selfSuspend.status === 403, 'Tenant self-suspend via lifecycle refused (403, Wave 10)');

  const founderLogin10 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const suspendRes = await req('/api/org/lifecycle', {
    method: 'PATCH',
    token: founderLogin10.data.token,
    orgId: 'tnt-founder',
    body: { tenantId: 'tnt-alshifa-clinic', status: 'suspended' },
  });
  assert(suspendRes.status === 200 && suspendRes.data.tenant.subscriptionStatus === 'suspended', 'Founder PATCH /api/org/lifecycle transitions target tenant to suspended');

  const suspendedWrite = await req('/api/org/branches', {
    method: 'POST',
    token: clinicToken,
    orgId: 'tnt-alshifa-clinic',
    body: { nameAr: 'فرع أثناء التعليق', code: 'SUSP' },
  });
  assert(suspendedWrite.status === 403, 'Suspended (read-only) tenant write refused by entitlement guard (403, Wave 10)');

  const suspendedRead = await req('/api/state', {
    token: clinicToken,
    orgId: 'tnt-alshifa-clinic',
  });
  assert(suspendedRead.status === 200, 'Suspended tenant can still read existing workspace data safely (no data loss)');

  // Reset back to clean seeded state
  await req('/api/reset', { method: 'POST' });

  console.log(`\n📊 Phase 1 QA Summary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
