#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8T — Security Hardening (response to external penetration review):
 *  1. No forgeable fallback SESSION_SECRET (prod refuses to boot; dev ephemeral)
 *  2. Instant-demo founder fallback DISABLED in production (x-org trick dead)
 *  3. POST /api/reset locked in production (founder + ALLOW_RESET)
 *  4. Unsigned webhooks rejected (503) in production when secret unset
 *  5. store.json: atomic writes, corruption quarantined (never silently
 *     reseeded in prod), production seed passwords randomized + logged once
 *  6. Frontend sign-in gate when boot is rejected (401) in production mode
 * Live tests run against :3000 (dev) and a spawned PRODUCTION server on
 * :3099 with an isolated DATA_DIR.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
const PROD_PORT = 3099;
const PROD_BASE = `http://127.0.0.1:${PROD_PORT}`;
const OLD_SECRET = 'bizflow-nokhba-vip-saas-secret-2026-dz';

let passed = 0;
let failed = 0;
function assert(cond, label) {
  if (cond) { passed++; console.log(`  PASS [${passed}] ${label}`); }
  else { failed++; console.error(`  FAIL [${failed}] ${label}`); }
}
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');

async function req(base, path, { method = 'GET', body, token, headers = {} } = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${path}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

function forgeToken(secret) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64({ userId: 'usr-founder', tenantId: 'tnt-founder', exp: Date.now() + 3600_000 });
  const sig = createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}

// ---------- static checks ----------
console.log('\n1. Static — secrets & gates in code');
const authSrc = read('server/core/auth.mjs');
const dbSrc = read('server/core/db.mjs');
const idxSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
assert(!authSrc.includes(OLD_SECRET), 'Hardcoded fallback SESSION_SECRET removed from auth.mjs');
assert(authSrc.includes("throw new Error('[security] SESSION_SECRET (min 16 chars) is required in production"), 'Production refuses to boot without SESSION_SECRET');
assert(authSrc.includes('crypto.randomBytes(32)'), 'Dev uses ephemeral per-process secret');
assert(authSrc.includes('DEMO_MODE_ENABLED') && authSrc.includes("ALLOW_DEMO_MODE === 'true' || !IS_PROD"), 'Demo fallback gated to dev (or explicit opt-in)');
assert(authSrc.includes("unauthorized = true") && authSrc.includes('Authentication required'), 'Unauthenticated prod requests get explicit 401');
assert(idxSrc.includes("ALLOW_RESET !== 'true'") && idxSrc.includes("Reset is restricted to the founder account"), 'Reset locked in production (founder + ALLOW_RESET)');
assert(idxSrc.includes("webhook secret is not configured on the server (503)"), 'Unsigned webhooks rejected (503) in production');
assert(dbSrc.includes('renameSync(tmpPath, STORE_PATH)'), 'Atomic store writes (temp + rename)');
assert(dbSrc.includes('.corrupt-') && dbSrc.includes('Refusing to silently reseed in production'), 'Corrupt store quarantined; prod refuses silent reseed');
assert(dbSrc.includes('function secureSeed') && dbSrc.includes('RANDOM passwords'), 'Production seed passwords randomized + logged once');
assert(dbSrc.includes("process.env.DATA_DIR"), 'DATA_DIR overridable via env (isolated prod instances/tests)');
assert(idxSrc.includes('[security] production mode'), 'Startup security mode announced in logs');
assert(read('start-local.bat').includes('.local-secret') && read('start-local.sh').includes('.local-secret'), 'Local starters persist a per-machine SESSION_SECRET');
assert(read('src/App.tsx').includes('handleGateLogin') && read('src/App.tsx').includes('تسجيل الدخول مطلوب'), 'Frontend sign-in gate on boot 401 (production mode)');

