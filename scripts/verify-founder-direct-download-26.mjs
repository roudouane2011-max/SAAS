#!/usr/bin/env node
/**
 * Phase 26 — founder/existing-licence direct download (owner field report
 * 2026-12-28: signed in as founder, POST trial quincaillerie -> 409, and
 * the 112MB installer fetched as a JS blob never visibly arrived).
 * Fix pinned here: founder + licensed customers get a short-lived signed
 * native-download link with NO trial POST; trial 409 carries a clear
 * Arabic reason + code; guest stays refused; host allowlist includes it.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { authorizeProgramDownload, startProgramTrial, StorefrontError } from '../server/services/storefront.mjs';
import { createDownloadToken, verifyDownloadToken } from '../server/core/auth.mjs';
import { isStorefrontApiAllowed } from '../server/security/hostSeparation.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3101';
let passed = 0; let failed = 0;
function check(cond, label) {
  if (cond) { passed++; console.log(`  PASS [${passed + failed}] ${label}`); }
  else { failed++; console.error(`  FAIL [${passed + failed}] ${label}`); }
}
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

async function main() {
  console.log(`\n=== Phase 26 founder direct download (${BASE_URL}) ===\n`);

  // Unit: founder with NO licence downloads a published installer.
  const store = {
    storePrograms: [{
      id: 'quincaillerie', name: 'QuincailleriePro', status: 'active', version: '1.0.3',
      installerSha256: 'abc', releaseFile: { fileName: 'Q.exe', storedName: 'q.exe', sizeBytes: 10, sha256: 'abc' },
    }],
    programLicenses: [], trialGrants: [], tenantAppSubscriptions: [], storefrontSeeded: true,
  };
  const founderGrant = authorizeProgramDownload(store, { programId: 'quincaillerie', tenantId: 'tnt-founder', isFounder: true });
  check(founderGrant.founder === true && founderGrant.license === null, 'Founder downloads directly with no licence/trial');
  let customerErr = null;
  try { authorizeProgramDownload(store, { programId: 'quincaillerie', tenantId: 'tnt-x' }); } catch (e) { customerErr = e; }
  check(customerErr instanceof StorefrontError && customerErr.code === 'license_required', 'Customer without licence still refused (license_required)');

  // Unit: second trial start is trial_exists (route renders the reason).
  startProgramTrial(store, { programId: 'quincaillerie', tenantId: 'tnt-x', userEmail: 'x@example.invalid' });
  let trialErr = null;
  try { startProgramTrial(store, { programId: 'quincaillerie', tenantId: 'tnt-x', userEmail: 'x@example.invalid' }); } catch (e) { trialErr = e; }
  check(trialErr?.code === 'trial_exists' && Boolean(trialErr.license?.endsAt), 'Repeat trial -> trial_exists with the active licence end date');
  const licensed = authorizeProgramDownload(store, { programId: 'quincaillerie', tenantId: 'tnt-x' });
  check(Boolean(licensed.license), 'Existing trial licence downloads without a new trial');

  // Unit: signed download token round-trip + tamper refusal.
  const dt = createDownloadToken({ userId: 'usr-founder', tenantId: 'tnt-founder', programId: 'quincaillerie', tv: 3 });
  const payload = verifyDownloadToken(dt);
  check(payload?.programId === 'quincaillerie' && payload?.tv === 3, 'Download token verifies with its binding');
  check(verifyDownloadToken(`${dt}x`) === null, 'Tampered download token refused');

  check(isStorefrontApiAllowed('/api/storefront/programs/quincaillerie/download-link'), 'Store host allowlist includes download-link');
  check(!isStorefrontApiAllowed('/api/state'), 'Store host still hides /api/state');

  const view = read('src/components/storefront/StorefrontView.tsx');
  check(view.includes('api.requestPersonalInstaller'), 'UI downloads personal installer via signed native link (no giant blob)');
  check(!view.includes('downloadProgramInstaller'), 'UI no longer fetches the installer as a blob');
  check(view.includes("'trial_exists'") && view.includes("code === 'trial_already_used'"), 'UI shows the 409 reason by code');
  const routes = read('server/routes/storefront.mjs');
  check(routes.includes("code: 'trial_exists'") && routes.includes('تجربة نشطة'), 'Trial 409 body carries code + clear Arabic reason');

  // Live: guest link request refused; registered customer without licence
  // gets license_required, starts trial once, second trial 409s clearly,
  // then the signed link is issued.
  const guest = await fetch(`${BASE_URL}/api/storefront/programs/gaming/download-link`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  check([401, 403].includes(guest.status), `Guest download-link refused (${guest.status})`);

  const email = `phase26-${Date.now()}@example.invalid`;
  const reg = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orgNameAr: 'محل اختبار 26', fullName: 'زبون اختبار', email, password: 'phase26-test-pass', industry: 'business', paymentProvider: 'chargily' }),
  });
  const regBody = await reg.json().catch(() => ({}));
  check(reg.status === 201 && Boolean(regBody.token), `Register (201, got ${reg.status})`);
  const auth = { 'Content-Type': 'application/json', Authorization: `Bearer ${regBody.token}`, 'X-Organization-Id': regBody.tenant?.id || '' };

  const noLic = await fetch(`${BASE_URL}/api/storefront/programs/gaming/download-link`, { method: 'POST', headers: auth, body: '{}' });
  const noLicBody = await noLic.json().catch(() => ({}));
  check(noLic.status === 403 && noLicBody.code === 'license_required', `No licence -> 403 license_required (got ${noLic.status}/${noLicBody.code})`);

  const trial = await fetch(`${BASE_URL}/api/storefront/programs/gaming/trial`, { method: 'POST', headers: auth, body: '{}' });
  check(trial.status === 201, `Trial starts once (201, got ${trial.status})`);
  const again = await fetch(`${BASE_URL}/api/storefront/programs/gaming/trial`, { method: 'POST', headers: auth, body: '{}' });
  const againBody = await again.json().catch(() => ({}));
  check(again.status === 409 && againBody.code === 'trial_exists' && /تجربة نشطة/.test(againBody.error || ''), `Repeat trial -> 409 trial_exists with clear reason (got ${again.status}/${againBody.code})`);

  const link = await fetch(`${BASE_URL}/api/storefront/programs/gaming/download-link`, { method: 'POST', headers: auth, body: '{}' });
  const linkBody = await link.json().catch(() => ({}));
  // Locally the installer may be unpublished (409) — either proves the
  // licence gate passed without another trial.
  check([200, 409].includes(link.status) && (link.status === 409 || /download\?dt=/.test(linkBody.url || '')), `Licensed download-link issued (got ${link.status})`);

  console.log(`\nPhase 26: ${passed} passed, ${failed} failed`);
  if (failed) process.exit(1);
}
main().catch((err) => { console.error(err); process.exit(1); });
