#!/usr/bin/env node
/**
 * Phase 23 — local-client sync: per-device cursor pull + server-decided
 * conflict review queue (money/stock clashes parked, never overwritten).
 */
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';
let passed = 0; let failed = 0;
function assert(cond, label) {
  if (cond) { passed++; console.log(`  PASS [${passed}] ${label}`); }
  else { failed++; console.error(`  FAIL [${failed}] ${label}`); }
}
async function req(path, { method = 'GET', body, token, orgId } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (orgId) headers['x-organization-id'] = orgId;
  const res = await fetch(`${BASE_URL}${path}`, {
    method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}
const stamp = Date.now();
async function main() {
  console.log(`\n=== Phase 23 sync cursor + conflicts (${BASE_URL}) ===\n`);
  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rL.data?.token; const rId = rL.data?.tenant?.id;
  assert(Boolean(rt && rId), 'Retail session authenticated');

  const pullUnauth = await req('/api/sync/pull?deviceId=dev-x-1');
  assert(pullUnauth.status === 401, `Unauthenticated pull rejected (401) — got ${pullUnauth.status}`);
  const confUnauth = await req('/api/sync/conflicts');
  assert(confUnauth.status === 401, `Unauthenticated conflicts rejected (401) — got ${confUnauth.status}`);

  const state = (await req('/api/state', { token: rt, orgId: rId })).data;
  const batches = state?.state?.marketBatches || state?.marketBatches || [];
  const batch = batches.find((b) => b.tenantId === rId && Number(b.stockQty) >= 2 && b.barcode)
    || batches.find((b) => Number(b.stockQty) >= 2 && b.barcode);
  assert(Boolean(batch), `Seeded batch found (${batch?.barcode || 'none'}, stock ${batch?.stockQty})`);

  // Device A pushes a sale; receipt carries seq + deviceId.
  const devA = `dev-a-${stamp}`; const devB = `dev-b-${stamp}`;
  const saleOp = { clientOpId: `op23-sale-${stamp}`, kind: 'market_quick_sale', payload: { barcodeOrSku: batch.barcode, qty: 1, clientName: 'جهاز أ' } };
  const pushA = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { deviceId: devA, operations: [saleOp] } });
  const recA = pushA.data?.receipts?.[0] || {};
  assert(pushA.status === 201 && recA.status === 'applied', 'Device A sale applied');
  assert(Number(recA.seq) > 0 && recA.deviceId === devA, `Receipt carries seq=${recA.seq} deviceId=${recA.deviceId}`);
  assert(Number(pushA.data?.serverCursor) >= Number(recA.seq), 'Push returns serverCursor');

  // Duplicate push never double-applies (exactly-once preserved).
  const pushDup = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { deviceId: devA, operations: [saleOp] } });
  assert(pushDup.data?.duplicates === 1, 'Duplicate push deduped');

  // Device B pulls from 0: sees A's change as not-own; cursor advances.
  const pullB1 = await req(`/api/sync/pull?deviceId=${devB}&since=0`, { token: rt, orgId: rId });
  const seen = (pullB1.data?.changes || []).find((c) => c.clientOpId === saleOp.clientOpId);
  assert(pullB1.status === 200 && Boolean(seen) && seen.own === false, 'Device B pull sees device A change (own=false)');
  assert(Number(pullB1.data?.nextCursor) >= Number(recA.seq), `Cursor advanced to ${pullB1.data?.nextCursor}`);
  const pullB2 = await req(`/api/sync/pull?deviceId=${devB}`, { token: rt, orgId: rId });
  assert(!(pullB2.data?.changes || []).some((c) => c.clientOpId === saleOp.clientOpId),
    'Second pull uses stored device cursor — change not re-delivered');

  // Stock conflict: oversell is parked for review, not dropped/overwritten.
  const overOp = { clientOpId: `op23-over-${stamp}`, kind: 'market_quick_sale', payload: { barcodeOrSku: batch.barcode, qty: 999999, clientName: 'تجاوز مخزون' } };
  const pushOver = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { deviceId: devB, operations: [overOp] } });
  const recOver = pushOver.data?.receipts?.[0] || {};
  assert(recOver.status === 'conflict' && recOver.conflictType === 'stock_conflict' && Boolean(recOver.conflictId),
    `Oversell parked as stock_conflict (${recOver.status})`);
  assert(pushOver.data?.conflicts === 1 && pushOver.data?.failed === 0, 'Conflict counted separately from failures');

  // Money conflict: unbalanced journal parked.
  const journalOp = {
    clientOpId: `op23-journal-${stamp}`, kind: 'module.journal.create',
    payload: { memoAr: 'قيد متعارض', lines: [
      { account: 'الصندوق', debitDzd: 1000 },
      { account: 'إيراد المبيعات', creditDzd: 500 },
    ] },
  };
  const pushJ = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { deviceId: devA, operations: [journalOp] } });
  const recJ = pushJ.data?.receipts?.[0] || {};
  assert(recJ.status === 'conflict' && recJ.conflictType === 'money_conflict', `Unbalanced journal parked as money_conflict (${recJ.status})`);

  const list = await req('/api/sync/conflicts', { token: rt, orgId: rId });
  const mine = (list.data?.conflicts || []).filter((c) => [overOp.clientOpId, journalOp.clientOpId].includes(c.clientOpId));
  assert(mine.length === 2 && mine.every((c) => c.status === 'pending'), 'Review queue lists both pending conflicts');

  // Retry of still-unbalanced journal stays pending with recorded error.
  const retryJ = await req(`/api/sync/conflicts/${recJ.conflictId}/resolve`, { method: 'POST', token: rt, orgId: rId, body: { action: 'retry' } });
  assert(retryJ.status === 200 && retryJ.data?.conflict?.status === 'pending' && Boolean(retryJ.data?.conflict?.lastRetryError),
    'Retry that still conflicts stays pending with error recorded');

  // Discard both; second resolve is 409.
  const discardOver = await req(`/api/sync/conflicts/${recOver.conflictId}/resolve`, { method: 'POST', token: rt, orgId: rId, body: { action: 'discard' } });
  assert(discardOver.data?.conflict?.status === 'discarded', 'Stock conflict discarded by human decision');
  const discardJ = await req(`/api/sync/conflicts/${recJ.conflictId}/resolve`, { method: 'POST', token: rt, orgId: rId, body: { action: 'discard' } });
  assert(discardJ.data?.conflict?.status === 'discarded', 'Money conflict discarded by human decision');
  const again = await req(`/api/sync/conflicts/${recJ.conflictId}/resolve`, { method: 'POST', token: rt, orgId: rId, body: { action: 'discard' } });
  assert(again.status === 409, `Re-resolving a closed conflict rejected (409) — got ${again.status}`);

  const status = await req('/api/sync/status', { token: rt, orgId: rId });
  const devices = status.data?.status?.devices || [];
  assert(devices.some((d) => d.deviceId === devA) && devices.some((d) => d.deviceId === devB),
    'Status lists both registered devices with cursors');
  assert(Number(status.data?.status?.serverCursor) > 0, 'Status exposes serverCursor');

  console.log(`\nPhase 23: ${passed} passed, ${failed} failed`);
  if (failed) process.exit(1);
}
main().catch((e) => { console.error(e); process.exit(1); });
