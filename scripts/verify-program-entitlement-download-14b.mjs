#!/usr/bin/env node
/**
 * Wave 14B — catalog program ↔ platform entitlement mapping + permanent
 * license-gated downloads.
 * 1 static wiring · 2 unit (mapping, append-only seed, trial/manual/purchase
 *   entitlement sync, grace/expired gate, manifest) · 3 live dev server
 *   (guest/no-license denial, trial opens entitlement, owner upload,
 *   gated download bytes + range, audit, host separation).
 */
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
let passed = 0;
let failed = 0;
function assert(cond, label) {
  if (cond) { passed++; console.log(`  PASS ${label}`); }
  else { failed++; console.error(`  FAIL ${label}`); }
}

console.log('\n1. Static wiring');
const sfSrc = read('server/services/storefront.mjs');
const dlSrc = read('server/services/programDownloads.mjs');
assert(sfSrc.includes('PROGRAM_PLATFORM_MAP') && sfSrc.includes('syncProgramEntitlement'), 'Explicit program→platform mapping + entitlement sync');
assert(read('server/routes/storefront.mjs').includes("app.get('/api/storefront/programs/:id/download'"), 'Stable download route present');
assert(read('server/routes/owner-console.mjs').includes("/release'"), 'Owner release upload route present');
assert(read('server/security/hostSeparation.mjs').includes('download'), 'Host separation allowlists download (customer path)');
assert(dlSrc.includes('512 * 1024 * 1024') && dlSrc.includes("'.exe'"), 'Explicit 512 MB ceiling + extension allowlist');
assert(!read('src/components/portal/MyProgramsView.tsx').includes('installerUrl'), 'Customer account never links the direct installer URL');
assert(read('src/components/portal/MyProgramsView.tsx').includes('downloadProgramInstaller'), 'Customer download uses authenticated gated fetch');
assert(read('src/components/portal/OwnerLicensingView.tsx').includes('uploadOwnerRelease'), 'Owner console uploads releases');
assert(read('server/routes/marketplace.mjs').includes('program_entitlement_via_storefront'), 'Marketplace cannot mint program entitlements');

console.log('\n2. Unit — mapping, seeding, entitlement sync, download gate');
const sf = await import('../server/services/storefront.mjs');
const store = {};
assert(sf.ensureStorefrontStore(store) === true, 'First ensure seeds');
assert(sf.ensureStorefrontStore(store) === false, 'Second ensure is a no-op');
const programs = sf.listStorefrontPrograms(store);
assert(programs.length === 11, 'Catalog has 11 programs');
const expectedNames = ['PhonePro', 'SMART STORE PRO', 'QuincailleriePro', 'ClinicPro', 'ElectroMeublePro', 'EL GOLEA Fashion', 'EL GOLEA Gaming'];
assert(expectedNames.every((n) => programs.some((p) => p.name === n)), 'All 7 catalog names present');
assert(programs.every((p) => p.platformAppId && p.sectorKey && p.entitlementKey === `program:${p.id}` && p.downloadPath === `/api/storefront/programs/${p.id}/download`), 'Every program carries platform/sector/entitlement/download mapping');
assert(programs.every((p) => p.sample === false), 'Final prices, no sample');
const programApps = store.appsCatalog.filter((a) => a.programId);
assert(programApps.length === 11 && programApps.every((a) => a.nameAr === programs.find((p) => p.id === a.programId)?.name), 'Platform catalog has 11 same-named program apps');

