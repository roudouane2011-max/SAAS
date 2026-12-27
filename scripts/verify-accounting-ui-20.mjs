// Accounting UI wiring: engine routes (balanced journal DZD, trial
// balance, budget vs actual, depreciation), host separation, auth,
// dedupe, and the relational ETL plan for migration 0007 tables.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { planEtl } from './pg-etl.mjs';

const BASE = process.env.TEST_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:3097';
let fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) fail++; };
const suffix = `${Date.now().toString(36)}`;
const cash = `الصندوق-${suffix}`;
const revenue = `إيراد-${suffix}`;
const period = '2026-12';

async function req(path, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function statusWithHost(path, host) {
  const url = new URL(path, BASE);
  return new Promise((resolve) => {
    const r = http.request(
      { hostname: url.hostname, port: url.port, path: url.pathname, method: 'GET', headers: { host } },
      (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); },
    );
    r.on('error', () => resolve(0));
    r.end();
  });
}

// Host separation: accounting engine routes do not exist on the store.
check('storefront apex 404 overview', (await statusWithHost('/api/accounting/engine/overview', 'elgoleadevl.com')) === 404);
check('storefront www 404 journal', (await statusWithHost('/api/accounting/journal', 'www.elgoleadevl.com')) === 404);

// Invalid token is rejected (no-token production behaviour is 401 too;
// the dev runner uses demo mode, so the forged-token path proves auth).
const forged = await req('/api/accounting/engine/overview', { headers: { Authorization: 'Bearer forged.token.value' } });
check('forged token 401', forged.status === 401);

const before = await req('/api/accounting/engine/overview');
check('overview 200 DZD', before.status === 200 && before.json.overview?.currency === 'DZD');
const countBefore = before.json.overview.counts.journalEntries;

const journalBody = {
  memoAr: `بيع نقدي اختبار ${suffix}`, date: `${period}-15`, clientOpId: `ui20-${suffix}`,
  lines: [{ account: cash, debitDzd: 15000 }, { account: revenue, creditDzd: 15000 }],
};
const created = await req('/api/accounting/journal', { method: 'POST', body: journalBody });
check('balanced journal 201', created.status === 201 && created.json.entry.totalMinor === 1500000);
check('overview count +1', created.json.overview.counts.journalEntries === countBefore + 1);
check('trial balance balanced', created.json.overview.trialBalance.balanced === true
  && created.json.overview.trialBalance.byAccount[cash]?.debitMinor === 1500000);

const retry = await req('/api/accounting/journal', { method: 'POST', body: journalBody });
check('same clientOpId deduped 200, no double entry', retry.status === 200
  && retry.json.entry.deduped === true
  && retry.json.overview.counts.journalEntries === countBefore + 1);

const unbalanced = await req('/api/accounting/journal', {
  method: 'POST',
  body: { memoAr: 'غير متوازن', clientOpId: `ui20-bad-${suffix}`,
    lines: [{ account: cash, debitDzd: 100 }, { account: revenue, creditDzd: 90 }] },
});
check('unbalanced 400', unbalanced.status === 400);
const afterBad = await req('/api/accounting/engine/overview');
check('unbalanced left no mutation', afterBad.json.overview.counts.journalEntries === countBefore + 1);

const budget = await req('/api/accounting/budgets-v2', {
  method: 'POST', body: { account: cash, period, plannedDzd: 20000 },
});
check('budget vs actual from journal', budget.status === 201
  && budget.json.vsActual.actualMinor === 1500000
  && budget.json.vsActual.varianceMinor === 500000
  && budget.json.vsActual.usedPct === 75);
const budgetRetry = await req('/api/accounting/budgets-v2', {
  method: 'POST', body: { account: cash, period, plannedDzd: 20000 },
});
check('budget re-submit deduped (one per account/period)', budgetRetry.status === 200
  && budgetRetry.json.overview.budgets.filter((b) => b.account === cash && b.period === period).length === 1);

const asset = await req('/api/accounting/assets-v2', {
  method: 'POST',
  body: { nameAr: `حاسوب اختبار ${suffix}`, costDzd: 120000, salvageDzd: 0, lifeMonths: 12, clientOpId: `ui20-asset-${suffix}` },
});
check('fixed asset 201 DZD', asset.status === 201 && asset.json.asset.costMinor === 12000000);
const assetId = asset.json.asset.id;
const dep = await req(`/api/accounting/assets-v2/${assetId}/depreciation`, { method: 'POST', body: { period } });
check('depreciation posts balanced entry', dep.status === 200 && dep.json.amountMinor === 1000000
  && dep.json.overview.trialBalance.balanced === true);
