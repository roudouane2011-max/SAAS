#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8W — Revenue-hole + store-integrity follow-up to the PC-copy audit:
 *  1. Production checkout with NO gateway keys -> 503 (never sandbox 'paid')
 *  2. Development sandbox checkout preserved (interactive testing)
 *  3. Concurrent mutations serialized: slow-gateway parallel checkouts lose
 *     no updates (JSON store read-modify-write race closed)
 *  4. A DEVELOPMENT-created store (published demo password) booted in
 *     PRODUCTION: seed-password accounts are rotated to random passwords
 *     (persisted + logged once); the published password stops working
 *  5. Non-loopback development binds print an unmissable warning (static)
 * Live: spawned dev :3112 (delayed Chargily stub :3120), then the SAME
 * DATA_DIR booted as production :3111.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DEV_PORT = 3112;
const PROD_PORT = 3111;
const STUB_PORT = 3120;
const DEV_BASE = `http://127.0.0.1:${DEV_PORT}`;
const PROD_BASE = `http://127.0.0.1:${PROD_PORT}`;

let passed = 0;
let failed = 0;
function assert(cond, label) {
  if (cond) { passed++; console.log(`  PASS [${passed}] ${label}`); }
  else { failed++; console.error(`  FAIL [${failed}] ${label}`); }
}
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function req(base, path, { method = 'GET', body, token, headers = {} } = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${path}`, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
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

// ---------- 1. Static ----------
console.log('\n1. Static — prod sandbox gate, mutation queue, seed scrub, dev warning');
const billingSrc = read('server/services/billing.mjs');
const idxSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
const dbSrc = read('server/core/db.mjs');
assert(billingSrc.includes('GatewayNotConfiguredError') && (billingSrc.match(/throw new GatewayNotConfiguredError/g) || []).length === 2,
  'Both gateway sandbox fallbacks throw in production');
assert(idxSrc.includes('err instanceof GatewayNotConfiguredError ? 503'), 'Checkout route maps unconfigured gateway to 503');
assert(idxSrc.includes('let mutationQueue = Promise.resolve();'), 'Mutation serialization queue present');
assert(idxSrc.includes('DEVELOPMENT mode bound to non-loopback HOST='), 'Non-loopback dev bind warning present');
assert(dbSrc.includes('scrubPublishedDemoPasswords') && dbSrc.includes('PUBLISHED demo seed password were rotated'), 'Prod seed-password scrub present');

// ---------- 2. Dev server + delayed gateway stub ----------
console.log('\n2. Dev server — sandbox preserved, parallel checkouts lose nothing');
const dataDir = mkdtempSync(join(tmpdir(), 'elgolea-8w-'));

// Delayed Chargily stub: every checkout creation waits 250ms so parallel
// handlers genuinely interleave between readStore and writeStore.
let stubHits = 0;
const stub = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    stubHits++;
    setTimeout(() => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: `chg_delay_${stubHits}`, checkout_url: 'https://pay.example/checkout' }));
    }, 250);
  });
});
await new Promise((r) => stub.listen(STUB_PORT, '127.0.0.1', r));

const devEnv = {
  ...process.env,
  PORT: String(DEV_PORT),
  HOST: '127.0.0.1',
  NODE_ENV: 'development',
  DATA_DIR: dataDir,
  CHARGILY_SECRET_KEY: '8w-test-chargily-key',
  CHARGILY_API_BASE_URL: `http://127.0.0.1:${STUB_PORT}/api/v2`,
};
delete devEnv.DATABASE_URL;
delete devEnv.SESSION_SECRET;
delete devEnv.STRIPE_SECRET_KEY;
delete devEnv.CHARGILY_WEBHOOK_SECRET;
delete devEnv.STRIPE_WEBHOOK_SECRET;

