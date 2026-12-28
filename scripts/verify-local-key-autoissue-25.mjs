#!/usr/bin/env node
/**
 * Wave 25 — cloud licence is the basis; the local-program key is issued
 * automatically with it (owner decision 2026-12-28, no dual activation,
 * no second customer step).
 * Sections: 1 static wiring · 2 unit (auto-issue on trial/manual/purchase,
 * backfill, same key across conversion+renewal, cloud-module exclusion,
 * verify lifecycle incl. grace/expiry/device bind) · 3 live dev server
 * (:3125) — trial response carries the key, account shows it, guest
 * verify-local-key works with the key alone, wrong key refused, host
 * separation allowlist, audit without the key, no plaintext key in store.
 */
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import http from 'node:http';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
let passed = 0; let failed = 0;
function assert(cond, label) {
  const n = passed + failed + 1;
  if (cond) { passed++; console.log(`  PASS [${n}] ${label}`); }
  else { failed++; console.log(`  FAIL [${n}] ${label}`); }
}

console.log('\n1. Static — routes, host allowlist, UI');
assert(read('server/routes/storefront.mjs').includes("app.post('/api/storefront/licenses/verify-local-key'"), 'verify-local-key route present');
assert(read('server/security/hostSeparation.mjs').includes('verify-local-key'), 'host separation allowlists verify-local-key');
assert(read('src/components/portal/MyProgramsView.tsx').includes('localActivation'), 'customer account shows the auto-issued key');
assert(read('src/components/portal/MyProgramsView.tsx').includes('صدر تلقائيًا مع ترخيص السحابة'), 'UI copy states automatic issuance with the cloud licence');

console.log('\n2. Unit — auto-issue, stability, verify lifecycle');
const sf = await import('../server/services/storefront.mjs');
const code = (fn) => { try { fn(); return ''; } catch (e) { return e.code || ''; } };
const FP_A = 'a'.repeat(64);

const store = { tenants: [{ id: 'tnt-a', orgNameAr: 'محل' }, { id: 'tnt-b', orgNameAr: 'عيادة' }] };
sf.ensureStorefrontStore(store);
const trial = sf.startProgramTrial(store, { programId: 'smartstore', tenantId: 'tnt-a', userEmail: 'a@shop.dz' });
assert(Boolean(trial.localKeyIssuedAt) && trial.localKeySource === 'cloud-license-auto', 'Trial auto-issues the local key (no second step)');
const key1 = sf.deriveLocalActivationKey(trial);
assert(/^ELG-SMART-([0-9A-Z]{4}-){4}[0-9A-Z]{4}$/.test(key1), `Key format ELG-SMART-… (${key1.slice(0, 10)}…)`);
assert(sf.deriveLocalActivationKey(trial) === key1, 'Key derivation is stable');
assert(!JSON.stringify(trial).includes(key1), 'No plaintext key stored on the licence record');

const mine = sf.listTenantLicenses(store, 'tnt-a').find((l) => l.id === trial.id);
assert(mine.localActivation?.key === key1 && mine.localActivation.autoIssued === true, 'Customer account model carries the key automatically');
assert(sf.listTenantLicenses(store, 'tnt-b').length === 0, 'Other tenant sees no licences/keys');

// Conversion + renewal keep the SAME key; validity mirrors the cloud licence.
const converted = sf.issueManualLicense(store, { programId: 'smartstore', tenantId: 'tnt-a', months: 12 });
assert(converted.mode === 'converted' && sf.deriveLocalActivationKey(converted.license) === key1, 'Trial→paid conversion keeps the same key');
const endsBefore = converted.license.endsAt;
const extended = sf.issueManualLicense(store, { programId: 'smartstore', tenantId: 'tnt-a', months: 12 });
assert(extended.mode === 'extended' && Date.parse(extended.license.endsAt) > Date.parse(endsBefore)
  && sf.deriveLocalActivationKey(extended.license) === key1, 'Renewal extends validity, same key');

