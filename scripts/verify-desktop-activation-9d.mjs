#!/usr/bin/env node
/**
 * Wave 9D — desktop activation + installer manifest verification.
 * Sections: 1 static wiring · 2 unit (fingerprint rules, bind/refresh/
 * transfer lifecycle, 8D token payload, manifest publish/clear) ·
 * 3 live dev server (:3120) — auth guards, activation lifecycle, public
 * manifest reflection, audit trail.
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
console.log('\n1. Static — activation route, client lib, Tauri command, UI honesty');
const indexSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
assert(indexSrc.includes("app.post('/api/storefront/licenses/activate'"), 'activate route present');
assert(indexSrc.includes("app.get('/api/storefront/programs/:id/installer'"), 'installer manifest route present');
assert(indexSrc.includes('storefront.license_activated'), 'activation audit action wired');
assert(read('server/services/storefront.mjs').includes('activateProgramLicense'), 'activateProgramLicense in storefront.mjs');
assert(read('server/sync/offlineLicense.mjs').includes('deviceFingerprint'), '8D token payload carries fingerprint (additive)');
const clientSrc = read('src/lib/desktopActivation.ts');
assert(clientSrc.includes('activateThisDevice') && clientSrc.includes('collectDeviceFingerprint'), 'desktopActivation client exports activation flow');
assert(clientSrc.includes('device_fingerprint_material'), 'client asks Tauri for machine material');
assert(read('src-tauri/src/lib.rs').includes('device_fingerprint_material'), 'Tauri command defined in lib.rs');
assert(readApi().includes('activateProgramLicense'), 'api.activateProgramLicense present');
assert(readApi().includes('getInstallerManifest'), 'api.getInstallerManifest present');
const mpv = read('src/components/portal/MyProgramsView.tsx');
assert(mpv.includes('installerSha256') && mpv.includes('deviceFingerprintHint'), 'Customer account shows fingerprint + activation hint');
assert(mpv.includes('بصمة SHA-256'), 'Downloads copy names the SHA-256 fingerprint (honest, no fake "signed")');
assert(read('src/components/portal/OwnerLicensingView.tsx').includes('installerSha256'), 'Owner editor carries installer SHA-256 field');

/* ---------------- 2. Unit — activation lifecycle + manifest ---------------- */
console.log('\n2. Unit — fingerprint rules, binding lifecycle, token, manifest');
const sf = await import('../server/services/storefront.mjs');
const { verifyOfflineLicense } = await import('../server/sync/offlineLicense.mjs');
const code = (fn) => { try { fn(); return ''; } catch (e) { return e.code || ''; } };
const FP_A = 'a'.repeat(64);
const FP_B = 'b'.repeat(64);
const FP_C = 'c'.repeat(64);
const FP_D = 'd'.repeat(64);
const FP_E = 'e'.repeat(64);

assert(sf.normalizeDeviceFingerprint(FP_A.toUpperCase()) === FP_A, 'Fingerprint normalized to lowercase');
assert(code(() => sf.normalizeDeviceFingerprint('short')) === 'invalid_fingerprint', 'Short fingerprint → invalid_fingerprint');
assert(code(() => sf.normalizeDeviceFingerprint('z'.repeat(64))) === 'invalid_fingerprint', 'Non-hex fingerprint → invalid_fingerprint');
assert(sf.fingerprintHint(FP_A) === 'aaaaaaaa…aaaa', 'Fingerprint hint is truncated');
assert(sf.fingerprintHint(null) === null, 'No fingerprint → null hint');

const store = { tenants: [{ id: 'tnt-a', orgNameAr: 'محل النور' }] };
sf.ensureStorefrontStore(store);
const trial = sf.startProgramTrial(store, { programId: 'phonepro', tenantId: 'tnt-a', userEmail: 'a@shop.dz' });

