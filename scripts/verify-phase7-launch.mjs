#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Comprehensive Verification Suite:
 * Phase 7 Wave 7A — Field Launch Center (Go-Live Readiness, Acer Capacity, 15-Pilot Program, Preflight HMAC)
 */

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3097';

let passed = 0;
let failed = 0;

function assert(cond, label) {
  if (cond) {
    passed++;
    console.log(`  PASS [${passed}] ${label}`);
  } else {
    failed++;
    console.error(`  FAIL [${failed}] ${label}`);
  }
}

async function req(path, { method = 'GET', body, token, orgId } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (orgId) headers['x-organization-id'] = orgId;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function main() {
  console.log(`\n=== EL GOLEA CLOUD QA — Phase 7 Wave 7A Field Launch Center (${BASE_URL}) ===\n`);

  // 0. Health + logins + reset
  console.log('1. Health, Schema v11 (41/38), Logins & Reset');
  const health = await req('/api/health');
  assert(
    health.status === 200 && health.data?.ok === true && health.data?.phase?.includes('41 Tables') && health.data?.phase?.includes('Phase 7'),
    'GET /api/health confirms 41 Tables / 38 RLS + Phase 7 Launch Center'
  );

  const loginFounder = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const loginRetail = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const loginViewer = await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } });

  assert(
    loginFounder.status === 200 && Boolean(loginRetail.data?.token) && Boolean(loginViewer.data?.token),
    'Authenticated Founder (HQ), Retail Owner & Viewer sessions'
  );

  const hqOrgId = loginFounder.data.tenant.id;
  const retailOrgId = loginRetail.data.tenant.id;

  const reset = await req('/api/reset', { method: 'POST', token: loginFounder.data.token });
  assert(reset.status === 200 && reset.data?.database?.schemaTables === 41, 'Reset restores Schema v11 (41 tables) incl. seeded launchPilots');
  assert(
    Array.isArray(reset.data?.launchPilots) && reset.data.launchPilots.length >= 5,
    `Reset state hydrates ${reset.data?.launchPilots?.length} seeded field pilots in /api/state`
  );

  // Re-login after reset
  const fLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const rLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const vLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } });
  const ft = fLogin.data.token;
  const rt = rLogin.data.token;
  const vt = vLogin.data.token;

  // 1. Launch center readiness (HQ)
  console.log('\n2. Go-Live Readiness Engine (evidence-based, secrets masked)');
  const center = await req('/api/platform/launch-center', { token: ft, orgId: hqOrgId });
  assert(center.status === 200 && center.data?.ok === true, 'GET /api/platform/launch-center returns 200 for HQ founder');
  const rd = center.data?.readiness || {};
  assert(typeof rd.scorePct === 'number' && rd.scorePct > 0 && rd.scorePct <= 100, `Readiness score computed (${rd.scorePct}%)`);
  assert(['GO', 'GO_WITH_WARNINGS', 'NO_GO'].includes(rd.verdict), `Verdict present (${rd.verdict})`);
  assert(Array.isArray(rd.items) && rd.items.length >= 12, `Readiness checklist has ${rd.items?.length} evidence items`);
  const itemIds = (rd.items || []).map((i) => i.id);
  assert(
    itemIds.includes('db_schema_rls') && itemIds.includes('chargily_gateway') && itemIds.includes('ollama_guardrail') && itemIds.includes('docker_stack'),
    'Checklist covers DB/RLS, Chargily, Ollama guardrail & Docker stack'
  );
  const ollamaItem = (rd.items || []).find((i) => i.id === 'ollama_guardrail');
  assert(ollamaItem?.status === 'ready', 'Ollama guardrail ready (OLLAMA_ENABLED=false on 8GB Acer)');
  const schemaItem = (rd.items || []).find((i) => i.id === 'db_schema_rls');
  assert(schemaItem?.status === 'ready', 'DB schema item ready (41 tables / 38 RLS)');
  assert(rd.counts && rd.counts.ready + rd.counts.warning + rd.counts.blocked === rd.counts.total, 'Counts sum to total items');
  assert(rd.gateway && typeof rd.gateway.chargily.configured === 'boolean' && typeof rd.gateway.stripe.configured === 'boolean', 'Gateway config exposed as booleans only');
  const centerRaw = JSON.stringify(center.data || {});
  assert(!/chg_|sk_live|sk_test|whsec_/.test(centerRaw), 'No gateway secret material leaked in launch-center payload');
  assert(rd.env?.ollamaEnabled === false, 'Env block confirms ollamaEnabled=false (masked, no secret values)');
  assert(center.data?.isHqPilotViewer === true, 'HQ founder flagged as pilot viewer');

  // 2. Capacity
  console.log('\n3. Acer Capacity Budget (8GB RAM / 128GB SSD)');
  const cap = rd.capacity || {};
  assert(cap.totalRamMb === 8192, 'Capacity totals 8192MB RAM');
  assert((cap.allocations || []).reduce((a, x) => a + x.memLimitMb, 0) === cap.allocatedMb, `Allocations sum to allocatedMb (${cap.allocatedMb}MB)`);
  assert(cap.headroomMb === 8192 - cap.allocatedMb - cap.osReserveMb, `Headroom math checks out (${cap.headroomMb}MB free)`);
  assert(cap.localOllamaAllowedNow === false && cap.legacySchoolServerIsolated === true, 'Legacy school isolated & Ollama disabled in capacity block');
  assert(cap.pilotFitVerdict === 'safe_for_15_pilots', 'Capacity verdict: safe for 15 pilots');

  // 3. Pilots list (HQ full, tenant masked/denied)
  console.log('\n4. Pilot Program — HQ Full Listing vs Tenant Isolation');
  const pilotsHq = await req('/api/platform/launch-pilots', { token: ft, orgId: hqOrgId });
  assert(pilotsHq.status === 200 && pilotsHq.data?.pilots?.length >= 5, `HQ lists ${pilotsHq.data?.pilots?.length} pilots with contacts`);
  assert(
    pilotsHq.data?.pilots?.some((p) => p.status === 'active_pilot') && pilotsHq.data?.pilots?.some((p) => p.sector === 'clinic'),
    'Seeded pilots span sectors incl. active_pilot + clinic'
  );
  assert(pilotsHq.data?.pilotSummary?.target === 15 && pilotsHq.data?.pilotSummary?.remainingSlots >= 8, `Pilot summary target=15 (${pilotsHq.data?.pilotSummary?.activeSlots} active slots)`);

  const pilotsTenant = await req('/api/platform/launch-pilots', { token: rt, orgId: retailOrgId });
  assert(pilotsTenant.status === 403, 'Tenant owner blocked from full pilot contacts listing (403)');

  const centerTenant = await req('/api/platform/launch-center', { token: rt, orgId: retailOrgId });
  assert(centerTenant.status === 200 && centerTenant.data?.isHqPilotViewer === false, 'Tenant can view launch-center (masked pilots only)');
  const tenantPilotRaw = JSON.stringify(centerTenant.data?.pilots || []);
  assert(!tenantPilotRaw.includes('@') && !tenantPilotRaw.includes('0664556677'), 'Tenant pilot view leaks NO emails/phone numbers of other pilots');
  const linked = (centerTenant.data?.pilots || []).find((p) => p.tenantId === retailOrgId || p.id === 'pilot-seed-1');
  assert((centerTenant.data?.pilots || []).length <= 1, `Tenant sees only its own linked pilot (got ${(centerTenant.data?.pilots || []).length})`);

  const unauth = await req('/api/platform/launch-center');
  assert(unauth.status === 401, 'Unauthenticated launch-center request rejected (401)');

  // 4. Create pilot (HQ) + validation + duplicate
  console.log('\n5. Create Pilot — Validation, Duplicate Guard & Audit');
  const badPilot = await req('/api/platform/launch-pilots', {
    method: 'POST', token: ft, orgId: hqOrgId,
    body: { orgNameAr: 'اختبار', contactName: 'اختبار', email: 'not-an-email', phone: '12345', sector: 'unknown_sector' },
  });
  assert(badPilot.status === 400, 'Invalid pilot payload rejected (400: email/phone/sector)');

  const newPilotBody = {
    orgNameAr: 'مكتبة المستقبل — حاسي الرمل',
    contactName: 'ليان بوضياف',
    email: 'contact@elmustakbal-books.dz',
    phone: '+213 770 12 34 56',
    sector: 'bookstore_supermarket',
    city: 'حاسي الرمل',
    wilaya: 'Laghouat (03)',
    targetGoLive: '2027-02-15',
    notesAr: 'مؤسسة تجريبية اختبار Phase 7.',
  };
  const created = await req('/api/platform/launch-pilots', { method: 'POST', token: ft, orgId: hqOrgId, body: newPilotBody });
  assert(created.status === 201 && created.data?.pilot?.status === 'invited', 'HQ creates pilot (201, status=invited)');
  assert(created.data?.pilot?.phone === '0770123456', `Algerian phone normalized (+213 → 0770123456, got ${created.data?.pilot?.phone})`);
  const newPilotId = created.data?.pilot?.id;

  const dup = await req('/api/platform/launch-pilots', { method: 'POST', token: ft, orgId: hqOrgId, body: newPilotBody });
  assert(dup.status === 409, 'Duplicate pilot contact rejected (409)');

  const tenantCreate = await req('/api/platform/launch-pilots', {
    method: 'POST', token: rt, orgId: retailOrgId,
    body: { ...newPilotBody, email: 'other@tenant.dz', phone: '0661112233' },
  });
  assert(tenantCreate.status === 403, 'Non-HQ tenant cannot create pilots (403 HQ-only)');

  const viewerCreate = await req('/api/platform/launch-pilots', {
    method: 'POST', token: vt, orgId: retailOrgId,
    body: { ...newPilotBody, email: 'viewer@test.dz', phone: '0661112233' },
  });
  assert(viewerCreate.status === 403, 'Viewer role blocked from pilot creation (403 RBAC)');

  // 5. Update pilot lifecycle
  console.log('\n6. Pilot Lifecycle — Status Transitions & Checklist');
  const upd = await req(`/api/platform/launch-pilots/${encodeURIComponent(newPilotId)}`, {
    method: 'PATCH', token: ft, orgId: hqOrgId,
    body: { status: 'onboarding', checklist: { legalIds: true, branchConfigured: true } },
  });
  assert(upd.status === 200 && upd.data?.pilot?.status === 'onboarding', 'HQ advances pilot invited → onboarding');
  assert(upd.data?.pilot?.checklist?.legalIds === true && upd.data?.pilot?.checklist?.branchConfigured === true, 'Checklist patch merged (legalIds + branchConfigured)');

  const updBad = await req(`/api/platform/launch-pilots/${encodeURIComponent(newPilotId)}`, {
    method: 'PATCH', token: ft, orgId: hqOrgId, body: { status: 'bogus_status' },
  });
  assert(updBad.status === 400, 'Invalid pilot status rejected (400)');

  const upd404 = await req('/api/platform/launch-pilots/pilot-does-not-exist', {
    method: 'PATCH', token: ft, orgId: hqOrgId, body: { status: 'paused' },
  });
  assert(upd404.status === 404, 'Unknown pilot id returns 404');

  const updTenant = await req(`/api/platform/launch-pilots/${encodeURIComponent(newPilotId)}`, {
    method: 'PATCH', token: rt, orgId: retailOrgId, body: { status: 'converted' },
  });
  assert(updTenant.status === 403, 'Tenant cannot mutate pilot lifecycle (403)');

  const activate = await req(`/api/platform/launch-pilots/${encodeURIComponent(newPilotId)}`, {
    method: 'PATCH', token: ft, orgId: hqOrgId, body: { status: 'active_pilot' },
  });
  assert(activate.status === 200 && activate.data?.pilot?.status === 'active_pilot', 'Pilot onboarding → active_pilot');

  // 6. Preflight
  console.log('\n7. Launch Preflight — HMAC Self-Test & Verdict');
  const pre = await req('/api/platform/launch-preflight', { method: 'POST', token: ft, orgId: hqOrgId, body: {} });
  assert(pre.status === 201 && pre.data?.ok === true, 'POST /api/platform/launch-preflight returns 201');
  const pf = pre.data?.preflight || {};
  assert(Array.isArray(pf.checks) && pf.checks.length >= 6, `Preflight runs ${pf.checks?.length} checks`);
  const hmacCheck = (pf.checks || []).find((c) => c.id === 'hmac_signature_roundtrip');
  const tamperCheck = (pf.checks || []).find((c) => c.id === 'hmac_tamper_rejected');
  assert(hmacCheck?.ok === true, 'HMAC webhook signature roundtrip verified');
  assert(tamperCheck?.ok === true, 'Tampered HMAC signature rejected');
  assert(pf.allChecksPassed === true, 'All preflight checks passed in sandbox preview');
  assert(['GO', 'GO_WITH_WARNINGS'].includes(pf.verdict), `Preflight verdict pilot-safe (got ${pf.verdict})`);
  assert(typeof pf.scorePct === 'number' && pf.readiness?.capacity?.totalRamMb === 8192, 'Preflight embeds readiness + capacity');

  const preViewer = await req('/api/platform/launch-preflight', { method: 'POST', token: vt, orgId: retailOrgId, body: {} });
  assert(preViewer.status === 403, 'Viewer blocked from running preflight (403 RBAC)');

  // 7. Billing sandbox still works end-to-end (gateway wiring untouched)
  console.log('\n8. Billing Sandbox Regression (Chargily/Stripe wiring)');
  const billingCfg = await req('/api/billing/config', { token: ft, orgId: hqOrgId });
  assert(billingCfg.status === 200 && billingCfg.data?.chargily && billingCfg.data?.stripe, 'GET /api/billing/config still returns gateway config (chargily+stripe)');
  const unauthState = await req('/api/state');
  assert(
    unauthState.status === 200 && ((unauthState.data?.launchPilots || []).length === 0),
    'Unauthenticated demo state exposes ZERO pilot records (PII guard)'
  );

  // 8. Audit trail
  console.log('\n9. Audit Trail');
  const stateHq = await req('/api/state', { token: ft, orgId: hqOrgId });
  const actions = new Set((stateHq.data?.auditLogs || []).map((a) => a.action));
  assert(actions.has('launch.pilot_created'), 'Audit log records launch.pilot_created');
  assert(actions.has('launch.pilot_updated'), 'Audit log records launch.pilot_updated');
  assert(actions.has('launch.preflight_run'), 'Audit log records launch.preflight_run');

  // 9. Acer diagnostics regression (41/38 untouched)
  console.log('\n10. Phase 5/6 Regression — Acer Diagnostics & Onboarding');
  const acer = await req('/api/platform/acer-diagnostics', { token: ft, orgId: hqOrgId });
  assert(
    acer.status === 200 && acer.data?.diagnostics?.database?.schemaTables === 41 && acer.data?.diagnostics?.database?.rlsPolicyCount === 38,
    'Acer diagnostics still reports 41 tables / 38 RLS (no schema regression)'
  );
  const onboard = await req('/api/onboarding/checklist', { token: rt, orgId: retailOrgId });
  assert(onboard.status === 200 && typeof onboard.data?.checklist?.scorePct === 'number', 'Onboarding checklist endpoint intact');

  console.log(`\n=== Phase 7 Wave 7A QA: ${passed} passed / ${failed} failed ===\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Fatal QA error:', err);
  process.exit(1);
});
