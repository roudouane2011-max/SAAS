#!/usr/bin/env node
/**
 * Wave 10 — entitlement hardening verification (proof of REFUSAL).
 * Entitlement is derived server-side from a verified payment or a recorded
 * grant — never self-set by the customer.
 * Sections: 1 static wiring (+CI workflow) · 2 unit (derivation matrix,
 * classification, trial registry) · 3 live dev server (:3123) — self-
 * activation refused+audited, payment proof activates, enforcement makes
 * unclassified tenants read-only, owner grant restores, one-trial identity
 * (account+phone+device) enforced with founder-only exceptions.
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
let failed = 0;
const failures = [];
function assert(cond, label) {
  const n = passed + failed + 1;
  if (cond) { passed++; console.log(`  PASS [${n}] ${label}`); }
  else { failed++; failures.push(label); console.log(`  FAIL [${n}] ${label}`); }
}

/* ---------------- 1. Static wiring ---------------- */
console.log('\n1. Static — entitlement module, middleware, founder endpoints, CI');
assert(existsSync(path.join(ROOT, 'server/core/entitlement.mjs')), 'entitlement.mjs exists (single source)');
const ent = read('server/core/entitlement.mjs');
assert(ent.includes('deriveEntitlement') && ent.includes('classifyTenantEntitlement'), 'Derivation + classification exported');
assert(ent.includes('grant_reason_required'), 'Owner grant requires written reason');
const indexSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
assert(indexSrc.includes('entitlement.write_blocked'), 'Read-only write block audited');
assert(indexSrc.includes('entitlement.self_service_blocked'), 'Self-service attempts audited');
assert(indexSrc.includes("code: 'subscription_readonly'"), 'Readonly refusal carries machine code');
assert(indexSrc.includes("app.patch('/api/org/lifecycle'"), 'Lifecycle route present (founder-guarded)');
assert(indexSrc.includes("app.get('/api/admin/entitlement/inventory'"), 'Inventory endpoint present');
assert(indexSrc.includes("app.post('/api/admin/entitlement/grants'"), 'Owner-grant endpoint present');
assert(indexSrc.includes("app.post('/api/admin/entitlement/enforce'"), 'Enforcement endpoint present');
assert(indexSrc.includes("app.post('/api/storefront/owner/trial-grants/regrant'"), 'Trial regrant endpoint present');
assert(indexSrc.includes('trial_already_used'), 'Trial registry refusal mapped at route');
assert(read('server/services/storefront.mjs').includes('evaluateTrialGrant'), 'Trial registry verdict in storefront.mjs');
const wf = read('.github/workflows/verify.yml');
assert(wf.includes('pull_request') && wf.includes('scripts/verify-*.mjs'), 'CI workflow runs all verify suites on PRs');

/* ---------------- 2. Unit — derivation + classification + registry ---------------- */
console.log('\n2. Unit — deriveEntitlement matrix, classification, trial registry');
const E = await import('../server/core/entitlement.mjs');
const sf = await import('../server/services/storefront.mjs');
const code = (fn) => { try { fn(); return ''; } catch (e) { return e.code || ''; } };
const DAY = 86400000;
const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();

let d = E.deriveEntitlement({ endsAt: iso(now + 10 * DAY), now, graceDays: 7 });
assert(d.state === 'active' && d.daysRemaining === 10, 'Future endsAt → active with days');
d = E.deriveEntitlement({ endsAt: iso(now - 3 * DAY), now, graceDays: 7 });
assert(d.state === 'grace' && d.graceDaysRemaining === 4, `Within grace → grace (left ${d.graceDaysRemaining})`);
d = E.deriveEntitlement({ endsAt: iso(now - 30 * DAY), now, graceDays: 7 });
assert(d.state === 'readonly' && d.graceDaysRemaining === 0, 'Past grace → readonly');
d = E.deriveEntitlement({ endsAt: null, now, graceDays: 7 });
assert(d.state === 'none', 'No endsAt → none');

