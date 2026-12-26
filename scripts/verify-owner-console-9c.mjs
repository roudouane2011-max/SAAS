#!/usr/bin/env node
/**
 * Wave 9C — owner licensing console verification.
 * Sections: 1 static wiring · 2 unit (KPIs, price/version edit, manual
 * issuance modes) · 3 live dev server (:3119) — HQ guard, price reflection
 * on the public storefront, issuance visibility, audit trail.
 */
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readApi, readTypes } from './_src-aggregate.mjs';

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
console.log('\n1. Static — owner view, nav, API, routes');
const viewSrc = read('src/components/portal/OwnerLicensingView.tsx');
assert(/export function OwnerLicensingView/.test(viewSrc), 'OwnerLicensingView exported');
assert(viewSrc.includes('getOwnerLicensingOverview') && viewSrc.includes('updateOwnerProgram') && viewSrc.includes('issueOwnerLicense'), 'View uses owner API trio');
assert(viewSrc.includes('glass-card') && viewSrc.includes('glass-panel'), 'View born glassy (9A.1 utilities)');
assert(readTypes().includes("'owner_licensing'"), "NavTab includes 'owner_licensing'");
assert(readTypes().includes('OwnerLicensingOverview'), 'types carry owner overview contract');
assert(readApi().includes('getOwnerLicensingOverview'), 'api.getOwnerLicensingOverview present');
assert(readApi().includes('updateOwnerProgram'), 'api.updateOwnerProgram present');
assert(readApi().includes('issueOwnerLicense'), 'api.issueOwnerLicense present');
assert(read('src/components/shell/Sidebar.tsx').includes("id: 'owner_licensing'"), 'Sidebar nav item present');
assert(read('src/App.tsx').includes('OwnerLicensingView'), 'App.tsx lazy-wires owner view');
const indexSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
assert(indexSrc.includes("app.get('/api/storefront/owner/overview'"), 'owner overview route present');
assert(indexSrc.includes("app.patch('/api/storefront/owner/programs/:id'"), 'owner program patch route present');
assert(indexSrc.includes("app.post('/api/storefront/owner/licenses/issue'"), 'owner license issue route present');

/* ---------------- 2. Unit — aggregation + edit + issuance ---------------- */
console.log('\n2. Unit — KPIs, program edit, manual issuance');
const sf = await import('../server/services/storefront.mjs');
const store = { tenants: [{ id: 'tnt-a', orgNameAr: 'محل النور' }, { id: 'tnt-b', orgNameAr: 'عيادة الأمل' }] };
sf.ensureStorefrontStore(store);
const code = (fn) => { try { fn(); return ''; } catch (e) { return e.code || ''; } };

const trial = sf.startProgramTrial(store, { programId: 'phonepro', tenantId: 'tnt-a' });
sf.startProgramTrial(store, { programId: 'clinicpro', tenantId: 'tnt-b' });
store.paymentTransactions = [
  { id: 'pay-1', tenantId: 'tnt-a', status: 'paid', currency: 'DZD', amountDzd: 5000, createdAt: new Date().toISOString().slice(0, 16).replace('T', ' ') },
  { id: 'pay-2', tenantId: 'tnt-a', status: 'pending', currency: 'DZD', amountDzd: 9000, createdAt: new Date().toISOString().slice(0, 16).replace('T', ' ') },
  { id: 'pay-3', tenantId: 'tnt-b', status: 'paid', currency: 'USD', amountDzd: 7000, createdAt: new Date().toISOString().slice(0, 16).replace('T', ' ') },
];

let ov = sf.summarizeOwnerLicensing(store);
assert(ov.kpis.customers === 2, `KPI customers counts license rows (got ${ov.kpis.customers})`);
assert(ov.kpis.activeTrials === 2 && ov.kpis.activeLicenses === 0, `KPI trials/actives (got ${ov.kpis.activeTrials}/${ov.kpis.activeLicenses})`);
assert(ov.kpis.monthSalesDzd === 5000 && ov.kpis.monthSalesCount === 1, `KPI month sales = paid DZD this month only (got ${ov.kpis.monthSalesDzd}/${ov.kpis.monthSalesCount})`);
assert(ov.customers.find((r) => r.licenseId === trial.id)?.orgName === 'محل النور', 'Customer rows join tenant org name');
assert(ov.programs.length >= 6, 'Overview carries the program catalog for price editing');

