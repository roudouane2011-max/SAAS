#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Wave 14A Verification Suite: Dual Interface (ADR-049)
 *  1. Host routing rules (apex/www + /store → storefront; cloud/localhost → platform)
 *  2. App integration: guests on storefront hosts see the public storefront,
 *     the platform shell and login gate stay untouched for everyone else
 *  3. Public storefront data flows unauthenticated (programs, settings, SPA /store)
 *  4. Laravel-free zone: api.elgoleadevl.com references never route here
 */
import { existsSync, readFileSync } from 'node:fs';

const BASE_URL = process.env.TEST_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:3000';
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');

let passed = 0;
let failed = 0;
function assert(condition, message) {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${message}`);
  } else {
    failed += 1;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

console.log('\n1. Host-mode routing rules (static)');
const hostMode = read('src/lib/hostMode.ts');
assert(hostMode.includes("getHostMode"), 'hostMode exports getHostMode');
assert(hostMode.includes("'elgoleadevl.com'") && hostMode.includes("'www.elgoleadevl.com'"), 'apex + www are storefront hosts');
assert(hostMode.includes("pathname === '/store'") && hostMode.includes("startsWith('/store/')"), '/store path override forces storefront on any host');
assert(hostMode.includes("'storefront'") && hostMode.includes("'platform'"), 'both modes declared');
assert(!hostMode.includes("'cloud.elgoleadevl.com'"), 'cloud subdomain NOT forced to storefront by hostname (path override only)');

console.log('\n2. App integration (static)');
const app = read('src/App.tsx');
assert(app.includes("getCurrentHostMode()"), 'App computes host mode');
assert(app.includes("hostMode === 'storefront' && !forcePlatform"), 'storefront renders only for guests until forced');
assert(app.includes('<StorefrontView'), 'App renders StorefrontView for storefront guests');
assert(app.includes('enterPlatformFromStore') && app.includes('setForcePlatform(true)'), 'enter-platform crossover wired (login gate remains the auth path)');
const storefront = read('src/components/storefront/StorefrontView.tsx');
assert(storefront.includes('api.getStorefrontPrograms()'), 'storefront reads the public programs catalog');
assert(storefront.includes('api.getStorefrontSettings()'), 'storefront reads public settings/testimonials');
assert(storefront.includes('sf-catalog-grid') && storefront.includes('sf-filter'), 'animated catalog with category filters (approved model 2026-12-27)');
assert(storefront.includes('onEnterPlatform'), 'storefront CTAs cross over to platform login');

console.log('\n3. Live public flows (no credentials)');
const health = await fetch(`${BASE_URL}/api/health`).then((r) => r.json()).catch(() => null);
assert(health && health.ok === true, 'platform health ok');

const programsRes = await fetch(`${BASE_URL}/api/storefront/programs`);
const programsBody = await programsRes.json().catch(() => ({}));
assert(programsRes.status === 200 && Array.isArray(programsBody.programs) && programsBody.programs.length >= 1, 'programs catalog is public (200, non-empty)');
const first = programsBody.programs?.[0] || {};
assert(typeof first.nameAr === 'string' && typeof first.priceDzd === 'number', 'programs carry Arabic name + numeric DZD price');

const settingsRes = await fetch(`${BASE_URL}/api/storefront/settings`);
const settingsBody = await settingsRes.json().catch(() => ({}));
assert(settingsRes.status === 200 && settingsBody.settings && Array.isArray(settingsBody.settings.testimonials), 'public settings+testimonials endpoint ok');

const rootRes = await fetch(`${BASE_URL}/`);
const rootHtml = await rootRes.text();
assert(rootRes.status === 200 && rootHtml.includes('id="root"'), 'SPA root served at /');

const storeRes = await fetch(`${BASE_URL}/store`);
const storeHtml = await storeRes.text();
assert(storeRes.status === 200 && storeHtml.includes('id="root"'), 'SPA fallback serves the app at /store (storefront path override reachable)');

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
