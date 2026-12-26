#!/usr/bin/env node
/**
 * Wave 14A-hardening — server-side host separation verification.
 * Storefront hosts must 404 control-plane API routes while public and
 * customer-portal paths stay reachable; platform hosts are untouched.
 */
const BASE_URL = process.env.TEST_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:3000';
let passed = 0;
let failed = 0;
function assert(condition, message) {
  if (condition) { passed += 1; console.log(`  ✓ ${message}`); }
  else { failed += 1; console.error(`  ✗ FAIL: ${message}`); }
}
import http from 'node:http';
function status(path, host, extraHeaders = {}) {
  // Raw http: fetch forbids overriding the Host header.
  const url = new URL(path, BASE_URL);
  return new Promise((resolve) => {
    const req = http.request(
      { hostname: url.hostname, port: url.port, path: url.pathname, method: 'GET', headers: { ...(host ? { host } : {}), ...extraHeaders } },
      (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); },
    );
    req.on('error', () => resolve(0));
    req.end();
  });
}

console.log('\n1. Storefront host: control-plane routes do not exist');
for (const path of [
  '/api/state',
  '/api/admin/entitlement/inventory',
  '/api/platform/finance',
  '/api/org/overview',
  '/api/storefront/owner/settings',
  '/api/platform/finance',
  '/api/cloud/schema-sql',
  '/api/commerce-pro/overview',
]) {
  assert((await status(path, 'elgoleadevl.com')) === 404, `apex 404 ${path}`);
  assert((await status(path, 'www.elgoleadevl.com')) === 404, `www 404 ${path}`);
}

console.log('\n1b. Case/encoding bypass + forwarded-host spoof stay blocked');
for (const path of ['/API/state', '/Api/State', '/api/STATE', '/API/ADMIN/entitlement/inventory', '/api/%73tate']) {
  assert((await status(path, 'elgoleadevl.com')) === 404, `apex 404 ${path}`);
}
assert(
  (await status('/api/state', 'elgoleadevl.com', { 'x-forwarded-host': 'cloud.elgoleadevl.com' })) === 404,
  'spoofed X-Forwarded-Host on apex stays 404',
);
assert(
  (await status('/api/storefront/owner/settings', 'www.elgoleadevl.com', { 'x-forwarded-host': 'cloud.elgoleadevl.com' })) === 404,
  'spoofed X-Forwarded-Host on www owner route stays 404',
);

console.log('\n2. Storefront host: public + customer paths reachable');
assert((await status('/api/health', 'elgoleadevl.com')) === 200, 'apex health 200');
assert((await status('/api/storefront/programs', 'elgoleadevl.com')) === 200, 'apex programs 200');
assert((await status('/api/storefront/settings', 'www.elgoleadevl.com')) === 200, 'www settings 200');
const loginStatus = await status('/api/auth/login', 'elgoleadevl.com');
assert(loginStatus !== 404, 'apex login route exists (not 404)');

console.log('\n3. Platform host untouched');
const cloudState = await status('/api/state', 'cloud.elgoleadevl.com');
assert(cloudState !== 404, 'cloud /api/state not host-blocked');
assert((await status('/api/health', 'cloud.elgoleadevl.com')) === 200, 'cloud health 200');
const localState = await status('/api/state');
assert(localState !== 404, 'localhost /api/state not host-blocked');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
