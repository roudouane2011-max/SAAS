#!/usr/bin/env node
/**
 * Wave 9B — EL GOLEA DEV customer account verification.
 * Sections: 1 static wiring · 2 unit (license reading, device link/transfer
 * rules) · 3 live dev server (:3118) — tenant isolation, device lifecycle,
 * transfer-limit enforcement, audit trail.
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
console.log('\n1. Static — customer account view, nav, API, routes');
const viewSrc = read('src/components/portal/MyProgramsView.tsx');
assert(/export const MyProgramsView/.test(viewSrc), 'MyProgramsView exported');
assert(viewSrc.includes('getMyLicenses') && viewSrc.includes('linkLicenseDevice') && viewSrc.includes('transferLicenseDevice'), 'View uses licenses + device API');
assert(viewSrc.includes('glass-card') && viewSrc.includes('glass-panel'), 'View born glassy (9A.1 utilities)');
assert(readTypes().includes("'my_programs'"), "NavTab includes 'my_programs'");
assert(readApi().includes('getMyLicenses'), 'api.getMyLicenses present');
assert(readApi().includes('transferLicenseDevice'), 'api.transferLicenseDevice present');
assert(read('src/components/shell/Sidebar.tsx').includes("id: 'my_programs'"), 'Sidebar nav item present');
assert(read('src/App.tsx').includes('MyProgramsView'), 'App.tsx lazy-wires the account view');
const indexSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
assert(indexSrc.includes("app.get('/api/storefront/my-licenses'"), 'my-licenses route present');
assert(indexSrc.includes("app.post('/api/storefront/licenses/:id/device'"), 'device link route present');
assert(indexSrc.includes("app.post('/api/storefront/licenses/:id/transfer'"), 'device transfer route present');

/* ---------------- 2. Unit — license + device rules ---------------- */
console.log('\n2. Unit — license reading, effective status, device rules');
const sf = await import('../server/services/storefront.mjs');
assert(sf.LICENSE_TRANSFER_LIMIT === 3, 'Transfer limit is 3');

const store = {};
sf.ensureStorefrontStore(store);
const lic = sf.startProgramTrial(store, { programId: 'phonepro', tenantId: 'tnt-a' });
const mine = sf.listTenantLicenses(store, 'tnt-a');
assert(mine.length === 1 && mine[0].program?.name === 'PhonePro', 'listTenantLicenses joins program record');
assert(mine[0].effectiveStatus === 'trial' && mine[0].daysRemaining >= 13 && mine[0].daysRemaining <= 14, `Fresh trial reads daysRemaining≈14 (got ${mine[0].daysRemaining})`);
assert(sf.listTenantLicenses(store, 'tnt-b').length === 0, 'Other tenant sees none of it');

// Expired-by-clock trial reads expired without mutating the stored record
const past = sf.startProgramTrial(store, { programId: 'clinicpro', tenantId: 'tnt-a' });
past.endsAt = new Date(Date.now() - 1000).toISOString();
const mine2 = sf.listTenantLicenses(store, 'tnt-a');
assert(mine2.find((l) => l.id === past.id)?.effectiveStatus === 'expired', 'Past-endsAt trial reads effectiveStatus=expired');
assert(past.status === 'trial', 'Stored status untouched by read computation');

// Device rules
const code = (fn) => { try { fn(); return ''; } catch (e) { return e.code || ''; } };
assert(code(() => sf.linkLicenseDevice(store, { licenseId: lic.id, tenantId: 'tnt-a', deviceLabel: '  ' })) === 'device_label_required', 'Empty device label → device_label_required');
assert(code(() => sf.linkLicenseDevice(store, { licenseId: 'nope', tenantId: 'tnt-a', deviceLabel: 'PC' })) === 'license_not_found', 'Unknown license → license_not_found');
assert(code(() => sf.linkLicenseDevice(store, { licenseId: lic.id, tenantId: 'tnt-b', deviceLabel: 'PC' })) === 'license_not_found', 'Other tenant link → license_not_found (no leak)');
assert(code(() => sf.transferLicenseDevice(store, { licenseId: lic.id, tenantId: 'tnt-a', deviceLabel: 'PC 2' })) === 'device_not_bound', 'Transfer before bind → device_not_bound');

const linked = sf.linkLicenseDevice(store, { licenseId: lic.id, tenantId: 'tnt-a', deviceLabel: 'حاسوب المحل' });
assert(linked.deviceLabel === 'حاسوب المحل' && Boolean(linked.deviceBoundAt), 'Device linked with timestamp');
assert(code(() => sf.linkLicenseDevice(store, { licenseId: lic.id, tenantId: 'tnt-a', deviceLabel: 'آخر' })) === 'device_already_bound', 'Second link → device_already_bound');

const moved = sf.transferLicenseDevice(store, { licenseId: lic.id, tenantId: 'tnt-a', deviceLabel: 'كاشير 2' });
assert(moved.deviceLabel === 'كاشير 2' && moved.transferCount === 1, 'Transfer moves device + counts');
sf.transferLicenseDevice(store, { licenseId: lic.id, tenantId: 'tnt-a', deviceLabel: 'كاشير 3' });
sf.transferLicenseDevice(store, { licenseId: lic.id, tenantId: 'tnt-a', deviceLabel: 'كاشير 4' });
assert(lic.transferCount === 3, 'Three transfers recorded');
assert(code(() => sf.transferLicenseDevice(store, { licenseId: lic.id, tenantId: 'tnt-a', deviceLabel: 'كاشير 5' })) === 'transfer_limit_reached', 'Fourth transfer → transfer_limit_reached');
assert(lic.deviceLabel === 'كاشير 4', 'Refused transfer leaves binding untouched');

