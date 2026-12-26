#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8D — Offline License with 7-Day Grace Period
 * (signed elglic1 tokens, expiry enforcement, renewal endpoint, device guard)
 */
import { readFileSync, existsSync } from 'node:fs';
import {
  issueOfflineLicense,
  verifyOfflineLicense,
  licenseDaysLeft,
  OFFLINE_GRACE_DAYS,
} from '../server/sync/offlineLicense.mjs';
import { readWithDir } from './_src-aggregate.mjs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';
const DAY = 86400000;

let passed = 0;
let failed = 0;

function assert(cond, label) {
  if (cond) {
    passed++;
    console.log(`  PASS [${passed}] ${label}`);
  } else {
    failed++;
    console.error(`  FAIL [${failed}] ${label}`);
  }
}

async function req(path, { method = 'GET', body, token, orgId } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (orgId) headers['x-organization-id'] = orgId;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
const decodePayload = (token) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));

async function main() {
  console.log(`\n=== EL GOLEA CLOUD QA — Phase 8D Offline License (7-day grace) (${BASE_URL}) ===\n`);

  console.log('1. License Core — Issue / Verify / Tamper / Expiry (unit, server module)');
  assert(OFFLINE_GRACE_DAYS === 7, 'Grace period is exactly 7 days (owner decision)');
  const now = Date.now();
  const fresh = issueOfflineLicense({ tenantId: 'tnt-test', userEmail: 'a@b.dz', role: 'owner' }, { now });
  assert(Date.parse(fresh.expiresAt) - Date.parse(fresh.issuedAt) === 7 * DAY, 'Expiry - issue = exactly 7 days');
  assert(fresh.token.startsWith('elglic1.'), 'Token carries elglic1 prefix');
  const vOk = verifyOfflineLicense(fresh.token, { now: now + 6 * DAY });
  assert(vOk.valid === true && vOk.payload.tenantId === 'tnt-test', 'Valid on day +6');
  const vExpired = verifyOfflineLicense(fresh.token, { now: now + 8 * DAY });
  assert(vExpired.valid === false && vExpired.reason === 'expired', 'Expired on day +8 (reason=expired)');
  const parts = fresh.token.split('.');
  const tampered = `${parts[0]}.${parts[1][0] === 'A' ? 'B' : 'A'}${parts[1].slice(1)}.${parts[2]}`;
  assert(verifyOfflineLicense(tampered, { now }).reason === 'bad_signature', 'Tampered payload → bad_signature');
  assert(verifyOfflineLicense(fresh.token, { now, secret: 'wrong-secret' }).reason === 'bad_signature', 'Wrong secret → bad_signature');
  assert(verifyOfflineLicense('not-a-license', { now }).reason === 'malformed', 'Malformed token → malformed');
  assert(licenseDaysLeft(fresh.payload, now) === 7, 'Days left at issuance = 7');
  assert(licenseDaysLeft(fresh.payload, now + 7 * DAY + 1) === 0, 'Days left after expiry = 0');

  console.log('\n2. Frontend Device Guard (static)');
  const licTs = read('src/lib/offlineLicense.ts');
  assert(licTs.includes('OFFLINE_GRACE_DAYS = 7'), 'Device mirrors 7-day grace constant');
  assert(licTs.includes('elgolea-offline-license-v1'), 'License persisted in device storage');
  assert(licTs.includes('OFFLINE_LICENSE_EXPIRED'), 'Expiry error contract present');
  assert(read('src/lib/offlineQueue.ts').includes('assertOfflineQueueAllowed()'), 'Queue enqueue is license-guarded');
  assert(readWithDir('src/components/platform/LaunchCenterView.tsx', 'src/components/platform/launch').includes('handleRenewLicense'), 'Launch Center exposes license renewal');
  assert(read('.env.example').includes('OFFLINE_LICENSE_SECRET'), '.env.example documents OFFLINE_LICENSE_SECRET');

  console.log('\n3. Health, Logins & Reset');
  const health = await req('/api/health');
  assert(health.status === 200, 'Health endpoint 200');
  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const reset = await req('/api/reset', { method: 'POST', token: f0.data.token });
  assert(reset.status === 200, 'Reset restores clean seed');

  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const sL = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });
  const vL = await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } });
  const fL = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const rt = rL.data.token, st = sL.data.token, vt = vL.data.token, ft = fL.data.token;
  const rId = rL.data.tenant.id, sId = sL.data.tenant.id;
  assert(Boolean(rt && st && vt && ft), 'Retail, School, Viewer & HQ sessions authenticated');

  console.log('\n4. License Endpoint — 401 Unauthenticated / 201 Signed 7-Day License');
  const unauth = await req('/api/sync/license', { method: 'POST', body: {} });
  assert(unauth.status === 401, `Unauthenticated license request rejected (401) — got ${unauth.status}`);

  const licR = await req('/api/sync/license', { method: 'POST', token: rt, orgId: rId, body: {} });
  const lic = licR.data?.license || {};
  assert(licR.status === 201 && licR.data?.ok === true, `License issued (201) — got ${licR.status}`);
  assert(lic.graceDays === 7 && String(lic.token || '').startsWith('elglic1.'), 'License: graceDays=7, elglic1 token');
  const diff = Date.parse(lic.expiresAt) - Date.parse(lic.issuedAt);
  assert(Math.abs(diff - 7 * DAY) < 1000, `Window is 7 days (±1s tolerance: ${diff}ms)`);
  const payload = decodePayload(lic.token);
  assert(payload.tenantId === rId && payload.userEmail === 'retail@nokhba.vip', 'Payload bound to session tenant + user');
  assert(!JSON.stringify(licR.data).includes('bizflow-nokhba-vip'), 'No signing secret material in response');
  // Wave 8X: the hardcoded dev fallback secret is gone — in dev the server and
  // this suite process each hold DIFFERENT ephemeral secrets by design, so
  // cross-process verification only applies when a shared env secret exists
  // (the production path). Otherwise assert shape + wrong-secret rejection.
  const liveSecret = process.env.OFFLINE_LICENSE_SECRET || process.env.SESSION_SECRET || '';
  if (liveSecret) {
    const vLive = verifyOfflineLicense(lic.token, { secret: liveSecret });
    assert(vLive.valid === true && vLive.payload.tenantId === rId, 'Live token verifies with server secret (env-configured)');
  } else {
    assert(/^elglic1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(lic.token), 'Live token well-formed (dev ephemeral secret)');
    assert(verifyOfflineLicense(lic.token, { secret: 'wrong-secret' }).reason === 'bad_signature', 'Live token rejects wrong secret');
  }

  console.log('\n5. Tenant Binding + Audit + Viewer Activation (push stays RBAC-gated)');
  const licS = await req('/api/sync/license', { method: 'POST', token: st, orgId: sId, body: {} });
  assert(decodePayload(licS.data.license.token).tenantId === sId, 'School license bound to SCHOOL tenant');
  const licV = await req('/api/sync/license', { method: 'POST', token: vt, orgId: rId, body: {} });
  assert(licV.status === 201, `Viewer device may activate a license (201) — got ${licV.status}`);

  const fState = await req('/api/state', { token: ft });
  assert(JSON.stringify(fState.data || {}).includes('sync.license_issued'), 'License issuance recorded in audit trail');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