assert(code(() => sf.activateProgramLicense(store, { programId: 'phonepro', tenantId: 'tnt-a', deviceFingerprint: 'nope' })) === 'invalid_fingerprint', 'Bad fingerprint refused before binding');
assert(code(() => sf.activateProgramLicense(store, { programId: 'phonepro', tenantId: 'tnt-ghost', deviceFingerprint: FP_A })) === 'license_not_found', 'No license for tenant → license_not_found');
assert(code(() => sf.activateProgramLicense(store, { programId: 'nope', tenantId: 'tnt-a', deviceFingerprint: FP_A })) === 'program_not_found', 'Unknown program → program_not_found');

const first = sf.activateProgramLicense(store, { programId: 'phonepro', tenantId: 'tnt-a', userEmail: 'a@shop.dz', deviceFingerprint: FP_A, deviceLabel: 'PC المحل' });
assert(first.mode === 'bound' && first.license.deviceFingerprint === FP_A && first.license.deviceLabel === 'PC المحل', 'First activation binds fingerprint + label');
assert(first.effectiveStatus === 'trial', 'Trial activates as trial (desktop trial)');
const verified = verifyOfflineLicense(first.token);
assert(verified.valid && verified.payload.programId === 'phonepro' && verified.payload.licenseId === first.license.id && verified.payload.deviceFingerprint === FP_A, '8D token verifies and carries 9D context');
assert(verified.payload.subscriptionStatus === 'trial', 'Token carries effective trial status');
const graceDays = Math.round((Date.parse(first.expiresAt) - Date.parse(first.issuedAt)) / 86400000);
assert(graceDays === 7, `Offline grace is 7 days (got ${graceDays})`);

const refresh = sf.activateProgramLicense(store, { programId: 'phonepro', tenantId: 'tnt-a', deviceFingerprint: FP_A });
assert(refresh.mode === 'refreshed' && refresh.license.transferCount === 0 && refresh.license.activationCount === 2, 'Same-device re-activation refreshes without transfer');

const moved = sf.activateProgramLicense(store, { programId: 'phonepro', tenantId: 'tnt-a', deviceFingerprint: FP_B, deviceLabel: 'كاشير 2' });
assert(moved.mode === 'transferred' && moved.license.transferCount === 1 && moved.license.deviceFingerprint === FP_B, 'New device counts as transfer #1');
sf.activateProgramLicense(store, { programId: 'phonepro', tenantId: 'tnt-a', deviceFingerprint: FP_C });
sf.activateProgramLicense(store, { programId: 'phonepro', tenantId: 'tnt-a', deviceFingerprint: FP_D });
assert(trial.transferCount === 3, 'Three transfers recorded at the 9B limit');

let limitErr = null;
try { sf.activateProgramLicense(store, { programId: 'phonepro', tenantId: 'tnt-a', deviceFingerprint: FP_E }); } catch (e) { limitErr = e; }
assert(limitErr?.code === 'transfer_limit_reached' && limitErr?.transferLimit === 3, 'Fourth device → transfer_limit_reached at cap 3');
assert(trial.deviceFingerprint === FP_D, 'Refused activation leaves binding untouched');
const stillOk = sf.activateProgramLicense(store, { programId: 'phonepro', tenantId: 'tnt-a', deviceFingerprint: FP_D });
assert(stillOk.mode === 'refreshed', 'Bound device still refreshes after limit refusal');

// Expired license refuses activation
const old = sf.startProgramTrial(store, { programId: 'clinicpro', tenantId: 'tnt-a' });
old.endsAt = new Date(Date.now() - 1000).toISOString();
assert(code(() => sf.activateProgramLicense(store, { programId: 'clinicpro', tenantId: 'tnt-a', deviceFingerprint: FP_A })) === 'license_expired', 'Expired-by-clock trial → license_expired');