// Expiring-trial alert puts short trials first
const soon = sf.startProgramTrial(store, { programId: 'smartstore', tenantId: 'tnt-a' });
soon.endsAt = new Date(Date.now() + 2 * 86400000).toISOString();
ov = sf.summarizeOwnerLicensing(store);
assert(ov.expiringTrials.some((r) => r.licenseId === soon.id), 'Trial within 3 days appears in expiring alert');
assert(!ov.expiringTrials.some((r) => r.licenseId === trial.id), 'Fresh 14-day trial not in expiring alert');

// Program edits
const phone = store.storePrograms.find((p) => p.id === 'phonepro');
const beforeSample = phone.sample;
sf.updateStoreProgram(store, 'phonepro', { priceDzd: 21000, version: '2.4.1' });
assert(phone.priceDzd === 21000 && phone.version === '2.4.1' && phone.sample === false, 'Price edit lands + clears sample (was ' + beforeSample + ')');
assert(code(() => sf.updateStoreProgram(store, 'phonepro', { priceDzd: 0 })) === 'invalid_price', 'Zero price → invalid_price');
assert(code(() => sf.updateStoreProgram(store, 'phonepro', { priceDzd: -5 })) === 'invalid_price', 'Negative price → invalid_price');
assert(code(() => sf.updateStoreProgram(store, 'nope', { priceDzd: 100 })) === 'program_not_found', 'Unknown program → program_not_found');
assert(phone.priceDzd === 21000, 'Refused edits leave stored price intact');

// Issuance: live trial converts in place
const conv = sf.issueManualLicense(store, { programId: 'phonepro', tenantId: 'tnt-a', months: 12, deviceLabel: 'PC المحل' });
assert(conv.mode === 'converted' && conv.license.id === trial.id, 'Live trial converts in place (same record)');
assert(conv.license.status === 'active' && conv.license.source === 'owner-issued-cash', 'Converted license is active cash-issued');
assert(conv.license.deviceLabel === 'PC المحل' && conv.license.transferCount === 0, 'Device bound at issuance, transfer budget intact');
const daysLeft = Math.round((Date.parse(conv.license.endsAt) - Date.now()) / 86400000);
assert(daysLeft >= 358 && daysLeft <= 361, `12 months ≈ 360 days (got ${daysLeft})`);

// Issuance: active license extends from its current end
const endBefore = Date.parse(conv.license.endsAt);
const ext = sf.issueManualLicense(store, { programId: 'phonepro', tenantId: 'tnt-a', months: 6 });
assert(ext.mode === 'extended' && ext.license.id === trial.id, 'Active license extends in place');
assert(Math.round((Date.parse(ext.license.endsAt) - endBefore) / 86400000) >= 178, 'Extension adds ≈180 days');

// Issuance: fresh record when nothing live
const fresh = sf.issueManualLicense(store, { programId: 'fashion', tenantId: 'tnt-b', months: 1 });
assert(fresh.mode === 'created' && fresh.license.status === 'active', 'No live record → fresh active license');
assert(code(() => sf.issueManualLicense(store, { programId: 'nope', tenantId: 'tnt-b' })) === 'program_not_found', 'Issue unknown program → program_not_found');
assert(code(() => sf.issueManualLicense(store, { programId: 'fashion' })) === 'tenant_required', 'Issue without tenant → tenant_required');

ov = sf.summarizeOwnerLicensing(store);
assert(ov.kpis.activeLicenses === 2 && ov.kpis.activeTrials === 2, `KPIs move after issuance (got ${ov.kpis.activeLicenses}/${ov.kpis.activeTrials})`);

/* ---------------- 3. Live dev server (:3119) ---------------- */
console.log('\n3. Live dev server (:3119) — HQ guard, storefront reflection, issuance, audit');

