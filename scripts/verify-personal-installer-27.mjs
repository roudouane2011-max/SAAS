#!/usr/bin/env node
/**
 * Phase 27 — personal installer + Google/WhatsApp sign-in (server side).
 * Unit: encrypted payload round-trip/tamper, deterministic rebuild with
 * the same SHA-256, host allowlist (new store paths in, desktop-login
 * OUT — cloud only). Live (BASE_URL, default http://127.0.0.1:3101):
 * consent required, issue -> signed native download -> claim once ->
 * second claim refused, tampered file fingerprint refused WITHOUT
 * consuming, tampered payload refused, desktop-login code single-use,
 * auth/config honest with no provider keys, Google/WhatsApp 503s.
 * The live server must run with a stub (STUB_PATH or
 * server/assets/elgolea-stub.exe) and WITHOUT Google/WhatsApp env keys.
 * No production data: throwaway account on a local server only.
 */
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3101';
let passed = 0; let failed = 0; let skipped = 0;
function check(cond, label) {
  if (cond) { passed++; console.log(`  PASS [${passed + failed}] ${label}`); }
  else { failed++; console.error(`  FAIL [${passed + failed}] ${label}`); }
}
function skip(label) { skipped++; console.log(`  SKIP ${label}`); }
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// Unit stub: deterministic fake stub bytes for the service-level checks.
const unitDir = mkdtempSync(join(tmpdir(), 'elg-stub-'));
const unitStub = join(unitDir, 'elgolea-stub.exe');
writeFileSync(unitStub, Buffer.concat([Buffer.from('MZ-fake-stub-27'), randomBytes(2048)]));
process.env.STUB_PATH = unitStub;

const {
  issuePersonalInstaller, rebuildInstallerBytes, decryptInstallerPayload,
  claimPersonalInstaller, personalInstallerFileName, INSTALLER_TRAILER_MAGIC,
} = await import('../server/services/personalInstaller.mjs');
const { isStorefrontApiAllowed } = await import('../server/security/hostSeparation.mjs');

