#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8V — Security follow-up to the 2026-12-25 static audit (the audited
 * ZIP predates 8T/8U; its critical findings are already closed there — this
 * wave closes the audit's remaining medium items):
 *  1. CORS is an allowlist (no wildcard `cors()`), env-extendable
 *  2. Login credential-stuffing brake: 10 failures/(IP,email) -> 429 + audit
 *  3. Baseline security headers on /api responses
 *  4. Webhook HMAC verified over the RAW gateway-signed body (not
 *     re-serialized JSON) + explicit non-paid provider status never activates
 *  5. Production store migration never materializes demo seed users
 *     (deleted seed accounts stay deleted; no published password reappears)
 *  6. README schema numbers corrected (41 tables / 38 policies)
 * Live: spawned dev server :3109 (webhook secrets set) + spawned prod :3110.
 */
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DEV_PORT = 3109;
const PROD_PORT = 3110;
const DEV_BASE = `http://127.0.0.1:${DEV_PORT}`;
const PROD_BASE = `http://127.0.0.1:${PROD_PORT}`;
const CHARGILY_SECRET = '8v-chargily-test-secret';
const STRIPE_SECRET = '8v-stripe-test-secret';

let passed = 0;
let failed = 0;
function assert(cond, label) {
  if (cond) { passed++; console.log(`  PASS [${passed}] ${label}`); }
  else { failed++; console.error(`  FAIL [${failed}] ${label}`); }
}
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hmacHex = (secret, raw) => createHmac('sha256', secret).update(raw).digest('hex');

async function req(base, path, { method = 'GET', body, rawBody, token, orgId, headers = {} } = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const payload = rawBody !== undefined ? rawBody : (body !== undefined ? JSON.stringify(body) : undefined);
  const res = await fetch(`${base}${path}`, { method, headers: h, body: payload });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data, headers: res.headers };
}