// Installer manifest lifecycle
let manifest = sf.installerManifestFor(store, 'phonepro');
assert(manifest.available === false && manifest.sha256 === null && manifest.integrity === 'sha256', 'Manifest starts unavailable (honest)');
assert(code(() => sf.installerManifestFor(store, 'nope')) === 'program_not_found', 'Unknown program manifest → program_not_found');
const SHA = 'f'.repeat(64);
assert(code(() => sf.updateStoreProgram(store, 'phonepro', { installerSha256: 'xyz' })) === 'invalid_sha256', 'Bad SHA-256 → invalid_sha256');
assert(code(() => sf.updateStoreProgram(store, 'phonepro', { installerUrl: 'http://insecure.example/app.exe' })) === 'invalid_installer_url', 'http URL → invalid_installer_url');
assert(code(() => sf.updateStoreProgram(store, 'phonepro', { installerSizeMb: -3 })) === 'invalid_installer_size', 'Negative size → invalid_installer_size');
sf.updateStoreProgram(store, 'phonepro', { installerSha256: SHA, installerUrl: 'https://cdn.elgolea.dz/PhonePro-2.4.1.exe', installerSizeMb: 86.5 });
manifest = sf.installerManifestFor(store, 'phonepro');
assert(manifest.available === true && manifest.sha256 === SHA && manifest.sizeMb === 86.5 && Boolean(manifest.publishedAt), 'Published manifest goes live with timestamp');
sf.updateStoreProgram(store, 'phonepro', { installerSha256: '' });
manifest = sf.installerManifestFor(store, 'phonepro');
assert(manifest.available === false && manifest.publishedAt === null, 'Clearing the fingerprint unpublishes the manifest');

// my-licenses read model: hint present, raw fingerprint stripped
const mine = sf.listTenantLicenses(store, 'tnt-a').find((l) => l.id === trial.id);
assert(mine.deviceFingerprintHint === 'dddddddd…dddd' && mine.deviceFingerprint === undefined, 'Account read model exposes hint, strips raw fingerprint');
assert(mine.activationCount >= 5 && Boolean(mine.lastActivatedAt), 'Activation counters visible in account model');

/* ---------------- 3. Live dev server (:3120) ---------------- */
console.log('\n3. Live dev server (:3120) — guards, lifecycle, manifest, audit');

