// Accounting engine: balanced double-entry, offline dedupe, budget vs
// actual, straight-line depreciation idempotent per period, migration.
import { readFileSync } from 'node:fs';
import { createJournalEntry, trialBalance, createBudget, budgetVsActual, createFixedAsset, postDepreciation } from '../server/domain/accountingSuite.mjs';
import { pushSyncOperations, SYNC_OPERATION_KINDS } from '../server/sync/offlineSync.mjs';
import { moduleForProgram, CORE_SYNC_OPERATIONS } from '../server/core/kernel.mjs';
let fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) fail++; };

const store = {};
const op = { clientOpId: 'je-1', kind: 'module.journal.create', source: 'tauri-sqlite',
  payload: { memoAr: 'بيع نقدي', date: '2026-12-27', lines: [
    { account: 'الصندوق', debitDzd: 15000 }, { account: 'إيراد المبيعات', creditDzd: 15000 }] } };
const first = pushSyncOperations(store, 'org-test', [op], 'test@test');
check('offline journal applied balanced', first[0].status === 'applied' && first[0].totalDzd === 15000);
const retry = pushSyncOperations(store, 'org-test', [op], 'test@test');
check('retry deduped, no double entry', retry[0].deduped === true && store.journalEntries.length === 1);
const bad = pushSyncOperations(store, 'org-test', [{ clientOpId: 'je-2', kind: 'module.journal.create',
  payload: { lines: [{ account: 'الصندوق', debitDzd: 100 }, { account: 'إيراد', creditDzd: 90 }] } }], 'test@test');
check('unbalanced refused without mutation, parked as money_conflict for review (Phase 23)',
  bad[0].status === 'conflict' && bad[0].conflictType === 'money_conflict' && store.journalEntries.length === 1
  && store.syncConflicts.filter((c) => c.status === 'pending').length === 1);
let threw = false;
try { createJournalEntry(store, 'org-test', { lines: [{ account: 'أ', debitDzd: 5, creditDzd: 5 }, { account: 'ب', creditDzd: 5 }] }); } catch { threw = true; }
check('debit+credit same line refused', threw && store.journalEntries.length === 1);

const budget = createBudget(store, 'org-test', { account: 'الصندوق', period: '2026-12', plannedDzd: 20000 });
const vs = budgetVsActual(store, 'org-test', budget.id);
check('budget vs actual', vs.actualMinor === 1500000 && vs.varianceMinor === 500000 && vs.usedPct === 75);

const asset = createFixedAsset(store, 'org-test', { nameAr: 'حاسوب', costDzd: 120000, salvageDzd: 0, lifeMonths: 12 });
const dep = postDepreciation(store, 'org-test', asset.id, '2026-12');
check('depreciation monthly straight-line', dep.amountMinor === 1000000 && dep.bookValueMinor === 11000000);
const dep2 = postDepreciation(store, 'org-test', asset.id, '2026-12');
check('depreciation period idempotent', dep2.deduped === true && store.journalEntries.length === 2);

const tb = trialBalance(store, 'org-test');
check('trial balance balanced', tb.balanced && tb.debitMinor === tb.creditMinor && tb.debitMinor === 2500000);
check('sync kind + kernel engine', SYNC_OPERATION_KINDS.includes('module.journal.create')
  && moduleForProgram('accounting')?.maturity === 'engine'
  && CORE_SYNC_OPERATIONS.some((o) => o.kind === 'module.journal.create' && o.idempotent));
const mig = readFileSync(new URL('../database/migrations/0007_accounting_engine.sql', import.meta.url), 'utf8');
check('migration 0007 tables+RLS+dedupe', ['journal_entries', 'journal_lines', 'accounting_budgets', 'fixed_assets']
  .every((t) => mig.includes(`CREATE TABLE IF NOT EXISTS ${t}`))
  && mig.includes('FORCE ROW LEVEL SECURITY') && mig.includes('UNIQUE (organization_id, client_op_id)'));
process.exit(fail ? 1 : 0);