async function spawnServer(env, port) {
  const child = spawn('node', ['server/index.mjs'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', (d) => { log += d.toString(); });
  child.stderr.on('data', (d) => { log += d.toString(); });
  const base = `http://127.0.0.1:${port}`;
  const start = Date.now();
  let up = false;
  while (Date.now() - start < 30000) {
    if (child.exitCode !== null) break;
    try {
      const h = await fetch(`${base}/api/health`);
      if (h.status === 200) { up = true; break; }
    } catch { /* not up yet */ }
    await sleep(300);
  }
  return { child, up, log: () => log };
}

async function stopServer(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([new Promise((r) => child.once('exit', r)), sleep(3000)]);
  if (child.exitCode === null) child.kill('SIGKILL');
  await sleep(300);
}

// ---------- 1. Static checks ----------
console.log('\n1. Static — CORS allowlist, limiter, raw-body capture, prod seed guard, README');
const idxSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
const authSrc = read('server/core/auth.mjs');
const dbSrc = read('server/core/db.mjs');
assert(!idxSrc.includes('app.use(cors())'), 'Wildcard cors() removed');
assert(idxSrc.includes('CORS_ALLOWED_ORIGINS') && idxSrc.includes('isAllowedOrigin'), 'CORS allowlist (env-extendable) wired');
assert(idxSrc.includes("req.path.startsWith('/api/billing/webhooks/')") && idxSrc.includes('req.rawBody'), 'Raw body captured for webhook verification');
assert((idxSrc.match(/provider_status_not_paid/g) || []).length >= 2, 'Provider-status guards present (Chargily + Stripe)');
assert(idxSrc.includes('X-Content-Type-Options') && idxSrc.includes('X-Frame-Options'), 'API security headers middleware present');
assert(idxSrc.includes('checkLoginRateLimit') && idxSrc.includes('recordLoginFailure') && idxSrc.includes('clearLoginFailures'), 'Login handler wired to rate limiter');
assert(authSrc.includes('LOGIN_FAILURE_LIMIT') && authSrc.includes('export function checkLoginRateLimit'), 'Rate limiter implemented in auth.mjs');
assert(dbSrc.includes('if (IS_PROD && !Array.isArray(raw.users)) merged.users = [];'), 'Prod migration: no seed users from missing users array');
assert(dbSrc.includes('Ensure multi-org consultant demo user exists additively (development') && dbSrc.includes('if (!IS_PROD) {'), 'Prod migration: seed-user merge disabled');
const readme = read('README.md');
assert(readme.includes('41 جدولاً') && readme.includes('38 سياسة') && !readme.includes('21 جدولاً'), 'README schema numbers corrected (41/38, not stale 21/18)');

// ---------- 2. Spawned dev server (:3109) ----------
console.log('\n2. Live dev server — headers, CORS, login lockout, webhook raw-body');
const devDir = mkdtempSync(join(tmpdir(), 'elgolea-8v-dev-'));
const devEnv = {
  ...process.env,
  PORT: String(DEV_PORT),
  HOST: '127.0.0.1',
  NODE_ENV: 'development',
  DATA_DIR: devDir,
  CHARGILY_WEBHOOK_SECRET: CHARGILY_SECRET,
  STRIPE_WEBHOOK_SECRET: STRIPE_SECRET,
};
delete devEnv.DATABASE_URL;
delete devEnv.SESSION_SECRET;

let dev = null;
try {
  dev = await spawnServer(devEnv, DEV_PORT);
  assert(dev.up, 'Dev server up on :3109');
  if (!dev.up) throw new Error('dev boot failed');

  const health = await fetch(`${DEV_BASE}/api/health`);
  assert(health.status === 200
    && health.headers.get('x-content-type-options') === 'nosniff'
    && health.headers.get('x-frame-options') === 'DENY',
    'API security headers present on /api/health');

  const preEvil = await fetch(`${DEV_BASE}/api/auth/login`, {
    method: 'OPTIONS',
    headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' },
  });
  assert(preEvil.headers.get('access-control-allow-origin') !== 'https://evil.example',
    `Evil origin preflight gets no ACAO (got ${preEvil.headers.get('access-control-allow-origin')})`);
  const preTauri = await fetch(`${DEV_BASE}/api/auth/login`, {
    method: 'OPTIONS',
    headers: { Origin: 'tauri://localhost', 'Access-Control-Request-Method': 'POST' },
  });
  assert(preTauri.headers.get('access-control-allow-origin') === 'tauri://localhost', 'Tauri shell origin allowed by CORS');

  const founderLogin = await req(DEV_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = founderLogin.data?.token;
  assert(founderLogin.status === 200 && !!ft, 'Founder login works (dev)');

  // Credential stuffing on the RETAIL account: 10 failures -> lock; even the correct password is then 429.
  let all401 = true;
  for (let i = 0; i < 10; i++) {
    const bad = await req(DEV_BASE, '/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: `wrong-${i}` } });
    if (bad.status !== 401) all401 = false;
  }
  assert(all401, 'First 10 bad retail logins -> 401 each');
  const locked = await req(DEV_BASE, '/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  assert(locked.status === 429, `11th attempt (correct password) -> 429 lockout (got ${locked.status})`);

  // Founder key unaffected (lockout is per email+IP).
  const founderAgain = await req(DEV_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  assert(founderAgain.status === 200, 'Founder login unaffected by retail lockout (per-key limiting)');

  const audits = await req(DEV_BASE, '/api/org/audit-logs?limit=120', { token: ft });
  const lockAudit = (audits.data?.logs || []).find((l) => l.action === 'auth.login_rate_limited');
  assert(Boolean(lockAudit && lockAudit.details?.email === 'retail@nokhba.vip' && lockAudit.status === 'failed'),
    'Lockout audited (auth.login_rate_limited/failed)');

  // Webhook raw-body: signature over the EXACT bytes (spaces + key order) verifies; over re-serialized JSON it must not.
  const rawSpaced = '{ "data": { "id": "chg_8v_1", "status": "paid", "metadata": { "invoiceNo": "INV-8V-RAW" } } }';
  const hookRaw = await req(DEV_BASE, '/api/billing/webhooks/chargily', {
    method: 'POST', rawBody: rawSpaced, headers: { signature: hmacHex(CHARGILY_SECRET, rawSpaced) },
  });
  assert(hookRaw.status === 200 && hookRaw.data?.provider === 'chargily',
    `Raw-body signature verifies (spaced JSON, got ${hookRaw.status})`);

  const reserialized = JSON.stringify(JSON.parse(rawSpaced));
  const hookReser = await req(DEV_BASE, '/api/billing/webhooks/chargily', {
    method: 'POST', rawBody: rawSpaced, headers: { signature: hmacHex(CHARGILY_SECRET, reserialized) },
  });
  assert(hookReser.status === 401, `Signature over RE-SERIALIZED json rejected -> 401 (got ${hookReser.status})`);

  const failedPayload = JSON.stringify({ data: { id: 'chg_8v_2', status: 'failed', metadata: { invoiceNo: 'INV-8V-RAW' } } });
  const hookFailed = await req(DEV_BASE, '/api/billing/webhooks/chargily', {
    method: 'POST', rawBody: failedPayload, headers: { signature: hmacHex(CHARGILY_SECRET, failedPayload) },
  });
  assert(hookFailed.status === 200 && hookFailed.data?.ignored === 'provider_status_not_paid',
    'Chargily status=failed webhook ignored (never activates)');

  const stripeUnpaid = JSON.stringify({ data: { object: { id: 'pi_8v', payment_status: 'unpaid', metadata: { invoiceNo: 'INV-8V-S' } } } });
  const hookStripe = await req(DEV_BASE, '/api/billing/webhooks/stripe', {
    method: 'POST', rawBody: stripeUnpaid, headers: { 'stripe-signature': hmacHex(STRIPE_SECRET, stripeUnpaid) },
  });
  assert(hookStripe.status === 200 && hookStripe.data?.ignored === 'provider_status_not_paid',
    'Stripe payment_status=unpaid webhook ignored (never activates)');
} catch (err) {
  failed++;
  console.error('  FAIL [dev] exception:', err?.message || err);
  if (dev?.log()) console.error('  log tail:', dev.log().slice(-600));
} finally {
  if (dev?.child) await stopServer(dev.child);
  try { rmSync(devDir, { recursive: true, force: true }); } catch { /* best effort */ }
}

// ---------- 3. Spawned production server (:3110) — migration must not resurrect seed users ----------
console.log('\n3. Live prod server — deleted seed user stays deleted after migration');
const prodDir = mkdtempSync(join(tmpdir(), 'elgolea-8v-prod-'));
const prodEnv = {
  ...process.env,
  PORT: String(PROD_PORT),
  HOST: '127.0.0.1',
  NODE_ENV: 'production',
  DATA_DIR: prodDir,
  SESSION_SECRET: 'eight-v-prod-test-secret-0123456789',
};
delete prodEnv.DATABASE_URL;
delete prodEnv.CHARGILY_WEBHOOK_SECRET;
delete prodEnv.STRIPE_WEBHOOK_SECRET;

let prod = null;
try {
  prod = await spawnServer(prodEnv, PROD_PORT);
  assert(prod.up, 'Prod server up on :3110');
  if (!prod.up) throw new Error('prod boot failed');
  await req(PROD_BASE, '/api/state'); // prime lazy seed (randomized passwords logged once)
  await sleep(500);
  const founderPw = (prod.log().match(/founder@nokhba\.vip\s+->\s+(\S+)/) || [])[1] || '';
  assert(founderPw.length >= 8, 'Prod founder password randomized at first boot');
  const loginOk = await req(PROD_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: founderPw } });
  assert(loginOk.status === 200, 'Prod founder login with generated password -> 200');
  await stopServer(prod.child);
  prod.child = null;

  // Simulate operator deleting the founder seed account + an old-schema store upgrade.
  const storePath = join(prodDir, 'store.json');
  const store = JSON.parse(readFileSync(storePath, 'utf-8'));
  store.users = (store.users || []).filter((u) => String(u.email || '').toLowerCase() !== 'founder@nokhba.vip');
  store.schemaVersion = 1;
  writeFileSync(storePath, JSON.stringify(store, null, 2));

  prod = await spawnServer(prodEnv, PROD_PORT);
  assert(prod.up, 'Prod server rebooted after store edit');
  if (!prod.up) throw new Error('prod reboot failed');
  const loginAfter = await req(PROD_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: founderPw } });
  assert(loginAfter.status === 401, `Deleted founder does NOT resurrect on migration (login -> ${loginAfter.status})`);
  await stopServer(prod.child);
  prod.child = null;

  const storeAfter = JSON.parse(readFileSync(storePath, 'utf-8'));
  assert(!(storeAfter.users || []).some((u) => String(u.email || '').toLowerCase() === 'founder@nokhba.vip'),
    'Persisted prod store still has NO founder seed user after migration');
  assert((storeAfter.users || []).some((u) => String(u.email || '').toLowerCase() === 'retail@nokhba.vip'),
    'Other prod users untouched by migration guard');
} catch (err) {
  failed++;
  console.error('  FAIL [prod] exception:', err?.message || err);
  if (prod?.log()) console.error('  log tail:', prod.log().slice(-600));
} finally {
  if (prod?.child) await stopServer(prod.child);
  try { rmSync(prodDir, { recursive: true, force: true }); } catch { /* best effort */ }
}

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
process.exit(failed > 0 ? 1 : 0);
