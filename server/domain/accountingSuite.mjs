/**
 * EL GOLEA CLOUD — Accounting module engine over the unified kernel.
 * Double-entry journal in integer minor units (centimes): every entry
 * must balance (sum debit == sum credit) or it is refused with no
 * mutation. Budgets compare planned vs actual from posted lines.
 * Fixed assets depreciate straight-line; posting a period creates a
 * balanced journal entry (debit depreciation expense / credit
 * accumulated depreciation) exactly once per period.
 */

const rid = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function ensureAccountingStore(store) {
  store.journalEntries = Array.isArray(store.journalEntries) ? store.journalEntries : [];
  store.accountingBudgetsV2 = Array.isArray(store.accountingBudgetsV2) ? store.accountingBudgetsV2 : [];
  store.fixedAssets = Array.isArray(store.fixedAssets) ? store.fixedAssets : [];
  return store;
}

const minor = (v) => Math.round(Number(v) * 100);

/** Create a balanced double-entry journal entry. lines: [{account, debitDzd, creditDzd}] */
export function createJournalEntry(store, tenantId, { memoAr = '', date = null, lines = [], createdBy = '' } = {}) {
  ensureAccountingStore(store);
  const norm = (Array.isArray(lines) ? lines : []).map((l) => ({
    account: String(l.account || '').trim(),
    debitMinor: minor(l.debitDzd || 0),
    creditMinor: minor(l.creditDzd || 0),
  })).filter((l) => l.account && (l.debitMinor > 0 || l.creditMinor > 0));
  if (norm.length < 2) throw new Error('قيد مزدوج يحتاج سطرين على الأقل');
  if (norm.some((l) => l.debitMinor > 0 && l.creditMinor > 0)) throw new Error('سطر القيد مدين أو دائن، لا الاثنان');
  const debit = norm.reduce((s, l) => s + l.debitMinor, 0);
  const credit = norm.reduce((s, l) => s + l.creditMinor, 0);
  if (debit !== credit || debit <= 0) throw new Error(`قيد غير متوازن: مدين ${debit / 100} ≠ دائن ${credit / 100}`);
  const entry = {
    id: rid('je'), tenantId, memoAr: String(memoAr || ''),
    date: date || new Date().toISOString().slice(0, 10),
    lines: norm, totalMinor: debit, totalDzd: debit / 100,
    createdBy, createdAt: new Date().toISOString(),
  };
  store.journalEntries.unshift(entry);
  return entry;
}

/** Trial balance per account from posted entries (minor units). */
export function trialBalance(store, tenantId) {
  ensureAccountingStore(store);
  const byAccount = {};
  for (const e of store.journalEntries.filter((x) => x.tenantId === tenantId)) {
    for (const l of e.lines) {
      byAccount[l.account] = byAccount[l.account] || { debitMinor: 0, creditMinor: 0 };
      byAccount[l.account].debitMinor += l.debitMinor;
      byAccount[l.account].creditMinor += l.creditMinor;
    }
  }
  const totals = Object.values(byAccount).reduce(
    (s, a) => ({ debitMinor: s.debitMinor + a.debitMinor, creditMinor: s.creditMinor + a.creditMinor }),
    { debitMinor: 0, creditMinor: 0 });
  return { byAccount, ...totals, balanced: totals.debitMinor === totals.creditMinor };
}

export function createBudget(store, tenantId, { account, period, plannedDzd } = {}) {
  ensureAccountingStore(store);
  const budget = {
    id: rid('bud'), tenantId, account: String(account || '').trim(),
    period: String(period || '').slice(0, 7), plannedMinor: minor(plannedDzd || 0),
    createdAt: new Date().toISOString(),
  };
  if (!budget.account || !/^\d{4}-\d{2}$/.test(budget.period) || budget.plannedMinor < 0) {
    throw new Error('ميزانية تحتاج حسابًا وفترة YYYY-MM ومبلغًا غير سالب');
  }
  store.accountingBudgetsV2.unshift(budget);
  return budget;
}

/** Budget vs actual: actual = net debit of the account in the period. */
export function budgetVsActual(store, tenantId, budgetId) {
  ensureAccountingStore(store);
  const budget = store.accountingBudgetsV2.find((b) => b.id === budgetId && b.tenantId === tenantId);
  if (!budget) throw new Error('ميزانية غير موجودة');
  let actualMinor = 0;
  for (const e of store.journalEntries.filter((x) => x.tenantId === tenantId && String(x.date).startsWith(budget.period))) {
    for (const l of e.lines) if (l.account === budget.account) actualMinor += l.debitMinor - l.creditMinor;
  }
  return { budget, actualMinor, varianceMinor: budget.plannedMinor - actualMinor,
    usedPct: budget.plannedMinor > 0 ? Math.round((actualMinor / budget.plannedMinor) * 1000) / 10 : null };
}

export function createFixedAsset(store, tenantId, { nameAr, costDzd, salvageDzd = 0, lifeMonths } = {}) {
  ensureAccountingStore(store);
  const asset = {
    id: rid('ast'), tenantId, nameAr: String(nameAr || '').trim(),
    costMinor: minor(costDzd || 0), salvageMinor: minor(salvageDzd || 0),
    lifeMonths: Math.max(1, Math.floor(Number(lifeMonths) || 0)),
    accumulatedMinor: 0, postedPeriods: [], createdAt: new Date().toISOString(),
  };
  if (!asset.nameAr || asset.costMinor <= asset.salvageMinor) throw new Error('أصل يحتاج اسمًا وتكلفة أكبر من القيمة المتبقية');
  store.fixedAssets.unshift(asset);
  return asset;
}

/** Straight-line monthly depreciation; posting a period is idempotent. */
export function postDepreciation(store, tenantId, assetId, period) {
  ensureAccountingStore(store);
  const asset = store.fixedAssets.find((a) => a.id === assetId && a.tenantId === tenantId);
  if (!asset) throw new Error('أصل غير موجود');
  const p = String(period || '').slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(p)) throw new Error('فترة الاهتلاك YYYY-MM');
  if (asset.postedPeriods.includes(p)) return { asset, entry: null, deduped: true };
  const depreciable = asset.costMinor - asset.salvageMinor;
  const remaining = depreciable - asset.accumulatedMinor;
  if (remaining <= 0) throw new Error('الأصل مهتلك كليًا');
  const monthly = Math.min(remaining, Math.round(depreciable / asset.lifeMonths));
  const entry = createJournalEntry(store, tenantId, {
    memoAr: `اهتلاك ${asset.nameAr} ${p}`, date: `${p}-01`,
    lines: [
      { account: 'مصروف الاهتلاك', debitDzd: monthly / 100 },
      { account: 'الاهتلاك المتراكم', creditDzd: monthly / 100 },
    ],
  });
  asset.accumulatedMinor += monthly;
  asset.postedPeriods.push(p);
  return { asset, entry, deduped: false, amountMinor: monthly,
    bookValueMinor: asset.costMinor - asset.accumulatedMinor };
}
