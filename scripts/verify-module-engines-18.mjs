// Module engines wave 1: SparePartsPro over the kernel — offline sale
// applied exactly once (dedupe), kernel maturity, relational migration.
import { readFileSync } from 'node:fs';
import { createAutoPart } from '../server/domain/autoPartsSuite.mjs';
import { pushSyncOperations, SYNC_OPERATION_KINDS } from '../server/sync/offlineSync.mjs';
import { moduleForProgram, CORE_SYNC_OPERATIONS } from '../server/core/kernel.mjs';
let fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) fail++; };

const store = {};
const part = createAutoPart(store, 'org-test', { sku: 'BRK-001', nameAr: 'فحمات فرامل', salePriceDzd: 4500, purchasePriceDzd: 3000, stockQty: 5, coreChargeDzd: 500 });
const op = { clientOpId: 'op-1', kind: 'module.auto_part.sale', source: 'tauri-sqlite', payload: { lines: [{ partId: part.id, qty: 2 }], clientName: 'زبون' } };
const first = pushSyncOperations(store, 'org-test', [op], 'test@test');
check('offline auto-part sale applied', first[0].status === 'applied' && first[0].totalDzd === 10000);
check('stock decremented once', store.autoParts[0].stockQty === 3);
const retry = pushSyncOperations(store, 'org-test', [op], 'test@test');
check('retry deduped, no double sale', retry[0].deduped === true && store.autoPartSales.length === 1 && store.autoParts[0].stockQty === 3);
const bad = pushSyncOperations(store, 'org-test', [{ clientOpId: 'op-2', kind: 'module.auto_part.sale', payload: { lines: [{ partId: part.id, qty: 99 }] } }], 'test@test');
check('insufficient stock parked as stock_conflict without mutation (Phase 23)',
  bad[0].status === 'conflict' && bad[0].conflictType === 'stock_conflict' && store.autoParts[0].stockQty === 3);
check('sync kind registered', SYNC_OPERATION_KINDS.includes('module.auto_part.sale'));
check('kernel spareparts engine', moduleForProgram('spareparts')?.maturity === 'engine' && moduleForProgram('spareparts').offlineOps.includes('module.auto_part.sale'));
check('core sync op idempotent', CORE_SYNC_OPERATIONS.some((o) => o.kind === 'module.auto_part.sale' && o.idempotent));
const mig = readFileSync(new URL('../database/migrations/0006_spare_parts_engine.sql', import.meta.url), 'utf8');
check('migration 0006 tables+RLS+dedupe', ['auto_parts', 'auto_vehicles', 'auto_part_sales', 'auto_core_returns'].every((t) => mig.includes(`CREATE TABLE IF NOT EXISTS ${t}`)) && mig.includes('FORCE ROW LEVEL SECURITY') && mig.includes('UNIQUE (organization_id, client_op_id)'));
process.exit(fail ? 1 : 0);
