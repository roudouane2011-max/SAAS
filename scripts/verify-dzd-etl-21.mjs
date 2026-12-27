// DZD wiring + spare-parts ETL + in-app ETL scheduler (2026-12-27):
// legacy commerce/school/clinic screens enter and display dinars natively,
// legacy USD records stay USD (never converted at an invented rate), the
// kernel document fills migration-0006 tables additively with dedupe, and
// the relational ETL is scheduled inside the app with a status endpoint.
import { readFileSync } from 'node:fs';
import { planEtl } from './pg-etl.mjs';
import { getEtlScheduleConfig } from '../server/services/etlScheduler.mjs';

const BASE = process.env.TEST_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:3097';
let fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) fail++; };
const suffix = `${Date.now().toString(36)}`;

async function req(path, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

/* ── 1) Spare-parts ETL plan (migration 0006), dedupe + determinism ── */
const doc = {
  tenants: [{ id: 'org-1', slug: 'org-1', orgNameAr: 'مؤسسة', subscriptionStatus: 'active' }],
  autoParts: [
    { id: 'p2', tenantId: 'org-1', sku: 'BRK-NEW', nameAr: 'فرامل جديدة', salePriceDzd: 10500, purchasePriceDzd: 6800, stockQty: 18 },
    { id: 'p1', tenantId: 'org-1', sku: 'BRK-OLD', nameAr: 'فرامل قديمة', salePriceDzd: 9500, purchasePriceDzd: 6000, stockQty: 3, supersededById: 'p2', coreChargeDzd: 500 },
    { id: 'p3', tenantId: 'org-1', sku: 'BRK-OLD', nameAr: 'مكرر', salePriceDzd: 1 },
    { id: 'p4', tenantId: 'org-ghost', sku: 'X', nameAr: 'شبح', salePriceDzd: 1 },
  ],
  autoVehicles: [{ id: 'v1', tenantId: 'org-1', make: 'Hyundai', model: 'Elantra', year: 2019, plate: '12345-16-16' }],
  autoPartSales: [
    { id: 's1', tenantId: 'org-1', invoiceNo: 'APT-1', vehicleId: 'v1', subtotalDzd: 9500, coreTotalDzd: 500, totalDzd: 10000, profitDzd: 3500, clientOpId: 'op-1', lines: [] },
    { id: 's2', tenantId: 'org-1', invoiceNo: 'APT-2', totalDzd: 10000, clientOpId: 'op-1' },
  ],
  autoCoreReturns: [
    { id: 'c1', tenantId: 'org-1', saleId: 's1', partId: 'p1', qty: 1, grade: 'rebuildable', creditDzd: 500, idempotencyKey: 'k-1' },
    { id: 'c2', tenantId: 'org-1', saleId: 's1', partId: 'p1', qty: 1, grade: 'rebuildable', creditDzd: 500, idempotencyKey: 'k-1' },
  ],
};
const plan1 = planEtl(doc);
const plan2 = planEtl(JSON.parse(JSON.stringify(doc)));
check('ETL auto parts typed rows (sku dedupe + ghost skipped)',
  plan1.summary.counts.auto_parts === 2 && plan1.summary.counts.auto_vehicles === 1);
check('ETL auto sale/core dedupe (client_op_id + idempotency_key)',
  plan1.summary.counts.auto_part_sales === 1 && plan1.summary.counts.auto_core_returns === 1);
check('ETL auto sums in DZD minor units',
  plan1.summary.sumsMinor.auto_part_sales_total === 1000000
  && plan1.summary.sumsMinor.auto_core_credit === 50000
  && plan1.summary.sumsMinor.auto_parts_stock_value === 3 * 600000 + 18 * 680000);
check('ETL supersession link resolved',
  plan1.autoParts.parts.find((r) => r.id === 'p1')?.superseded_by_id === 'p2');
check('ETL deterministic', plan1.summary.planHash === plan2.summary.planHash
  && JSON.stringify(plan1.autoParts) === JSON.stringify(plan2.autoParts));

/* ── 4) Scheduler configuration ── */
check('ETL scheduler default ON with postgres backend',
  getEtlScheduleConfig({ STORE_BACKEND: 'postgres', DATABASE_URL: 'x' }).intervalMinutes === 60);
check('ETL scheduler off without postgres backend',
  getEtlScheduleConfig({}).enabled === false);
check('ETL scheduler explicit 0 disables',
  getEtlScheduleConfig({ STORE_BACKEND: 'postgres', ETL_SCHEDULE_MINUTES: '0' }).enabled === false);
check('ETL scheduler custom interval + migrator URL preferred',
  getEtlScheduleConfig({ ETL_SCHEDULE_MINUTES: '15', ETL_DATABASE_URL: 'm', DATABASE_URL: 'd' }).databaseUrl === 'm');
const forged = await req('/api/core/etl-status', { headers: { Authorization: 'Bearer <redacted>' } });
check('etl-status forged token 401', forged.status === 401);
const etlStatus = await req('/api/core/etl-status');
check('etl-status requires authenticated session (no demo leak)',
  etlStatus.status === 401);

/* ── 2) Commerce DZD: product -> sale -> installment -> repair ── */
const prod = await req('/api/retail/products', {
  method: 'POST',
  body: { nameAr: `صنف دينار ${suffix}`, sku: `DZD-${suffix}`, sellPriceDzd: 2500, costPriceDzd: 1500, stock: 10 },
});
check('DZD product created, legacy USD stays 0 (no conversion)',
  prod.status === 201 && prod.json.product.sellPriceDzd === 2500 && prod.json.product.sellPriceUsd === 0);
const productId = prod.json.product.id;

const sale = await req('/api/retail/sale', {
  method: 'POST',
  body: { items: [{ productId, qty: 2 }], customerName: 'زبون دينار', paymentMethod: 'cash', tvaPct: 0 },
});
check('DZD sale totals in dinars only',
  sale.status === 201 && sale.json.sale.totalDzd === 5000 && sale.json.sale.profitDzd === 2000
  && sale.json.sale.totalUsd === 0);
check('analytics DZD revenue counts dinar sales',
  Number(sale.json.commerceAnalytics?.totalRevenueDzd || 0) >= 5000);

const inst = await req('/api/bizflow/installments', {
  method: 'POST',
  body: { clientName: `عميل تقسيط ${suffix}`, productNameAr: 'هاتف', totalAmountDzd: 45000, downPaymentDzd: 10000, installmentsCount: 5 },
});
check('DZD installment plan (remaining/installment in DZD, USD 0)',
  inst.status === 201 && inst.json.installment.currency === 'DZD'
  && inst.json.installment.remainingDzd === 35000
  && inst.json.installment.installmentAmountDzd === 7000
  && inst.json.installment.totalAmountUsd === 0);
const pay = await req(`/api/bizflow/installments/${inst.json.installment.id}/pay`, {
  method: 'POST', body: { amountDzd: 7000, method: 'cash' },
});
check('DZD installment payment applied once',
  pay.status === 200 && pay.json.installment.paidAmountDzd === 17000
  && pay.json.installment.remainingDzd === 28000);

const legacyInst = await req('/api/bizflow/installments', {
  method: 'POST',
  body: { clientName: `عميل قديم ${suffix}`, productNameAr: 'سلعة قديمة', totalAmountUsd: 300, downPaymentUsd: 100, installmentsCount: 2 },
});
check('legacy USD installment unchanged (not converted)',
  legacyInst.status === 201 && legacyInst.json.installment.totalAmountUsd === 300
  && legacyInst.json.installment.remainingUsd === 200
  && !legacyInst.json.installment.totalAmountDzd);

const repair = await req('/api/bizflow/repairs', {
  method: 'POST',
  body: { clientName: `زبون صيانة ${suffix}`, deviceModel: 'Galaxy A54', faultDescription: 'شاشة', repairCostDzd: 4500, partsCostDzd: 2000, advanceDepositDzd: 1000 },
});
check('DZD repair ticket', repair.status === 201 && repair.json.repair.repairCostDzd === 4500
  && repair.json.repair.repairCostUsd === 0);
let delivered = null;
for (const status of ['diagnosing', 'repairing', 'ready', 'delivered']) {
  delivered = await req(`/api/bizflow/repairs/${repair.json.repair.id}`, { method: 'PATCH', body: { status } });
}
check('DZD repair delivery invoices net due in dinars',
  delivered.status === 200 && delivered.json.sale?.totalDzd === 3500
  && delivered.json.sale?.totalUsd === 0);

const inv = await req('/api/bizflow/inventory-summary');
check('inventory summary carries DZD valuation',
  inv.status === 200 && Number(inv.json.inventoryRetailValueDzd || 0) >= 8 * 2500);
const mov = await req('/api/bizflow/inventory-movements', {
  method: 'POST', body: { productId, type: 'in', qty: 2, unitCostDzd: 1600 },
});
check('inventory movement unit cost in DZD',
  mov.status === 201 && mov.json.movement.unitCostDzd === 1600);

/* ── 3) Old schools + clinics DZD ── */
const student = await req('/api/schools/students', {
  method: 'POST',
  body: { name: `تلميذ دينار ${suffix}`, guardianName: 'ولي', guardianPhone: '0550000000', feeTotalDzd: 15000, feePaidDzd: 5000 },
});
check('DZD school student fees', student.status === 201
  && student.json.student.feeTotalDzd === 15000 && student.json.student.feePaidDzd === 5000
  && student.json.student.feeTotalUsd === 0
  && Number(student.json.metrics?.schoolCollectedDzd || 0) >= 5000);
const studentPay = await req(`/api/schools/students/${student.json.student.id}`, {
  method: 'PATCH', body: { payAmountDzd: 10000 },
});
check('DZD school fee payment completes',
  studentPay.status === 200 && studentPay.json.student.feePaidDzd === 15000);

const apt = await req('/api/clinics/appointments', {
  method: 'POST',
  body: { patientName: `مريض دينار ${suffix}`, feeDzd: 2000 },
});
check('DZD clinic appointment fee', apt.status === 201
  && apt.json.appointment.feeDzd === 2000 && apt.json.appointment.feeUsd === 0
  && Number(apt.json.metrics?.clinicRevenueDzd || 0) >= 2000);

/* ── UI wiring present, invented conversions gone from named screens ── */
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const namedViews = [
  'src/components/commerce/RetailPosSuiteView.tsx',
  'src/components/commerce/CommerceInstallmentsRepairView.tsx',
  'src/components/commerce/CommerceInventoryManagerView.tsx',
  'src/components/commerce/retail/PosTab.tsx',
  'src/components/commerce/retail/CatalogTab.tsx',
  'src/components/verticals/SchoolsSuiteView.tsx',
  'src/components/verticals/ClinicsSuiteView.tsx',
].map(read).join('\n');
check('named screens display DZD-first (no formatMoney conversion)',
  namedViews.includes('formatDzdFirst') && !namedViews.includes('formatMoney'));
check('no invented 135/138 conversion in named screens or hub/bookstore',
  !/\*\s*135|\/\s*135/.test(namedViews + read('src/components/commerce/CommerceProHubView.tsx')
    + read('src/components/commerce/BookstoreSupermarketProView.tsx')));
check('scheduler wired into server boot + runbook documented',
  read('server/index.mjs').includes('startEtlScheduler')
  && read('docs/runbooks/ETL-SCHEDULER-RUNBOOK.md').includes('ETL_SCHEDULE_MINUTES'));

process.exit(fail ? 1 : 0);