async function req(base, p, { method = 'GET', body, token, orgId } = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const res = await fetch(`${base}${p}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

const DATA_DIR = `/tmp/elgolea-9d-dev-${Date.now()}`;
const child = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: '3120', HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });

const base = 'http://127.0.0.1:3120';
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
  assert(up, 'Dev server up on :3120');

  const guest = await req(base, '/api/storefront/licenses/activate', { method: 'POST', body: { programId: 'phonepro', deviceFingerprint: FP_A } });
  assert(guest.status === 401, `Guest activation refused (got ${guest.status})`);

  const fLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = fLogin.data?.token;
  const fOrg = fLogin.data?.tenant?.id;
  const rLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rLogin.data?.token;
  const rOrg = rLogin.data?.tenant?.id;
  assert(Boolean(ft && rt), 'Founder + retail logins (dev)');

  const noLicense = await req(base, '/api/storefront/licenses/activate', { method: 'POST', body: { programId: 'phonepro', deviceFingerprint: FP_A }, token: rt, orgId: rOrg });
  assert(noLicense.status === 404, `Retail without license → 404 (got ${noLicense.status})`);

  const trialRes = await req(base, '/api/storefront/programs/phonepro/trial', { method: 'POST', body: {}, token: ft, orgId: fOrg });
  assert(trialRes.status === 201, `Founder trial created (got ${trialRes.status})`);
  const licId = trialRes.data?.license?.id;

  const badFp = await req(base, '/api/storefront/licenses/activate', { method: 'POST', body: { programId: 'phonepro', deviceFingerprint: 'zz' }, token: ft, orgId: fOrg });
  assert(badFp.status === 400, `Bad fingerprint → 400 (got ${badFp.status})`);

  const act1 = await req(base, '/api/storefront/licenses/activate', { method: 'POST', body: { programId: 'phonepro', deviceFingerprint: FP_A, deviceLabel: 'PC المكتب' }, token: ft, orgId: fOrg });
  assert(act1.status === 200 && act1.data?.activation?.mode === 'bound' && act1.data?.activation?.license?.id === licId, `First activation bound (got ${act1.status}/${act1.data?.activation?.mode})`);
  assert(String(act1.data?.activation?.token || '').startsWith('elglic1.'), 'Activation returns an 8D offline token');
  assert(act1.data?.activation?.graceDays === 7, 'Grace window advertised as 7 days');

  const act2 = await req(base, '/api/storefront/licenses/activate', { method: 'POST', body: { programId: 'phonepro', deviceFingerprint: FP_A }, token: ft, orgId: fOrg });
  assert(act2.data?.activation?.mode === 'refreshed', 'Same device refreshes live');

  const act3 = await req(base, '/api/storefront/licenses/activate', { method: 'POST', body: { programId: 'phonepro', deviceFingerprint: FP_B, deviceLabel: 'كاشير الفرع' }, token: ft, orgId: fOrg });
  assert(act3.data?.activation?.mode === 'transferred' && act3.data?.activation?.license?.transferCount === 1, 'New device transferred live (count 1)');

  const manifestBefore = await req(base, '/api/storefront/programs/phonepro/installer');
  assert(manifestBefore.status === 200 && manifestBefore.data?.manifest?.available === false, 'Public manifest honestly unavailable before publish');
  const manifest404 = await req(base, '/api/storefront/programs/nope/installer');
  assert(manifest404.status === 404, `Unknown program manifest → 404 (got ${manifest404.status})`);

  const retailPatch = await req(base, '/api/storefront/owner/programs/phonepro', { method: 'PATCH', body: { installerSha256: SHA, installerUrl: 'https://cdn.elgolea.dz/PhonePro.exe' }, token: rt, orgId: rOrg });
  assert(retailPatch.status === 403, `Retail cannot publish installers (got ${retailPatch.status})`);

  const badSha = await req(base, '/api/storefront/owner/programs/phonepro', { method: 'PATCH', body: { installerSha256: 'xyz' }, token: ft, orgId: fOrg });
  assert(badSha.status === 400, `Bad SHA-256 patch → 400 (got ${badSha.status})`);

  const patched = await req(base, '/api/storefront/owner/programs/phonepro', { method: 'PATCH', body: { installerSha256: SHA, installerUrl: 'https://cdn.elgolea.dz/PhonePro-2.4.1.exe', installerSizeMb: 86.5 }, token: ft, orgId: fOrg });
  assert(patched.status === 200 && patched.data?.program?.installerSha256 === SHA, `Owner publishes installer live (got ${patched.status})`);

  const manifestAfter = await req(base, '/api/storefront/programs/phonepro/installer');
  const m = manifestAfter.data?.manifest || {};
  assert(manifestAfter.status === 200 && m.available === true && m.sha256 === SHA && m.sizeMb === 86.5, 'Public manifest reflects published fingerprint immediately');

  const mine = await req(base, '/api/storefront/my-licenses', { token: ft, orgId: fOrg });
  const mineLic = (mine.data?.licenses || []).find((l) => l.id === licId);
  assert(mineLic?.deviceFingerprintHint === 'bbbbbbbb…bbbb' && mineLic?.deviceFingerprint === undefined, 'Account shows hint only (raw fingerprint stripped)');
  assert(mineLic?.program?.installerSha256 === SHA, 'Account program join carries published fingerprint');
  assert(Boolean(mineLic?.lastActivatedAt) && mineLic?.activationCount === 3, 'Activation counters persisted in account model');

  const storeText = existsSync(`${DATA_DIR}/store.json`) ? readFileSync(`${DATA_DIR}/store.json`, 'utf8') : '';
  assert(storeText.includes('storefront.license_activated'), 'Activations recorded in audit trail');
} catch (err) {
  assert(false, `Live scenario threw: ${err?.message || err}`);
  console.log(serverLog.slice(-1500));
} finally {
  child.kill('SIGTERM');
}

console.log(`\n${passed + failed} assertions · ${passed} passed · ${failed} failed`);
if (failed > 0) process.exit(1);