const store = { tenants: [], entitlementGrants: [], entitlementPolicy: { graceDays: 7, enforcedAt: null }, paymentTransactions: [] };
const mk = (t) => { store.tenants.push(t); return t; };
const founder = mk({ id: 'tnt-founder', subscriptionStatus: 'active' });
const paidT = mk({ id: 'tnt-paid', subscriptionStatus: 'active', subscriptionEndsAt: iso(now + 20 * DAY) });
const lapsedT = mk({ id: 'tnt-lapsed', subscriptionStatus: 'active', subscriptionEndsAt: iso(now - 30 * DAY) });
const trialT = mk({ id: 'tnt-trial', subscriptionStatus: 'trial', trialEndsAt: iso(now + 5 * DAY) });
const trialOldT = mk({ id: 'tnt-trialold', subscriptionStatus: 'trial', trialEndsAt: iso(now - 30 * DAY) });
const legacyT = mk({ id: 'tnt-legacy', subscriptionStatus: 'active' });
store.paymentTransactions = [
  { id: 'pay-paid', tenantId: 'tnt-paid', status: 'paid', planCode: 'VIP', gateway: 'chargily', invoiceNo: 'INV-1', createdAt: iso(now - DAY).slice(0, 16).replace('T', ' ') },
  { id: 'pay-lapsed', tenantId: 'tnt-lapsed', status: 'paid', planCode: 'VIP', gateway: 'chargily', invoiceNo: 'INV-2', createdAt: iso(now - 400 * DAY).slice(0, 16).replace('T', ' ') },
  { id: 'pay-prog', tenantId: 'tnt-legacy', status: 'paid', kind: 'program_purchase', programId: 'phonepro', gateway: 'chargily', invoiceNo: 'INV-PRG-1', createdAt: iso(now - DAY).slice(0, 16).replace('T', ' ') },
];

assert(E.classifyTenantEntitlement(store, founder, now).classification === 'owner', 'Founder tenant → owner (always full)');
let c = E.classifyTenantEntitlement(store, paidT, now);
assert(c.classification === 'paid' && c.access === 'full' && c.proof.kind === 'payment' && c.proof.invoiceNo === 'INV-1', 'Verified payment → paid/full with proof');
c = E.classifyTenantEntitlement(store, lapsedT, now);
assert(c.classification === 'paid_lapsed' && c.access === 'readonly', 'Paid but past grace → paid_lapsed/readonly (no deletion)');
c = E.classifyTenantEntitlement(store, trialT, now);
assert(c.classification === 'trial' && c.access === 'full', 'Live trial window → trial/full');
c = E.classifyTenantEntitlement(store, trialOldT, now);
assert(c.classification === 'trial_lapsed' && c.access === 'readonly', 'Expired trial past grace → trial_lapsed/readonly');
c = E.classifyTenantEntitlement(store, legacyT, now);
assert(c.classification === 'legacy_pending' && c.access === 'full', 'Pre-enforcement legacy → full access (no surprise suspension)');
assert(c.proof.kind === 'legacy' && !store.paymentTransactions.some((t) => t.tenantId === 'tnt-legacy' && t.kind !== 'program_purchase'), 'Program purchase is NOT SaaS payment proof');

E.setEntitlementEnforcement(store, { graceDays: 7 });
c = E.classifyTenantEntitlement(store, legacyT, now);
assert(c.classification === 'unclassified' && c.access === 'readonly', 'Post-enforcement without proof → unclassified/readonly');