// Append-only: legacy live store with owner edits gains mapping/apps, edits kept.
const legacy = {
  storefrontSeeded: true,
  storePrograms: programs.map((p) => ({ ...p })),
  programLicenses: [],
  appsCatalog: [{ id: 'app-bizflow', nameAr: 'BizFlow' }],
  tenantAppSubscriptions: [],
};
legacy.storePrograms[0].priceDzd = 99999;
legacy.storePrograms[0].sample = false;
legacy.storePrograms[0].installerUrl = 'https://cdn.example/PhonePro.exe';
legacy.storePrograms[0].installerSha256 = 'b'.repeat(64);
delete legacy.storePrograms[0].platformAppId;
sf.ensureStorefrontStore(legacy);
assert(legacy.storePrograms[0].priceDzd === 99999 && legacy.storePrograms[0].sample === false, 'Owner price edit preserved by append-only seed');
assert(legacy.appsCatalog.length === 12 && legacy.appsCatalog.some((a) => a.id === 'app-phonepro' && a.priceDzd === 99999), 'Platform app appended mirroring owner price');
const legacyPublic = sf.listStorefrontPrograms(legacy).find((p) => p.id === 'phonepro');
assert(legacyPublic.installerUrl === undefined && legacyPublic.installerAvailable === true, 'Public shape hides direct installer URL');
const manifest = sf.installerManifestFor(legacy, 'phonepro');
assert(manifest.url === '/api/storefront/programs/phonepro/download' && manifest.requiresLicense === true && !JSON.stringify(manifest).includes('cdn.example'), 'Manifest exposes only the gated stable link');

// Trial opens the platform entitlement under the same name.
const trial = sf.startProgramTrial(store, { programId: 'gaming', tenantId: 'tnt-a', userEmail: 'a@example.dz' });
let sub = store.tenantAppSubscriptions.find((x) => x.organizationId === 'tnt-a' && x.appId === 'app-gaming');
assert(sub?.status === 'trial' && sub.programName === 'EL GOLEA Gaming' && sub.sectorKey === 'gaming' && sub.licenseId === trial.id, 'Trial opens same-named platform entitlement');
const mine = sf.listTenantLicenses(store, 'tnt-a')[0];
assert(mine.programName === 'EL GOLEA Gaming' && mine.entitlement?.licenseValid === true && mine.entitlement?.downloadAllowed === false, 'Account shows entitlement (valid, installer unpublished)');

// Download gate: no license / unpublished / granted / grace / expired.
const code = (fn) => { try { fn(); return ''; } catch (e) { return e.code || ''; } };
assert(code(() => sf.authorizeProgramDownload(store, { programId: 'gaming', tenantId: 'tnt-b' })) === 'license_required', 'No license → license_required');
assert(code(() => sf.authorizeProgramDownload(store, { programId: 'gaming', tenantId: 'tnt-a' })) === 'installer_not_published', 'Valid license, unpublished installer → installer_not_published');
sf.publishProgramRelease(store, { programId: 'gaming', fileName: 'Gaming.exe', storedName: 'gaming/x.exe', sizeBytes: 1048576, sha256: 'a'.repeat(64) });
assert(sf.authorizeProgramDownload(store, { programId: 'gaming', tenantId: 'tnt-a' }).entitlement.state === 'active', 'Published + valid license → download granted');
trial.endsAt = new Date(Date.now() - 3 * 86400000).toISOString();
assert(sf.authorizeProgramDownload(store, { programId: 'gaming', tenantId: 'tnt-a' }).entitlement.state === 'grace', 'Within 7-day grace → download granted');
trial.endsAt = new Date(Date.now() - 8 * 86400000).toISOString();
assert(code(() => sf.authorizeProgramDownload(store, { programId: 'gaming', tenantId: 'tnt-a' })) === 'license_expired', 'Past grace → license_expired');
sf.syncProgramEntitlement(store, trial);
sub = store.tenantAppSubscriptions.find((x) => x.organizationId === 'tnt-a' && x.appId === 'app-gaming');
assert(sub.status === 'expired' && sub.access === 'readonly', 'Past-grace entitlement derives expired/read-only');

