#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8X — hardening follow-up (SSRF, secrets-at-rest, PG TLS, Stripe
 * protocol, offline-license secret, login-throttling integrity, session
 * revocation, durable audit trail, Tauri/Caddy/Flutter hardening):
 *  1. Provider URLs: private/loopback/metadata destinations refused at save
 *     AND at send time; redirects error; loopback allowed only in dev
 *  2. Provider secrets encrypted at rest (AES-256-GCM) when a key is set;
 *     masked correctly; plaintext never hits store.json
 *  3. Stripe webhook: real t/v1 scheme with 300s replay tolerance (unit)
 *  4. PostgreSQL TLS verifies certificates by default (PG_SSL_CA hook)
 *  5. Offline-license hardcoded fallback secret REMOVED (prod fails closed)
 *  6. Login throttle: X-Forwarded-For ignored without TRUST_PROXY; dual
 *     IP+email and email-only dimensions
 *  7. tokenVersion revocation: password change + member role change kill
 *     previously issued tokens immediately
 *  8. Audit trail: append-only JSONL sidecar + raised in-memory cap
 *  9. Tauri CSP (strict, hashed inline script), Caddy CSP+HSTS, Flutter:
 *     secure-storage token, debug-only demo creds, https-forced release,
 *     receipt-driven queue drain (static — no Dart toolchain in sandbox)
 * Live: spawned dev :3113 (encryption key set) + prod :3114.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DEV_PORT = 3113;
const PROD_PORT = 3114;
const DEV_BASE = `http://127.0.0.1:${DEV_PORT}`;
const PROD_BASE = `http://127.0.0.1:${PROD_PORT}`;
const OLD_SECRET = 'bizflow-nokhba-vip-saas-secret-2026-dz';