assert(code(() => E.recordOwnerGrant(store, { tenantId: 'tnt-legacy', reason: 'short' })) === 'grant_reason_required', 'Grant without written reason refused');
const grant = E.recordOwnerGrant(store, { tenantId: 'tnt-legacy', reason: 'عميل ميداني موثّق — محل بالمنيعة', days: 30, grantedBy: 'founder@nokhba.vip' });
c = E.classifyTenantEntitlement(store, legacyT, now);
assert(c.classification === 'owner_grant' && c.access === 'full' && c.proof.reason.startsWith('عميل ميداني'), 'Owner grant (with reason) restores full access');
const lapsedGrantStore = { tenants: [{ id: 'tnt-g', subscriptionStatus: 'active' }], entitlementGrants: [{ id: 'g1', tenantId: 'tnt-g', reason: 'منحة قديمة موثقة', grantedBy: 'f', grantedAt: iso(now - 400 * DAY), expiresAt: iso(now - 30 * DAY) }], entitlementPolicy: { graceDays: 7, enforcedAt: iso(now - DAY) }, paymentTransactions: [] };
assert(E.classifyTenantEntitlement(lapsedGrantStore, lapsedGrantStore.tenants[0], now).access === 'readonly', 'Lapsed owner grant past grace → readonly');

// Trial registry (storefront layer)
const s2 = { tenants: [{ id: 'tnt-a' }, { id: 'tnt-b' }] };
sf.ensureStorefrontStore(s2);
const FP_A = 'a'.repeat(64);
const FP_B = 'b'.repeat(64);
const t1 = sf.startProgramTrial(s2, { programId: 'phonepro', tenantId: 'tnt-a', userEmail: 'A@Shop.dz', phone: '0550123456', deviceFingerprint: FP_A });
assert(t1 && t1.trialGrantId, 'First trial recorded in permanent registry');
t1.endsAt = iso(now - DAY); // expire it — registry must still block
assert(code(() => sf.startProgramTrial(s2, { programId: 'phonepro', tenantId: 'tnt-a', userEmail: 'a@shop.dz' })) === 'trial_already_used', 'Expired trial restart (same account) → trial_already_used');
assert(code(() => sf.startProgramTrial(s2, { programId: 'phonepro', tenantId: 'tnt-b', userEmail: 'other@x.dz', deviceFingerprint: FP_A })) === 'trial_already_used', 'Same DEVICE, other account → blocked');
assert(code(() => sf.startProgramTrial(s2, { programId: 'phonepro', tenantId: 'tnt-b', userEmail: 'other@x.dz', phone: '+213 550 123 456' })) === 'trial_already_used', 'Same PHONE (intl form), other account → blocked');
assert(code(() => sf.startProgramTrial(s2, { programId: 'phonepro', tenantId: 'tnt-b', userEmail: 'a@shop.dz' })) === 'trial_already_used', 'Same EMAIL, other tenant → blocked');
assert(code(() => sf.grantTrialException(s2, { programId: 'phonepro', tenantId: 'tnt-a', reason: 'short' })) === 'invalid_reason', 'Founder exception without reason refused');
sf.grantTrialException(s2, { programId: 'phonepro', tenantId: 'tnt-a', reason: 'حاسوب المحل تغيّر وأعيد التحقق', grantedBy: 'founder@nokhba.vip' });
const t2 = sf.startProgramTrial(s2, { programId: 'phonepro', tenantId: 'tnt-a', userEmail: 'a@shop.dz' });
assert(t2 && t2.id !== t1.id, 'Founder exception consumed → exactly one new trial');
t2.endsAt = iso(now - DAY);
assert(code(() => sf.startProgramTrial(s2, { programId: 'phonepro', tenantId: 'tnt-a', userEmail: 'a@shop.dz' })) === 'trial_already_used', 'Exception is single-use — next restart blocked again');
const other = sf.startProgramTrial(s2, { programId: 'clinicpro', tenantId: 'tnt-b', userEmail: 'other@x.dz' });
assert(other && other.status === 'trial', 'Different program + different identity unaffected');

/* ---------------- 3. Live dev server (:3123) ---------------- */
console.log('\n3. Live dev server (:3123) — refusals, payment proof, enforcement, audit');