async function main() {
  console.log(`\n=== Phase 27 personal installer + Google/WhatsApp (${BASE_URL}) ===\n`);

  /* ---- unit: issue / rebuild / decrypt / tamper ---- */
  const store = { personalInstallers: [], desktopLoginCodes: [], whatsappOtps: [] };
  const { record, fileBytes, fileName } = issuePersonalInstaller(store, {
    userId: 'usr-27', tenantId: 'tnt-27', programId: 'gaming',
    licenseId: 'lic-27', customerName: 'محل الألعاب 27',
  });
  check(fileName === 'ELGOLEA-gaming-محل-الألعاب-27.exe', `Customer file name sanitized (${fileName})`);
  check(record.fileSha256 === sha256(fileBytes) && record.sizeBytes === fileBytes.length,
    'Record SHA-256/size match the issued bytes');
  check(fileBytes.subarray(fileBytes.length - 12, fileBytes.length - 4).toString('ascii') === INSTALLER_TRAILER_MAGIC,
    'Trailer magic ELGOLEA1 present');
  const blobLen = fileBytes.readUInt32BE(fileBytes.length - 4);
  const blob = fileBytes.subarray(fileBytes.length - 12 - blobLen, fileBytes.length - 12);
  check(blob.toString('base64') === record.payloadB64, 'Trailer length locates the exact payload blob');
  const rebuilt = rebuildInstallerBytes(record);
  check(rebuilt.equals(fileBytes) && sha256(rebuilt) === record.fileSha256,
    'Rebuild from record is deterministic (same bytes, same SHA-256)');
  const payload = decryptInstallerPayload(record.payloadB64);
  check(payload.v === 1 && payload.installerId === record.id && payload.customerName === 'محل الألعاب 27'
    && Date.parse(payload.expiresAt) - Date.parse(payload.issuedAt) === 7 * 86400000,
    'Payload decrypts: v1, bound ids, +7d expiry');
  check(sha256(payload.token) === record.tokenHash && !JSON.stringify(record).includes(payload.token),
    'Only the token hash is stored, never the token');
  let tamperErr = null;
  const tampered = Buffer.from(record.payloadB64, 'base64');
  tampered[tampered.length - 1] ^= 0xff;
  try { decryptInstallerPayload(tampered.toString('base64')); } catch (e) { tamperErr = e; }
  check(tamperErr?.code === 'installer_invalid', 'Tampered payload refused (installer_invalid)');
  check(personalInstallerFileName('phonepro', '  A/B:C*D  ') === 'ELGOLEA-phonepro-A-B-C-D.exe',
    'Path-hostile customer name sanitized');

  /* ---- unit: claim state machine on an in-memory store ---- */
  const claimStore = {
    storePrograms: [{ id: 'gaming', name: 'EL GOLEA Gaming', nameAr: 'غيمنغ', status: 'active' }],
    programLicenses: [{
      id: 'lic-27', programId: 'gaming', tenantId: 'tnt-27', status: 'trial',
      endsAt: new Date(Date.now() + 6 * 86400000).toISOString(), transferCount: 0,
    }],
    users: [{ id: 'usr-27', tenantId: 'tnt-27', email: 'u27@example.invalid', phone: '0550123456', role: 'owner', fullName: 'زبون 27' }],
    tenants: [{ id: 'tnt-27', orgNameAr: 'محل الألعاب 27' }],
    personalInstallers: [], desktopLoginCodes: [], whatsappOtps: [],
    tenantAppSubscriptions: [], appsCatalog: [], storefrontSeeded: true,
  };
  const issued2 = issuePersonalInstaller(claimStore, {
    userId: 'usr-27', tenantId: 'tnt-27', programId: 'gaming',
    licenseId: 'lic-27', customerName: 'محل الألعاب 27',
  });
  const fp = 'a'.repeat(64);
  let mismatchErr = null;
  try {
    claimPersonalInstaller(claimStore, {
      payload: issued2.record.payloadB64, fileSha256: 'b'.repeat(64), deviceFingerprint: fp,
    });
  } catch (e) { mismatchErr = e; }
  check(mismatchErr?.code === 'installer_mismatch' && !issued2.record.claimedAt,
    'Wrong file fingerprint -> installer_mismatch, NOT consumed');
  const claimed = claimPersonalInstaller(claimStore, {
    payload: issued2.record.payloadB64, fileSha256: issued2.record.fileSha256,
    deviceFingerprint: fp, deviceLabel: 'PC-27',
  });
  check(claimed.mode === 'shell' && Boolean(claimed.loginCode) && Boolean(issued2.record.claimedAt)
    && claimStore.programLicenses[0].deviceFingerprint === fp,
    'Claim succeeds once: shell mode, device bound, login code minted');

  /* ---- unit: direct-entry provisioning contract v1 (no secrets) ---- */
  const PROV_KEYS = ['v', 'programId', 'customerName', 'ownerName', 'email', 'phone',
    'storeName', 'licenseEndsAt', 'licenseKind', 'issuedAt'];
  const provClean = (p) => Boolean(p)
    && JSON.stringify(Object.keys(p).sort()) === JSON.stringify([...PROV_KEYS].sort())
    && !/password|secret|token|loginCode|localActivationKey|hash|key/i.test(JSON.stringify(p));
  const prov = claimed.provisioning;
  check(provClean(prov) && prov.v === 1 && prov.programId === 'gaming'
    && prov.customerName === 'محل الألعاب 27' && prov.ownerName === 'زبون 27'
    && prov.email === 'u27@example.invalid' && prov.phone === '0550123456'
    && prov.storeName === 'محل الألعاب 27' && prov.licenseKind === 'trial'
    && prov.licenseEndsAt === claimStore.programLicenses[0].endsAt
    && Number.isFinite(Date.parse(prov.issuedAt)),
    `Provisioning v1 exact (trial, identity only, no secret fields): ${JSON.stringify(prov)}`);

  const claimVariant = ({ licenseStatus = null, role = 'owner', withTenant = true }) => {
    const s = {
      storePrograms: [{ id: 'phonepro', name: 'PhonePro', nameAr: 'فون برو', status: 'active' }],
      programLicenses: licenseStatus ? [{
        id: 'lic-v', programId: 'phonepro', tenantId: 'tnt-v', status: licenseStatus,
        endsAt: new Date(Date.now() + 30 * 86400000).toISOString(), transferCount: 0,
      }] : [],
      users: [{ id: 'usr-v', tenantId: 'tnt-v', email: 'v@example.invalid', role, fullName: 'مالك المتجر' }],
      tenants: withTenant ? [{ id: 'tnt-v', orgNameAr: 'متجر الهواتف' }] : [],
      personalInstallers: [], desktopLoginCodes: [], whatsappOtps: [],
      tenantAppSubscriptions: [], appsCatalog: [], storefrontSeeded: true,
    };
    const issued = issuePersonalInstaller(s, {
      userId: 'usr-v', tenantId: 'tnt-v', programId: 'phonepro',
      licenseId: licenseStatus ? 'lic-v' : null, customerName: 'متجر الهواتف',
    });
    return claimPersonalInstaller(s, {
      payload: issued.record.payloadB64, fileSha256: issued.record.fileSha256,
      deviceFingerprint: 'e'.repeat(64),
    });
  };
  const paid = claimVariant({ licenseStatus: 'active' });
  check(provClean(paid.provisioning) && paid.mode === 'full'
    && paid.provisioning.licenseKind === 'paid' && paid.provisioning.phone === null
    && paid.provisioning.storeName === 'متجر الهواتف' && Boolean(paid.provisioning.licenseEndsAt),
    `Provisioning paid/full exact, phone null when absent: ${JSON.stringify(paid.provisioning)}`);
  const founder = claimVariant({ role: 'founder', withTenant: false });
  check(provClean(founder.provisioning) && founder.provisioning.licenseKind === 'founder'
    && founder.provisioning.licenseEndsAt === null
    && founder.provisioning.storeName === founder.provisioning.customerName
    && founder.provisioning.ownerName === 'مالك المتجر',
    `Provisioning founder/no-license exact, storeName falls back to customerName: ${JSON.stringify(founder.provisioning)}`);
  let usedErr = null;
  try {
    claimPersonalInstaller(claimStore, {
      payload: issued2.record.payloadB64, fileSha256: issued2.record.fileSha256, deviceFingerprint: fp,
    });
  } catch (e) { usedErr = e; }
  check(usedErr?.code === 'installer_used', 'Second claim refused (installer_used)');

  /* ---- unit: host separation ---- */
  for (const p of [
    '/api/storefront/programs/gaming/personal-installer',
    '/api/storefront/programs/gaming/personal-installer/download',
    '/api/storefront/installer/claim',
    '/api/storefront/auth/config',
    '/api/storefront/auth/google/start',
    '/api/storefront/auth/google/callback',
    '/api/storefront/auth/whatsapp/request',
    '/api/storefront/auth/whatsapp/verify',
  ]) check(isStorefrontApiAllowed(p), `Store host allows ${p}`);
  check(!isStorefrontApiAllowed('/api/auth/desktop-login'),
    'Store host hides /api/auth/desktop-login (cloud only)');
  check(!isStorefrontApiAllowed('/api/storefront/owner/settings'),
    'Store host still hides owner settings');

  /* ---- live ---- */
  let live = false;
  try {
    const h = await fetch(`${BASE_URL}/api/health`, { signal: AbortSignal.timeout(3000) });
    live = h.ok;
  } catch { live = false; }
  if (!live) {
    skip(`live suite — no server at ${BASE_URL} (boot one with STUB_PATH to run it)`);
    console.log(`\nPhase 27: ${passed} passed, ${failed} failed, ${skipped} skipped`);
    if (failed) process.exit(1);
    return;
  }
  const json = async (path, opts = {}) => {
    const r = await fetch(`${BASE_URL}${path}`, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      signal: AbortSignal.timeout(15000),
    });
    return { status: r.status, body: await r.json().catch(() => ({})), headers: r.headers };
  };

  const cfg = await json('/api/storefront/auth/config');
  check(cfg.status === 200 && cfg.body.google === false && cfg.body.whatsapp === false,
    `auth/config honest with no keys (google=${cfg.body.google}, whatsapp=${cfg.body.whatsapp})`);
  const gStart = await fetch(`${BASE_URL}/api/storefront/auth/google/start?programId=gaming`, { redirect: 'manual' });
  const gBody = await gStart.json().catch(() => ({}));
  check(gStart.status === 503 && gBody.code === 'google_not_configured',
    `Google start without keys -> 503 google_not_configured (got ${gStart.status})`);
  const wa = await json('/api/storefront/auth/whatsapp/request', {
    method: 'POST', body: JSON.stringify({ phone: '0550123456' }),
  });
  check(wa.status === 503 && wa.body.code === 'whatsapp_not_configured',
    `WhatsApp OTP without provider -> 503 whatsapp_not_configured (got ${wa.status})`);

  const email = `phase27-${Date.now()}@example.invalid`;
  const reg = await json('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      orgNameAr: 'محل اختبار 27', fullName: 'زبون اختبار 27', email,
      password: 'phase27-test-pass', industry: 'business', paymentProvider: 'chargily',
    }),
  });
  check(reg.status === 201 && Boolean(reg.body.token), `Register (201, got ${reg.status})`);
  const auth = { Authorization: `Bearer ${reg.body.token}`, 'X-Organization-Id': reg.body.tenant?.id || '' };

  const guestIssue = await json('/api/storefront/programs/gaming/personal-installer', {
    method: 'POST', body: JSON.stringify({ consent: true }),
  });
  check([401, 403].includes(guestIssue.status), `Guest issue refused (${guestIssue.status})`);

  const noConsent = await json('/api/storefront/programs/gaming/personal-installer', {
    method: 'POST', headers: auth, body: JSON.stringify({}),
  });
  check(noConsent.status === 400 && noConsent.body.code === 'consent_required',
    `No consent -> 400 consent_required (got ${noConsent.status}/${noConsent.body.code})`);

  const noLic = await json('/api/storefront/programs/gaming/personal-installer', {
    method: 'POST', headers: auth, body: JSON.stringify({ consent: true }),
  });
  check(noLic.status === 403 && noLic.body.code === 'license_required',
    `No licence -> 403 license_required (got ${noLic.status}/${noLic.body.code})`);

  const trial = await json('/api/storefront/programs/gaming/trial', {
    method: 'POST', headers: auth, body: '{}',
  });
  check(trial.status === 201, `Gaming trial starts (201, got ${trial.status})`);

  const issue = await json('/api/storefront/programs/gaming/personal-installer', {
    method: 'POST', headers: auth, body: JSON.stringify({ consent: true }),
  });
  check(issue.status === 201 && /personal-installer\/download\?dt=/.test(issue.body.url || '')
    && /^ELGOLEA-gaming-.*\.exe$/.test(issue.body.fileName || '')
    && /^[a-f0-9]{64}$/.test(issue.body.sha256 || '') && issue.body.sizeBytes > 0,
    `Personal installer issued (got ${issue.status}, file=${issue.body.fileName})`);
  if (issue.status !== 201) {
    console.log(`\nPhase 27: ${passed} passed, ${failed} failed, ${skipped} skipped`);
    process.exit(1);
  }

  const dl = await fetch(`${BASE_URL}${issue.body.url}`);
  const dlBytes = Buffer.from(await dl.arrayBuffer());
  check(dl.status === 200 && sha256(dlBytes) === issue.body.sha256 && dlBytes.length === issue.body.sizeBytes,
    'Signed download streams the exact issued bytes (SHA-256 matches)');
  check(/filename\*=UTF-8''/.test(dl.headers.get('content-disposition') || ''),
    'Download carries UTF-8 content-disposition');
  const dlBlobLen = dlBytes.readUInt32BE(dlBytes.length - 4);
  const dlPayload = dlBytes.subarray(dlBytes.length - 12 - dlBlobLen, dlBytes.length - 12).toString('base64');

  const claimBody = {
    payload: dlPayload, fileSha256: issue.body.sha256,
    deviceFingerprint: 'c'.repeat(64), deviceLabel: 'PC اختبار 27',
  };
  const badSha = await json('/api/storefront/installer/claim', {
    method: 'POST', body: JSON.stringify({ ...claimBody, fileSha256: 'd'.repeat(64) }),
  });
  check(badSha.status === 403 && badSha.body.code === 'installer_mismatch',
    `Tampered file fingerprint -> installer_mismatch (got ${badSha.status}/${badSha.body.code})`);
  const badPayload = Buffer.from(dlPayload, 'base64');
  badPayload[badPayload.length - 1] ^= 0xff;
  const badClaim = await json('/api/storefront/installer/claim', {
    method: 'POST', body: JSON.stringify({ ...claimBody, payload: badPayload.toString('base64') }),
  });
  check(badClaim.status === 400 && badClaim.body.code === 'installer_invalid',
    `Tampered payload -> installer_invalid (got ${badClaim.status}/${badClaim.body.code})`);

  const claim = await json('/api/storefront/installer/claim', {
    method: 'POST', body: JSON.stringify(claimBody),
  });
  check(claim.status === 200 && claim.body.ok === true && claim.body.mode === 'shell'
    && claim.body.programId === 'gaming' && Boolean(claim.body.customerName)
    && /cloud\.elgoleadevl\.com\/\?desktop=gaming&loginCode=/.test(claim.body.launchUrl || ''),
    `Claim succeeds after failed attempts (not consumed) — shell + launchUrl (got ${claim.status})`);
  const liveProv = claim.body.provisioning;
  check(provClean(liveProv) && liveProv.v === 1 && liveProv.programId === 'gaming'
    && liveProv.customerName === 'محل اختبار 27' && liveProv.ownerName === 'زبون اختبار 27'
    && liveProv.email === email && liveProv.storeName === 'محل اختبار 27'
    && liveProv.licenseKind === 'trial' && Boolean(liveProv.licenseEndsAt)
    && Number.isFinite(Date.parse(liveProv.issuedAt)),
    `Live claim response carries provisioning v1, identity only, no secrets: ${JSON.stringify(liveProv)}`);

  const again = await json('/api/storefront/installer/claim', {
    method: 'POST', body: JSON.stringify(claimBody),
  });
  check(again.status === 409 && again.body.code === 'installer_used',
    `Second claim -> 409 installer_used (got ${again.status}/${again.body.code})`);

  const loginCode = new URL(claim.body.launchUrl).searchParams.get('loginCode');
  const desk = await json('/api/auth/desktop-login', {
    method: 'POST', body: JSON.stringify({ code: loginCode }),
  });
  check(desk.status === 200 && Boolean(desk.body.token) && desk.body.tenant?.id === reg.body.tenant?.id,
    `Desktop login code redeems once for a session (got ${desk.status})`);
  const deskAgain = await json('/api/auth/desktop-login', {
    method: 'POST', body: JSON.stringify({ code: loginCode }),
  });
  check(deskAgain.status === 401 && deskAgain.body.code === 'desktop_code_invalid',
    `Desktop login code reuse refused (got ${deskAgain.status}/${deskAgain.body.code})`);

  console.log(`\nPhase 27: ${passed} passed, ${failed} failed, ${skipped} skipped`);
  if (failed) process.exit(1);
}
main().catch((err) => { console.error(err); process.exit(1); });
