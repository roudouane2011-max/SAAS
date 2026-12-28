#!/usr/bin/env node
/**
 * Phase 25 — customer account on the storefront (owner field report
 * 2026-12-28: "لا استطيع تثبيت اي برنامج كما ان الزبون لا يستطيع التسجيل").
 * Root causes pinned here: the gate had login only (no register form),
 * startProgramTrial had no UI caller, and post-login reload on the store
 * host hit the host-separation 404 on /api/state. The fix keeps the whole
 * customer flow (register/login -> trial -> gated download -> my programs)
 * inside StorefrontView on allowlisted storefront APIs.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3101';
let passed = 0; let failed = 0;
function check(cond, label) {
  if (cond) { passed++; console.log(`  PASS [${passed + failed}] ${label}`); }
  else { failed++; console.error(`  FAIL [${passed + failed}] ${label}`); }
}
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

async function main() {
  console.log(`\n=== Phase 25 storefront customer account (${BASE_URL}) ===\n`);

  const view = read('src/components/storefront/StorefrontView.tsx');
  check(view.includes('api.registerTenant'), 'Storefront offers account creation (register form)');
  check(view.includes('api.login('), 'Storefront offers customer sign-in');
  check(view.includes('api.startProgramTrial'), 'Trial CTA actually starts the trial (was: no UI caller)');
  check(view.includes('api.requestPersonalInstaller'), 'Trial flow downloads the personal installer (consent + signed native link)');
  check(view.includes('api.getMyLicenses'), 'My programs lists the customer licenses');
  check(view.includes('setAuthCredentials(res.token, res.tenant.id)'), 'Session stored without a page reload');
  check(!view.includes('window.location.reload'), 'No reload into the host-separation 404');
  check(view.includes('installerAvailable'), 'Programs without an installer explain instead of failing');
  const css = read('src/components/storefront/StorefrontView.css');
  check(css.includes('.sf-account-card') && css.includes('.sf-account-input'), 'Account modal styled in storefront identity');

  // Live flow on an isolated instance: register -> trial -> my-licenses ->
  // download gate (guest 401; licensed request reaches the installer check).
  const email = `phase25-${Date.now()}@example.invalid`;
  const reg = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orgNameAr: 'محل اختبار 25', fullName: 'زبون اختبار', email, password: 'phase25-test-pass', industry: 'business', paymentProvider: 'chargily' }),
  });
  const regBody = await reg.json().catch(() => ({}));
  check(reg.status === 201 && Boolean(regBody.token), `Register creates the account (201, got ${reg.status})`);
  const auth = { 'Content-Type': 'application/json', Authorization: `Bearer ${regBody.token}`, 'X-Organization-Id': regBody.tenant?.id || '' };

  const programs = await (await fetch(`${BASE_URL}/api/storefront/programs`)).json();
  const target = (programs.programs || []).find((p) => p.id === 'gaming') || programs.programs?.[0];
  check(Boolean(target), 'Catalog reachable for the trial target');

  const trial = await fetch(`${BASE_URL}/api/storefront/programs/${target.id}/trial`, { method: 'POST', headers: auth, body: '{}' });
  const trialBody = await trial.json().catch(() => ({}));
  check(trial.status === 201 && trialBody.license?.programId === target.id, `Trial starts for ${target.id} (201, got ${trial.status})`);

  const mine = await (await fetch(`${BASE_URL}/api/storefront/my-licenses`, { headers: auth })).json();
  check((mine.licenses || []).some((l) => l.programId === target.id), 'My licenses shows the new trial');

  const guestDl = await fetch(`${BASE_URL}/api/storefront/programs/${target.id}/download`);
  check(guestDl.status === 401, `Guest download still refused (401, got ${guestDl.status})`);

  const dl = await fetch(`${BASE_URL}/api/storefront/programs/${target.id}/download`, { headers: auth });
  check([200, 409].includes(dl.status), `Licensed download passes the license gate (200 file / 409 unpublished locally, got ${dl.status})`);
  await dl.arrayBuffer().catch(() => null);

  const login = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'phase25-test-pass' }),
  });
  check(login.status === 200, `Customer can sign back in (200, got ${login.status})`);

  console.log(`\nPhase 25: ${passed} passed, ${failed} failed`);
  if (failed) process.exit(1);
}
main().catch((err) => { console.error(err); process.exit(1); });