// Paid purchase path (fresh tenant) also auto-issues.
const bought = sf.activateProgramPurchase(store, { programId: 'phonepro', tenantId: 'tnt-b', purchaseMonths: 12, invoiceNo: 'INV-T1', customerEmail: 'b@clinic.dz' });
assert(Boolean(bought.license.localKeyIssuedAt) && /^ELG-PHONE-/.test(sf.deriveLocalActivationKey(bought.license)), 'Paid purchase auto-issues the local key');

// Cloud modules (no local activation) get NO key.
const cloudTrial = sf.startProgramTrial(store, { programId: 'accounting', tenantId: 'tnt-a' });
assert(!cloudTrial.localKeyIssuedAt && sf.localActivationFor(cloudTrial) === null, 'Cloud-only program gets no local key');
assert(code(() => sf.verifyLocalActivationKey(store, { programId: 'accounting', localKey: key1 })) === 'no_local_activation', 'Verify on cloud module → no_local_activation');

// Backfill: a licence predating the decision is stamped by ensure, once.
const legacy = { id: 'lic-legacy-1', programId: 'clinicpro', tenantId: 'tnt-b', status: 'active', source: 'owner-issued-cash', startedAt: new Date().toISOString(), endsAt: new Date(Date.now() + 86400000 * 30).toISOString(), createdAt: new Date().toISOString() };
store.programLicenses.push(legacy);
sf.ensureStorefrontStore(store);
assert(Boolean(legacy.localKeyIssuedAt) && legacy.localKeySource === 'cloud-license-auto-backfill', 'Pre-existing licence backfilled automatically');
const legacyStamp = legacy.localKeyIssuedAt;
sf.ensureStorefrontStore(store);
assert(legacy.localKeyIssuedAt === legacyStamp, 'Backfill is idempotent');

// Verify lifecycle: key alone, wrong key, device bind, grace, expiry.
const v1 = sf.verifyLocalActivationKey(store, { programId: 'smartstore', localKey: key1.toLowerCase() });
assert(v1.valid && v1.status === 'active' && v1.licenseId === trial.id, 'Key alone verifies against the cloud licence');
assert(code(() => sf.verifyLocalActivationKey(store, { programId: 'smartstore', localKey: 'ELG-SMART-0000-0000-0000-0000-0000' })) === 'invalid_local_key', 'Wrong key → invalid_local_key');
assert(code(() => sf.verifyLocalActivationKey(store, { programId: 'phonepro', localKey: key1 })) === 'invalid_local_key', 'Key of another program → invalid_local_key');
const vBind = sf.verifyLocalActivationKey(store, { programId: 'smartstore', localKey: key1, deviceFingerprint: FP_A, deviceLabel: 'كاشير' });
assert(vBind.activation?.mode === 'bound' && String(vBind.activation.token).startsWith('elglic1.'), 'Verify + fingerprint binds device and returns offline token');

const graceLic = sf.issueManualLicense(store, { programId: 'fashion', tenantId: 'tnt-b', months: 1 }).license;
const graceKey = sf.deriveLocalActivationKey(graceLic);
graceLic.endsAt = new Date(Date.now() - 2 * 86400000).toISOString();
const vGrace = sf.verifyLocalActivationKey(store, { programId: 'fashion', localKey: graceKey });
assert(vGrace.valid && vGrace.status === 'grace' && vGrace.graceDaysRemaining >= 4, 'Within 7-day grace the key still verifies');
graceLic.endsAt = new Date(Date.now() - 30 * 86400000).toISOString();
assert(code(() => sf.verifyLocalActivationKey(store, { programId: 'fashion', localKey: graceKey })) === 'license_expired', 'Past grace the cloud licence refuses the key');

// Owner summary: hint only, never the full key.
const summary = sf.summarizeOwnerLicensing(store);
const row = summary.customers.find((r) => r.licenseId === trial.id);
assert(row.hasLocalActivation === true && row.localKeyHint && !JSON.stringify(summary).includes(key1), 'Owner summary shows masked hint only');