async function req(base, p, { method = 'GET', body, token, orgId } = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const res = await fetch(`${base}${p}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

const DATA_DIR = `/tmp/elgolea-9c-dev-${Date.now()}`;
const child = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: '3119', HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });

const base = 'http://127.0.0.1:3119';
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
  assert(up, 'Dev server up on :3119');

  const guest = await req(base, '/api/storefront/owner/overview');
  assert(guest.status === 401, `Guest owner overview refused (got ${guest.status})`);

  const fLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = fLogin.data?.token;
  const fOrg = fLogin.data?.tenant?.id;
  const rLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rLogin.data?.token;
  const rOrg = rLogin.data?.tenant?.id;
  assert(Boolean(ft && rt), 'Founder + retail logins (dev)');

  const retailOv = await req(base, '/api/storefront/owner/overview', { token: rt, orgId: rOrg });
  assert(retailOv.status === 403, `Retail tenant barred from owner console (got ${retailOv.status})`);
  const retailPatch = await req(base, '/api/storefront/owner/programs/phonepro', { method: 'PATCH', body: { priceDzd: 1 }, token: rt, orgId: rOrg });
  assert(retailPatch.status === 403, `Retail cannot edit prices (got ${retailPatch.status})`);

  const trialRes = await req(base, '/api/storefront/programs/phonepro/trial', { method: 'POST', body: {}, token: ft, orgId: fOrg });
  assert(trialRes.status === 201, `Founder trial created for console demo (got ${trialRes.status})`);
  const licId = trialRes.data?.license?.id;

  const ovLive = await req(base, '/api/storefront/owner/overview', { token: ft, orgId: fOrg });
  assert(ovLive.status === 200 && ovLive.data?.ok === true, `Founder overview 200 (got ${ovLive.status})`);
  const kpis = ovLive.data?.overview?.kpis || {};
  assert(kpis.customers >= 1 && kpis.activeTrials >= 1, `Live KPIs count the trial (customers=${kpis.customers})`);
  assert((ovLive.data?.overview?.programs || []).length >= 6, 'Live overview carries catalog');

  const badPrice = await req(base, '/api/storefront/owner/programs/phonepro', { method: 'PATCH', body: { priceDzd: 0 }, token: ft, orgId: fOrg });
  assert(badPrice.status === 400, `Invalid price → 400 (got ${badPrice.status})`);
  const missProg = await req(base, '/api/storefront/owner/programs/nope', { method: 'PATCH', body: { priceDzd: 1000 }, token: ft, orgId: fOrg });
  assert(missProg.status === 404, `Unknown program → 404 (got ${missProg.status})`);

  const patched = await req(base, '/api/storefront/owner/programs/phonepro', { method: 'PATCH', body: { priceDzd: 22222, version: '9.9.9' }, token: ft, orgId: fOrg });
  assert(patched.status === 200 && patched.data?.program?.priceDzd === 22222 && patched.data?.program?.sample === false, `Program patched live (got ${patched.status})`);

  const pub = await req(base, '/api/storefront/programs');
  const pubPhone = (pub.data?.programs || []).find((p) => p.id === 'phonepro');
  assert(pubPhone?.priceDzd === 22222 && pubPhone?.version === '9.9.9', 'Public storefront reflects the new price/version immediately');

  const ghostTenant = await req(base, '/api/storefront/owner/licenses/issue', { method: 'POST', body: { programId: 'phonepro', tenantId: 'tnt-ghost' }, token: ft, orgId: fOrg });
  assert(ghostTenant.status === 404, `Issue to unknown tenant → 404 (got ${ghostTenant.status})`);

  const issued = await req(base, '/api/storefront/owner/licenses/issue', { method: 'POST', body: { programId: 'phonepro', tenantId: fOrg, months: 12, deviceLabel: 'PC المكتب' }, token: ft, orgId: fOrg });
  assert(issued.status === 200 && issued.data?.mode === 'converted' && issued.data?.license?.id === licId, `Trial converted live (got ${issued.status}/${issued.data?.mode})`);

  const mine = await req(base, '/api/storefront/my-licenses', { token: ft, orgId: fOrg });
  const mineLic = (mine.data?.licenses || []).find((l) => l.id === licId);
  assert(mineLic?.effectiveStatus === 'active' && mineLic?.deviceLabel === 'PC المكتب', 'Customer account shows active license with bound device');

  const storeText = existsSync(`${DATA_DIR}/store.json`) ? readFileSync(`${DATA_DIR}/store.json`, 'utf8') : '';
  assert(storeText.includes('storefront.program_updated') && storeText.includes('storefront.license_issued'), 'Owner actions recorded in audit trail');
} catch (err) {
  assert(false, `Live scenario threw: ${err?.message || err}`);
  console.log(serverLog.slice(-1500));
} finally {
  child.kill('SIGTERM');
}

console.log(`\n${passed + failed} assertions · ${passed} passed · ${failed} failed`);
if (failed > 0) process.exit(1);
