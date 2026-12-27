import React, { useState } from 'react';
import {
  Calculator,
  Plus,
  CheckCircle2,
  Clock,
  Trash2,
  TrendingUp,
  TrendingDown,
  Wallet,
  Printer,
  Building,
  FileSpreadsheet,
  ArrowUpRight,
} from 'lucide-react';
import type { AppState } from '../../types';
import { formatMoney } from '../../lib/format';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';
import { AccountingEnginePanel } from './AccountingEnginePanel';

interface AccountingProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

const calcAnnualDepreciation = (a: AppState['fixedAssets'][number]) => {
  const base = Math.max(0, a.acquisitionValueUsd - a.salvageValueUsd);
  if (a.method === 'declining') {
    const rate = Math.min(0.6, 2 / Math.max(1, a.usefulLifeYears));
    const nbv = Math.max(a.salvageValueUsd, a.acquisitionValueUsd - a.accumulatedDepreciationUsd);
    return Math.round(Math.max(0, nbv * rate) * 100) / 100;
  }
  return Math.round((base / Math.max(1, a.usefulLifeYears)) * 100) / 100;
};

export const AccountingSuiteView: React.FC<AccountingProps> = ({ state, onFullState, onToast }) => {
  const { settings, accountingEntries, accountantFilings, accountingBudgets, fixedAssets, metrics } = state;
  const lang = settings.language;
  const currency = settings.currency;

  const [subTab, setSubTab] = useState<'journal' | 'ledger' | 'budgets' | 'assets'>('journal');
  const [showPrintReport, setShowPrintReport] = useState<'budget' | 'depreciation' | null>(null);

  // New ledger entry
  const [entryForm, setEntryForm] = useState({
    type: 'income' as 'income' | 'expense',
    categoryAr: 'إيرادات استشارات',
    labelAr: '',
    amountUsd: 2500,
    reference: '',
  });

  // New budget line
  const [budgetForm, setBudgetForm] = useState({
    categoryAr: '',
    plannedUsd: 10000,
    actualUsd: 0,
    period: '2026-Q1',
  });

  // New fixed asset
  const [assetForm, setAssetForm] = useState({
    nameAr: '',
    categoryAr: 'معدات وتجهيزات',
    acquisitionValueUsd: 8000,
    salvageValueUsd: 800,
    usefulLifeYears: 5,
    method: 'straight_line' as 'straight_line' | 'declining',
  });

  // New tax filing
  const [filingForm, setFilingForm] = useState({
    clientName: '',
    filingTypeAr: 'تصريح جبائي شهري G50',
    dueDate: '2026-04-20',
    feeUsd: 250,
  });

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryForm.labelAr.trim()) return;
    try {
      const res = await api.addAccountingEntry(entryForm);
      onFullState({ ...state, ...res });
      setEntryForm({ ...entryForm, labelAr: '', reference: '' });
      onToast(t(lang, 'تم تسجيل القيد المحاسبي بنجاح ✓', 'Journal entry saved ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDeleteEntry = async (id: string) => {
    try {
      const res = await api.deleteAccountingEntry(id);
      onFullState({ ...state, ...res });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleAddBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!budgetForm.categoryAr.trim()) return;
    try {
      const res = await api.addAccountingBudget(budgetForm);
      onFullState({ ...state, ...res });
      setBudgetForm({ categoryAr: '', plannedUsd: 5000, actualUsd: 0, period: '2026-Q1' });
      onToast(t(lang, 'تم إضافة بند الميزانية بنجاح ✓', 'Budget line added ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDeleteBudget = async (id: string) => {
    try {
      const res = await api.deleteAccountingBudget(id);
      onFullState({ ...state, ...res });
      onToast(t(lang, 'تم حذف بند الميزانية', 'Budget line deleted'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleAddAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetForm.nameAr.trim()) return;
    try {
      const res = await api.addFixedAsset(assetForm);
      onFullState({ ...state, ...res });
      setAssetForm({ ...assetForm, nameAr: '', acquisitionValueUsd: 5000, salvageValueUsd: 500 });
      onToast(t(lang, 'تم إضافة الأصل الثابت وحساب جدول الاهتلاك ✓', 'Fixed asset added & depreciation scheduled ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDeleteAsset = async (id: string) => {
    try {
      const res = await api.deleteFixedAsset(id);
      onFullState({ ...state, ...res });
      onToast(t(lang, 'تم حذف الأصل الثابت', 'Fixed asset removed'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handlePostDepreciation = async (id: string) => {
    try {
      const res = await api.postAssetDepreciation(id);
      onFullState({
        ...state,
        fixedAssets: res.fixedAssets,
        accountingEntries: res.accountingEntries,
        activity: res.activity,
        metrics: res.metrics,
      });
      onToast(
        t(
          lang,
          `تم ترحيل قسط الاهتلاك السنوي (${formatMoney(res.annualDep, currency, lang)}) مباشرة إلى دفتر اليومية ✓`,
          `Annual depreciation (${formatMoney(res.annualDep, currency, lang)}) posted to ledger ✓`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleAddFiling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filingForm.clientName.trim()) return;
    try {
      const res = await api.addAccountantFiling(filingForm);
      onFullState({ ...state, ...res });
      setFilingForm({ ...filingForm, clientName: '' });
      onToast(t(lang, 'تمت إضافة الموعد الجبائي ✓', 'Tax filing scheduled ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleToggleFiling = async (id: string) => {
    try {
      const res = await api.toggleAccountantFiling(id);
      onFullState({ ...state, accountantFilings: res.accountantFilings, activity: res.activity });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const budgetVarianceTotal = metrics.budgetPlannedUsd - metrics.budgetActualUsd;

  return (
    <div className="space-y-6">
      <div className="vip-hero-banner p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border"
            style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border-strong)', color: 'var(--accent-bright)' }}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>{t(lang, 'البرنامج الثالث: المحاسبين والجباية + الميزانية وجدول الاهتلاكات التلقائي', 'Vertical 3: Accountants + Budget vs Actual & Fixed Assets Depreciation')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            {t(lang, 'منظومة المحاسبة، إعداد الميزانية، وجدول اهتلاك الأصول الثابتة', 'Accounting, Budgeting & Fixed Assets Depreciation Suite')}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang,
              'إعداد ومتابعة الميزانيات التقديرية (المخطط مقابل الفعلي)، حساب جداول اهتلاك الأصول الثابتة بالطريقة الخطية والمتناقصة، ترحيل الأقساط تلقائياً لدفتر اليومية، وطباعة التقارير الرسمية A4.',
              'Prepare Budget vs Actual plans, generate Straight-Line & Declining Depreciation schedules for fixed assets, post depreciation directly to the journal, and print A4 schedules.'
            )}
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'الميزانية التقديرية (المخطط)', 'Planned Budget')}</div>
          <div className="text-2xl font-black mt-1" style={{ color: 'var(--accent-bright)' }} dir="ltr">
            {formatMoney(metrics.budgetPlannedUsd, currency, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'المصروف الفعلي للميزانية', 'Actual Budget Spend')}</div>
          <div className="text-2xl font-black mt-1" dir="ltr">
            {formatMoney(metrics.budgetActualUsd, currency, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'القيمة الدفترية الصافية للأصول', 'Fixed Assets Net Book Value')}</div>
          <div className="text-2xl font-black mt-1 theme-emerald-text" dir="ltr">
            {formatMoney(metrics.fixedAssetsNetBookUsd, currency, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'صافي أرباح اليومية', 'Ledger Net Profit')}</div>
          <div className="text-2xl font-black mt-1" style={{ color: 'var(--accent-bright)' }} dir="ltr">
            {formatMoney(metrics.accountingNetProfitUsd, currency, lang)}
          </div>
        </div>
      </div>

      {/* Sub-Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl border"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}
        >
          {[
            { id: 'journal' as const, labelAr: '⚖️ قيود مزدوجة وميزان مراجعة (دج)', labelEn: '⚖️ Double-Entry Journal & Trial Balance (DZD)' },
            { id: 'budgets' as const, labelAr: '📊 الميزانية التقديرية القديمة ($)', labelEn: '📊 Legacy Budget vs Actual ($)' },
            { id: 'assets' as const, labelAr: '🏢 اهتلاك الأصول القديم ($)', labelEn: '🏢 Legacy Fixed Assets ($)' },
            { id: 'ledger' as const, labelAr: '📚 اليومية القديمة والتصريحات الجبائية ($)', labelEn: '📚 Legacy Ledger & Tax Filings ($)' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className="px-4 py-2 rounded-xl text-xs font-extrabold transition-all"
              style={{
                background: subTab === tab.id ? 'var(--accent-gradient)' : 'transparent',
                color: subTab === tab.id ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
              }}
            >
              {t(lang, tab.labelAr, tab.labelEn)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPrintReport('budget')}
            className="px-3.5 py-2 rounded-xl text-xs vip-btn-secondary flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t(lang, 'طباعة تقرير الميزانية A4', 'Print Budget A4')}</span>
          </button>
          <button
            onClick={() => setShowPrintReport('depreciation')}
            className="px-3.5 py-2 rounded-xl text-xs vip-btn-primary flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t(lang, 'طباعة جدول الاهتلاكات A4', 'Print Depreciation A4')}</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 0: ACCOUNTING ENGINE — double-entry journal (DZD) */}
      {subTab === 'journal' && <AccountingEnginePanel lang={lang} onToast={onToast} />}

      {/* SUB-TAB 1: BUDGET VS ACTUAL */}
      {subTab === 'budgets' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-4 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <Wallet className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'إعداد بند ميزانية تقديرية جديد', 'New Budget Line')}</span>
            </h3>
            <form onSubmit={handleAddBudget} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'البند / المركز المالي', 'Budget Category')}</label>
                <input
                  required
                  value={budgetForm.categoryAr}
                  onChange={(e) => setBudgetForm({ ...budgetForm, categoryAr: e.target.value })}
                  placeholder={t(lang, 'مثال: التسويق الرقمي / الأجور / الإيجار', 'e.g. Marketing / Payroll')}
                  className="vip-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'المخطط ($)', 'Planned ($)')}</label>
                  <input
                    type="number"
                    min={0}
                    value={budgetForm.plannedUsd}
                    onChange={(e) => setBudgetForm({ ...budgetForm, plannedUsd: Number(e.target.value) })}
                    className="vip-input w-full px-3 py-2 text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'الفعلي المنفق ($)', 'Actual ($)')}</label>
                  <input
                    type="number"
                    min={0}
                    value={budgetForm.actualUsd}
                    onChange={(e) => setBudgetForm({ ...budgetForm, actualUsd: Number(e.target.value) })}
                    className="vip-input w-full px-3 py-2 text-xs font-mono font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'الفترة المحاسبية', 'Period')}</label>
                <input
                  value={budgetForm.period}
                  onChange={(e) => setBudgetForm({ ...budgetForm, period: e.target.value })}
                  className="vip-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl text-xs vip-btn-primary flex items-center justify-center gap-1.5">
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'إضافة للميزانية التقديرية', 'Add Budget Line')}</span>
              </button>
            </form>

            <div className="p-4 rounded-xl border space-y-1.5 text-xs" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
              <div className="font-extrabold">{t(lang, 'موقف الميزانية الإجمالي:', 'Overall Budget Status:')}</div>
              <div>
                {t(lang, 'الانحراف المالي (وفر / تجاوز):', 'Net Variance (Surplus / Overrun):')}{' '}
                <strong className={`font-mono ${budgetVarianceTotal >= 0 ? 'theme-emerald-text' : 'text-rose-400'}`} dir="ltr">
                  {budgetVarianceTotal >= 0 ? '+' : ''}
                  {formatMoney(budgetVarianceTotal, currency, lang)}
                </strong>
              </div>
            </div>
          </div>

          <div className="xl:col-span-8 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold">
              {t(lang, 'جدول متابعة الميزانية التقديرية مقابل الفعلي', 'Budget vs Actual Variance Table')}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="py-2.5 text-start">{t(lang, 'البند', 'Category')}</th>
                    <th className="py-2.5 text-center">{t(lang, 'الفترة', 'Period')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'المخطط', 'Planned')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'الفعلي', 'Actual')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'الانحراف', 'Variance')}</th>
                    <th className="py-2.5 text-center">{t(lang, 'الاستهلاك', 'Usage %')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'حذف', '')}</th>
                  </tr>
                </thead>
                <tbody>
                  {accountingBudgets.map((b) => {
                    const variance = b.plannedUsd - b.actualUsd;
                    const pct = b.plannedUsd > 0 ? Math.round((b.actualUsd / b.plannedUsd) * 100) : 0;
                    return (
                      <tr key={b.id} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="py-3 font-bold">{lang === 'ar' ? b.categoryAr : b.categoryEn || b.categoryAr}</td>
                        <td className="py-3 text-center font-mono text-xs">{b.period}</td>
                        <td className="py-3 text-end font-mono font-bold" dir="ltr">{formatMoney(b.plannedUsd, currency, lang)}</td>
                        <td className="py-3 text-end font-mono" dir="ltr">{formatMoney(b.actualUsd, currency, lang)}</td>
                        <td className={`py-3 text-end font-mono font-extrabold ${variance >= 0 ? 'theme-emerald-text' : 'text-rose-400'}`} dir="ltr">
                          {variance >= 0 ? '+' : ''}{formatMoney(variance, currency, lang)}
                        </td>
                        <td className="py-3 text-center">
                          <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full ${pct > 100 ? 'bg-rose-500/20 text-rose-400' : 'theme-pro-badge'}`}>
                            {pct}%
                          </span>
                        </td>
                        <td className="py-3 text-end">
                          <button onClick={() => handleDeleteBudget(b.id)} className="p-1 text-rose-400 opacity-70 hover:opacity-100">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: FIXED ASSETS DEPRECIATION SCHEDULE */}
      {subTab === 'assets' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-4 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <Building className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'إضافة أصل ثابت جديد وجدولته', 'Add Fixed Asset & Schedule')}</span>
            </h3>
            <form onSubmit={handleAddAsset} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'اسم الأصل الثابت', 'Asset Name')}</label>
                <input
                  required
                  value={assetForm.nameAr}
                  onChange={(e) => setAssetForm({ ...assetForm, nameAr: e.target.value })}
                  placeholder={t(lang, 'مثال: سيارة نقل / خادم سحابي / تجهيزات', 'e.g. Server / Delivery Van')}
                  className="vip-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'فئة الأصل المحاسبية', 'Asset Class')}</label>
                <input
                  value={assetForm.categoryAr}
                  onChange={(e) => setAssetForm({ ...assetForm, categoryAr: e.target.value })}
                  className="vip-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'قيمة الاقتناء ($)', 'Acquisition Cost ($)')}</label>
                  <input
                    type="number"
                    min={1}
                    value={assetForm.acquisitionValueUsd}
                    onChange={(e) => setAssetForm({ ...assetForm, acquisitionValueUsd: Number(e.target.value) })}
                    className="vip-input w-full px-3 py-2 text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'القيمة المتبقية / الخردة', 'Salvage Value ($)')}</label>
                  <input
                    type="number"
                    min={0}
                    value={assetForm.salvageValueUsd}
                    onChange={(e) => setAssetForm({ ...assetForm, salvageValueUsd: Number(e.target.value) })}
                    className="vip-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'مدة النفع (سنوات)', 'Useful Life (Yrs)')}</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={assetForm.usefulLifeYears}
                    onChange={(e) => setAssetForm({ ...assetForm, usefulLifeYears: Math.max(1, Number(e.target.value)) })}
                    className="vip-input w-full px-3 py-2 text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'طريقة الاهتلاك', 'Method')}</label>
                  <select
                    value={assetForm.method}
                    onChange={(e) => setAssetForm({ ...assetForm, method: e.target.value as 'straight_line' | 'declining' })}
                    className="vip-input w-full px-2.5 py-2 text-xs font-bold"
                  >
                    <option value="straight_line">{t(lang, 'خطي ثابت (Linéaire)', 'Straight-Line')}</option>
                    <option value="declining">{t(lang, 'متناقص (Dégressif)', 'Declining Balance')}</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl text-xs vip-btn-primary flex items-center justify-center gap-1.5">
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'إدراج في جدول الاهتلاكات', 'Register Fixed Asset')}</span>
              </button>
            </form>
          </div>

          <div className="xl:col-span-8 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold">
              {t(lang, 'جدول اهتلاك الأصول الثابتة (مع الترحيل التلقائي لليومية)', 'Fixed Assets Depreciation Schedule (Auto-Post to Ledger)')}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="py-2.5 text-start">{t(lang, 'الأصل الثابت', 'Fixed Asset')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'الاقتناء', 'Cost')}</th>
                    <th className="py-2.5 text-center">{t(lang, 'المدة / الطريقة', 'Life / Method')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'قسط سنوي', 'Annual Dep.')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'المتراكم', 'Accum.')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'الصافي NBV', 'Net Book Value')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'ترحيل', 'Action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {fixedAssets.map((a) => {
                    const annualDep = calcAnnualDepreciation(a);
                    const nbv = Math.max(a.salvageValueUsd, a.acquisitionValueUsd - a.accumulatedDepreciationUsd);
                    return (
                      <tr key={a.id} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="py-3">
                          <div className="font-bold">{lang === 'ar' ? a.nameAr : a.nameEn || a.nameAr}</div>
                          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {a.categoryAr} • {a.purchaseDate}
                          </div>
                        </td>
                        <td className="py-3 text-end font-mono" dir="ltr">{formatMoney(a.acquisitionValueUsd, currency, lang)}</td>
                        <td className="py-3 text-center text-[11px]">
                          <div className="font-bold">{a.usefulLifeYears} {t(lang, 'سنوات', 'yrs')}</div>
                          <div style={{ color: 'var(--text-muted)' }}>
                            {a.method === 'declining' ? t(lang, 'متناقص', 'Declining') : t(lang, 'خطي ثابت', 'Straight')}
                          </div>
                        </td>
                        <td className="py-3 text-end font-mono font-bold theme-amber-text" dir="ltr">
                          {formatMoney(annualDep, currency, lang)}
                        </td>
                        <td className="py-3 text-end font-mono" dir="ltr">
                          {formatMoney(a.accumulatedDepreciationUsd, currency, lang)}
                        </td>
                        <td className="py-3 text-end font-mono font-black theme-emerald-text" dir="ltr">
                          {formatMoney(nbv, currency, lang)}
                        </td>
                        <td className="py-3 text-end">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <button
                              onClick={() => handlePostDepreciation(a.id)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold vip-btn-primary flex items-center gap-1"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              <span>{t(lang, 'ترحيل لليومية', 'Post Dep.')}</span>
                            </button>
                            <button onClick={() => handleDeleteAsset(a.id)} className="p-1 text-rose-400 opacity-70 hover:opacity-100">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: JOURNAL LEDGER & TAX FILINGS */}
      {subTab === 'ledger' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 space-y-5">
            <div className="vip-surface-gold p-5 space-y-3">
              <h3 className="text-base font-extrabold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 theme-emerald-text" />
                <span>{t(lang, 'إضافة قيد يومية جديد', 'New Journal Entry')}</span>
              </h3>
              <form onSubmit={handleAddEntry} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={entryForm.type}
                    onChange={(e) => setEntryForm({ ...entryForm, type: e.target.value as 'income' | 'expense' })}
                    className="vip-input px-3 py-2 text-xs font-bold"
                  >
                    <option value="income">{t(lang, 'إيراد (Income)', 'Income')}</option>
                    <option value="expense">{t(lang, 'مصروف / اهتلاك (Expense)', 'Expense')}</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={entryForm.amountUsd}
                    onChange={(e) => setEntryForm({ ...entryForm, amountUsd: Number(e.target.value) })}
                    className="vip-input px-3 py-2 text-xs font-mono font-bold"
                  />
                </div>
                <input
                  required
                  value={entryForm.labelAr}
                  onChange={(e) => setEntryForm({ ...entryForm, labelAr: e.target.value })}
                  placeholder={t(lang, 'بيان القيد المحاسبي', 'Entry Description')}
                  className="vip-input w-full px-3 py-2 text-xs"
                />
                <input
                  value={entryForm.reference}
                  onChange={(e) => setEntryForm({ ...entryForm, reference: e.target.value })}
                  placeholder={t(lang, 'المرجع / رقم الفاتورة', 'Reference No.')}
                  className="vip-input w-full px-3 py-2 text-xs font-mono"
                />
                <button type="submit" className="w-full py-2 rounded-xl text-xs vip-btn-primary">
                  {t(lang, 'تسجيل القيد في اليومية', 'Post to Ledger')}
                </button>
              </form>
            </div>

            <div className="vip-surface-gold p-5 space-y-3">
              <h3 className="text-base font-extrabold">{t(lang, 'جدولة إقرار جبائي لزبون', 'Schedule Tax Filing')}</h3>
              <form onSubmit={handleAddFiling} className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={filingForm.clientName}
                  onChange={(e) => setFilingForm({ ...filingForm, clientName: e.target.value })}
                  placeholder={t(lang, 'اسم الشركة / الزبون', 'Client Company')}
                  className="vip-input col-span-2 px-3 py-2 text-xs"
                />
                <input
                  value={filingForm.filingTypeAr}
                  onChange={(e) => setFilingForm({ ...filingForm, filingTypeAr: e.target.value })}
                  className="vip-input px-2.5 py-2 text-xs"
                />
                <input
                  type="date"
                  value={filingForm.dueDate}
                  onChange={(e) => setFilingForm({ ...filingForm, dueDate: e.target.value })}
                  className="vip-input px-2.5 py-2 text-xs font-mono"
                />
                <button type="submit" className="col-span-2 py-2 rounded-xl text-xs vip-btn-secondary">
                  {t(lang, 'إضافة إقرار جبائي', 'Add Tax Filing')}
                </button>
              </form>
            </div>
          </div>

          <div className="xl:col-span-7 space-y-5">
            <div className="vip-surface-gold p-5">
              <h3 className="text-base font-extrabold mb-3">{t(lang, 'دفتر اليومية العام', 'General Journal Ledger')}</h3>
              <div className="space-y-2">
                {accountingEntries.map((e) => (
                  <div
                    key={e.id}
                    className="p-3 rounded-xl border flex items-center justify-between gap-2"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center gap-2.5">
                      {e.type === 'income' ? (
                        <TrendingUp className="w-4 h-4 theme-emerald-text shrink-0" />
                      ) : (
                        <TrendingDown className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <div>
                        <div className="font-bold text-xs sm:text-sm">{lang === 'ar' ? e.labelAr : e.labelEn}</div>
                        <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {lang === 'ar' ? e.categoryAr : e.categoryEn} • {e.date} • {e.reference}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`font-mono font-black text-xs ${e.type === 'income' ? 'theme-emerald-text' : 'text-rose-400'}`} dir="ltr">
                        {e.type === 'income' ? '+' : '-'}
                        {formatMoney(e.amountUsd, currency, lang)}
                      </span>
                      <button onClick={() => handleDeleteEntry(e.id)} className="p-1 text-rose-400 opacity-70 hover:opacity-100">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="vip-surface-gold p-5">
              <h3 className="text-base font-extrabold mb-3">{t(lang, 'متابعة الإقرارات الجبائية', 'Tax Filings Tracker')}</h3>
              <div className="space-y-2">
                {accountantFilings.map((f) => (
                  <div
                    key={f.id}
                    className="p-3 rounded-xl border flex items-center justify-between gap-2"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div>
                      <div className="font-bold text-sm">{f.clientName}</div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {lang === 'ar' ? f.filingTypeAr : f.filingTypeEn} • {t(lang, 'آخر أجل:', 'Due:')} {f.dueDate}
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleFiling(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${f.status === 'completed' ? 'theme-pro-badge' : 'vip-btn-secondary'}`}
                    >
                      {f.status === 'completed' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                      <span>{f.status === 'completed' ? t(lang, 'مصادق ✓', 'Filed ✓') : t(lang, 'قيد الإنجاز', 'Mark Filed')}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable A4 Budget & Depreciation Report Modal */}
      {showPrintReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-3xl rounded-2xl border p-6 my-auto" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}>
            <div className="no-print flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <button onClick={() => setShowPrintReport('budget')} className="px-3 py-1.5 rounded-lg text-xs font-bold vip-btn-secondary">
                  <FileSpreadsheet className="w-3.5 h-3.5 inline me-1" /> {t(lang, 'تقرير الميزانية A4', 'Budget Report A4')}
                </button>
                <button onClick={() => setShowPrintReport('depreciation')} className="px-3 py-1.5 rounded-lg text-xs font-bold vip-btn-secondary">
                  <Building className="w-3.5 h-3.5 inline me-1" /> {t(lang, 'جدول الاهتلاكات A4', 'Depreciation Schedule A4')}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => window.print()} className="px-4 py-1.5 rounded-xl text-xs vip-btn-primary flex items-center gap-1.5">
                  <Printer className="w-4 h-4" />
                  <span>{t(lang, 'طباعة / حفظ PDF', 'Print / Save PDF')}</span>
                </button>
                <button onClick={() => setShowPrintReport(null)} className="p-1.5 rounded-lg opacity-75 hover:opacity-100">
                  &times;
                </button>
              </div>
            </div>

            <div id="printable-document" className="bg-white text-slate-900 rounded-xl p-8 border border-slate-300 shadow-xl space-y-5" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
              <div className="flex justify-between items-start border-b-2 border-amber-600 pb-4">
                <div>
                  <h1 className="text-xl font-black">{settings.brandNameAr}</h1>
                  <div className="text-xs text-slate-600">{t(lang, 'تقرير محاسبي رسمي معتمد — منظومة EL GOLEA CLOUD', 'Official Certified Accounting Statement — EL GOLEA CLOUD')}</div>
                </div>
                <div className="text-end text-xs font-mono">
                  <div>{new Date().toISOString().slice(0, 10)}</div>
                  <div>{state.auth.tenant.orgNameAr}</div>
                </div>
              </div>

              {showPrintReport === 'budget' ? (
                <>
                  <h2 className="text-lg font-black">{t(lang, 'تقرير الميزانية التقديرية والانحرافات', 'Budget vs Actual Variance Report')}</h2>
                  <table className="w-full text-xs border-collapse border border-slate-300">
                    <thead>
                      <tr className="bg-amber-100">
                        <th className="border border-slate-300 p-2 text-start">{t(lang, 'البند', 'Category')}</th>
                        <th className="border border-slate-300 p-2 text-center">{t(lang, 'الفترة', 'Period')}</th>
                        <th className="border border-slate-300 p-2 text-end">{t(lang, 'المخطط', 'Planned')}</th>
                        <th className="border border-slate-300 p-2 text-end">{t(lang, 'الفعلي', 'Actual')}</th>
                        <th className="border border-slate-300 p-2 text-end">{t(lang, 'الانحراف', 'Variance')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accountingBudgets.map((b) => (
                        <tr key={b.id}>
                          <td className="border border-slate-300 p-2 font-bold">{b.categoryAr}</td>
                          <td className="border border-slate-300 p-2 text-center font-mono">{b.period}</td>
                          <td className="border border-slate-300 p-2 text-end font-mono">{formatMoney(b.plannedUsd, currency, lang)}</td>
                          <td className="border border-slate-300 p-2 text-end font-mono">{formatMoney(b.actualUsd, currency, lang)}</td>
                          <td className="border border-slate-300 p-2 text-end font-mono font-bold">{formatMoney(b.plannedUsd - b.actualUsd, currency, lang)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              ) : (
                <>
                  <h2 className="text-lg font-black">{t(lang, 'الجدول الرسمي لاهتلاك الأصول الثابتة', 'Official Fixed Assets Depreciation Schedule')}</h2>
                  <table className="w-full text-xs border-collapse border border-slate-300">
                    <thead>
                      <tr className="bg-amber-100">
                        <th className="border border-slate-300 p-2 text-start">{t(lang, 'الأصل', 'Asset')}</th>
                        <th className="border border-slate-300 p-2 text-end">{t(lang, 'الاقتناء', 'Cost')}</th>
                        <th className="border border-slate-300 p-2 text-center">{t(lang, 'الطريقة / المدة', 'Method / Life')}</th>
                        <th className="border border-slate-300 p-2 text-end">{t(lang, 'قسط سنوي', 'Annual')}</th>
                        <th className="border border-slate-300 p-2 text-end">{t(lang, 'المتراكم', 'Accum.')}</th>
                        <th className="border border-slate-300 p-2 text-end">{t(lang, 'الصافي NBV', 'NBV')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fixedAssets.map((a) => (
                        <tr key={a.id}>
                          <td className="border border-slate-300 p-2 font-bold">{a.nameAr}</td>
                          <td className="border border-slate-300 p-2 text-end font-mono">{formatMoney(a.acquisitionValueUsd, currency, lang)}</td>
                          <td className="border border-slate-300 p-2 text-center">{a.method === 'declining' ? 'متناقص' : 'خطي'} ({a.usefulLifeYears}y)</td>
                          <td className="border border-slate-300 p-2 text-end font-mono">{formatMoney(calcAnnualDepreciation(a), currency, lang)}</td>
                          <td className="border border-slate-300 p-2 text-end font-mono">{formatMoney(a.accumulatedDepreciationUsd, currency, lang)}</td>
                          <td className="border border-slate-300 p-2 text-end font-mono font-bold">{formatMoney(Math.max(a.salvageValueUsd, a.acquisitionValueUsd - a.accumulatedDepreciationUsd), currency, lang)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}

              <div className="flex justify-between pt-8 text-xs font-bold text-slate-700">
                <div>{t(lang, 'توقيع المحاسب المعتمد', 'Certified Accountant')}</div>
                <div>{t(lang, 'ختم المكتب المحاسبي', 'Official CPA Seal')}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
