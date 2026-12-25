import React, { useState } from 'react';
import {
  Calculator,
  TrendingUp,
  TrendingDown,
  Wallet,
  FileCheck2,
  Plus,
  Trash2,
  Percent,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import type { AppState } from '../types';
import { formatMoney } from '../lib/format';
import { t } from '../lib/i18n';
import { api } from '../lib/api';

interface AccountingProps {
  state: AppState;
  onStatePatch: (patch: Partial<AppState>) => void;
  onToast: (msg: string) => void;
}

export const AccountingSuiteView: React.FC<AccountingProps> = ({
  state,
  onStatePatch,
  onToast,
}) => {
  const { settings, accountingEntries, accountantFilings, metrics } = state;
  const lang = settings.language;
  const currency = settings.currency;

  // Add Ledger Entry Form
  const [entryForm, setEntryForm] = useState({
    type: 'income' as 'income' | 'expense',
    categoryAr: 'إيرادات مبيعات',
    labelAr: '',
    amountUsd: 250,
    reference: '',
  });

  // Add Accountant Filing Form
  const [filingForm, setFilingForm] = useState({
    clientName: '',
    filingTypeAr: 'تصريح شهري G50 (الجزائر)',
    dueDate: '2026-12-30',
    feeUsd: 95,
  });

  // Interactive VAT / TVA Tax Calculator State
  const [taxBaseUsd, setTaxBaseUsd] = useState(1000);
  const [taxRate, setTaxRate] = useState(19);
  const [taxMode, setTaxMode] = useState<'ht_to_ttc' | 'ttc_to_ht'>('ht_to_ttc');

  const computedTax =
    taxMode === 'ht_to_ttc'
      ? Math.round(taxBaseUsd * (taxRate / 100))
      : Math.round(taxBaseUsd - taxBaseUsd / (1 + taxRate / 100));
  const computedNet =
    taxMode === 'ht_to_ttc' ? taxBaseUsd : Math.round(taxBaseUsd - computedTax);
  const computedGross =
    taxMode === 'ht_to_ttc' ? Math.round(taxBaseUsd + computedTax) : taxBaseUsd;

  const marginPct =
    metrics.accountingIncomeUsd > 0
      ? Math.round((metrics.accountingNetProfitUsd / metrics.accountingIncomeUsd) * 100)
      : 0;

  const totalFlow = Math.max(1, metrics.accountingIncomeUsd + metrics.accountingExpenseUsd);
  const incomeBarPct = Math.round((metrics.accountingIncomeUsd / totalFlow) * 100);
  const expenseBarPct = 100 - incomeBarPct;

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryForm.labelAr.trim()) return;
    try {
      const res = await api.addAccountingEntry({
        ...entryForm,
        amountUsd: Number(entryForm.amountUsd),
      });
      onStatePatch({
        accountingEntries: res.accountingEntries,
        activity: res.activity,
        metrics: res.metrics,
      });
      setEntryForm({ ...entryForm, labelAr: '', reference: '' });
      onToast(t(lang, 'تم تسجيل القيد المحاسبي وتحديث قائمة الدخل ✓', 'Ledger entry posted & P&L updated ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDeleteEntry = async (id: string) => {
    try {
      const res = await api.deleteAccountingEntry(id);
      onStatePatch({ accountingEntries: res.accountingEntries, metrics: res.metrics });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleAddFiling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filingForm.clientName.trim()) return;
    try {
      const res = await api.addAccountantFiling(filingForm);
      onStatePatch({ accountantFilings: res.accountantFilings });
      setFilingForm({
        clientName: '',
        filingTypeAr: 'تصريح شهري G50 (الجزائر)',
        dueDate: '2026-12-30',
        feeUsd: 95,
      });
      onToast(t(lang, 'تمت إضافة الملف الجبائي للزبون بنجاح 📑', 'Client tax filing added 📑'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleToggleFiling = async (id: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'completed' ? 'pending' : 'completed';
    try {
      const res = await api.toggleAccountantFiling(id, nextStatus);
      onStatePatch({
        accountantFilings: res.accountantFilings,
        activity: res.activity,
      });
      if (nextStatus === 'completed') {
        onToast(t(lang, 'تم إنجاز التصريح الجبائي بنجاح ✓', 'Tax filing marked completed ✓'));
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handlePostTaxExpense = async () => {
    try {
      const res = await api.addAccountingEntry({
        type: 'expense',
        categoryAr: `ضريبة TVA (${taxRate}%)`,
        categoryEn: `VAT / TVA (${taxRate}%)`,
        labelAr: `تسوية ضريبة القيمة المضافة TVA بنسبة ${taxRate}%`,
        labelEn: `VAT / TVA settlement at ${taxRate}%`,
        amountUsd: computedTax,
        reference: `TVA-${taxRate}`,
      });
      onStatePatch({
        accountingEntries: res.accountingEntries,
        activity: res.activity,
        metrics: res.metrics,
      });
      onToast(t(lang, 'تم ترحيل مبلغ الضريبة مباشرة إلى دفتر القيود ✓', 'VAT amount posted directly to ledger ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="vip-hero-banner p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--accent-bright)' }}>
            <Calculator className="w-4 h-4" />
            <span>{t(lang, 'برنامج المحاسبين والمالية والجباية VIP', 'Accountants & Financial Ledger VIP Suite')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            {t(
              lang,
              'دفتر القيود اليومية، قائمة الدخل، ملفات الجباية وحاسبة TVA',
              'Financial Journal, Live Income Statement, Tax Filings & VAT Calculator'
            )}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang,
              'مصمم للمحاسبين المعتمدين والمكاتب المالية وأصحاب المؤسسات: ترحيل فوري للإيرادات والمصروفات، متابعة تصريحات G50 / IBS، وحاسبة ضريبية سريعة.',
              'Built for certified accountants, CPA offices & business owners: double-entry journal, tax filing tracker (G50/IBS/VAT), and instant tax calculator.'
            )}
          </p>
        </div>
      </div>

      {/* 4 Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="vip-surface-gold p-4">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>{t(lang, 'إجمالي الإيرادات', 'Total Income')}</span>
            <TrendingUp className="w-4 h-4 theme-emerald-text" />
          </div>
          <div className="text-2xl font-black font-mono mt-1.5 theme-emerald-text" dir="ltr">
            {formatMoney(metrics.accountingIncomeUsd, currency, lang)}
          </div>
        </div>

        <div className="vip-surface-gold p-4">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>{t(lang, 'إجمالي المصروفات', 'Total Expenses')}</span>
            <TrendingDown className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-black font-mono mt-1.5 text-rose-400" dir="ltr">
            {formatMoney(metrics.accountingExpenseUsd, currency, lang)}
          </div>
        </div>

        <div className="vip-surface-gold p-4">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>{t(lang, 'صافي الربح المحاسبي', 'Net Accounting Profit')}</span>
            <Wallet className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          </div>
          <div className="text-2xl font-black font-mono mt-1.5 vip-gold-text" dir="ltr">
            {formatMoney(metrics.accountingNetProfitUsd, currency, lang)}
          </div>
        </div>

        <div className="vip-surface-gold p-4">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>{t(lang, 'هامش الربح الصافي', 'Net Profit Margin')}</span>
            <Percent className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          </div>
          <div className="text-2xl font-black font-mono mt-1.5">{marginPct}%</div>
          <div className="text-[11px] mt-1 theme-emerald-text">
            {t(lang, 'مؤشر مالي ممتاز', 'Healthy financial margin')}
          </div>
        </div>
      </div>

      {/* Income vs Expense Ratio Visual Bar */}
      <div className="vip-surface-gold p-5 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="theme-emerald-text">
            {t(lang, 'الإيرادات', 'Income')} ({incomeBarPct}%)
          </span>
          <span>{t(lang, 'توازن التدفق النقدي (قائمة الدخل الحية)', 'Live Cash Flow Balance')}</span>
          <span className="text-rose-400">
            {t(lang, 'المصروفات', 'Expenses')} ({expenseBarPct}%)
          </span>
        </div>
        <div className="h-3 rounded-full overflow-hidden flex" style={{ background: 'var(--bg-surface-elevated)' }}>
          <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${incomeBarPct}%` }} />
          <div className="h-full bg-rose-400 transition-all duration-500" style={{ width: `${expenseBarPct}%` }} />
        </div>
      </div>

      {/* Main Grid: Journal Ledger + VAT Calculator */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Financial Journal & Add Entry */}
        <div className="xl:col-span-7 vip-surface-gold p-5 sm:p-6 space-y-5">
          <h3 className="text-base font-extrabold">
            {t(lang, 'دفتر القيود اليومية (سندات القبض والصرف)', 'Financial Journal (Income & Expense Entries)')}
          </h3>

          <form onSubmit={handleAddEntry} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <select
              value={entryForm.type}
              onChange={(e) => setEntryForm({ ...entryForm, type: e.target.value as 'income' | 'expense' })}
              className="sm:col-span-3 vip-input px-3 py-2 text-xs font-bold"
            >
              <option value="income">+ {t(lang, 'سند إيراد (قبض)', 'Income (+Receipt)')}</option>
              <option value="expense">- {t(lang, 'سند مصروف (صرف)', 'Expense (-Payout)')}</option>
            </select>
            <input
              required
              value={entryForm.labelAr}
              onChange={(e) => setEntryForm({ ...entryForm, labelAr: e.target.value })}
              placeholder={t(lang, 'البيان المحاسبي (مثال: فاتورة بيع / إيجار)', 'Entry description...')}
              className="sm:col-span-5 vip-input px-3 py-2 text-sm"
            />
            <input
              required
              type="number"
              min={1}
              value={entryForm.amountUsd}
              onChange={(e) => setEntryForm({ ...entryForm, amountUsd: Number(e.target.value) })}
              placeholder={t(lang, 'المبلغ ($)', 'Amount ($)')}
              className="sm:col-span-2 vip-input px-3 py-2 text-sm font-mono"
            />
            <button type="submit" className="sm:col-span-2 py-2 px-3 rounded-xl text-xs font-bold vip-btn-primary flex items-center justify-center gap-1">
              <Plus className="w-3.5 h-3.5" />
              <span>{t(lang, 'ترحيل', 'Post')}</span>
            </button>
          </form>

          <div className="space-y-2.5 max-h-[400px] overflow-y-auto pe-1">
            {accountingEntries.map((entry) => {
              const isInc = entry.type === 'income';
              return (
                <div
                  key={entry.id}
                  className="p-3.5 rounded-xl border flex items-center justify-between gap-3"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          isInc ? 'theme-pro-badge' : 'bg-rose-500/15 text-rose-400 border border-rose-500/35'
                        }`}
                      >
                        {isInc ? t(lang, 'إيراد', 'Income') : t(lang, 'مصروف', 'Expense')}
                      </span>
                      <span className="font-bold text-sm truncate">
                        {lang === 'ar' ? entry.labelAr : entry.labelEn}
                      </span>
                    </div>
                    <div className="text-[11px] mt-1 flex items-center gap-3" style={{ color: 'var(--text-muted)' }}>
                      <span>{lang === 'ar' ? entry.categoryAr : entry.categoryEn}</span>
                      <span className="font-mono">{entry.reference}</span>
                      <span className="font-mono">{entry.date}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono font-black text-sm ${isInc ? 'theme-emerald-text' : 'text-rose-400'}`}
                      dir="ltr"
                    >
                      {isInc ? '+' : '-'}
                      {formatMoney(entry.amountUsd, currency, lang)}
                    </span>
                    <button
                      onClick={() => handleDeleteEntry(entry.id)}
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* VAT/TVA Tax Calculator + Client Tax Filings */}
        <div className="xl:col-span-5 space-y-6">
          {/* VAT / TVA Calculator */}
          <div className="vip-surface-gold p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: 'var(--accent-gradient)', color: 'var(--accent-btn-text)' }}
              >
                <Percent className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-extrabold">
                  {t(lang, 'حاسبة الضريبة و TVA للمحاسبين', 'Instant VAT / TVA Tax Calculator')}
                </h3>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t(lang, 'احسب HT و TTC ورحّلها للقيود بضغطة زر', 'Compute HT / Tax / TTC & post to ledger')}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { rate: 19, labelAr: '🇩🇿 الجزائر 19%', labelEn: '🇩🇿 Algeria 19%' },
                { rate: 15, labelAr: '🇸🇦 السعودية 15%', labelEn: '🇸🇦 KSA 15%' },
                { rate: 20, labelAr: '🇪🇺 أوروبا 20%', labelEn: '🇪🇺 EU 20%' },
                { rate: 0, labelAr: '0% معفى', labelEn: '0% Exempt' },
              ].map((preset) => (
                <button
                  key={preset.rate}
                  onClick={() => setTaxRate(preset.rate)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold"
                  style={{
                    background: taxRate === preset.rate ? 'var(--accent-gradient)' : 'var(--bg-surface-elevated)',
                    color: taxRate === preset.rate ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                  }}
                >
                  {lang === 'ar' ? preset.labelAr : preset.labelEn}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'المبلغ ($)', 'Amount ($)')}</label>
                <input
                  type="number"
                  min={1}
                  value={taxBaseUsd}
                  onChange={(e) => setTaxBaseUsd(Math.max(1, Number(e.target.value)))}
                  className="vip-input w-full px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'طريقة الحساب', 'Mode')}</label>
                <select
                  value={taxMode}
                  onChange={(e) => setTaxMode(e.target.value as 'ht_to_ttc' | 'ttc_to_ht')}
                  className="vip-input w-full px-3 py-2 text-sm"
                >
                  <option value="ht_to_ttc">{t(lang, 'من HT إلى TTC', 'HT → TTC')}</option>
                  <option value="ttc_to_ht">{t(lang, 'استخراج HT من TTC', 'TTC → HT')}</option>
                </select>
              </div>
            </div>

            <div
              className="p-3.5 rounded-xl border grid grid-cols-3 gap-2 text-center"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}
            >
              <div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>HT ({t(lang, 'الصافي', 'Net')})</div>
                <div className="font-mono font-extrabold text-sm mt-0.5" dir="ltr">{formatMoney(computedNet, currency, lang)}</div>
              </div>
              <div>
                <div className="text-[11px] theme-amber-text">TVA ({taxRate}%)</div>
                <div className="font-mono font-extrabold text-sm mt-0.5 theme-amber-text" dir="ltr">{formatMoney(computedTax, currency, lang)}</div>
              </div>
              <div>
                <div className="text-[11px] theme-emerald-text">TTC ({t(lang, 'الإجمالي', 'Gross')})</div>
                <div className="font-mono font-extrabold text-sm mt-0.5 theme-emerald-text" dir="ltr">{formatMoney(computedGross, currency, lang)}</div>
              </div>
            </div>

            <button
              onClick={handlePostTaxExpense}
              className="w-full py-2 rounded-xl text-xs font-bold vip-btn-secondary"
            >
              {t(lang, 'ترحيل مبلغ الضريبة إلى دفتر القيود +', 'Post Tax Amount to Financial Journal +')}
            </button>
          </div>

          {/* Client Tax Filings Tracker */}
          <div className="vip-surface-gold p-5 space-y-3.5">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <FileCheck2 className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'متابعة ملفات الزبائن الجبائية (G50 / IBS)', 'Client Tax Filings (G50 / IBS / VAT)')}</span>
            </h3>

            <form onSubmit={handleAddFiling} className="flex gap-2">
              <input
                value={filingForm.clientName}
                onChange={(e) => setFilingForm({ ...filingForm, clientName: e.target.value })}
                placeholder={t(lang, 'اسم زبون المكتب...', 'Client name...')}
                className="vip-input flex-1 px-3 py-1.5 text-xs"
              />
              <select
                value={filingForm.filingTypeAr}
                onChange={(e) => setFilingForm({ ...filingForm, filingTypeAr: e.target.value })}
                className="vip-input px-2 py-1.5 text-xs"
              >
                <option value="تصريح شهري G50 (الجزائر)">G50</option>
                <option value="ضريبة القيمة المضافة TVA">TVA / VAT</option>
                <option value="الميزانية السنوية IBS">IBS / سنوي</option>
              </select>
              <button type="submit" className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-primary">
                +
              </button>
            </form>

            <div className="space-y-2">
              {accountantFilings.map((f) => {
                const done = f.status === 'completed';
                return (
                  <button
                    key={f.id}
                    onClick={() => handleToggleFiling(f.id, f.status)}
                    className="w-full p-3 rounded-xl border text-start flex items-center justify-between gap-2"
                    style={{
                      background: 'var(--bg-surface-elevated)',
                      borderColor: done ? 'rgba(16,185,129,0.35)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 theme-emerald-text shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                      )}
                      <div className="min-w-0">
                        <div className={`text-xs font-bold truncate ${done ? 'line-through opacity-75' : ''}`}>
                          {f.clientName} — {lang === 'ar' ? f.filingTypeAr : f.filingTypeEn}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {t(lang, 'الأجل:', 'Due:')} {f.dueDate} • <span className="font-mono">{formatMoney(f.feeUsd, currency, lang)}</span>
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ background: done ? 'rgba(16,185,129,0.16)' : 'var(--accent-soft)', color: done ? 'var(--success)' : 'var(--accent-bright)' }}>
                      {done ? t(lang, 'مكتمل', 'Done') : t(lang, 'قيد المتابعة', 'Pending')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
