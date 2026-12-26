// Wave 11 — accountants routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, computeSummaryMetrics, filterByTenant } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';

export function registerAccountantsRoutes(app, ctx) {
  const { getClientIp, pushActivity, authorizeRequest, assertSameTenantOrHq } = ctx;

// ========================
// 3. ACCOUNTANTS: LEDGER, BUDGETS & FIXED ASSETS DEPRECIATION (Tenant-Scoped + RBAC + Audit)
// ========================
app.post('/api/accounting/entries', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { type = 'income', categoryAr = 'إيرادات عامة', categoryEn = 'General Income', labelAr, labelEn, amountUsd, reference } = req.body;

  if ((!labelAr && !labelEn) || !Number(amountUsd)) return res.status(400).json({ error: 'يرجى إدخال البيان والمبلغ' });

  const entry = {
    id: `acc-${Date.now()}`,
    tenantId: tenant.id,
    type: type === 'expense' ? 'expense' : 'income',
    categoryAr: String(categoryAr).trim(),
    categoryEn: String(categoryEn || categoryAr).trim(),
    labelAr: String(labelAr || labelEn).trim(),
    labelEn: String(labelEn || labelAr).trim(),
    amountUsd: Math.max(1, Number(amountUsd)),
    date: new Date().toISOString().slice(0, 10),
    reference: String(reference || `JRN-${Math.floor(1000 + Math.random() * 8999)}`).toUpperCase().trim(),
  };
  store.accountingEntries.unshift(entry);
  pushActivity(store, tenant.id, 'accounting', `قيد محاسبي جديد (${entry.type === 'income' ? 'إيراد' : 'مصروف'}): ${entry.labelAr} بقيمة $${entry.amountUsd}`, `New ledger ${entry.type}: ${entry.labelEn} ($${entry.amountUsd})`);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'accounting.entry_created',
    entity: 'ledger',
    entityId: entry.id,
    summaryAr: `تسجيل قيد يومية (${entry.type === 'income' ? 'إيراد' : 'مصروف'}) بقيمة $${entry.amountUsd}`,
    summaryFr: `Écriture comptable enregistrée ($${entry.amountUsd})`,
    summaryEn: `Recorded accounting journal ${entry.type} ($${entry.amountUsd})`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ entry, accountingEntries: filterByTenant(store.accountingEntries, tenant.id), activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.delete('/api/accounting/entries/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.accountingEntries.find((e) => e.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.accountingEntries = store.accountingEntries.filter((e) => e.id !== req.params.id);
  writeStore(store);
  res.json({ accountingEntries: filterByTenant(store.accountingEntries, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.post('/api/accounting/filings', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { clientName, filingTypeAr, filingTypeEn, dueDate, feeUsd = 95 } = req.body;
  if (!clientName || !filingTypeAr) return res.status(400).json({ error: 'اسم الزبون ونوع التصريح مطلوبان' });
  const filing = {
    id: `fil-${Date.now()}`,
    tenantId: tenant.id,
    clientName: String(clientName).trim(),
    filingTypeAr: String(filingTypeAr).trim(),
    filingTypeEn: String(filingTypeEn || filingTypeAr).trim(),
    dueDate: String(dueDate || new Date().toISOString().slice(0, 10)),
    feeUsd: Math.max(10, Number(feeUsd) || 95),
    status: 'pending',
  };
  store.accountantFilings.unshift(filing);
  writeStore(store);
  res.status(201).json({ filing, accountantFilings: filterByTenant(store.accountantFilings, tenant.id) });
});

app.patch('/api/accounting/filings/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const filing = store.accountantFilings.find((f) => f.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, filing)) return;
  filing.status =
    req.body.status && ['completed', 'in_progress', 'pending'].includes(req.body.status)
      ? req.body.status
      : filing.status === 'completed'
        ? 'pending'
        : 'completed';
  writeStore(store);
  res.json({ filing, accountantFilings: filterByTenant(store.accountantFilings, authCtx.tenant.id), activity: filterByTenant(store.activity, authCtx.tenant.id) });
});

app.post('/api/accounting/budgets', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { categoryAr, categoryEn, plannedUsd, actualUsd = 0, period = '2026-Q4' } = req.body;
  if (!categoryAr || !Number(plannedUsd)) return res.status(400).json({ error: 'يرجى إدخال بند الميزانية والمبلغ المقدر' });
  const budget = {
    id: `bdg-${Date.now()}`,
    tenantId: tenant.id,
    categoryAr: String(categoryAr).trim(),
    categoryEn: String(categoryEn || categoryAr).trim(),
    plannedUsd: Math.max(10, Number(plannedUsd)),
    actualUsd: Math.max(0, Number(actualUsd) || 0),
    period: String(period || '2026-Q4'),
  };
  store.accountingBudgets.unshift(budget);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'accounting.budget_created',
    entity: 'budget',
    entityId: budget.id,
    summaryAr: `إعداد بند ميزانية "${budget.categoryAr}" بمبلغ مخطط $${budget.plannedUsd}`,
    summaryFr: `Ajout d’une ligne budgétaire "${budget.categoryAr}" ($${budget.plannedUsd})`,
    summaryEn: `Added budget line "${budget.categoryEn}" (Planned $${budget.plannedUsd})`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ budget, accountingBudgets: filterByTenant(store.accountingBudgets, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.patch('/api/accounting/budgets/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const b = store.accountingBudgets.find((x) => x.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, b)) return;
  if (req.body.plannedUsd !== undefined) b.plannedUsd = Math.max(1, Number(req.body.plannedUsd));
  if (req.body.actualUsd !== undefined) b.actualUsd = Math.max(0, Number(req.body.actualUsd));
  writeStore(store);
  res.json({ budget: b, accountingBudgets: filterByTenant(store.accountingBudgets, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.delete('/api/accounting/budgets/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.accountingBudgets.find((b) => b.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.accountingBudgets = store.accountingBudgets.filter((b) => b.id !== req.params.id);
  writeStore(store);
  res.json({ accountingBudgets: filterByTenant(store.accountingBudgets, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.post('/api/accounting/assets', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { nameAr, nameEn, categoryAr = 'معدات وتجهيزات', categoryEn = 'Equipment', acquisitionValueUsd, salvageValueUsd = 0, usefulLifeYears = 5, method = 'straight_line', purchaseDate } = req.body;

  if (!nameAr || !Number(acquisitionValueUsd)) return res.status(400).json({ error: 'يرجى إدخال اسم الأصل الثابت وقيمة الاقتناء' });

  const asset = {
    id: `ast-${Date.now()}`,
    tenantId: tenant.id,
    nameAr: String(nameAr).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    categoryAr: String(categoryAr).trim(),
    categoryEn: String(categoryEn || categoryAr).trim(),
    acquisitionValueUsd: Math.max(50, Number(acquisitionValueUsd)),
    salvageValueUsd: Math.max(0, Number(salvageValueUsd) || 0),
    usefulLifeYears: Math.max(1, Math.min(30, Number(usefulLifeYears) || 5)),
    method: method === 'declining' ? 'declining' : 'straight_line',
    purchaseDate: String(purchaseDate || new Date().toISOString().slice(0, 10)),
    accumulatedDepreciationUsd: 0,
    postedToLedger: false,
  };
  store.fixedAssets.unshift(asset);
  writeStore(store);
  res.status(201).json({ asset, fixedAssets: filterByTenant(store.fixedAssets, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.delete('/api/accounting/assets/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.fixedAssets.find((a) => a.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.fixedAssets = store.fixedAssets.filter((a) => a.id !== req.params.id);
  writeStore(store);
  res.json({ fixedAssets: filterByTenant(store.fixedAssets, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.post('/api/accounting/assets/:id/post-depreciation', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const asset = store.fixedAssets.find((a) => a.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, asset)) return;

  const depreciableBase = Math.max(0, asset.acquisitionValueUsd - asset.salvageValueUsd);
  const currentNBV = Math.max(asset.salvageValueUsd, asset.acquisitionValueUsd - asset.accumulatedDepreciationUsd);
  const remainingDepreciable = Math.max(0, currentNBV - asset.salvageValueUsd);

  if (remainingDepreciable <= 0) {
    return res.status(400).json({ error: 'تم إهلاك هذا الأصل بالكامل ووصل للقيمة المتبقية!' });
  }

  let annualDep = asset.method === 'declining'
    ? Math.round(currentNBV * Math.min(0.6, 2 / asset.usefulLifeYears))
    : Math.round(depreciableBase / asset.usefulLifeYears);
  annualDep = Math.max(1, Math.min(remainingDepreciable, annualDep));

  asset.accumulatedDepreciationUsd += annualDep;
  asset.postedToLedger = true;

  const entry = {
    id: `acc-${Date.now()}`,
    tenantId: tenant.id,
    type: 'expense',
    categoryAr: 'اهتلاكات الأصول الثابتة',
    categoryEn: 'Fixed Assets Depreciation',
    labelAr: `قسط اهتلاك سنوي (${asset.method === 'declining' ? 'متناقص' : 'خطي'}) — ${asset.nameAr}`,
    labelEn: `Annual depreciation (${asset.method}) — ${asset.nameEn}`,
    amountUsd: annualDep,
    date: new Date().toISOString().slice(0, 10),
    reference: `DEP-${asset.id.slice(-4).toUpperCase()}`,
  };
  store.accountingEntries.unshift(entry);
  pushActivity(store, tenant.id, 'accounting', `ترحيل قسط اهتلاك الأصل "${asset.nameAr}" بقيمة $${annualDep} إلى دفتر القيود ✓`, `Posted annual depreciation of $${annualDep} for "${asset.nameEn}" to journal ✓`);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'accounting.depreciation_posted',
    entity: 'asset',
    entityId: asset.id,
    summaryAr: `ترحيل قسط اهتلاك "${asset.nameAr}" بقيمة $${annualDep} إلى اليومية`,
    summaryFr: `Amortissement annuel de "${asset.nameAr}" ($${annualDep}) comptabilisé`,
    summaryEn: `Posted annual depreciation of $${annualDep} for "${asset.nameEn}"`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    annualDep,
    asset,
    fixedAssets: filterByTenant(store.fixedAssets, tenant.id),
    accountingEntries: filterByTenant(store.accountingEntries, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

}