/* ---------------- 3. Live dev server (:3118) ---------------- */
console.log('\n3. Live dev server (:3118) — isolation, device lifecycle, audit');

async function req(base, p, { method = 'GET', body, token, orgId } = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const res = await fetch(`${base}${p}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

const DATA_DIR = `/tmp/elgolea-9b-dev-${Date.now()}`;
const child = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: '3118', HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });

const base = 'http://127.0.0.1:3118';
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
  assert(up, 'Dev server up on :3118');

  const guest = await req(base, '/api/storefront/my-licenses');
  assert(guest.status === 401, `Guest my-licenses refused (got ${guest.status})`);

  const fLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = fLogin.data?.token;
  const fOrg = fLogin.data?.tenant?.id;
  const rLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rLogin.data?.token;
  const rOrg = rLogin.data?.tenant?.id;
  assert(Boolean(ft && rt), 'Founder + retail logins (dev)');

  const trial = await req(base, '/api/storefront/programs/phonepro/trial', { method: 'POST', body: {}, token: ft, orgId: fOrg });
  assert(trial.status === 201, `Founder trial created (got ${trial.status})`);
  const licId = trial.data?.license?.id;

  const mineLive = await req(base, '/api/storefront/my-licenses', { token: ft, orgId: fOrg });
  const found = (mineLive.data?.licenses || []).find((l) => l.id === licId);
  assert(mineLive.status === 200 && Boolean(found), 'Founder sees own license live');
  assert(found?.effectiveStatus === 'trial' && found?.program?.name === 'PhonePro' && found?.transferCount === 0, 'License payload joined + computed');
  assert(mineLive.data?.transferLimit === 3, 'Transfer limit advertised to account view');

  const otherView = await req(base, '/api/storefront/my-licenses', { token: rt, orgId: rOrg });
  assert(!(otherView.data?.licenses || []).some((l) => l.id === licId), 'Retail cannot see founder license (isolation)');

  const stolen = await req(base, `/api/storefront/licenses/${licId}/device`, { method: 'POST', body: { deviceLabel: 'PC غريب' }, token: rt, orgId: rOrg });
  assert(stolen.status === 404, `Cross-tenant device link → 404 (got ${stolen.status})`);

  const emptyLabel = await req(base, `/api/storefront/licenses/${licId}/device`, { method: 'POST', body: { deviceLabel: '  ' }, token: ft, orgId: fOrg });
  assert(emptyLabel.status === 400, `Empty device label → 400 (got ${emptyLabel.status})`);

  const link = await req(base, `/api/storefront/licenses/${licId}/device`, { method: 'POST', body: { deviceLabel: 'حاسوب المحل' }, token: ft, orgId: fOrg });
  assert(link.status === 200 && link.data?.license?.deviceLabel === 'حاسوب المحل', `Device linked live (got ${link.status})`);

  const relink = await req(base, `/api/storefront/licenses/${licId}/device`, { method: 'POST', body: { deviceLabel: 'آخر' }, token: ft, orgId: fOrg });
  assert(relink.status === 409, `Second link → 409 (got ${relink.status})`);

  let last;
  for (const label of ['كاشير 2', 'كاشير 3', 'كاشير 4']) {
    last = await req(base, `/api/storefront/licenses/${licId}/transfer`, { method: 'POST', body: { deviceLabel: label }, token: ft, orgId: fOrg });
    assert(last.status === 200, `Transfer to ${label} ok (count ${last.data?.license?.transferCount})`);
  }
  const overLimit = await req(base, `/api/storefront/licenses/${licId}/transfer`, { method: 'POST', body: { deviceLabel: 'كاشير 5' }, token: ft, orgId: fOrg });
  assert(overLimit.status === 409 && overLimit.data?.license?.transferCount === 3, `Fourth transfer refused at limit (got ${overLimit.status})`);

  const finalMine = await req(base, '/api/storefront/my-licenses', { token: ft, orgId: fOrg });
  const finalLic = (finalMine.data?.licenses || []).find((l) => l.id === licId);
  assert(finalLic?.deviceLabel === 'كاشير 4' && finalLic?.transferCount === 3, 'Final binding persisted after limit refusal');

  const storeText = existsSync(`${DATA_DIR}/store.json`) ? readFileSync(`${DATA_DIR}/store.json`, 'utf8') : '';
  assert(storeText.includes('storefront.device_linked') && storeText.includes('storefront.device_transferred'), 'Device actions recorded in audit trail');
} catch (err) {
  assert(false, `Live scenario threw: ${err?.message || err}`);
  console.log(serverLog.slice(-1500));
} finally {
  child.kill('SIGTERM');
  setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* gone */ } }, 1500);
}

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===`);
if (failures.length) console.log('Failures:\n' + failures.map((f) => `  - ${f}`).join('\n'));
process.exit(failed ? 1 : 0);