// ---------- live dev checks (:3000) ----------
console.log('\n2. Live dev server — forgery dead, legit flows intact');
const forged = await req(BASE, '/api/state', { token: forgeToken(OLD_SECRET) });
assert(forged.status === 401, `Token forged with the OLD hardcoded secret -> 401 (got ${forged.status})`);
const founderLogin = await req(BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
assert(founderLogin.status === 200 && !!founderLogin.data?.token, 'Founder login still works in dev');
const devReset = await req(BASE, '/api/reset', { method: 'POST', token: founderLogin.data.token });
assert(devReset.status === 200, `Dev reset with founder token -> 200 (got ${devReset.status})`);
const afterReset = await req(BASE, '/api/state', { token: founderLogin.data.token });
const auditText = JSON.stringify(afterReset.data || {});
assert(auditText.includes('security.store_reset'), 'Reset is audited (security.store_reset)');

// ---------- spawned production server (:3099, isolated DATA_DIR) ----------
console.log('\n3. Spawned PRODUCTION server — reviewer exploits must fail');
const dataDir = mkdtempSync(join(tmpdir(), 'elgolea-8t-'));
const prodEnv = {
  ...process.env,
  PORT: String(PROD_PORT),
  HOST: '127.0.0.1',
  NODE_ENV: 'production',
  DATA_DIR: dataDir,
  SESSION_SECRET: 'eight-t-prod-test-secret-0123456789',
};
delete prodEnv.CHARGILY_WEBHOOK_SECRET;
delete prodEnv.STRIPE_WEBHOOK_SECRET;
delete prodEnv.ALLOW_DEMO_MODE;
delete prodEnv.ALLOW_RESET;

let prodLog = '';
function spawnProd() {
  const child = spawn('node', ['server/index.mjs'], { env: prodEnv, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', (d) => { prodLog += d.toString(); });
  child.stderr.on('data', (d) => { prodLog += d.toString(); });
  return child;
}
async function waitForProd(child, needle, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (prodLog.includes(needle)) return true;
    if (child.exitCode !== null) return false;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

let prod = spawnProd();
try {
  const booted = await waitForProd(prod, 'running at');
  assert(booted, 'Production server boots with SESSION_SECRET set');
  // Prime the store: seeding happens lazily on the first data read.
  await req(PROD_BASE, '/api/state');
  await new Promise((r) => setTimeout(r, 500));
  assert(prodLog.includes('[security] Production seed initialized with RANDOM passwords'), 'Seed passwords randomized (logged once) at first prod boot');
  const founderPw = (prodLog.match(/founder@nokhba\.vip\s+->\s+(\S+)/) || [])[1] || '';
  assert(founderPw.length >= 8 && founderPw !== 'vip2026', 'Founder password is a random generated value (not vip2026)');

  const noAuth = await req(PROD_BASE, '/api/state');
  assert(noAuth.status === 401, `Prod: no-token /api/state -> 401, demo fallback OFF (got ${noAuth.status})`);
  const orgTrick = await req(PROD_BASE, '/api/state', { headers: { 'x-organization-id': 'tnt-alnour-school' } });
  assert(orgTrick.status === 401, `Prod: x-organization-id header trick -> 401 (got ${orgTrick.status})`);
  const resetAnon = await req(PROD_BASE, '/api/reset', { method: 'POST' });
  assert(resetAnon.status === 401, `Prod: unauthenticated /api/reset -> 401 (got ${resetAnon.status})`);
  const demoLogin = await req(PROD_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  assert(demoLogin.status === 401, `Prod: founder login with published demo password -> 401 (got ${demoLogin.status})`);
  const realLogin = await req(PROD_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: founderPw } });
  assert(realLogin.status === 200 && !!realLogin.data?.token, 'Prod: founder login with generated password -> 200');
  const ft = realLogin.data.token;
  const resetNoFlag = await req(PROD_BASE, '/api/reset', { method: 'POST', token: ft });
  assert(resetNoFlag.status === 403, `Prod: founder reset without ALLOW_RESET -> 403 (got ${resetNoFlag.status})`);
  const hook = await req(PROD_BASE, '/api/billing/webhooks/chargily', { method: 'POST', body: { data: { id: 'x', metadata: { invoiceNo: 'INV-FAKE' } } } });
  assert(hook.status === 503, `Prod: unsigned webhook with no secret configured -> 503 (got ${hook.status})`);
  const forgedProd = await req(PROD_BASE, '/api/state', { token: forgeToken(OLD_SECRET) });
  assert(forgedProd.status === 401, `Prod: token forged with old hardcoded secret -> 401 (got ${forgedProd.status})`);

  // Corruption: kill server, corrupt the store, restart -> quarantine + refuse (500s, no silent reseed)
  prod.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 1200));
  writeFileSync(join(dataDir, 'store.json'), '{{{ not json at all');
  prodLog = '';
  prod = spawnProd();
  const rebooted = await waitForProd(prod, 'running at');
  assert(rebooted, 'Prod server process boots with corrupt store (fails at data layer)');
  const corruptHit = await req(PROD_BASE, '/api/state');
  assert(corruptHit.status === 500, `Prod: corrupt store -> 500 refuse (no silent demo reseed) (got ${corruptHit.status})`);
  const quarantined = readdirSync(dataDir).filter((f) => f.includes('.corrupt-'));
  assert(quarantined.length === 1, `Corrupt file quarantined (${quarantined.join(',') || 'none'})`);
  assert(!existsSync(join(dataDir, 'store.json')), 'No new store.json silently written after corruption in prod');
  assert(prodLog.includes('store.json is corrupt'), 'Corruption loudly logged');
} finally {
  try { prod.kill('SIGKILL'); } catch { /* already dead */ }
  await new Promise((r) => setTimeout(r, 500));
  try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* ignore */ }
}

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
process.exit(failed ? 1 : 0);