// Manual issue + paid purchase sync the same entitlement row.
const issued = sf.issueManualLicense(store, { programId: 'clinicpro', tenantId: 'tnt-a', months: 12 });
sub = store.tenantAppSubscriptions.find((x) => x.organizationId === 'tnt-a' && x.appId === 'app-clinicpro');
assert(issued.mode === 'created' && sub?.status === 'active' && sub.programName === 'ClinicPro' && sub.sectorKey === 'clinics', 'Manual issue opens ClinicPro entitlement');
const bought = sf.activateProgramPurchase(store, { programId: 'fashion', tenantId: 'tnt-a', purchaseMonths: 12, invoiceNo: 'INV-T', customerEmail: 'a@example.dz' });
sub = store.tenantAppSubscriptions.find((x) => x.organizationId === 'tnt-a' && x.appId === 'app-fashion');
assert(bought.mode === 'created' && sub?.status === 'active' && sub.programName === 'EL GOLEA Fashion' && sub.shopVertical === 'clothing', 'Paid purchase opens EL GOLEA Fashion entitlement');

console.log('\n3. Live dev server (:3134)');
const DATA_DIR = `/tmp/elgolea-14b-dev-${Date.now()}`;
const child = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: '3134', HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR, PROGRAM_RELEASE_MAX_BYTES: String(1024 * 1024) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });
const base = 'http://127.0.0.1:3134';
async function req(p, { method = 'GET', body, token, orgId, raw, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const res = await fetch(`${base}${p}`, { method, headers: h, body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined });
  const buf = Buffer.from(await res.arrayBuffer());
  let data = null;
  try { data = JSON.parse(buf.toString('utf8')); } catch { /* binary */ }
  return { status: res.status, data, buf, headers: res.headers };
}
function hostStatus(p, host) {
  return new Promise((resolve) => {
    const r = http.request({ hostname: '127.0.0.1', port: 3134, path: p, method: 'GET', headers: { host } }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    r.on('error', () => resolve(0));
    r.end();
  });
}
try {
  let up = false;
  for (let i = 0; i < 100 && !up; i++) {
    try { up = (await fetch(`${base}/api/health`)).ok; } catch { await new Promise((r) => setTimeout(r, 300)); }
  }
  assert(up, 'Dev server up on :3134');

  const catalog = await req('/api/storefront/programs');
  assert(catalog.status === 200 && catalog.data.programs.length === 11, 'Live catalog returns 11 programs');
  assert(catalog.data.programs.every((p) => p.platformAppId && p.downloadPath && p.installerUrl === undefined), 'Live catalog mapped, no direct installer URL');

  const guestDl = await req('/api/storefront/programs/gaming/download');
  assert(guestDl.status === 401 && guestDl.data.code === 'login_required', `Guest download refused 401 (got ${guestDl.status})`);
  assert((await hostStatus('/api/storefront/programs/gaming/download', 'elgoleadevl.com')) === 401, 'Apex host: download route reachable but gated (401, not 404)');
  assert((await hostStatus('/api/storefront/owner/programs/gaming/release', 'elgoleadevl.com')) === 404, 'Apex host: owner release route 404 (separation intact)');

  const rLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rLogin.data?.token;
  const rOrg = rLogin.data?.tenant?.id;
  const fLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = fLogin.data?.token;
  const fOrg = fLogin.data?.tenant?.id;
  assert(Boolean(rt && ft), 'Retail + founder logins (dev)');

  const noLic = await req('/api/storefront/programs/gaming/download', { token: rt, orgId: rOrg });
  assert(noLic.status === 403 && noLic.data.code === 'license_required', `Download without license refused 403 (got ${noLic.status})`);

  const provision = await req('/api/marketplace/provision', { method: 'POST', body: { appId: 'app-gaming' }, token: rt, orgId: rOrg });
  assert(provision.status === 409 && provision.data.code === 'program_entitlement_via_storefront', `Marketplace provision of program app refused 409 (got ${provision.status})`);

  const trialRes = await req('/api/storefront/programs/gaming/trial', { method: 'POST', body: {}, token: rt, orgId: rOrg });
  assert(trialRes.status === 201 && trialRes.data.license.programName === 'EL GOLEA Gaming', `Trial started (got ${trialRes.status})`);
  const myLic = await req('/api/storefront/my-licenses', { token: rt, orgId: rOrg });
  const gamingLic = (myLic.data.licenses || []).find((l) => l.programId === 'gaming');
  assert(gamingLic?.programName === 'EL GOLEA Gaming' && gamingLic.entitlement?.licenseValid === true, 'Account shows EL GOLEA Gaming entitlement');
  const market = await req('/api/marketplace/apps', { token: rt, orgId: rOrg });
  const gamingApp = (market.data.apps || []).find((a) => a.id === 'app-gaming');
  assert(gamingApp?.nameAr === 'EL GOLEA Gaming' && gamingApp.isEnabled === true && gamingApp.entitlement?.status === 'trial', 'Marketplace shows same-named enabled entitlement');

  const unpublished = await req('/api/storefront/programs/gaming/download', { token: rt, orgId: rOrg });
  assert(unpublished.status === 409 && unpublished.data.code === 'installer_not_published', `Valid license, unpublished → 409 (got ${unpublished.status})`);

  const payload = Buffer.from('ELGOLEA-GAMING-INSTALLER-14B\n'.repeat(64));
  const retailUpload = await req('/api/storefront/owner/programs/gaming/release?fileName=Gaming.exe', {
    method: 'POST', raw: payload, token: rt, orgId: rOrg, headers: { 'Content-Type': 'application/octet-stream' },
  });
  assert(retailUpload.status === 403, `Retail cannot upload releases (got ${retailUpload.status})`);
  const badExt = await req('/api/storefront/owner/programs/gaming/release?fileName=evil.sh', {
    method: 'POST', raw: payload, token: ft, orgId: fOrg, headers: { 'Content-Type': 'application/octet-stream' },
  });
  assert(badExt.status === 400, `Bad extension refused 400 (got ${badExt.status})`);
  const tooBig = await req('/api/storefront/owner/programs/gaming/release?fileName=Gaming.exe', {
    method: 'POST', raw: Buffer.alloc(1024 * 1024 + 1, 65), token: ft, orgId: fOrg, headers: { 'Content-Type': 'application/octet-stream' },
  });
  assert(tooBig.status === 413, `Oversized release refused 413 (got ${tooBig.status})`);

  const upload = await req('/api/storefront/owner/programs/gaming/release?fileName=EL-GOLEA-Gaming-1.0.0.exe&version=1.0.0', {
    method: 'POST', raw: payload, token: ft, orgId: fOrg, headers: { 'Content-Type': 'application/octet-stream' },
  });
  const expectedSha = createHash('sha256').update(payload).digest('hex');
  assert(upload.status === 201 && upload.data.program.installerSha256 === expectedSha && upload.data.program.installerAvailable === true, `Owner upload publishes with server SHA-256 (got ${upload.status})`);
  assert(upload.data.program.releaseFile?.storedName === undefined, 'Stored path never exposed');

  const dl = await req('/api/storefront/programs/gaming/download', { token: rt, orgId: rOrg });
  assert(dl.status === 200 && dl.buf.equals(payload), `Licensed download returns exact bytes (got ${dl.status})`);
  assert(dl.headers.get('x-installer-sha256') === expectedSha, 'Download carries SHA-256 header');
  const range = await req('/api/storefront/programs/gaming/download', { token: rt, orgId: rOrg, headers: { Range: 'bytes=0-9' } });
  assert(range.status === 206 && range.buf.length === 10, `Range download 206 (got ${range.status})`);

  const storeText = existsSync(`${DATA_DIR}/store.json`) ? readFileSync(`${DATA_DIR}/store.json`, 'utf8') : '';
  assert(storeText.includes('storefront.program_downloaded'), 'Granted download audited');
  assert(storeText.includes('storefront.program_download_denied'), 'Denied download audited');
  assert(storeText.includes('storefront.release_published'), 'Release publish audited');
} catch (err) {
  assert(false, `Live scenario threw: ${err?.message || err}`);
  console.log(serverLog.slice(-1500));
} finally {
  child.kill('SIGTERM');
  setTimeout(() => rmSync(DATA_DIR, { recursive: true, force: true }), 500).unref();
}

console.log(`\n${passed + failed} assertions · ${passed} passed · ${failed} failed`);
if (failed > 0) process.exit(1);
