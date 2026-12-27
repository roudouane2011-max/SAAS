#!/usr/bin/env node
/**
 * Wave 9A — EL GOLEA DEV storefront verification (public catalog + trials).
 * Sections: 1 static wiring · 2 unit (catalog seeding + trial licensing)
 * · 3 live dev server (:3116) — public browsing without auth, trial gating
 * (401 guest / 201 signed-in / 409 duplicate), audit trail.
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
console.log('\n1. Static — storefront view, nav, API, routes, catalog');
const viewSrc = read('src/components/platform/DevStoreView.tsx');
assert(/export const DevStoreView/.test(viewSrc), 'DevStoreView exported');
assert(viewSrc.includes('getStorefrontPrograms') && !viewSrc.includes('startProgramTrial'), 'Internal store uses catalog API only; trial/buy live on public store (owner decision 2026-12-27)');
assert(viewSrc.includes('إدارة الكتالوج'), 'Internal store labelled catalog management only');
assert(readTypes().includes("'dev_store'"), "NavTab includes 'dev_store'");
assert(readTypes().includes('interface StoreProgram'), 'StoreProgram type declared');
assert(readApi().includes('getStorefrontPrograms'), 'api.getStorefrontPrograms present');
assert(readApi().includes('startProgramTrial'), 'api.startProgramTrial present');
assert(read('src/components/shell/Sidebar.tsx').includes("id: 'dev_store'"), 'Sidebar nav item present');
assert(read('src/App.tsx').includes('DevStoreView'), 'App.tsx lazy-wires the storefront');
assert(read('src/components/shell/Header.tsx').includes('dev_store:'), 'Header title entry present');
const indexSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
assert(indexSrc.includes("app.get('/api/storefront/programs'"), 'Public catalog route present');
assert(indexSrc.includes("app.post('/api/storefront/programs/:id/trial'"), 'Trial route present');
assert(read('server/core/db.mjs').includes("'storePrograms'") && read('server/core/db.mjs').includes("'programLicenses'"), 'db.mjs preserves both collections');
assert((['server/core/seed.mjs','server/core/seed/tenants.mjs','server/core/seed/plans-ops.mjs','server/core/seed/commerce.mjs','server/core/seed/school.mjs','server/core/seed/accounting.mjs','server/core/seed/clinic.mjs','server/core/seed/delivery-market.mjs','server/core/seed/platform.mjs'].map(p=>read(p)).join('\n')).includes('programLicenses: []'), 'seed.mjs initializes collections');
const sfSrc = read('server/services/storefront.mjs');
assert(sfSrc.includes('export const TRIAL_DAYS = 7'), 'Trial length is 7 days');

/* ---------------- 2. Unit — catalog + trial logic ---------------- */
console.log('\n2. Unit — catalog seeding + trial licensing rules');
const sf = await import('../server/services/storefront.mjs');

const store = {};
assert(sf.ensureStorefrontStore(store) === true, 'First ensure seeds the catalog');
assert(store.storePrograms.length === 11, `11 programs seeded (got ${store.storePrograms.length})`);
assert(sf.ensureStorefrontStore(store) === false, 'Second ensure does not reseed');
const list = sf.listStorefrontPrograms(store);
assert(list[0].id === 'phonepro' && list[0].priceDzd === 9000 && list[0].sample === false, 'PhonePro first, sample price flagged');
assert(new Set(list.map((p) => p.category)).size === 7, 'Seven categories covered');
assert(sf.getStorefrontProgram(store, 'gaming')?.category === 'ترفيه', 'Gaming lounge program in catalog');
// Append-only growth: a store seeded before gaming existed gains it once,
// owner edits untouched.
const legacy = { storePrograms: store.storePrograms.filter((p) => p.id !== 'gaming').map((p) => ({ ...p })), programLicenses: [], storefrontSeeded: true };
legacy.storePrograms[0].priceDzd = 99999; legacy.storePrograms[0].sample = false;
sf.ensureStorefrontStore(legacy);
assert(legacy.storePrograms.length === 11 && legacy.storePrograms.some((p) => p.id === 'gaming'), 'Legacy store gains gaming program once');
assert(legacy.storePrograms[0].priceDzd === 99999, 'Owner-edited price untouched by append');
sf.ensureStorefrontStore(legacy);
assert(legacy.storePrograms.length === 11, 'Append does not duplicate');
assert(sf.getStorefrontProgram(store, 'clinicpro')?.name === 'ClinicPro', 'getStorefrontProgram finds ClinicPro');
assert(sf.getStorefrontProgram(store, 'nope') === null, 'Unknown program → null');

