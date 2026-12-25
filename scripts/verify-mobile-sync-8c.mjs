#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8C — Flutter Mobile Configured by Purchased Modules
 * (GET /api/mobile/config per-tenant + sync source=flutter + Dart scaffold statics)
 */
import { readFileSync, existsSync } from 'node:fs';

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

async function getState(token, orgId) {
  const r = await req('/api/state', { token, orgId });
  return r.data?.state || r.data || {};
}

function findBatch(state, tenantId) {
  const batches = [
    ...(Array.isArray(state.marketBatches) ? state.marketBatches : []),
    ...(Array.isArray(state.pipeline?.marketBatches) ? state.pipeline.marketBatches : []),
  ];
  return (
    batches.find((b) => b.tenantId === tenantId && Number(b.stockQty) >= 3 && b.barcode) ||
    batches.find((b) => Number(b.stockQty) >= 3 && b.barcode) ||
    null
  );
}

const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');

async function main() {
  console.log(`\n=== EL GOLEA CLOUD QA — Phase 8C Flutter Mobile Config (${BASE_URL}) ===\n`);

  console.log('1. Flutter Scaffold (static verification — binary builds on a Flutter host)');
  const pubspec = read('mobile/pubspec.yaml');
  for (const dep of ['sqflite', 'http:', 'connectivity_plus', 'shared_preferences', 'uuid']) {
    assert(pubspec.includes(dep), `pubspec declares ${dep}`);
  }
  const appConfig = read('mobile/lib/core/app_config.dart');
  assert(appConfig.includes("source = 'flutter'"), 'Dart config stamps source=flutter');
  assert(appConfig.includes('/api/sync/push') && appConfig.includes('/api/mobile/config'), 'Dart config targets sync + mobile-config endpoints');

  const localStore = read('mobile/lib/core/local_store.dart');
  assert(localStore.includes('CREATE TABLE sync_ops'), 'SQLite queue schema (sync_ops) in Dart');
  assert(localStore.includes('elgolea-local.db'), 'Same local DB filename as desktop (elgolea-local.db)');
  assert(localStore.includes('clientOpId'), 'Idempotent clientOpId persisted locally');

  const moduleMap = read('mobile/lib/core/module_map.dart');
  assert(moduleMap.includes('app-pos-saas') && moduleMap.includes('market_quick_sale'), 'Fallback map: POS → market_quick_sale');
  assert(moduleMap.includes('app-school-saas') && moduleMap.includes('school_tuition'), 'Fallback map: School → school_tuition');

  const mainDart = read('mobile/lib/main.dart');
  assert(mainDart.includes('fetchMobileConfig'), 'Home is configured from /api/mobile/config');
  assert(mainDart.includes('onConnectivityChanged'), 'Auto-flush when connectivity returns');
  assert(read('mobile/README.md').includes('flutter create'), 'README documents flutter create bootstrap');

  console.log('\n2. Health, Logins & Reset');
  const health = await req('/api/health');
  assert(health.status === 200, 'Health endpoint 200');

  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const reset = await req('/api/reset', { method: 'POST', token: f0.data.token });
  assert(reset.status === 200, 'Reset restores clean seed');

  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const sL = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });
  const vL = await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } });
  const rt = rL.data.token, st = sL.data.token, vt = vL.data.token;
  const rId = rL.data.tenant.id, sId = sL.data.tenant.id;
  assert(Boolean(rt && st && vt), 'Retail, School & Viewer sessions authenticated');

  console.log('\n3. Mobile Config Security — 401 Unauthenticated');
  const unauth = await req('/api/mobile/config');
  assert(unauth.status === 401, `Unauthenticated mobile config rejected (401) — got ${unauth.status}`);

  console.log('\n4. Per-Tenant Purchased Modules (the app configures itself)');
  const rCfg = await req('/api/mobile/config', { token: rt, orgId: rId });
  assert(rCfg.status === 200 && rCfg.data?.device === 'flutter', 'Retail mobile config 200 (device=flutter)');
  assert(rCfg.data?.sync?.source === 'flutter' && rCfg.data?.sync?.batchSize === 50, 'Sync contract advertised (source=flutter, batch=50)');
  const rMods = rCfg.data?.modules || [];
  const rPos = rMods.find((m) => m.appId === 'app-pos-saas');
  assert(Boolean(rPos) && rPos.mobile?.screen === 'pos_quick_sale', 'Retail tenant unlocks POS module (pos_quick_sale)');
  assert((rPos?.mobile?.queueKinds || []).includes('market_quick_sale'), 'POS module may queue market_quick_sale offline');
  assert(!rMods.some((m) => (m.mobile?.queueKinds || []).includes('school_tuition')), 'Retail config exposes NO school tuition (not purchased)');

  const sCfg = await req('/api/mobile/config', { token: st, orgId: sId });
  const sMods = sCfg.data?.modules || [];
  const sSchool = sMods.find((m) => m.appId === 'app-school-saas');
  assert(Boolean(sSchool) && (sSchool.mobile?.queueKinds || []).includes('school_tuition'), 'School tenant unlocks tuition module (school_tuition)');
  assert(!sMods.some((m) => m.appId === 'app-pos-saas'), 'School config has NO POS module (per-module configuration)');
  assert(rMods.every((m) => m.mobile?.screen) && sMods.every((m) => m.mobile?.screen), 'Every module carries a mobile screen key');

  console.log('\n5. Flutter-Sourced Sync Push + Status bySource');
  const batch = findBatch(await getState(rt, rId), rId);
  assert(Boolean(batch), `Seeded market batch found (${batch?.barcode || 'none'})`);
  const push = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: { operations: [{ clientOpId: 'mob-op-001', kind: 'market_quick_sale', source: 'flutter', payload: { barcodeOrSku: batch.barcode, qty: 1, clientName: 'زبون جوال' } }] },
  });
  const rec = push.data?.receipts?.[0] || {};
  assert(push.data?.applied === 1 && rec.source === 'flutter', `Flutter op applied & tagged (source=${rec.source})`);

  const status = await req('/api/sync/status', { token: rt, orgId: rId });
  assert((status.data?.status?.bySource || {}).flutter === 1, `bySource.flutter = 1 (${JSON.stringify(status.data?.status?.bySource || {})})`);

  const viewerPush = await req('/api/sync/push', {
    method: 'POST', token: vt, orgId: rId,
    body: { operations: [{ clientOpId: 'mob-op-viewer', kind: 'market_quick_sale', source: 'flutter', payload: { barcodeOrSku: batch.barcode, qty: 1 } }] },
  });
  assert(viewerPush.status === 403, `Viewer flutter push still forbidden (403) — got ${viewerPush.status}`);

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
