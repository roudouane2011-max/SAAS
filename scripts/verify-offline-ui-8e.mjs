#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8E — Web UI Offline Queueing Wired (quick-sale + tuition fallback)
 * (offline-first handlers: direct API → network failure → license-guarded local queue)
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';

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

async function main() {
  console.log(`\n=== EL GOLEA CLOUD QA — Phase 8E Web UI Offline Wiring (${BASE_URL}) ===\n`);

  console.log('1. Queue Helpers (offlineQueue.ts)');
  const queue = read('src/lib/offlineQueue.ts');
  assert(queue.includes('export function isBrowserOffline'), 'isBrowserOffline helper exported');
  assert(queue.includes('export function isNetworkFailure'), 'isNetworkFailure helper exported (TypeError = transport)');
  assert(queue.includes('export async function queueForLaterSync'), 'queueForLaterSync helper exported');
  assert(queue.includes('await enqueueOfflineOperation(kind, payload)'), 'queueForLaterSync goes through the license-guarded enqueue');

  console.log('\n2. Quick-Sale Handler Wired (BookstoreSupermarketProView)');
  const bookstore = read('src/components/commerce/BookstoreSupermarketProView.tsx');
  assert(bookstore.includes("from '../../lib/offlineQueue'"), 'Bookstore view imports the offline queue');
  assert(bookstore.includes("queueForLaterSync('market_quick_sale'"), 'Quick-sale falls back to local queue (market_quick_sale)');
  assert(bookstore.includes('isBrowserOffline()'), 'Quick-sale checks browser offline state first');
  assert(bookstore.includes('string | (() => string)'), 'runAction supports dynamic success message');

  console.log('\n3. Tuition Handler Wired (SchoolSaaSProView)');
  const school = read('src/components/verticals/SchoolSaaSProView.tsx');
  assert(school.includes("from '../../lib/offlineQueue'"), 'School view imports the offline queue');
  assert(school.includes("queueForLaterSync('school_tuition'"), 'Tuition falls back to local queue (school_tuition)');
  assert(school.includes('isNetworkFailure(err)'), 'Tuition distinguishes transport failure from server rejection');

  console.log('\n4. Built Bundle Contains the Offline Path');
  const assetsDir = 'dist/assets';
  let bundle = '';
  if (existsSync(assetsDir)) {
    for (const f of readdirSync(assetsDir).filter((x) => x.endsWith('.js'))) {
      bundle += readFileSync(`${assetsDir}/${f}`, 'utf8');
    }
  }
  assert(bundle.includes('OFFLINE_LICENSE_EXPIRED'), 'Bundle carries the license-expiry guard');
  assert(bundle.includes('market_quick_sale'), 'Bundle carries the quick-sale queue kind');

  console.log('\n5. Live Server Sanity — Queued Op Shapes Still Apply Exactly Once');
  const health = await req('/api/health');
  assert(health.status === 200, 'Health endpoint 200');
  const home = await fetch(`${BASE_URL}/`);
  assert(home.status === 200, 'SPA homepage served (200)');

  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const reset = await req('/api/reset', { method: 'POST', token: f0.data.token });
  assert(reset.status === 200, 'Reset restores clean seed');

  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rL.data.token, rId = rL.data.tenant.id;
  const push = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: { operations: [{ clientOpId: 'ui-op-001', kind: 'school_tuition', source: 'web-pwa', payload: { studentName: 'تلميذ واجهة ويب', amountDzd: 5000, paidDzd: 5000, paymentMethod: 'cash' } }] },
  });
  const rec = push.data?.receipts?.[0] || {};
  assert(push.data?.applied === 1 && rec.source === 'web-pwa', `UI-queued op shape applies (source=${rec.source})`);

  const retry = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: { operations: [{ clientOpId: 'ui-op-001', kind: 'school_tuition', source: 'web-pwa', payload: { studentName: 'تلميذ واجهة ويب', amountDzd: 5000, paidDzd: 5000, paymentMethod: 'cash' } }] },
  });
  assert(retry.data?.duplicates === 1, 'Retry after reconnect dedupes (exactly-once)');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
