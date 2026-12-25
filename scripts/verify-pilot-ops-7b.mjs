#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 7 Wave 7B — Pilot Operations (HQ monitoring of linked pilot tenants)
 */

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';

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
  console.log(`\n=== EL GOLEA CLOUD QA — Phase 7 Wave 7B Pilot Ops (${BASE_URL}) ===\n`);

  console.log('1. Health, Logins & Reset');
  const health = await req('/api/health');
  assert(health.status === 200 && health.data?.phase?.includes('41 Tables') && health.data?.phase?.includes('Phase 7'), 'Health confirms 41/38 + Phase 7');

  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const reset = await req('/api/reset', { method: 'POST', token: f0.data.token });
  assert(reset.status === 200 && (reset.data?.launchPilots || []).length >= 5, 'Reset restores seeded launch pilots');

  const fL = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const sL = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });
  const vL = await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } });
  const ft = fL.data.token, rt = rL.data.token, st = sL.data.token, vt = vL.data.token;
  const hqId = fL.data.tenant.id, rId = rL.data.tenant.id, sId = sL.data.tenant.id;
  assert(Boolean(ft && rt && st && vt), 'HQ, Retail, School & Viewer sessions authenticated');

  console.log('\n2. HQ Pilot Ops — Full Monitoring View');
  const ops = await req('/api/platform/pilot-ops', { token: ft, orgId: hqId });
  assert(ops.status === 200 && ops.data?.ok === true && ops.data?.isHqPilotViewer === true, 'GET /api/platform/pilot-ops HQ 200');
  const o = ops.data?.ops || {};
  const pilots = o.pilots || [];
  assert(pilots.length >= 5, `HQ ops covers ${pilots.length} pilots`);
  const sum = o.summary || {};
  assert(
    sum.total === pilots.length && sum.onTrack + sum.attention + sum.atRisk + sum.notProvisioned === sum.total,
    `Summary parts sum to total (${sum.onTrack}+${sum.attention}+${sum.atRisk}+${sum.notProvisioned}=${sum.total})`
  );
  const VALID = ['on_track', 'attention', 'at_risk', 'not_provisioned'];
  assert(pilots.every((p) => VALID.includes(p.health)), 'Every pilot has a valid health verdict');
  assert(pilots.every((p) => typeof p.nextActionAr === 'string' && p.nextActionAr.length > 3), 'Every pilot carries a concrete next action (AR)');

  const retailPilot = pilots.find((p) => p.pilotId === 'pilot-seed-1');
  assert(Boolean(retailPilot) && retailPilot.tenantId === rId, 'Seeded retail pilot linked to retail tenant');
  assert(
    retailPilot?.counts && typeof retailPilot.counts.sales === 'number' && typeof retailPilot.counts.products === 'number' && typeof retailPilot.counts.members === 'number',
    `Linked pilot exposes activity counters (sales=${retailPilot?.counts?.sales}, products=${retailPilot?.counts?.products})`
  );
  assert(typeof retailPilot?.onboardingScorePct === 'number' && retailPilot.onboardingScorePct >= 0 && retailPilot.onboardingScorePct <= 100, 'Linked pilot onboarding score present');
  assert(retailPilot?.lastActivityAt === null || !Number.isNaN(Date.parse(retailPilot.lastActivityAt)), 'Linked pilot last-activity timestamp valid or null');

  const schoolPilot = pilots.find((p) => p.pilotId === 'pilot-seed-2');
  assert(Boolean(schoolPilot) && schoolPilot.tenantId === sId && (schoolPilot.counts?.students || 0) >= 1, `School pilot linked with students counter (${schoolPilot?.counts?.students})`);

  const clinicPilot = pilots.find((p) => p.pilotId === 'pilot-seed-3');
  assert(Boolean(clinicPilot) && clinicPilot.health === 'not_provisioned' && clinicPilot.counts === null, 'Unlinked clinic pilot = not_provisioned with null counters');
  assert((clinicPilot?.reasonsAr || []).length >= 1 && clinicPilot?.nextActionAr?.length > 3, 'not_provisioned pilot explains reason + next action');

  const flagged = pilots.filter((p) => p.health === 'attention' || p.health === 'at_risk');
  assert(flagged.every((p) => (p.reasonsAr || []).length >= 1), 'Attention/at-risk pilots always carry explicit reasons');

  console.log('\n3. Tenant Isolation — Own Summary Only, Zero PII Leakage');
  const unauth = await req('/api/platform/pilot-ops');
  assert(unauth.status === 401, 'Unauthenticated pilot-ops rejected (401)');

  const rOps = await req('/api/platform/pilot-ops', { token: rt, orgId: rId });
  assert(rOps.status === 200 && rOps.data?.isHqPilotViewer === false, 'Tenant pilot-ops 200 (not HQ viewer)');
  const rPilots = rOps.data?.ops?.pilots || [];
  assert(rPilots.length === 1 && rPilots[0]?.pilotId === 'pilot-seed-1' && rPilots[0]?.tenantId === rId, 'Retail tenant sees ONLY its own pilot ops');
  const rRaw = JSON.stringify(rOps.data || {});
  assert(!rRaw.includes('pilot-seed-2') && !rRaw.includes('pilot-seed-3'), 'Retail payload contains no other pilot identifiers');
  assert(!rRaw.includes('@') && !/0[567]\d{8}/.test(rRaw), 'Retail payload leaks no emails or phone numbers');

  const sOps = await req('/api/platform/pilot-ops', { token: st, orgId: sId });
  const sPilots = sOps.data?.ops?.pilots || [];
  assert(sPilots.length === 1 && sPilots[0]?.pilotId === 'pilot-seed-2', 'School tenant sees ONLY its own pilot ops');

  const vOps = await req('/api/platform/pilot-ops', { token: vt, orgId: rId });
  const vRaw = JSON.stringify(vOps.data || {});
  assert(vOps.status === 200 && !vRaw.includes('@') && !vRaw.includes('pilot-seed-2'), 'Viewer sees at most own-tenant summary, no cross-tenant leakage');

  const secretFree = !/passwordHash|vip2026|SESSION_SECRET|sk_live|whsec_/.test(JSON.stringify(ops.data || {}));
  assert(secretFree, 'HQ ops payload contains no secret material');

  console.log('\n4. Lifecycle Linkage — Create (unlinked) → Link tenantId → Provisioned');
  const created = await req('/api/platform/launch-pilots', {
    method: 'POST', token: ft, orgId: hqId,
    body: {
      orgNameAr: 'مخبزة النور — بريان', contactName: 'سارة عمراني', email: 'contact@noor-bakery.dz',
      phone: '0662334455', sector: 'retail', city: 'بريان', wilaya: 'Ghardaia (47)', targetGoLive: '2027-03-01',
    },
  });
  assert(created.status === 201, 'HQ creates new pilot for ops linkage test');
  const newId = created.data?.pilot?.id;

  let ops2 = await req('/api/platform/pilot-ops', { token: ft, orgId: hqId });
  let entry = (ops2.data?.ops?.pilots || []).find((p) => p.pilotId === newId);
  assert(Boolean(entry) && entry.health === 'not_provisioned', 'Fresh pilot appears in ops as not_provisioned');

  const linked = await req(`/api/platform/launch-pilots/${encodeURIComponent(newId)}`, {
    method: 'PATCH', token: ft, orgId: hqId, body: { tenantId: rId },
  });
  assert(linked.status === 200 && linked.data?.pilot?.tenantId === rId, 'HQ links pilot to retail tenant (tenantId patch)');

  ops2 = await req('/api/platform/pilot-ops', { token: ft, orgId: hqId });
  entry = (ops2.data?.ops?.pilots || []).find((p) => p.pilotId === newId);
  assert(Boolean(entry) && entry.counts !== null && entry.tenantId === rId && entry.health !== 'not_provisioned', 'Linked pilot transitions to provisioned ops with counters');

  const center = await req('/api/platform/launch-center', { token: ft, orgId: hqId });
  assert(center.status === 200 && center.data?.readiness?.capacity?.totalRamMb === 8192, 'Launch-center regression intact alongside Pilot Ops');

  console.log(`\n=== Phase 7 Wave 7B Pilot Ops QA: ${passed} passed / ${failed} failed ===\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Fatal QA error:', err);
  process.exit(1);
});