async function req(base, p, { method = 'GET', body, token, orgId } = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const res = await fetch(`${base}${p}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

const DATA_DIR = `/tmp/elgolea-10-dev-${Date.now()}`;
const child = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: '3123', HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });

const base = 'http://127.0.0.1:3123';
const login = async (email) => {
  const r = await req(base, '/api/auth/login', { method: 'POST', body: { email, password: 'vip2026' } });
  return { token: r.data?.token, orgId: r.data?.tenant?.id };
};
try {
  const start = Date.now();
  let up = false;
  while (Date.now() - start < 30000) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) { up = true; break; }
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  assert(up, 'Dev server up on :3123');

  const F = await login('founder@nokhba.vip');
  const R = await login('retail@nokhba.vip');
  const S = await login('school@nokhba.vip');
  const C = await login('clinic@nokhba.vip');
  assert(Boolean(F.token && R.token && S.token && C.token), 'Founder/retail/school/clinic logins (dev)');

  // Inventory (founder) + guard (retail)
  const inv0 = await req(base, '/api/admin/entitlement/inventory', { token: F.token, orgId: F.orgId });
  const byId = Object.fromEntries((inv0.data?.inventory?.tenants || []).map((t) => [t.tenantId, t]));
  assert(inv0.status === 200 && byId['tnt-founder']?.classification === 'owner', 'Founder inventory: founder classifies owner');
  assert(byId[R.orgId]?.access === 'full', 'Retail useable pre-enforcement (seeded demo proof or legacy)');
  assert(byId[C.orgId]?.classification === 'trial', 'Clinic seed: trial classification');
  const retailInv = await req(base, '/api/admin/entitlement/inventory', { token: R.token, orgId: R.orgId });
  assert(retailInv.status === 403, `Retail barred from inventory (got ${retailInv.status})`);

  // Fixture (suite-owned store only): strip seeded payment proof for the
  // school + CPA tenants and backdate the school's stored end date, so the
  // legacy → enforced transition is exercised on real HTTP traffic.
  // readStore() re-reads the file per request, so the edit lands cleanly.
  {
    const storePath = `${DATA_DIR}/store.json`;
    const raw = JSON.parse(readFileSync(storePath, 'utf8'));
    raw.paymentTransactions = (raw.paymentTransactions || []).filter((tx) => tx.tenantId !== 'tnt-alnour-school' && tx.tenantId !== 'tnt-almizan-cpa');
    const schoolT = (raw.tenants || []).find((t) => t.id === 'tnt-alnour-school');
    if (schoolT) schoolT.subscriptionEndsAt = new Date(Date.now() - 30 * 86400000).toISOString();
    writeFileSync(storePath, JSON.stringify(raw));
    assert(true, 'Fixture: school/cpa proof stripped + school end backdated (suite store)');
  }
  const invLegacy = await req(base, '/api/admin/entitlement/inventory', { token: F.token, orgId: F.orgId });
  const byIdLegacy = Object.fromEntries((invLegacy.data?.inventory?.tenants || []).map((t) => [t.tenantId, t]));
  assert(byIdLegacy['tnt-almizan-cpa']?.classification === 'legacy_pending' && byIdLegacy['tnt-almizan-cpa']?.access === 'full', 'CPA pre-enforcement: legacy_pending/full (no surprise suspension)');
  assert(byIdLegacy[S.orgId]?.classification === 'legacy_pending' && byIdLegacy[S.orgId]?.access === 'full', 'School pre-enforcement: legacy_pending/full despite backdated end');

  // Phase 1: self-activation refused + audited
  const selfAct = await req(base, '/api/org/lifecycle', { method: 'PATCH', body: { subscriptionStatus: 'active', subscriptionEndsAt: '2099-01-01T00:00:00.000Z' }, token: R.token, orgId: R.orgId });
  assert(selfAct.status === 403 && selfAct.data?.code === 'entitlement_self_service_blocked', `Tenant self-activation refused (got ${selfAct.status}/${selfAct.data?.code})`);

  // Phase 3: one-trial identity (account + phone + device)
  const FP1 = '1'.repeat(64);
  const FP2 = '2'.repeat(64);
  const fTrial = await req(base, '/api/storefront/programs/phonepro/trial', { method: 'POST', body: { phone: '0550123456', deviceFingerprint: FP1 }, token: F.token, orgId: F.orgId });
  assert(fTrial.status === 201, `Founder device-bound trial created (got ${fTrial.status})`);
  const devBlock = await req(base, '/api/storefront/programs/phonepro/trial', { method: 'POST', body: { deviceFingerprint: FP1 }, token: R.token, orgId: R.orgId });
  assert(devBlock.status === 409 && devBlock.data?.code === 'trial_already_used', `Same device, other account → refused (got ${devBlock.status}/${devBlock.data?.code})`);
  const phoneBlock = await req(base, '/api/storefront/programs/phonepro/trial', { method: 'POST', body: { phone: '+213550123456' }, token: R.token, orgId: R.orgId });
  assert(phoneBlock.status === 409 && phoneBlock.data?.code === 'trial_already_used', `Same phone (intl), other account → refused (got ${phoneBlock.status})`);
  const rTrial = await req(base, '/api/storefront/programs/phonepro/trial', { method: 'POST', body: {}, token: R.token, orgId: R.orgId });
  assert(rTrial.status === 201, `Retail own first trial allowed (got ${rTrial.status})`);

  const fClinic = await req(base, '/api/storefront/programs/clinicpro/trial', { method: 'POST', body: { deviceFingerprint: FP2 }, token: F.token, orgId: F.orgId });
  assert(fClinic.status === 201, `Founder clinic trial created (got ${fClinic.status})`);
  const rClinicBlock = await req(base, '/api/storefront/programs/clinicpro/trial', { method: 'POST', body: { deviceFingerprint: FP2 }, token: R.token, orgId: R.orgId });
  assert(rClinicBlock.status === 409 && rClinicBlock.data?.code === 'trial_already_used', 'Retail blocked on founder device (clinicpro)');
  const badRegrant = await req(base, '/api/storefront/owner/trial-grants/regrant', { method: 'POST', body: { programId: 'clinicpro', tenantId: R.orgId, deviceFingerprint: FP2 }, token: F.token, orgId: F.orgId });
  assert(badRegrant.status === 400, `Regrant without reason refused (got ${badRegrant.status})`);
  const goodRegrant = await req(base, '/api/storefront/owner/trial-grants/regrant', { method: 'POST', body: { programId: 'clinicpro', tenantId: R.orgId, deviceFingerprint: FP2, reason: 'زبون محل المنيعة — تغيير حاسوب موثّق بالحضور' }, token: F.token, orgId: F.orgId });
  assert(goodRegrant.status === 201, `Founder exception recorded (got ${goodRegrant.status})`);
  const rClinic = await req(base, '/api/storefront/programs/clinicpro/trial', { method: 'POST', body: { deviceFingerprint: FP2 }, token: R.token, orgId: R.orgId });
  assert(rClinic.status === 201, 'Retail trial allowed exactly once via founder exception');

  // Payment proof activation (sandbox instant-paid, dev)
  const checkout = await req(base, '/api/billing/checkout', { method: 'POST', body: { gateway: 'chargily', billingCycle: 'monthly' }, token: R.token, orgId: R.orgId });
  assert(checkout.status === 200 && checkout.data?.transaction?.status === 'paid', `Verified payment settles (got ${checkout.status}/${checkout.data?.transaction?.status})`);
  const inv1 = await req(base, '/api/admin/entitlement/inventory', { token: F.token, orgId: F.orgId });
  const retailAfter = (inv1.data?.inventory?.tenants || []).find((t) => t.tenantId === R.orgId);
  assert(retailAfter?.classification === 'paid' && retailAfter?.access === 'full' && retailAfter?.proof?.kind === 'payment', 'Inventory: retail derives PAID from payment proof');

  // Enforcement flip → school (no proof) read-only; founder grant restores
  const enforced = await req(base, '/api/admin/entitlement/enforce', { method: 'POST', body: { graceDays: 7 }, token: F.token, orgId: F.orgId });
  assert(enforced.status === 200 && Boolean(enforced.data?.policy?.enforcedAt) && enforced.data?.policy?.graceDays === 7, 'Founder enables enforcement (grace 7d)');
  const inv2 = await req(base, '/api/admin/entitlement/inventory', { token: F.token, orgId: F.orgId });
  const schoolAfter = (inv2.data?.inventory?.tenants || []).find((t) => t.tenantId === S.orgId);
  assert(schoolAfter?.access === 'readonly', `School post-enforcement: readonly (got ${schoolAfter?.classification}/${schoolAfter?.access})`);
  const schoolWrite = await req(base, '/api/storefront/programs/smartstore/trial', { method: 'POST', body: {}, token: S.token, orgId: S.orgId });
  assert(schoolWrite.status === 403 && schoolWrite.data?.code === 'subscription_readonly', `Expired-entitlement write refused (got ${schoolWrite.status}/${schoolWrite.data?.code})`);

  const badGrant = await req(base, '/api/admin/entitlement/grants', { method: 'POST', body: { tenantId: S.orgId, reason: 'x' }, token: F.token, orgId: F.orgId });
  assert(badGrant.status === 400 && badGrant.data?.code === 'grant_reason_required', `Grant without written reason refused (got ${badGrant.status})`);
  const ghostGrant = await req(base, '/api/admin/entitlement/grants', { method: 'POST', body: { tenantId: 'tnt-ghost', reason: 'سبب موثّق كامل هنا الآن' }, token: F.token, orgId: F.orgId });
  assert(ghostGrant.status === 404, `Grant to unknown tenant → 404 (got ${ghostGrant.status})`);
  const grant = await req(base, '/api/admin/entitlement/grants', { method: 'POST', body: { tenantId: S.orgId, reason: 'عميل ميداني — تجربة محل بالمنيعة', days: 365 }, token: F.token, orgId: F.orgId });
  assert(grant.status === 201 && grant.data?.grant?.tenantId === S.orgId, `Owner grant recorded (got ${grant.status})`);
  const schoolTrial = await req(base, '/api/storefront/programs/smartstore/trial', { method: 'POST', body: {}, token: S.token, orgId: S.orgId });
  assert(schoolTrial.status === 201, `School writes again after owner grant (got ${schoolTrial.status})`);

  // Founder retains lifecycle route on own tenant
  const founderLifecycle = await req(base, '/api/org/lifecycle', { method: 'PATCH', body: { subscriptionStatus: 'active' }, token: F.token, orgId: F.orgId });
  assert(founderLifecycle.status === 200, `Founder lifecycle route still works for founder (got ${founderLifecycle.status})`);

  const storeText = existsSync(`${DATA_DIR}/store.json`) ? readFileSync(`${DATA_DIR}/store.json`, 'utf8') : '';
  assert(storeText.includes('entitlement.self_service_blocked'), 'Self-service attempt persisted in audit');
  assert(storeText.includes('entitlement.write_blocked'), 'Read-only write attempt persisted in audit');
  assert(storeText.includes('entitlement.owner_grant') && storeText.includes('entitlement.enforcement_enabled'), 'Grant + enforcement persisted in audit');
  assert(storeText.includes('storefront.trial_regranted'), 'Trial exception persisted in audit');
} catch (err) {
  assert(false, `Live scenario threw: ${err?.message || err}`);
  console.log(serverLog.slice(-1500));
} finally {
  child.kill('SIGTERM');
}

console.log(`\n${passed + failed} assertions · ${passed} passed · ${failed} failed`);
if (failed > 0) process.exit(1);