let passed = 0;
let failed = 0;
function assert(cond, label) {
  if (cond) { passed++; console.log(`  PASS [${passed}] ${label}`); }
  else { failed++; console.error(`  FAIL [${failed}] ${label}`); }
}
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- 1. Static wiring ----------
console.log('\n1. Static — SSRF guard, encryption, Stripe scheme, TLS, license secret, revocation, audit, configs');
const idxSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
const authSrc = read('server/core/auth.mjs');
assert(read('server/security/providerUrl.mjs').includes('assertSafeProviderUrl'), 'Shared provider-URL SSRF guard exists');
assert(read('server/services/aiProvider.mjs').includes('assertSafeProviderUrl') && read('server/services/notifyProvider.mjs').includes('assertSafeProviderUrl'), 'Both provider modules use the SSRF guard');
assert((read('server/services/aiProvider.mjs').match(/redirect: 'error'/g) || []).length >= 1 && (read('server/services/notifyProvider.mjs').match(/redirect: 'error'/g) || []).length >= 2, 'Provider fetches refuse redirects');
assert(read('server/security/secretsCrypto.mjs').includes('aes-256-gcm') && read('server/security/secretsCrypto.mjs').includes('enc1.'), 'AES-256-GCM secret encryption module present');
assert(read('server/services/aiProvider.mjs').includes('encryptSecret(nextKey)') && read('server/services/notifyProvider.mjs').includes('encryptSecret(decryptSecret(mergeSecret'), 'Provider secrets encrypted on save');
assert(idxSrc.includes('verifyStripeSignature') && idxSrc.includes("includes('v1=')"), 'Stripe handler prefers real t/v1 scheme');
assert(idxSrc.includes("!IS_PROD && verifyHmacSignature(raw, String(sig), secret)"), 'Wave 10.1: Stripe legacy plain-HMAC fallback is dev-only (no prod scheme downgrade)');
const baseUrlBody = idxSrc.slice(idxSrc.indexOf('function getBaseUrl'), idxSrc.indexOf('function getBaseUrl') + 900);
assert(baseUrlBody.includes('TRUST_PROXY_HOPS > 0') && baseUrlBody.includes('x-forwarded-proto'), 'Wave 10.1: getBaseUrl honors forwarded headers only behind TRUST_PROXY hops');
assert(read('server/services/billing.mjs').includes('export function verifyStripeSignature'), 'verifyStripeSignature exported from billing.mjs');
const pgSrc = read('server/core/pg-store.mjs');
assert(pgSrc.includes("PG_SSL_REJECT_UNAUTHORIZED !== 'false'") && pgSrc.includes('PG_SSL_CA') && !pgSrc.includes('{ rejectUnauthorized: false }'), 'PG TLS verifies by default (CA hook, no blanket opt-out)');
assert(!read('server/sync/offlineLicense.mjs').includes(OLD_SECRET) && read('server/sync/offlineLicense.mjs').includes('randomBytes'), 'Offline-license hardcoded fallback secret removed (ephemeral dev)');
assert(idxSrc.includes("app.set('trust proxy'") && idxSrc.includes('TRUST_PROXY_HOPS > 0 && req.ip'), 'XFF honored only with explicit TRUST_PROXY hops');
assert(authSrc.includes('LOGIN_EMAIL_FAILURE_LIMIT') && idxSrc.includes("loginRateLimitKey('email-only'"), 'Email-only throttling dimension wired');
assert(authSrc.includes('export function bumpTokenVersion') && idxSrc.includes("app.post('/api/auth/change-password'"), 'tokenVersion revocation + change-password route present');
assert((idxSrc.match(/tv: Number\(/g) || []).length >= 2, 'Issued tokens carry tv claim (login + switch)');
assert(read('server/core/audit.mjs').includes('audit-log.jsonl') && read('server/core/audit.mjs').includes('AUDIT_MEMORY_CAP = 5000') && !read('server/core/audit.mjs').includes('slice(0, 400)'), 'Audit JSONL sidecar + cap raised (no 400 truncation)');
const tauriConf = JSON.parse(read('src-tauri/tauri.conf.json'));
assert(tauriConf.app.security.csp !== null && String(tauriConf.app.security.csp).includes("'sha256-"), 'Tauri CSP enabled with hashed inline script');
assert(read('Caddyfile').includes('Content-Security-Policy') && read('Caddyfile').includes('Strict-Transport-Security'), 'Caddy CSP + HSTS headers present');
assert(read('Caddyfile').includes("'sha256-ZBJmUpvSDtHUuSBh4b0/VPa3YNi2Mc4BtVP5F0LpFZA='") && !/script-src[^;]*'unsafe-inline'/.test(read('Caddyfile')), 'Wave 10.1: Caddy script-src uses theme-init SHA-256 hash (no unsafe-inline)');
assert(read('mobile/lib/main.dart').includes('FlutterSecureStorage') && read('mobile/lib/main.dart').includes('kDebugMode ?'), 'Flutter: secure-storage token + debug-only demo creds');
assert(read('mobile/lib/core/app_config.dart').includes('must use https:// in release builds'), 'Flutter: release builds forced to HTTPS');
assert(read('mobile/lib/core/sync_client.dart').includes('lastFailures') && read('mobile/lib/core/sync_client.dart').includes("status == 'applied'"), 'Flutter: receipt-driven queue drain (failed ops kept + surfaced)');
assert(read('mobile/pubspec.yaml').includes('flutter_secure_storage'), 'Flutter: flutter_secure_storage dependency declared');
assert(read('start-local.sh').includes('SECRETS_ENCRYPTION_KEY') && read('start-local.bat').includes('SECRETS_ENCRYPTION_KEY'), 'Local starters persist SECRETS_ENCRYPTION_KEY');
assert(read('docker-compose.yml').includes('TRUST_PROXY'), 'Docker compose trusts one proxy hop (Caddy)');

// ---------- 2. Unit: secrets crypto ----------
console.log('\n2. Unit — secrets encryption + SSRF classification + Stripe scheme');
process.env.SECRETS_ENCRYPTION_KEY = '8x-unit-secrets-key';
const cryptoMod = await import('../server/security/secretsCrypto.mjs');
const enc1 = cryptoMod.encryptSecret('sk-unit-secret-value');
const enc2 = cryptoMod.encryptSecret('sk-unit-secret-value');
assert(enc1.startsWith('enc1.') && !enc1.includes('sk-unit'), 'Ciphertext hides plaintext (enc1 format)');
assert(enc1 !== enc2, 'Random IV per value (same plaintext encrypts differently)');
assert(cryptoMod.decryptSecret(enc1) === 'sk-unit-secret-value', 'Round-trip decrypts correctly');
process.env.SECRETS_ENCRYPTION_KEY = '8x-unit-wrong-key';
assert(cryptoMod.decryptSecret(enc1) === '', 'Wrong key cannot decrypt (fail-closed empty)');
process.env.SECRETS_ENCRYPTION_KEY = '8x-unit-secrets-key';

const urlMod = await import('../server/security/providerUrl.mjs');
const savedNodeEnv = process.env.NODE_ENV;
process.env.NODE_ENV = 'production';
delete process.env.ALLOW_PRIVATE_PROVIDER_URLS;
const blocks = async (url) => {
  try { await urlMod.assertSafeProviderUrl(url, 'test URL'); return false; } catch { return true; }
};
assert(await blocks('http://169.254.169.254/latest/meta-data'), 'SSRF: cloud metadata IP blocked (prod)');
assert(await blocks('http://127.0.0.1:11434/v1'), 'SSRF: loopback blocked in production');
assert(await blocks('http://10.0.0.5:8080/api'), 'SSRF: RFC1918 host blocked in production');
assert(await blocks('https://metadata.google.internal/computeMetadata/v1/'), 'SSRF: metadata hostname blocked');
assert(await blocks('http://[::ffff:127.0.0.1]/admin'), 'SSRF: IPv4-mapped IPv6 loopback blocked');
try { urlMod.assertSafeProviderUrlSyntax('https://api.openai.com/v1', 'test URL'); assert(true, 'SSRF: public provider URL allowed'); }
catch { assert(false, 'SSRF: public provider URL allowed'); }
process.env.NODE_ENV = 'development';
try { urlMod.assertSafeProviderUrlSyntax('http://127.0.0.1:11434/v1', 'test URL'); assert(true, 'SSRF: loopback Ollama allowed in development'); }
catch { assert(false, 'SSRF: loopback Ollama allowed in development'); }
process.env.ALLOW_PRIVATE_PROVIDER_URLS = 'true';
process.env.NODE_ENV = 'production';
try { urlMod.assertSafeProviderUrlSyntax('http://10.0.0.5:8080/api', 'test URL'); assert(true, 'SSRF: explicit ALLOW_PRIVATE_PROVIDER_URLS opt-in works'); }
catch { assert(false, 'SSRF: explicit ALLOW_PRIVATE_PROVIDER_URLS opt-in works'); }
delete process.env.ALLOW_PRIVATE_PROVIDER_URLS;
if (savedNodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = savedNodeEnv;

const billingMod = await import('../server/services/billing.mjs');
const stripeRaw = '{"id":"evt_8x","type":"checkout.session.completed"}';
const stripeSecret = 'whsec_8x_test';
const nowSec = Math.floor(Date.now() / 1000);
const v1 = createHmac('sha256', stripeSecret).update(`${nowSec}.${stripeRaw}`).digest('hex');
assert(billingMod.verifyStripeSignature(stripeRaw, `t=${nowSec},v1=${v1}`, stripeSecret) === true, 'Stripe: valid t/v1 signature verifies');
assert(billingMod.verifyStripeSignature(stripeRaw.replace('evt_8x', 'evt_evil'), `t=${nowSec},v1=${v1}`, stripeSecret) === false, 'Stripe: tampered body rejected');
const oldT = nowSec - 3600;
const v1Old = createHmac('sha256', stripeSecret).update(`${oldT}.${stripeRaw}`).digest('hex');
assert(billingMod.verifyStripeSignature(stripeRaw, `t=${oldT},v1=${v1Old}`, stripeSecret) === false, 'Stripe: stale timestamp rejected (replay window)');

// Offline-license secret behavior in child processes (prod fail-closed / dev ephemeral).
const licScript = "const m=await import('file://'+process.cwd()+'/server/sync/offlineLicense.mjs'); const x=m.issueOfflineLicense({tenantId:'t1',userEmail:'a@b.c'}); console.log(m.verifyOfflineLicense(x.token).valid);";
function licChild(env) {
  const e = { ...process.env };
  delete e.OFFLINE_LICENSE_SECRET;
  delete e.SESSION_SECRET;
  Object.assign(e, env);
  return spawnSync('node', ['--input-type=module', '-e', licScript], { env: e, encoding: 'utf8' });
}
const licProd = licChild({ NODE_ENV: 'production' });
assert(licProd.status !== 0 && /OFFLINE_LICENSE_SECRET/.test(licProd.stderr || ''), 'Offline license: production without secret fails closed');
const licDev = licChild({ NODE_ENV: 'development' });
assert(licDev.status === 0 && String(licDev.stdout).includes('true'), 'Offline license: dev ephemeral secret issues+verifies');
const licProdEnv = licChild({ NODE_ENV: 'production', OFFLINE_LICENSE_SECRET: '8x-license-unit-secret' });
assert(licProdEnv.status === 0 && String(licProdEnv.stdout).includes('true'), 'Offline license: production with env secret issues+verifies');

// ---------- Live helpers ----------
async function req(base, path, { method = 'GET', body, token, orgId, headers = {} } = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const res = await fetch(`${base}${path}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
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

// ---------- 3. Live dev server ----------
console.log('\n3. Live dev server (:3113) — encrypted secrets, SSRF saves, revocation, XFF-proof throttle, audit JSONL');
const devDir = mkdtempSync(join(tmpdir(), 'elgolea-8x-dev-'));
const devEnv = {
  ...process.env,
  PORT: String(DEV_PORT),
  HOST: '127.0.0.1',
  NODE_ENV: 'development',
  DATA_DIR: devDir,
  SECRETS_ENCRYPTION_KEY: '8x-live-dev-secrets-key',
};
delete devEnv.DATABASE_URL;
delete devEnv.SESSION_SECRET;
delete devEnv.TRUST_PROXY;
delete devEnv.ALLOW_PRIVATE_PROVIDER_URLS;

let dev = null;
try {
  dev = await spawnServer(devEnv, DEV_PORT);
  assert(dev.up, 'Dev server up on :3113');
  if (!dev.up) throw new Error('dev boot failed');

  const founderLogin = await req(DEV_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = founderLogin.data?.token;
  assert(founderLogin.status === 200 && !!ft, 'Founder login (dev)');

  const ssrfSave = await req(DEV_BASE, '/api/ai-provider/config', {
    method: 'PUT', token: ft,
    body: { provider: 'openai-compatible', endpoint: 'http://169.254.169.254/v1', model: 'm', apiKey: 'sk-ssrf-test' },
  });
  assert(ssrfSave.status === 400, `SSRF save blocked: metadata endpoint -> 400 (got ${ssrfSave.status})`);

  // Wave 10.1: raw x-forwarded-* headers are ignored when TRUST_PROXY is unset.
  const spoofCfg = await req(DEV_BASE, '/api/billing/config', { headers: { 'x-forwarded-host': 'evil.example.com', 'x-forwarded-proto': 'https' } });
  const hookUrl = spoofCfg.data?.chargily?.webhookUrl || '';
  assert(spoofCfg.status === 200 && !hookUrl.includes('evil.example.com'), `Wave 10.1: forwarded host ignored without TRUST_PROXY (webhookUrl=${hookUrl})`);

  const aiSave = await req(DEV_BASE, '/api/ai-provider/config', {
    method: 'PUT', token: ft,
    body: { provider: 'openai-compatible', endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-8x-test-secret-1234' },
  });
  assert(aiSave.status === 200 && String(aiSave.data?.config?.apiKeyMasked || '').endsWith('1234'),
    `AI key saved + masked correctly (got ${aiSave.status}/${aiSave.data?.config?.apiKeyMasked})`);

  const waSave = await req(DEV_BASE, '/api/notify-provider/whatsapp', {
    method: 'PUT', token: ft,
    body: { provider: 'meta', token: 'wa-8x-token-7777', phoneNumberId: '12345', baseUrl: 'https://graph.facebook.com' },
  });
  assert(waSave.status === 200, `WhatsApp channel saved (got ${waSave.status})`);

  const storeText = readFileSync(join(devDir, 'store.json'), 'utf8');
  assert(!storeText.includes('sk-8x-test-secret-1234') && !storeText.includes('wa-8x-token-7777'), 'Plaintext provider secrets ABSENT from store.json');
  assert(storeText.includes('enc1.'), 'Encrypted secret material present in store.json (enc1)');

  // Member role change revokes retail sessions.
  const retailLogin = await req(DEV_BASE, '/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = retailLogin.data?.token;
  const rId = retailLogin.data?.tenant?.id;
  const rUserId = retailLogin.data?.user?.id;
  const members = await req(DEV_BASE, '/api/org/members', { token: ft, orgId: rId });
  const member = (members.data?.members || []).find((m) => m.userId === rUserId);
  assert(Boolean(member), `Retail membership found (${member?.id || 'none'})`);
  const patch = await req(DEV_BASE, `/api/org/members/${member.id}`, { method: 'PATCH', token: ft, orgId: rId, body: { role: 'sales' } });
  assert(patch.status === 200, `Member role patched (got ${patch.status})`);
  const revoked = await req(DEV_BASE, '/api/state', { token: rt, orgId: rId });
  assert(revoked.status === 401, `Retail token revoked immediately after role change (got ${revoked.status})`);

  // XFF spoofing cannot bypass throttling (no TRUST_PROXY here): rotating headers, same socket.
  let all401 = true;
  for (let i = 0; i < 10; i++) {
    const bad = await req(DEV_BASE, '/api/auth/login', {
      method: 'POST',
      body: { email: 'retail@nokhba.vip', password: `wrong-${i}` },
      headers: { 'x-forwarded-for': `203.0.113.${i + 1}` },
    });
    if (bad.status !== 401) all401 = false;
  }
  assert(all401, '10 bad logins with ROTATING X-Forwarded-For -> 401 each (header ignored)');
  const locked = await req(DEV_BASE, '/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  assert(locked.status === 429, `11th attempt -> 429 despite XFF rotation (got ${locked.status})`);

  // Password change revokes the founder's current token (do last: ft dies here).
  const changed = await req(DEV_BASE, '/api/auth/change-password', {
    method: 'POST', token: ft, body: { currentPassword: 'vip2026', newPassword: 'brandnew8xpass' },
  });
  assert(changed.status === 200, `Change-password succeeds (got ${changed.status})`);
  const oldToken = await req(DEV_BASE, '/api/state', { token: ft });
  assert(oldToken.status === 401, `Pre-change founder token revoked (got ${oldToken.status})`);
  const relogin = await req(DEV_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'brandnew8xpass' } });
  assert(relogin.status === 200, 'Login with NEW password works');

  const jsonl = read(join(devDir, 'audit-log.jsonl'));
  assert(jsonl.includes('auth.password_changed') && jsonl.includes('auth.login_rate_limited'),
    'Audit JSONL sidecar records security events durably');
} catch (err) {
  failed++;
  console.error('  FAIL [dev] exception:', err?.message || err);
  if (dev?.log()) console.error('  log tail:', dev.log().slice(-500));
} finally {
  if (dev?.child) await stopServer(dev.child);
  try { rmSync(devDir, { recursive: true, force: true }); } catch { /* best effort */ }
}

// ---------- 4. Live prod server ----------
console.log('\n4. Live prod server (:3114) — private provider URLs blocked, secrets encrypted');
const prodDir = mkdtempSync(join(tmpdir(), 'elgolea-8x-prod-'));
const prodEnv = {
  ...process.env,
  PORT: String(PROD_PORT),
  HOST: '127.0.0.1',
  NODE_ENV: 'production',
  DATA_DIR: prodDir,
  SESSION_SECRET: 'eight-x-prod-secret-0123456789',
  SECRETS_ENCRYPTION_KEY: '8x-prod-secrets-key',
  STRIPE_WEBHOOK_SECRET: 'whsec-8x-prod-test',
};
delete prodEnv.DATABASE_URL;
delete prodEnv.ALLOW_PRIVATE_PROVIDER_URLS;
delete prodEnv.TRUST_PROXY;

let prod = null;
try {
  prod = await spawnServer(prodEnv, PROD_PORT);
  assert(prod.up, 'Prod server up on :3114');
  if (!prod.up) throw new Error('prod boot failed');
  await req(PROD_BASE, '/api/state');
  await sleep(500);
  const founderPw = (prod.log().match(/founder@nokhba\.vip\s+->\s+(\S+)/) || [])[1] || '';
  const login = await req(PROD_BASE, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: founderPw } });
  const pt = login.data?.token;
  assert(login.status === 200 && !!pt, 'Prod founder login with generated password');

  const loopSave = await req(PROD_BASE, '/api/ai-provider/config', {
    method: 'PUT', token: pt,
    body: { provider: 'openai-compatible', endpoint: 'http://127.0.0.1:11434/v1', model: 'llama', apiKey: 'sk-local' },
  });
  assert(loopSave.status === 400, `Prod: loopback AI endpoint refused at save (got ${loopSave.status})`);

  const privSave = await req(PROD_BASE, '/api/notify-provider/whatsapp', {
    method: 'PUT', token: pt,
    body: { provider: 'meta', token: 'wa-prod-8888', phoneNumberId: '1', baseUrl: 'http://10.0.0.9:8080' },
  });
  assert(privSave.status === 400, `Prod: RFC1918 WhatsApp base URL refused at save (got ${privSave.status})`);

  const okSave = await req(PROD_BASE, '/api/ai-provider/config', {
    method: 'PUT', token: pt,
    body: { provider: 'openai-compatible', endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-prod-8x-9999' },
  });
  assert(okSave.status === 200, `Prod: public AI endpoint saves (got ${okSave.status})`);
  const prodStore = readFileSync(join(prodDir, 'store.json'), 'utf8');
  assert(!prodStore.includes('sk-prod-8x-9999') && prodStore.includes('enc1.'), 'Prod store.json holds only encrypted provider secrets');

  // Wave 10.1: in production a legacy plain-HMAC Stripe signature (no t/v1
  // scheme, hence replayable) must be refused even when the HMAC is valid;
  // a real t/v1 signature over the same bytes is accepted.
  const hookRaw = JSON.stringify({ id: 'evt_8x_prod', type: 'checkout.session.completed', data: { object: { id: 'cs_prod_none', payment_status: 'paid', metadata: { invoiceNo: 'INV-NOT-EXIST-8X' } } } });
  const plainSig = createHmac('sha256', 'whsec-8x-prod-test').update(hookRaw).digest('hex');
  const plainRes = await fetch(`${PROD_BASE}/api/billing/webhooks/stripe`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'stripe-signature': plainSig }, body: hookRaw });
  assert(plainRes.status === 401, `Wave 10.1: prod refuses legacy plain-HMAC Stripe signature despite valid HMAC (got ${plainRes.status})`);
  const tsNow = Math.floor(Date.now() / 1000);
  const v1Sig = createHmac('sha256', 'whsec-8x-prod-test').update(`${tsNow}.${hookRaw}`).digest('hex');
  const realRes = await fetch(`${PROD_BASE}/api/billing/webhooks/stripe`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'stripe-signature': `t=${tsNow},v1=${v1Sig}` }, body: hookRaw });
  assert(realRes.status === 200, `Wave 10.1: prod accepts real t/v1 Stripe signature (got ${realRes.status})`);
} catch (err) {
  failed++;
  console.error('  FAIL [prod] exception:', err?.message || err);
  if (prod?.log()) console.error('  log tail:', prod.log().slice(-500));
} finally {
  if (prod?.child) await stopServer(prod.child);
  try { rmSync(prodDir, { recursive: true, force: true }); } catch { /* best effort */ }
}

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
process.exit(failed > 0 ? 1 : 0);
