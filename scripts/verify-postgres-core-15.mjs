#!/usr/bin/env node
/**
 * Postgres-core realistic phase acceptance (2026-12-27).
 * Always: static gates + deterministic ETL transform/reconciliation math.
 * With PG_TEST_URL set (CI postgres service / isolated temp container):
 * real migrations, ETL load x2 (idempotent), reconcile, PG->JSON recovery,
 * and RLS proof as elgolea_app: no GUC => 0 rows, tenant A/B isolation,
 * cross-tenant insert refused, programs read-only catalog.
 * JSON stays source of truth; no DATA_BACKEND cutover in this phase.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planEtl, applyEtl, reconcile, exportJson, runMigrations, contentHash } from './pg-etl.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let failures = 0;
const assert = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); if (!cond) failures += 1; };

/* ---- static gates ---- */
const mig = ['0001_roles_rls_hardening.sql', '0002_core_tables.sql', '0003_vertical_tables.sql', '0004_unified_kernel.sql', '0005_kernel_store_cutover.sql', '0006_spare_parts_engine.sql', '0007_accounting_engine.sql', '0008_sync_devices_conflicts.sql']
  .map((f) => read(`database/migrations/${f}`)).join('\n');
assert(mig.includes('CREATE ROLE elgolea_app NOLOGIN NOBYPASSRLS'), 'elgolea_app role NOBYPASSRLS');
assert(mig.includes('FORCE ROW LEVEL SECURITY'), 'FORCE RLS present');
for (const t of ['schema_migrations', 'programs', 'licenses', 'activations', 'entitlement_grants',
  'invoices', 'checkout_intents', 'legacy_collections', 'migration_issues',
  'gaming_stations', 'gaming_sessions', 'gaming_members', 'gaming_packages',
  'clinic_patients', 'clinic_appointments', 'clinic_services',
  'shop_products', 'shop_orders', 'shop_order_items', 'shop_customers']) {
  assert(mig.includes(`CREATE TABLE IF NOT EXISTS ${t}`), `migration creates ${t}`);
}
const uiAndServer = ['server/core/db.mjs', 'src/components/shell/ExecutiveDashboard.tsx',
  'src/components/platform/VipOperationsView.tsx', 'index.html'].map(read).join('\n');
for (const c of ['98.6', '31.2', '99.98']) assert(!uiAndServer.includes(c), `fake constant ${c} removed`);
assert(read('server/core/db.mjs').includes('uptime: null'), 'uptime unmeasured => null (غير مقاس)');
assert(read('index.html').includes('<title>EL GOLEA CLOUD'), 'title is EL GOLEA CLOUD');
const srcAll = fs.readdirSync(path.join(ROOT, 'src'), { recursive: true })
  .filter((f) => /\.(tsx|ts)$/.test(f)).map((f) => read(path.join('src', f))).join('\n');
assert(!/Nokhba|نخبة|نُخبة/.test(srcAll), 'Nokhba/نخبة gone from UI sources');
assert(!/\bVIP\b(?!_)/.test(srcAll), 'standalone VIP gone from UI sources (plan codes VIP_* kept internal)');
const devStore = read('src/components/platform/DevStoreView.tsx');
assert(!devStore.includes('handlePurchase') && !devStore.includes('handleTrial')
  && devStore.includes('إدارة الكتالوج'), 'internal store = catalog management only');

