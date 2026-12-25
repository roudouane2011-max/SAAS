#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8B — Tauri Desktop Shell + SQLite Device Store + Sync Source Tagging
 * (PostgreSQL cloud remains source of truth; device label is sanitized metadata)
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
  console.log(`\n=== EL GOLEA CLOUD QA — Phase 8B Tauri + SQLite Device Sync (${BASE_URL}) ===\n`);

  console.log('1. Tauri Desktop Scaffold (static verification — binary builds on a Rust host)');
  const cargo = read('src-tauri/Cargo.toml');
  assert(cargo.includes('tauri-plugin-sql') && cargo.includes('"sqlite"'), 'Cargo.toml enables tauri-plugin-sql with sqlite feature');
  assert(cargo.includes('tauri = { version = "2"'), 'Cargo.toml pins Tauri v2');

  let conf = {};
  try {
    conf = JSON.parse(read('src-tauri/tauri.conf.json'));
  } catch {
    conf = {};
  }
  assert(conf.identifier === 'dz.elgoleacloud.desktop', 'tauri.conf identifier dz.elgoleacloud.desktop');
  assert(conf.build?.frontendDist === '../dist', 'Desktop embeds the SAME web build (frontendDist ../dist)');
  assert((conf.plugins?.sql?.preload || []).includes('sqlite:elgolea-local.db'), 'SQLite local DB preloaded (elgolea-local.db)');

  let caps = {};
  try {
    caps = JSON.parse(read('src-tauri/capabilities/default.json'));
  } catch {
    caps = {};
  }
  assert((caps.permissions || []).includes('sql:default'), 'Capability grants sql:default (local SQLite only)');
  assert(read('src-tauri/src/lib.rs').includes('tauri_plugin_sql'), 'lib.rs registers the SQL plugin');
  assert(existsSync('src-tauri/icons/icon.png') && existsSync('src-tauri/icons/icon-192.png'), 'Desktop icons present (512 + 192)');

  console.log('\n2. Frontend Device Store Adapter (SQLite inside Tauri, IndexedDB fallback)');
  const store = read('src/lib/deviceOpsStore.ts');
  assert(store.includes('sqlite:elgolea-local.db'), 'SQLite adapter loads sqlite:elgolea-local.db');
  assert(store.includes('CREATE TABLE IF NOT EXISTS sync_ops'), 'SQLite schema creates sync_ops table');
  assert(store.includes('__TAURI_INTERNALS__'), 'Desktop detection via __TAURI_INTERNALS__');
  assert(store.includes("from '@tauri-apps/plugin-sql'") || store.includes("import('@tauri-apps/plugin-sql')"), 'Uses official @tauri-apps/plugin-sql');
  assert(read('src/lib/offlineQueue.ts').includes('deviceSource()'), 'Queue stamps origin source on every op');

  console.log('\n3. Health, Logins & Reset');
  const health = await req('/api/health');
  assert(health.status === 200, 'Health endpoint 200');

  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const reset = await req('/api/reset', { method: 'POST', token: f0.data.token });
  assert(reset.status === 200, 'Reset restores clean seed');

  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const vL = await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } });
  const rt = rL.data.token, vt = vL.data.token;
  const rId = rL.data.tenant.id;
  assert(Boolean(rt && vt), 'Retail & Viewer sessions authenticated');

  const batch = findBatch(await getState(rt, rId), rId);
  assert(Boolean(batch), `Seeded market batch found (${batch?.barcode || 'none'})`);

  console.log('\n4. Sync Source Tagging — tauri-sqlite / api default / sanitization');
  const desktopOp = {
    clientOpId: 'desk-op-001',
    kind: 'market_quick_sale',
    source: 'tauri-sqlite',
    payload: { barcodeOrSku: batch.barcode, qty: 1, clientName: 'زبون سطح مكتب' },
  };
  const p1 = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { operations: [desktopOp] } });
  const rec1 = p1.data?.receipts?.[0] || {};
  assert(p1.data?.applied === 1 && rec1.source === 'tauri-sqlite', `Desktop op applied & tagged tauri-sqlite (source=${rec1.source})`);

  const p2 = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: { operations: [{ clientOpId: 'desk-op-002', kind: 'market_quick_sale', payload: { barcodeOrSku: batch.barcode, qty: 1 } }] },
  });
  const rec2 = p2.data?.receipts?.[0] || {};
  assert(p2.data?.applied === 1 && rec2.source === 'api', `Untagged op sanitized to api (source=${rec2.source})`);

  const p3 = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: { operations: [{ clientOpId: 'desk-op-003', kind: 'market_quick_sale', source: 'evil; DROP TABLE sync_ops; --', payload: { barcodeOrSku: batch.barcode, qty: 1 } }] },
  });
  const rec3 = p3.data?.receipts?.[0] || {};
  assert(p3.data?.applied === 1 && rec3.source === 'api', `Hostile source value sanitized to api (source=${rec3.source})`);

  console.log('\n5. Idempotency Preserves Origin — Duplicate Retries Keep tauri-sqlite');
  const p4 = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { operations: [desktopOp] } });
  const rec4 = p4.data?.receipts?.[0] || {};
  assert(p4.data?.duplicates === 1 && rec4.status === 'duplicate' && rec4.source === 'tauri-sqlite' && rec4.refNo === rec1.refNo,
    `Retry deduped with original ref & source (${rec4.refNo}, ${rec4.source})`);

  console.log('\n6. Sync Status bySource + RBAC Still Enforced for Desktop-class Pushes');
  const st = await req('/api/sync/status', { token: rt, orgId: rId });
  const bySource = st.data?.status?.bySource || {};
  assert(st.status === 200 && bySource['tauri-sqlite'] === 1 && bySource.api === 2,
    `bySource counts correct (${JSON.stringify(bySource)})`);

  const viewer = await req('/api/sync/push', {
    method: 'POST', token: vt, orgId: rId,
    body: { operations: [{ clientOpId: 'desk-op-viewer', kind: 'market_quick_sale', source: 'tauri-sqlite', payload: { barcodeOrSku: batch.barcode, qty: 1 } }] },
  });
  assert(viewer.status === 403, `Viewer-in-retail desktop push forbidden (403) — got ${viewer.status}`);

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