const lic = sf.startProgramTrial(store, { programId: 'phonepro', tenantId: 'tnt-retail', userEmail: 'retail@nokhba.vip' });
assert(lic.status === 'trial' && lic.source === 'storefront-trial', 'Trial license created with source tag');
const spanDays = (Date.parse(lic.endsAt) - Date.parse(lic.startedAt)) / 86400000;
assert(Math.abs(spanDays - 7) < 0.01, `Trial spans 7 days (got ${spanDays.toFixed(2)})`);

let dupCode = '';
try { sf.startProgramTrial(store, { programId: 'phonepro', tenantId: 'tnt-retail' }); } catch (e) { dupCode = e.code; }
assert(dupCode === 'trial_exists', 'Duplicate active trial → trial_exists');

const other = sf.startProgramTrial(store, { programId: 'phonepro', tenantId: 'tnt-school' });
assert(other.tenantId === 'tnt-school', 'Different tenant may trial the same program');

let nfCode = '';
try { sf.startProgramTrial(store, { programId: 'nope', tenantId: 'tnt-retail' }); } catch (e) { nfCode = e.code; }
assert(nfCode === 'program_not_found', 'Unknown program trial → program_not_found');

/* ---------------- 3. Live dev server (:3116) ---------------- */
console.log('\n3. Live dev server (:3116) — public catalog, trial gating, audit');

async function req(base, p, { method = 'GET', body, token, orgId } = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const res = await fetch(`${base}${p}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

const DATA_DIR = `/tmp/elgolea-9a-dev-${Date.now()}`;
const child = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: '3116', HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });

const base = 'http://127.0.0.1:3116';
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
  assert(up, 'Dev server up on :3116');

  const pub = await req(base, '/api/storefront/programs');
  assert(pub.status === 200 && pub.data?.ok === true, `Public catalog without auth (got ${pub.status})`);
  assert(pub.data?.programs?.length === 11, `Catalog returns 11 programs (got ${pub.data?.programs?.length})`);
  assert(pub.data?.trialDays === 7, 'Catalog advertises 7-day trial');
  assert(pub.data?.categories?.length === 7, 'Catalog carries 7 categories');
  const phonepro = pub.data.programs.find((p) => p.id === 'phonepro');
  assert(phonepro && phonepro.priceDzd === 9000 && phonepro.sample === false && phonepro.featsAr.length === 3, 'PhonePro card data complete (price, sample flag, features)');

  const one = await req(base, '/api/storefront/programs/smartstore');
  assert(one.status === 200 && one.data?.program?.name === 'SMART STORE PRO', 'Public program detail resolves');
  const missing = await req(base, '/api/storefront/programs/nope');
  assert(missing.status === 404, `Unknown program detail → 404 (got ${missing.status})`);

  const guestTrial = await req(base, '/api/storefront/programs/phonepro/trial', { method: 'POST', body: {} });
  assert(guestTrial.status === 401, `Guest trial start refused (got ${guestTrial.status})`);

  const fLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = fLogin.data?.token;
  const fOrg = fLogin.data?.tenant?.id;
  assert(Boolean(ft), 'Founder login (dev)');

  const trial = await req(base, '/api/storefront/programs/phonepro/trial', { method: 'POST', body: {}, token: ft, orgId: fOrg });
  assert(trial.status === 201 && trial.data?.license?.status === 'trial' && trial.data?.license?.programId === 'phonepro', `Trial started signed-in (got ${trial.status})`);
  assert(Date.parse(trial.data?.license?.endsAt) > Date.now(), 'Trial ends in the future');

  const dup = await req(base, '/api/storefront/programs/phonepro/trial', { method: 'POST', body: {}, token: ft, orgId: fOrg });
  assert(dup.status === 409 && dup.data?.license?.status === 'trial', `Duplicate trial → 409 with existing license (got ${dup.status})`);

  const nf = await req(base, '/api/storefront/programs/nope/trial', { method: 'POST', body: {}, token: ft, orgId: fOrg });
  assert(nf.status === 404, `Trial of unknown program → 404 (got ${nf.status})`);

  const rLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rLogin.data?.token;
  const rOrg = rLogin.data?.tenant?.id;
  const trial2 = await req(base, '/api/storefront/programs/smartstore/trial', { method: 'POST', body: {}, token: rt, orgId: rOrg });
  assert(trial2.status === 201 && trial2.data?.license?.tenantId === rOrg, 'Tenant user starts their own trial');

  const storeText = existsSync(`${DATA_DIR}/store.json`) ? readFileSync(`${DATA_DIR}/store.json`, 'utf8') : '';
  assert(storeText.includes('storefront.trial_started'), 'Trial starts recorded in audit trail');
  assert(storeText.includes('"programLicenses"'), 'Licenses persisted in store.json');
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