const depRetry = await req(`/api/accounting/assets-v2/${assetId}/depreciation`, { method: 'POST', body: { period } });
check('depreciation period idempotent', depRetry.status === 200 && depRetry.json.deduped === true
  && depRetry.json.overview.counts.journalEntries === dep.json.overview.counts.journalEntries);
const depMissing = await req('/api/accounting/assets-v2/nope/depreciation', { method: 'POST', body: { period } });
check('depreciation unknown asset 404', depMissing.status === 404);

// ── Relational ETL plan (migration 0007 tables), deterministic + dedupe ──
const doc = {
  tenants: [{ id: 'org-1', slug: 'org-1', orgNameAr: 'مؤسسة', industry: 'business', planCode: 'X', subscriptionStatus: 'active' }],
  journalEntries: [
    { id: 'je-1', tenantId: 'org-1', memoAr: 'بيع', date: '2026-12-15', totalMinor: 1500000, clientOpId: 'op-1', createdBy: 'a@b', createdAt: '2026-12-15T00:00:00.000Z',
      lines: [{ account: 'الصندوق', debitMinor: 1500000, creditMinor: 0 }, { account: 'إيراد', debitMinor: 0, creditMinor: 1500000 }] },
    { id: 'je-2', tenantId: 'org-1', memoAr: 'مكرر', date: '2026-12-15', totalMinor: 1500000, clientOpId: 'op-1',
      lines: [{ account: 'الصندوق', debitMinor: 1500000, creditMinor: 0 }, { account: 'إيراد', debitMinor: 0, creditMinor: 1500000 }] },
    { id: 'je-3', tenantId: 'org-1', memoAr: 'غير متوازن', date: '2026-12-15', totalMinor: 10000, clientOpId: 'op-3',
      lines: [{ account: 'الصندوق', debitMinor: 10000, creditMinor: 0 }, { account: 'إيراد', debitMinor: 0, creditMinor: 9000 }] },
  ],
  accountingBudgetsV2: [
    { id: 'bud-1', tenantId: 'org-1', account: 'الصندوق', period: '2026-12', plannedMinor: 2000000, createdAt: '2026-12-01T00:00:00.000Z' },
  ],
  fixedAssetsV2: [
    { id: 'ast-1', tenantId: 'org-1', nameAr: 'حاسوب', costMinor: 12000000, salvageMinor: 0, lifeMonths: 12, accumulatedMinor: 1000000, postedPeriods: ['2026-12'], createdAt: '2026-12-01T00:00:00.000Z' },
  ],
  // Legacy USD asset must never be converted into the DZD table.
  fixedAssets: [
    { id: 'ast-legacy', tenantId: 'org-1', nameAr: 'قديم', acquisitionValueUsd: 2400, salvageValueUsd: 200, usefulLifeYears: 4 },
  ],
};
const plan1 = planEtl(doc);
const plan2 = planEtl(JSON.parse(JSON.stringify(doc)));
check('ETL journal typed rows (dedupe + unbalanced skipped)',
  plan1.summary.counts.journal_entries === 1 && plan1.summary.counts.journal_lines === 2);
check('ETL journal sums balanced', plan1.summary.sumsMinor.journal_debit === 1500000
  && plan1.summary.sumsMinor.journal_credit === 1500000
  && plan1.summary.sumsMinor.journal_total === 1500000);
check('ETL budget + asset typed rows', plan1.summary.counts.accounting_budgets === 1
  && plan1.summary.counts.fixed_assets === 1
  && plan1.accounting.fixedAssets[0].id === 'ast-1');
check('ETL deterministic', plan1.summary.planHash === plan2.summary.planHash
  && JSON.stringify(plan1.accounting) === JSON.stringify(plan2.accounting));

// ── UI wiring is present in the shipped sources ──
const view = readFileSync(new URL('../src/components/verticals/AccountingSuiteView.tsx', import.meta.url), 'utf8');
const panel = readFileSync(new URL('../src/components/verticals/AccountingEnginePanel.tsx', import.meta.url), 'utf8');
const apiClient = readFileSync(new URL('../src/lib/api/accounting.ts', import.meta.url), 'utf8');
check('UI journal tab is default + panel mounted',
  view.includes("useState<'journal'") && view.includes('AccountingEnginePanel'));
check('UI panel covers journal/trial-balance/budget/depreciation',
  ['createJournalEntry', 'trialBalance', 'createAccountingBudgetV2', 'postFixedAssetDepreciationV2']
    .every((k) => panel.includes(k)));
check('API client hits engine routes',
  ['/api/accounting/engine/overview', '/api/accounting/journal', '/api/accounting/budgets-v2', '/api/accounting/assets-v2']
    .every((k) => apiClient.includes(k)));

process.exit(fail ? 1 : 0);