/* ---- deterministic ETL transform on a two-tenant sample ---- */
const sample = {
  tenants: [
    { id: 'tnt-a', slug: 'a', orgNameAr: 'أ', orgNameEn: 'A', subscriptionStatus: 'active', planCode: 'VIP_RETAIL' },
    { id: 'tnt-b', slug: 'b', orgNameAr: 'ب', orgNameEn: 'B', subscriptionStatus: 'active', planCode: 'VIP_RETAIL' },
  ],
  storePrograms: [{ id: 'phonepro', name: 'PhonePro', priceDzd: 18000, version: '3.2.0', status: 'active', sample: true }],
  programLicenses: [
    { id: 'lic-a', tenantId: 'tnt-a', programId: 'phonepro', kind: 'paid', status: 'active', invoiceNo: 'INV-A' },
    { id: 'lic-b', tenantId: 'tnt-b', programId: 'phonepro', kind: 'trial', status: 'active' },
    { id: 'lic-x', tenantId: 'tnt-ghost', programId: 'phonepro', status: 'active' },
  ],
  checkoutIntents: [{ id: 'chk-a', tenantId: 'tnt-a', planCode: 'VIP_RETAIL', amountDzd: 12500, status: 'pending' }],
  paymentTransactions: [{ id: 'pay-a', tenantId: 'tnt-a', invoiceNo: 'INV-A', amountDzd: 18000, currency: 'DZD', status: 'paid', createdAt: '2026-12-01T00:00:00Z' }],
  retailProducts: [{ id: 'rp-a', tenantId: 'tnt-a', sku: 'SKU1', nameAr: 'منتج', sellPriceUsd: 10, costPriceUsd: 6, stock: 5 }],
  retailSales: [{ id: 'rs-a', tenantId: 'tnt-a', invoiceNo: 'R-1', sku: 'SKU1', qty: 2, unitPriceUsd: 10, totalUsd: 20, profitUsd: 8, createdAt: '2026-12-02T00:00:00Z' }],
  gamingStations: [{ id: 'gs-a', tenantId: 'tnt-a', label: 'PS5-1', type: 'ps5', hourlyRateDzd: 300 }],
  gamingSessions: [{ id: 'gse-a', tenantId: 'tnt-a', stationId: 'gs-a', status: 'closed', totalDzd: 600 }],
  clinicAppointments: [{ id: 'ca-b', tenantId: 'tnt-b', patientName: 'مريض', feeUsd: 25, status: 'booked' }],
  journalEntries: [{ id: 'je-a', tenantId: 'tnt-a', memoAr: 'بيع نقدي', date: '2026-12-15', totalMinor: 1500000, clientOpId: 'op-a', createdBy: 'a@test', createdAt: '2026-12-15T00:00:00Z',
    lines: [{ account: 'الصندوق', debitMinor: 1500000, creditMinor: 0 }, { account: 'إيراد المبيعات', debitMinor: 0, creditMinor: 1500000 }] }],
  accountingBudgetsV2: [{ id: 'bud-a', tenantId: 'tnt-a', account: 'الصندوق', period: '2026-12', plannedMinor: 2000000, createdAt: '2026-12-01T00:00:00Z' }],
  fixedAssetsV2: [{ id: 'ast-a', tenantId: 'tnt-a', nameAr: 'حاسوب', costMinor: 12000000, salvageMinor: 0, lifeMonths: 12, accumulatedMinor: 1000000, postedPeriods: ['2026-12'], createdAt: '2026-12-01T00:00:00Z' }],
  autoParts: [
    { id: 'apt-a', tenantId: 'tnt-a', sku: 'FLT-1', nameAr: 'فلتر', salePriceDzd: 1500, purchasePriceDzd: 900, stockQty: 10, coreChargeDzd: 500 },
    { id: 'apt-b', tenantId: 'tnt-b', sku: 'FLT-1', nameAr: 'فلتر ب', salePriceDzd: 1600, purchasePriceDzd: 950, stockQty: 4 },
  ],
  autoVehicles: [{ id: 'veh-a', tenantId: 'tnt-a', make: 'Hyundai', model: 'Elantra', year: 2019 }],
  autoPartSales: [{ id: 'aps-a', tenantId: 'tnt-a', invoiceNo: 'APT-A', vehicleId: 'veh-a', subtotalDzd: 3000, coreTotalDzd: 500, totalDzd: 3500, profitDzd: 1200, clientOpId: 'op-aps-a', lines: [] }],
  autoCoreReturns: [{ id: 'core-a', tenantId: 'tnt-a', saleId: 'aps-a', partId: 'apt-a', qty: 1, grade: 'rebuildable', creditDzd: 500, idempotencyKey: 'core-k-a' }],
};
const plan1 = planEtl(sample);
const plan2 = planEtl(JSON.parse(JSON.stringify(sample)));
assert(plan1.summary.planHash === plan2.summary.planHash, 'ETL plan deterministic (same hash on re-run)');
assert(plan1.summary.counts.licenses === 2 && plan1.summary.counts.entitlement_grants === 2, 'licenses/grants typed rows (ghost tenant excluded)');
assert(plan1.issues.some((i) => i.record_id === 'lic-x'), 'unknown-organization record reported in migration issues');
assert(plan1.summary.sumsMinor.invoices_total === 1800000 + 2000, 'unified invoices sum (DZD+USD minor units)');
assert(plan1.summary.sumsMinor.gaming_sessions_total === 60000, 'gaming sessions sum minor');
assert(plan1.summary.sumsMinor.shop_orders_total === 2000, 'shop orders sum minor');
assert(plan1.legacy.length === 21, `legacy landing holds every record (${plan1.legacy.length})`);
assert(plan1.summary.counts.journal_entries === 1 && plan1.summary.counts.journal_lines === 2
  && plan1.summary.counts.accounting_budgets === 1 && plan1.summary.counts.fixed_assets === 1,
  'accounting typed rows (journal/budget/asset)');