console.log('\n3. Live dev server (:3125)');
async function req(base, p, { method = 'GET', body, token, orgId, host } = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  if (host) h.Host = host;
  const res = await fetch(`${base}${p}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}
const DATA_DIR = `/tmp/elgolea-25-dev-${Date.now()}`;
const child = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: '3125', HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });
const base = 'http://127.0.0.1:3125';
try {
  let up = false;
  const start = Date.now();
  while (Date.now() - start < 30000) {
    try { const r = await fetch(`${base}/api/health`); if (r.ok) { up = true; break; } } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  assert(up, 'Dev server up on :3125');
  const login = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = login.data?.token; const fOrg = login.data?.tenant?.id;
  assert(Boolean(ft), 'Founder login (dev)');

  const trialRes = await req(base, '/api/storefront/programs/smartstore/trial', { method: 'POST', body: {}, token: ft, orgId: fOrg });
  const liveKey = trialRes.data?.license?.localActivation?.key || '';
  assert(trialRes.status === 201 && /^ELG-SMART-/.test(liveKey), `Trial response already carries the local key (got ${trialRes.status})`);

  const mineRes = await req(base, '/api/storefront/my-licenses', { token: ft, orgId: fOrg });
  const mineLic = (mineRes.data?.licenses || []).find((l) => l.programId === 'smartstore');
  assert(mineLic?.localActivation?.key === liveKey, 'Account lists the same auto-issued key');

  const guestVerify = await req(base, '/api/storefront/licenses/verify-local-key', { method: 'POST', body: { programId: 'smartstore', localKey: liveKey, deviceFingerprint: FP_A, deviceLabel: 'PC المحل' } });
  assert(guestVerify.status === 200 && guestVerify.data?.valid === true && guestVerify.data?.activation?.mode === 'bound', `Installed program verifies with key alone + binds device (got ${guestVerify.status})`);

  const wrong = await req(base, '/api/storefront/licenses/verify-local-key', { method: 'POST', body: { programId: 'smartstore', localKey: 'ELG-SMART-1111-1111-1111-1111-1111' } });
  assert(wrong.status === 403 && wrong.data?.code === 'invalid_local_key', `Wrong key refused live (got ${wrong.status})`);

  // Raw http: fetch forbids overriding the Host header.
  const rawStatus = (pathName, host, method = 'GET', bodyObj = null) => new Promise((resolve) => {
    const payload = bodyObj ? JSON.stringify(bodyObj) : null;
    const r = http.request({ hostname: '127.0.0.1', port: 3125, path: pathName, method, headers: { host, 'Content-Type': 'application/json', ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}) } },
      (res) => { let d = ''; res.on('data', (c) => { d += c; }); res.on('end', () => resolve({ status: res.statusCode, body: d })); });
    r.on('error', () => resolve({ status: 0, body: '' }));
    if (payload) r.write(payload);
    r.end();
  });
  const storeHost = await rawStatus('/api/storefront/licenses/verify-local-key', 'elgoleadevl.com', 'POST', { programId: 'smartstore', localKey: liveKey });
  assert(storeHost.status === 200 && storeHost.body.includes('"valid":true'), `Store host may verify (allowlisted) (got ${storeHost.status})`);
  const controlOnStore = await rawStatus('/api/storefront/owner/settings', 'elgoleadevl.com');
  assert(controlOnStore.status === 404, `Owner route still 404 on store host (got ${controlOnStore.status})`);

  const programs = await req(base, '/api/storefront/programs');
  const smart = (programs.data?.programs || []).find((p) => p.id === 'smartstore');
  const acct = (programs.data?.programs || []).find((p) => p.id === 'accounting');
  assert(smart?.hasLocalActivation === true && acct?.hasLocalActivation === false, 'Catalog flags local-activation programs honestly');
  assert(!JSON.stringify(programs.data).includes(liveKey), 'Public catalog never carries a customer key');

  const storeText = existsSync(`${DATA_DIR}/store.json`) ? readFileSync(`${DATA_DIR}/store.json`, 'utf8') : '';
  assert(storeText.includes('storefront.local_key_verified') && storeText.includes('storefront.local_key_denied'), 'Verify grant+denial audited');
  assert(!storeText.includes(liveKey), 'Plaintext key absent from the store file');
} catch (err) {
  assert(false, `Live scenario threw: ${err?.message || err}`);
  console.log(serverLog.slice(-1500));
} finally {
  child.kill('SIGTERM');
}
console.log(`\n${passed + failed} assertions · ${passed} passed · ${failed} failed`);
if (failed > 0) process.exit(1);