let dev = null;
let prod = null;
try {
  dev = await spawnServer(devEnv, DEV_PORT);
  assert(dev.up, 'Dev server up on :3112');
  if (!dev.up) throw new Error('dev boot failed');

  const login = await req(DEV_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = login.data?.token;
  assert(login.status === 200 && !!ft, 'Founder dev login (published password works ONLY in dev)');

  const stateRes = await req(DEV_BASE, '/api/state', { token: ft });
  const plans = stateRes.data?.plans || stateRes.data?.state?.plans || [];
  const planCode = plans[0]?.code;
  assert(Boolean(planCode), `Plan code discovered from state (${planCode || 'none'})`);

  // Sandbox preserved in development (Stripe has no key in this environment).
  const sandbox = await req(DEV_BASE, '/api/billing/checkout', {
    method: 'POST', token: ft,
    body: { planCode, gateway: 'stripe', billingCycle: 'monthly' },
  });
  assert(sandbox.status === 200 && sandbox.data?.transaction?.mode === 'sandbox' && sandbox.data?.transaction?.status === 'paid',
    `Dev sandbox checkout still instant-paid (mode=${sandbox.data?.transaction?.mode}, status=${sandbox.data?.transaction?.status})`);

  // Five PARALLEL live-mode checkouts against the 250ms-delayed stub.
  const txBefore = await req(DEV_BASE, '/api/billing/transactions', { token: ft });
  const countBefore = (txBefore.data?.transactions || []).length;
  const parallel = await Promise.all(
    Array.from({ length: 5 }, () => req(DEV_BASE, '/api/billing/checkout', {
      method: 'POST', token: ft,
      body: { planCode, gateway: 'chargily', billingCycle: 'monthly' },
    })),
  );
  assert(parallel.every((r) => r.status === 200), `5 parallel checkouts all 200 (got ${parallel.map((r) => r.status).join(',')})`);
  const invoiceNos = new Set(parallel.map((r) => r.data?.transaction?.invoiceNo));
  assert(invoiceNos.size === 5, '5 distinct invoice numbers returned');
  const txAfter = await req(DEV_BASE, '/api/billing/transactions', { token: ft });
  const countAfter = (txAfter.data?.transactions || []).length;
  assert(countAfter === countBefore + 5, `No lost updates: transactions ${countBefore} -> ${countAfter} (+5)`);

  await stopServer(dev.child);
  dev.child = null;

  // ---------- 3. Same DATA_DIR as PRODUCTION ----------
  console.log('\n3. Same store booted in PRODUCTION — seed passwords rotated, checkout 503s without keys');
  const prodEnv = {
    ...process.env,
    PORT: String(PROD_PORT),
    HOST: '127.0.0.1',
    NODE_ENV: 'production',
    DATA_DIR: dataDir,
    SESSION_SECRET: 'eight-w-prod-test-secret-0123456789',
  };
  delete prodEnv.DATABASE_URL;
  delete prodEnv.CHARGILY_SECRET_KEY;
  delete prodEnv.CHARGILY_API_BASE_URL;
  delete prodEnv.STRIPE_SECRET_KEY;
  delete prodEnv.CHARGILY_WEBHOOK_SECRET;
  delete prodEnv.STRIPE_WEBHOOK_SECRET;

  prod = await spawnServer(prodEnv, PROD_PORT);
  assert(prod.up, 'Prod server up on :3111 (same DATA_DIR)');
  if (!prod.up) throw new Error('prod boot failed');
  await req(PROD_BASE, '/api/state'); // priming read triggers migration scrub + persistence
  await sleep(600);

  assert(prod.log().includes('PUBLISHED demo seed password were rotated'), 'Rotation logged once at prod boot');
  const rotatedPw = (prod.log().match(/founder@nokhba\.vip\s+->\s+(\S+)/) || [])[1] || '';
  assert(rotatedPw.length >= 8 && rotatedPw !== 'vip2026', 'Founder got a fresh random credential');

  const oldLogin = await req(PROD_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  assert(oldLogin.status === 401, `Published demo password DEAD in prod even for pre-existing store (got ${oldLogin.status})`);
  const newLogin = await req(PROD_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: rotatedPw } });
  assert(newLogin.status === 200 && !!newLogin.data?.token, 'Rotated founder password works in prod');
  const pt = newLogin.data.token;

  const txsBefore = await req(PROD_BASE, '/api/billing/transactions', { token: pt });
  const nBefore = (txsBefore.data?.transactions || []).length;

  const chg = await req(PROD_BASE, '/api/billing/checkout', {
    method: 'POST', token: pt, body: { planCode, gateway: 'chargily', billingCycle: 'monthly' },
  });
  assert(chg.status === 503 && /not configured/.test(chg.data?.error || ''),
    `Prod Chargily checkout without key -> 503 (got ${chg.status}: ${chg.data?.error || ''})`);
  const str = await req(PROD_BASE, '/api/billing/checkout', {
    method: 'POST', token: pt, body: { planCode, gateway: 'stripe', billingCycle: 'monthly' },
  });
  assert(str.status === 503 && /not configured/.test(str.data?.error || ''),
    `Prod Stripe checkout without key -> 503 (got ${str.status})`);

  const txsAfter = await req(PROD_BASE, '/api/billing/transactions', { token: pt });
  const nAfter = (txsAfter.data?.transactions || []).length;
  assert(nAfter === nBefore, `No transaction recorded for refused checkouts (${nBefore} -> ${nAfter})`);
} catch (err) {
  failed++;
  console.error('  FAIL [suite] exception:', err?.message || err);
  if (dev?.log()) console.error('  dev log tail:', dev.log().slice(-500));
  if (prod?.log()) console.error('  prod log tail:', prod.log().slice(-500));
} finally {
  if (dev?.child) await stopServer(dev.child);
  if (prod?.child) await stopServer(prod.child);
  stub.close();
  try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* best effort */ }
}

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
process.exit(failed > 0 ? 1 : 0);
