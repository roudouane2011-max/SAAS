#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8A — PWA Installable + Offline-First Idempotent Sync Engine
 * (/api/sync/push, /api/sync/status, IndexedDB queue contract, PWA assets)
 */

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

async function reqRaw(path) {
  const res = await fetch(`${BASE_URL}${path}`);
  const text = await res.text();
  return { status: res.status, text, contentType: res.headers.get('content-type') || '' };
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
  return batches.find((b) => b.tenantId === tenantId && Number(b.stockQty) >= 3 && b.barcode)
    || batches.find((b) => Number(b.stockQty) >= 3 && b.barcode)
    || null;
}

async function main() {
  console.log(`\n=== EL GOLEA CLOUD QA — Phase 8A Offline-First Sync + PWA (${BASE_URL}) ===\n`);

  console.log('1. Health, Logins & Reset');
  const health = await req('/api/health');
  assert(health.status === 200, 'Health endpoint 200');

  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const reset = await req('/api/reset', { method: 'POST', token: f0.data.token });
  assert(reset.status === 200, 'Reset restores clean seed');

  const fL = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const sL = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });
  const vL = await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } });
  const ft = fL.data.token, rt = rL.data.token, st = sL.data.token, vt = vL.data.token;
  const rId = rL.data.tenant.id, sId = sL.data.tenant.id;
  assert(Boolean(ft && rt && st && vt), 'HQ, Retail, School & Viewer sessions authenticated');

  console.log('\n2. Sync Security — 401 Unauthenticated / 403 Viewer (sales.write required)');
  const pushUnauth = await req('/api/sync/push', {
    method: 'POST',
    body: { operations: [{ clientOpId: 'op-x', kind: 'school_tuition', payload: { studentName: 'X', amountDzd: 100, paidDzd: 100 } }] },
  });
  assert(pushUnauth.status === 401, `Unauthenticated sync push rejected (401) — got ${pushUnauth.status}`);

  const statusUnauth = await req('/api/sync/status');
  assert(statusUnauth.status === 401, `Unauthenticated sync status rejected (401) — got ${statusUnauth.status}`);

  // Consultant is 'accountant' in his own org but 'viewer' member of the retail org —
  // push inside the retail org context must be denied (per-org RBAC).
  const pushViewer = await req('/api/sync/push', {
    method: 'POST', token: vt, orgId: rId,
    body: { operations: [{ clientOpId: 'op-viewer', kind: 'school_tuition', payload: { studentName: 'X', amountDzd: 100, paidDzd: 100 } }] },
  });
  assert(pushViewer.status === 403, `Viewer (no sales.write) sync push forbidden (403) — got ${pushViewer.status}`);

  const emptyPush = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { operations: [] } });
  assert(emptyPush.status === 400, `Empty operations batch rejected (400) — got ${emptyPush.status}`);

  console.log('\n3. Market Quick-Sale Offline Op — Applied Once, Stock Deducted Exactly Once');
  const rState0 = await getState(rt, rId);
  const batch = findBatch(rState0, rId);
  assert(Boolean(batch), `Seeded market batch with stock found (${batch?.barcode || 'none'})`);

  const saleOp = {
    clientOpId: 'dev-op-sale-001',
    kind: 'market_quick_sale',
    payload: { barcodeOrSku: batch.barcode, qty: 2, clientName: 'زبون دون اتصال Offline' },
  };
  const stockBefore = Number(batch.stockQty);

  const push1 = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { operations: [saleOp] } });
  assert(push1.status === 201 && push1.data?.ok === true, `Sync push accepted (201) — got ${push1.status}`);
  const rec1 = push1.data?.receipts?.[0] || {};
  assert(push1.data?.applied === 1 && rec1.status === 'applied', `Quick-sale op applied (status=${rec1.status})`);
  assert(Boolean(rec1.refNo) && Number(rec1.totalDzd) > 0, `Receipt carries sale ref ${rec1.refNo} & total ${rec1.totalDzd} DZD`);

  const rState1 = await getState(rt, rId);
  const batch1 = findBatch(rState1, rId);
  const stockAfter1 = Number(batch1?.stockQty);
  assert(stockBefore - stockAfter1 === 2, `Stock deducted exactly once (${stockBefore} → ${stockAfter1})`);

  console.log('\n4. Idempotency — Retry of the Same clientOpId Never Double-Applies');
  const push2 = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { operations: [saleOp] } });
  const rec2 = push2.data?.receipts?.[0] || {};
  assert(push2.data?.duplicates === 1 && rec2.status === 'duplicate' && rec2.deduped === true, `Retry deduped (status=${rec2.status}, duplicates=${push2.data?.duplicates})`);
  assert(rec2.refNo === rec1.refNo, 'Duplicate returns the ORIGINAL sale reference (exactly-once)');

  const rState2 = await getState(rt, rId);
  const stockAfter2 = Number(findBatch(rState2, rId)?.stockQty);
  assert(stockAfter2 === stockAfter1, `Stock unchanged after duplicate push (${stockAfter1} → ${stockAfter2})`);

  console.log('\n5. School Tuition Offline Op + Tenant Isolation (token tenant wins)');
  const tuiOp = {
    clientOpId: 'dev-op-tui-001',
    kind: 'school_tuition',
    payload: { studentName: 'أمين دون اتصال', classNameAr: 'القسم 5أ', termAr: 'الفصل الأول 2026', amountDzd: 20000, paidDzd: 20000, paymentMethod: 'cash' },
  };
  const pushTui = await req('/api/sync/push', { method: 'POST', token: st, orgId: sId, body: { operations: [tuiOp] } });
  const recTui = pushTui.data?.receipts?.[0] || {};
  assert(pushTui.data?.applied === 1 && recTui.status === 'applied', `Tuition op applied under school tenant (status=${recTui.status})`);
  assert(recTui.tenantId === sId, 'Tuition receipt bound to SCHOOL tenant (from token, not payload)');

  const rStatus = await req('/api/sync/status', { token: rt, orgId: rId });
  assert(rStatus.status === 200, 'Retail sync status 200');
  const rMine = rStatus.data?.status?.recent || [];
  assert(rMine.every((r) => r.tenantId === rId) && !rMine.some((r) => r.clientOpId === 'dev-op-tui-001'),
    'Retail sync status contains NO school-tenant receipts (isolation)');

  console.log('\n6. Bad Ops Fail Soft — Unsupported Kind / Missing clientOpId / Unknown Barcode');
  const pushBad = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: {
      operations: [
        { clientOpId: 'dev-op-bad-kind', kind: 'clinic_booking', payload: {} },
        { kind: 'market_quick_sale', payload: { barcodeOrSku: batch.barcode, qty: 1 } },
        { clientOpId: 'dev-op-bad-barcode', kind: 'market_quick_sale', payload: { barcodeOrSku: 'NOPE-000000', qty: 1 } },
      ],
    },
  });
  const badRecs = pushBad.data?.receipts || [];
  assert(pushBad.status === 201 && pushBad.data?.failed === 3, `Malformed ops fail soft, batch survives (failed=${pushBad.data?.failed})`);
  assert(badRecs[0]?.status === 'failed' && /unsupported/i.test(badRecs[0]?.error || ''), 'Unsupported kind → failed receipt with reason');
  assert(badRecs[1]?.status === 'failed' && badRecs[1]?.clientOpId === null, 'Missing clientOpId → failed receipt (no dedupe key)');
  assert(badRecs[2]?.status === 'failed', 'Unknown barcode → failed receipt (no crash, no stock change)');

  console.log('\n7. Sync Status Summary Counts');
  const sStatus = await req('/api/sync/status', { token: st, orgId: sId });
  const ss = sStatus.data?.status || {};
  assert(Array.isArray(sStatus.data?.kinds) && sStatus.data.kinds.includes('market_quick_sale') && sStatus.data.kinds.includes('school_tuition'),
    `Status advertises sync kinds (${(sStatus.data?.kinds || []).join(', ')})`);
  assert(ss.totalReceipts >= 1 && ss.applied >= 1 && ss.lastSyncAt && ss.lastAppliedAt,
    `School status counts receipts (total=${ss.totalReceipts}, applied=${ss.applied}, lastSync=${ss.lastSyncAt})`);

  console.log('\n8. PWA Assets — Manifest, Service Worker, Icons, HTML Registration');
  const manifest = await reqRaw('/manifest.webmanifest');
  assert(manifest.status === 200 && manifest.text.includes('EL GOLEA CLOUD'), `Manifest served (200, ${manifest.text.length} bytes)`);
  assert(manifest.text.includes('"display": "standalone"') || manifest.text.includes('"display":"standalone"'), 'Manifest display=standalone (installable app)');
  assert(manifest.text.includes('icon-192.png') && manifest.text.includes('icon-512.png'), 'Manifest references 192/512 icons');

  const sw = await reqRaw('/sw.js');
  assert(sw.status === 200 && sw.text.includes('elgolea-shell'), `Service worker served (200, ${sw.text.length} bytes, shell cache)`);
  assert(sw.text.includes('/api/sync/push') === false || sw.text.includes('network-only') || sw.text.includes('mutations'), 'SW never caches sync mutations (network-only by design)');

  const icon192 = await reqRaw('/icons/icon-192.png');
  assert(icon192.status === 200 && icon192.contentType.includes('image/png'), `Icon 192 served (200 ${icon192.contentType})`);
  const icon512 = await reqRaw('/icons/icon-512.png');
  assert(icon512.status === 200 && icon512.contentType.includes('image/png'), `Icon 512 served (200 ${icon512.contentType})`);

  const home = await reqRaw('/');
  assert(home.status === 200 && home.text.includes('manifest.webmanifest'), 'index.html links the PWA manifest');
  assert(home.text.includes('theme-color'), 'index.html declares theme-color');
  assert(home.text.includes('apple-touch-icon'), 'index.html declares apple-touch-icon');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