assert(plan1.summary.sumsMinor.journal_debit === 1500000 && plan1.summary.sumsMinor.journal_credit === 1500000,
  'journal debit=credit in ETL plan');
assert(plan1.summary.counts.auto_parts === 2 && plan1.summary.counts.auto_vehicles === 1
  && plan1.summary.counts.auto_part_sales === 1 && plan1.summary.counts.auto_core_returns === 1,
  'spare-parts typed rows (0006)');
assert(plan1.summary.sumsMinor.auto_part_sales_total === 350000
  && plan1.summary.sumsMinor.auto_core_credit === 50000,
  'spare-parts sums in DZD minor units');

/* ---- real Postgres acceptance (isolated) ---- */
if (process.env.PG_TEST_URL) {
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: process.env.PG_TEST_URL });
  await client.connect();
  try {
    const applied = await runMigrations(client);
    assert(applied.length === 8, `migrations applied: ${applied.join(', ')}`);
    await runMigrations(client); // idempotent re-apply
    const migRows = await client.query('SELECT version, checksum FROM schema_migrations ORDER BY version');
    assert(migRows.rows.length === 8 && migRows.rows.every((r) => r.checksum.startsWith('sha256:') && r.checksum.length > 20),
      'schema_migrations recorded with real checksums');

    await applyEtl(client, plan1);
    await applyEtl(client, plan1); // re-runnable, no duplicates
    const rec = await reconcile(client, plan1);
    for (const c of rec.checks) assert(c.ok, `reconcile ${c.check} expected=${c.expected} actual=${c.actual}`);

    const exp = await exportJson(client);
    assert(exp.hashMismatches === 0, 'PG->JSON recovery export hash-clean');
    assert(contentHash(exp.store.programLicenses.find((l) => l.id === 'lic-a'))
      === contentHash(sample.programLicenses[0]), 'recovery round-trip preserves records verbatim');

    const role = await client.query("SELECT rolbypassrls FROM pg_roles WHERE rolname='elgolea_app'");
    assert(role.rows[0]?.rolbypassrls === false, 'elgolea_app is NOBYPASSRLS in catalog');
    const forced = await client.query(
      `SELECT COUNT(*)::int AS c FROM pg_class WHERE relnamespace='public'::regnamespace
       AND relname IN ('licenses','invoices','gaming_sessions','clinic_appointments','shop_orders','auto_parts')
       AND relforcerowsecurity`);
    assert(forced.rows[0].c === 6, 'FORCE RLS on core/vertical tenant tables');

    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE elgolea_app');
    const noGuc = await client.query('SELECT COUNT(*)::int AS c FROM licenses');
    assert(noGuc.rows[0].c === 0, 'no GUC => zero tenant rows');
    await client.query("SELECT set_config('app.current_org_id','tnt-a',true)");
    const aRows = await client.query('SELECT id FROM licenses ORDER BY id');
    assert(aRows.rows.length === 1 && aRows.rows[0].id === 'lic-a', 'tenant A sees only A license');
    const aInv = await client.query('SELECT COUNT(*)::int AS c FROM invoices');
    assert(aInv.rows[0].c === 2, 'tenant A sees only A invoices');
    await client.query("SELECT set_config('app.current_org_id','tnt-b',true)");
    const bRows = await client.query('SELECT id FROM licenses ORDER BY id');
    assert(bRows.rows.length === 1 && bRows.rows[0].id === 'lic-b', 'tenant B sees only B license (A/B isolation)');
    const prog = await client.query('SELECT COUNT(*)::int AS c FROM programs');
    assert(prog.rows[0].c === 1, 'programs catalog readable by app role');
    let crossRefused = false;
    try {
      await client.query("INSERT INTO licenses (id, organization_id, program_id) VALUES ('lic-evil','tnt-a','phonepro')");
    } catch { crossRefused = true; }
    assert(crossRefused, 'cross-tenant insert refused by RLS WITH CHECK');
    await client.query('ROLLBACK');
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE elgolea_app');
    let progWriteRefused = false;
    try {
      await client.query("INSERT INTO programs (id, name) VALUES ('evil','Evil')");
    } catch { progWriteRefused = true; }
    assert(progWriteRefused, 'app role cannot write programs catalog');
    await client.query('ROLLBACK');
  } finally { await client.end(); }
} else {
  console.log('SKIP real-PG acceptance: PG_TEST_URL not set (CI postgres job / isolated container provides it)');
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL POSTGRES-CORE CHECKS PASSED');
process.exit(failures ? 1 : 0);
