#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8R — Auto Parts & Machinery Store: structured fitment, supersession
 * chains, atomic sales with core-charge snapshots + warranty, graded core
 * returns (idempotent, clamped), vehicle registry, tenant isolation, RBAC.
 */
import { existsSync, readFileSync } from 'node:fs';
import {
  AutoPartsError,
  createAutoPart,
  createAutoPartSale,
  getCoreOutstanding,
  patchAutoPart,
  partMatchesVehicle,
  recordCoreReturn,
  resolveSupersession,
  searchAutoParts,
} from '../server/domain/autoPartsSuite.mjs';
import { readApi, readTypes } from './_src-aggregate.mjs';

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

async function req(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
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

function unitChecks() {
  console.log('\n1. Unit — Part Validation + Fitment Matrix');
  const store = { autoParts: [], autoVehicles: [], autoPartSales: [], autoCoreReturns: [] };
  const T = 'tnt-unit';
  let err = null;
  try {
    createAutoPart(store, T, { sku: 'X1', salePriceDzd: 100 });
  } catch (e) {
    err = e;
  }
  assert(err instanceof AutoPartsError && err.status === 400, 'Missing Arabic name → 400');

  const flt = createAutoPart(store, T, {
    sku: 'FLT-1', nameAr: 'فلتر زيت', purchasePriceDzd: 900, salePriceDzd: 1500, stockQty: 10, minStock: 2,
    fitments: [
      { vehicleType: 'car', make: 'Toyota', model: 'Corolla', yearFrom: 2014, yearTo: 2019, engine: '1.8' },
      { vehicleType: 'car', make: 'Hyundai', model: 'Elantra', yearFrom: 2016, yearTo: 2023, engine: '1.6' },
    ],
  });
  err = null;
  try {
    createAutoPart(store, T, { sku: 'FLT-1', nameAr: 'مكرر', salePriceDzd: 100 });
  } catch (e) {
    err = e;
  }
  assert(err instanceof AutoPartsError && err.status === 409, 'Duplicate SKU per tenant → 409');
  err = null;
  try {
    createAutoPart(store, T, { sku: 'BAD-1', nameAr: 'سيئ', salePriceDzd: 100, fitments: [{ make: 'Toyota', model: 'X', yearFrom: 2022, yearTo: 2020 }] });
  } catch (e) {
    err = e;
  }
  assert(err instanceof AutoPartsError && err.status === 400, 'Fitment yearFrom > yearTo → 400');

  assert(partMatchesVehicle(flt, { make: 'Toyota', model: 'Corolla', year: 2019, engine: '1.8' }) === true, 'Fitment: Corolla 2019 1.8 matches');
  assert(partMatchesVehicle(flt, { make: 'Toyota', model: 'Corolla', year: 2013, engine: '1.8' }) === false, 'Fitment: Corolla 2013 out of range rejected');
  assert(partMatchesVehicle(flt, { make: 'Toyota', model: 'Corolla', year: 2019, engine: '2.0' }) === false, 'Fitment: wrong engine rejected');
  assert(partMatchesVehicle(flt, { make: 'Hyundai', model: 'Elantra', year: 2020 }) === true, 'Fitment: Elantra 2020 (engine unspecified) matches');
  assert(partMatchesVehicle(flt, { vehicleType: 'truck', make: 'Toyota', model: 'Corolla', year: 2019 }) === false, 'Fitment: wrong vehicle type rejected');
  assert(partMatchesVehicle(flt, { make: 'toyota', model: 'corolla', year: 2016 }) === true, 'Fitment matching is case-insensitive');

  console.log('\n2. Unit — Supersession Chains');
  const a = createAutoPart(store, T, { sku: 'BRK-A', nameAr: 'فرامل أ', salePriceDzd: 100, stockQty: 2 });
  const b = createAutoPart(store, T, { sku: 'BRK-B', nameAr: 'فرامل ب', salePriceDzd: 120, stockQty: 5 });
  const c = createAutoPart(store, T, { sku: 'BRK-C', nameAr: 'فرامل ج', salePriceDzd: 150, stockQty: 7 });
  patchAutoPart(store, T, a.id, { supersededById: b.id });
  patchAutoPart(store, T, b.id, { supersededById: c.id });
  assert(resolveSupersession(store, T, a.id).sku === 'BRK-C', 'Chain A→B→C resolves to C');
  patchAutoPart(store, T, c.id, { supersededById: a.id });
  assert(resolveSupersession(store, T, a.id) !== null, 'Cycle in chain terminates safely (no infinite loop)');
  patchAutoPart(store, T, c.id, { supersededById: null });

  console.log('\n3. Unit — Atomic Sales, Profit, Core Snapshot, Warranty');
  const alt = createAutoPart(store, T, {
    sku: 'ALT-1', nameAr: 'دينامو مجدّد', condition: 'refurbished',
    purchasePriceDzd: 11000, salePriceDzd: 19000, stockQty: 3, warrantyMonths: 6, coreChargeDzd: 8000,
  });
  const stockBefore = { a: store.autoParts.find((p) => p.id === a.id).stockQty, alt: alt.stockQty };
  err = null;
  try {
    createAutoPartSale(store, T, { lines: [{ partId: a.id, qty: 1 }, { partId: alt.id, qty: 99 }] });
  } catch (e) {
    err = e;
  }
  assert(err instanceof AutoPartsError && /المخزون غير كافٍ/.test(err.message), 'Insufficient stock on line 2 → 400');
  assert(store.autoParts.find((p) => p.id === a.id).stockQty === stockBefore.a && alt.stockQty === stockBefore.alt,
    'Atomicity: NO stock moved when any line fails');

  const sale = createAutoPartSale(store, T, {
    lines: [{ partId: a.id, qty: 1 }, { partId: alt.id, qty: 2 }],
    clientName: 'زبون اختبار',
  });
  const lineA = sale.lines.find((l) => l.sku === 'BRK-C');
  const lineAlt = sale.lines.find((l) => l.partId === alt.id);
  assert(lineA && lineA.partId === c.id && lineA.unitPriceDzd === 150, 'Superseded part A sells as successor C at C price');
  assert(store.autoParts.find((p) => p.id === c.id).stockQty === 6, 'Successor C stock decremented (7→6)');
  assert(alt.stockQty === 1, 'Alternator stock decremented 3→1');
  assert(lineAlt.coreChargeDzd === 8000 && sale.coreTotalDzd === 16000, 'Core charge snapshotted per unit (8000×2 held)');
  assert(sale.subtotalDzd === 150 + 38000 && sale.totalDzd === sale.subtotalDzd + 16000, 'Totals: subtotal + core = invoice total');
  assert(sale.profitDzd === (150 - c.purchasePriceDzd) * 1 + (19000 - 11000) * 2, 'Profit = Σ margin ex-core');
  const wDays = lineAlt.warrantyUntil ? (new Date(lineAlt.warrantyUntil) - Date.now()) / 86400000 : 0;
  assert(wDays > 150 && wDays < 210, `Warranty until ≈ +6 months (${lineAlt.warrantyUntil}, ${Math.round(wDays)}d)`);

  console.log('\n4. Unit — Graded Core Returns (clamp + idempotency + restock)');
  assert(getCoreOutstanding(store, T, sale) === 16000, 'Outstanding core starts at full deposit 16000');
  const r1 = recordCoreReturn(store, T, { saleId: sale.id, partId: alt.id, qty: 1, grade: 'rebuildable', idempotencyKey: 'k-1' });
  assert(r1.record.creditDzd === 8000 && r1.outstandingDzd === 8000, 'Rebuildable return credits 100% (8000), 8000 remains');
  assert(alt.stockQty === 2, 'Rebuildable core restocked (+1)');
  const replay = recordCoreReturn(store, T, { saleId: sale.id, partId: alt.id, qty: 1, grade: 'rebuildable', idempotencyKey: 'k-1' });
  assert(replay.deduped === true && replay.record.id === r1.record.id, 'Same idempotency key → same record, no double credit');
  const r2 = recordCoreReturn(store, T, { saleId: sale.id, partId: alt.id, qty: 1, grade: 'damaged', idempotencyKey: 'k-2' });
  assert(r2.record.creditDzd === 4000 && r2.outstandingDzd === 4000 && alt.stockQty === 2, 'Damaged grade credits 50% (4000), no restock');
  err = null;
  try {
    recordCoreReturn(store, T, { saleId: sale.id, partId: alt.id, qty: 1, grade: 'scrap', idempotencyKey: 'k-3' });
  } catch (e) {
    err = e;
  }
  assert(err instanceof AutoPartsError && /لا يمكن إرجاع أكثر من المباع/.test(err.message), 'Returning more than sold → 400');
  const found = searchAutoParts(store, T, { q: 'BRK-A' });
  const brkA = found.find((p) => p.sku === 'BRK-A');
  assert(brkA && brkA.resolvedCurrentSku === 'BRK-C', 'Search annotates supersession resolution');
}

async function apiChecks() {
  console.log('\n5. API Guards + Seeded Overview');
  const unauth = await req('/api/auto-parts/overview');
  assert(unauth.status === 401, `Unauthenticated overview → 401 (got ${unauth.status})`);
  const unauthWrite = await req('/api/auto-parts/parts', { method: 'POST', body: { sku: 'HACK-1', nameAr: 'اختراق', salePriceDzd: 1 } });
  assert(unauthWrite.status === 401, `Unauthenticated part creation → 401 (got ${unauthWrite.status})`);
  const unauthSale = await req('/api/auto-parts/sales', { method: 'POST', body: { lines: [{ partId: 'x', qty: 1 }] } });
  assert(unauthSale.status === 401, `Unauthenticated sale → 401 (got ${unauthSale.status})`);

  await req('/api/reset', { method: 'POST' });
  const rt = (await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } })).data.token;
  const st = (await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } })).data.token;
  const ft = (await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } })).data.token;
  const acct = (await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } })).data.token;
  assert(Boolean(rt && st && ft && acct), 'Logins (retail/school/founder/accountant)');

  const ov = (await req('/api/auto-parts/overview', { token: rt })).data || {};
  assert(ov.stats?.partsCount === 10 && ov.stats?.vehiclesCount === 3, `Seeded catalog: 10 parts / 3 vehicles (got ${ov.stats?.partsCount}/${ov.stats?.vehiclesCount})`);
  assert(ov.stats?.coreOutstandingDzd === 8000, 'Seeded sale leaves 8000 DZD core outstanding');
  assert((ov.alerts || []).some((p) => p.sku === 'BRK-KIT-OLD'), 'Low-stock alert flags BRK-KIT-OLD (3 ≤ min 5)');
  assert((ov.vehicles || []).some((v) => v.vehicleType === 'motorcycle') && (ov.vehicles || []).some((v) => v.vehicleType === 'heavy_machinery'),
    'Registry covers motorcycle + heavy machinery');

  const schoolOv = (await req('/api/auto-parts/overview', { token: st })).data || {};
  assert(schoolOv.stats?.partsCount === 0 && schoolOv.stats?.vehiclesCount === 0, 'Tenant isolation: school catalog is empty');

  console.log('\n6. Fitment Search API + Supersession in Sale');
  const fitRes = await req('/api/auto-parts/search?make=Toyota&model=Corolla&year=2019', { token: rt });
  const skus = (fitRes.data?.parts || []).map((p) => p.sku);
  assert(skus.includes('BRK-KIT-OLD') && skus.includes('BRK-KIT-NEW') && skus.includes('FLT-OIL-01'), 'Fitment search returns matching parts');
  const oldRef = (fitRes.data?.parts || []).find((p) => p.sku === 'BRK-KIT-OLD');
  assert(oldRef?.supersededBy === 'BRK-KIT-NEW' && oldRef?.resolvedCurrentSku === 'BRK-KIT-NEW', 'Search annotates superseded part → successor');
  assert(!skus.includes('RAD-AL-22'), 'Out-of-fitment part (Kia Rio radiator) excluded');

  const motoFit = await req('/api/auto-parts/search?vehicleType=motorcycle&make=Yamaha&model=MT-07&year=2022', { token: rt });
  assert((motoFit.data?.parts || []).some((p) => p.sku === 'MOTO-CHAIN-520'), 'Motorcycle fitment finds the drive chain');

  const oldPart = ov.parts.find((p) => p.sku === 'BRK-KIT-OLD');
  const newPart = ov.parts.find((p) => p.sku === 'BRK-KIT-NEW');
  const saleRes = await req('/api/auto-parts/sales', {
    method: 'POST', token: rt,
    body: { lines: [{ partId: oldPart.id, qty: 1 }], vehicleId: 'veh-seed-1', paymentMethod: 'cash' },
  });
  const sale = saleRes.data?.sale || {};
  assert(saleRes.status === 201 && sale.lines?.[0]?.sku === 'BRK-KIT-NEW', 'Selling superseded SKU fulfills from successor');
  const ov2 = (await req('/api/auto-parts/overview', { token: rt })).data || {};
  assert(ov2.parts.find((p) => p.id === newPart.id).stockQty === newPart.stockQty - 1 && ov2.parts.find((p) => p.id === oldPart.id).stockQty === oldPart.stockQty,
    'Successor stock decremented, superseded stock untouched');

  const noStock = await req('/api/auto-parts/sales', {
    method: 'POST', token: rt,
    body: { lines: [{ partId: newPart.id, qty: 9999 }] },
  });
  assert(noStock.status === 400, `Overselling stock → 400 (got ${noStock.status})`);

  console.log('\n7. Core Return API (graded, idempotent)');
  const seedSale = (ov.sales || [])[0];
  const altLine = seedSale.lines.find((l) => l.sku === 'ALT-REM-90');
  const coreRes = await req('/api/auto-parts/core-returns', {
    method: 'POST', token: rt,
    body: { saleId: seedSale.id, partId: altLine.partId, qty: 1, grade: 'rebuildable', idempotencyKey: 'api-core-1' },
  });
  assert(coreRes.status === 201 && coreRes.data?.coreReturn?.creditDzd === 8000 && coreRes.data?.outstandingDzd === 0,
    `Seeded core settled in full (got ${JSON.stringify(coreRes.data?.coreReturn || {})})`);
  const replayRes = await req('/api/auto-parts/core-returns', {
    method: 'POST', token: rt,
    body: { saleId: seedSale.id, partId: altLine.partId, qty: 1, grade: 'rebuildable', idempotencyKey: 'api-core-1' },
  });
  assert(replayRes.status === 200 && replayRes.data?.deduped === true, 'Replayed core return deduped (200)');

  console.log('\n8. RBAC + Validation + Vehicle Registry');
  const acctCreate = await req('/api/auto-parts/parts', {
    method: 'POST', token: acct,
    body: { sku: 'NOPE-1', nameAr: 'ممنوع', salePriceDzd: 100 },
  });
  assert(acctCreate.status === 403, `Accountant without inventory.write → 403 on part creation (got ${acctCreate.status})`);
  const dupSku = await req('/api/auto-parts/parts', {
    method: 'POST', token: rt,
    body: { sku: 'FLT-OIL-01', nameAr: 'مكرر', salePriceDzd: 100 },
  });
  assert(dupSku.status === 409, `Duplicate SKU via API → 409 (got ${dupSku.status})`);
  const badVehicle = await req('/api/auto-parts/vehicles', {
    method: 'POST', token: rt,
    body: { vehicleType: 'motorcycle', make: 'Honda', model: 'CB500' },
  });
  assert(badVehicle.status === 400, `Vehicle without year → 400 (got ${badVehicle.status})`);
  const goodVehicle = await req('/api/auto-parts/vehicles', {
    method: 'POST', token: rt,
    body: { vehicleType: 'motorcycle', plate: 'MOTO-500-47', make: 'Honda', model: 'CB500', year: 2022, engine: '471cc', ownerName: 'أمين بوقرة', ownerPhone: '0550908070' },
  });
  assert(goodVehicle.status === 201 && goodVehicle.data?.vehicle?.vehicleType === 'motorcycle', 'Motorcycle registered via API');

  console.log('\n9. Audit Trail');
  const stateJson = JSON.stringify((await req('/api/state', { token: ft })).data || {});
  assert(stateJson.includes('auto_parts.sale_created'), 'Sales audited');
  assert(stateJson.includes('auto_parts.core_returned'), 'Core returns audited');
  assert(stateJson.includes('auto_parts.vehicle_created'), 'Vehicle registrations audited');

  console.log('\n10. Frontend Wiring (static)');
  const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
  assert(read('src/components/shell/Sidebar.tsx').includes("id: 'auto_parts'") && read('src/components/shell/Sidebar.tsx').includes('قطع الغيار والآليات'), 'Sidebar: Auto Parts tab (badge 8R)');
  assert(read('src/App.tsx').includes('AutoPartsView'), 'App renders AutoPartsView');
  const view = read('src/components/verticals/AutoPartsView.tsx');
  assert(view.includes('محرك التوافق') && view.includes('استرجاع القلب') && view.includes('بيع سريع'), 'View: fitment finder + quick sale + core returns');
  assert(view.includes('searchAutoParts') && view.includes('recordAutoCoreReturn'), 'View wired to suite APIs');
  assert(readTypes().includes('AutoPartsOverview') && readTypes().includes("'auto_parts'"), 'Types: NavTab + suite shapes');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed ? 1 : 0);
}

unitChecks();
await apiChecks();
