import React, { useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, Building, Plus, Scale, Trash2, Wallet } from 'lucide-react';
import type { AccountingEngineOverview, Language } from '../../types';
import { formatDzd } from '../../lib/format';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

/**
 * Accounting engine panel (kernel module): double-entry journal in DZD,
 * trial balance, budget vs actual and straight-line depreciation, wired
 * to /api/accounting/* engine routes. Amounts arrive in centimes
 * (minor units) and are only formatted here — never converted from the
 * legacy USD ledger shown in the neighbouring tabs.
 */

const newOpId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `op-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const currentPeriod = () => new Date().toISOString().slice(0, 7);

interface LineForm {
  account: string;
  debitDzd: string;
  creditDzd: string;
}

export const AccountingEnginePanel: React.FC<{
  lang: Language;
  onToast: (msg: string) => void;
}> = ({ lang, onToast }) => {
  const [overview, setOverview] = useState<AccountingEngineOverview | null>(null);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);

  const [memoAr, setMemoAr] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [lines, setLines] = useState<LineForm[]>([
    { account: 'الصندوق', debitDzd: '', creditDzd: '' },
    { account: 'إيراد المبيعات', debitDzd: '', creditDzd: '' },
  ]);
  const [journalOpId, setJournalOpId] = useState(newOpId);

  const [budgetForm, setBudgetForm] = useState({ account: '', period: currentPeriod(), plannedDzd: '' });
  const [assetForm, setAssetForm] = useState({ nameAr: '', costDzd: '', salvageDzd: '0', lifeMonths: '60' });
  const [assetOpId, setAssetOpId] = useState(newOpId);
  const [depPeriod, setDepPeriod] = useState(currentPeriod());

  useEffect(() => {
    let alive = true;
    api
      .getAccountingEngineOverview()
      .then((res) => {
        if (alive) setOverview(res.overview);
      })
      .catch((err) => {
        if (alive) setLoadError(err instanceof Error ? err.message : 'Error');
      });
    return () => {
      alive = false;
    };
  }, []);

  const totals = useMemo(() => {
    const debit = lines.reduce((s, l) => s + (Number(l.debitDzd) || 0), 0);
    const credit = lines.reduce((s, l) => s + (Number(l.creditDzd) || 0), 0);
    return { debit, credit, diff: Math.round((debit - credit) * 100) / 100 };
  }, [lines]);
  const balanced = totals.debit > 0 && totals.diff === 0;

  const run = async (fn: () => Promise<{ overview: AccountingEngineOverview }>, okMsg: string) => {
    setBusy(true);
    try {
      const res = await fn();
      setOverview(res.overview);
      onToast(okMsg);
      return true;
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submitJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!balanced) return;
    const ok = await run(
      () =>
        api.createJournalEntry({
          memoAr: memoAr.trim(),
          date,
          clientOpId: journalOpId,
          lines: lines
            .filter((l) => l.account.trim() && (Number(l.debitDzd) > 0 || Number(l.creditDzd) > 0))
            .map((l) => ({
              account: l.account.trim(),
              debitDzd: Number(l.debitDzd) || 0,
              creditDzd: Number(l.creditDzd) || 0,
            })),
        }),
      t(lang, 'تم تسجيل القيد المزدوج المتوازن ✓', 'Balanced journal entry posted ✓')
    );
    if (ok) {
      setMemoAr('');
      setLines([
        { account: 'الصندوق', debitDzd: '', creditDzd: '' },
        { account: 'إيراد المبيعات', debitDzd: '', creditDzd: '' },
      ]);
      setJournalOpId(newOpId());
    }
  };

  const submitBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(
      () =>
        api.createAccountingBudgetV2({
          account: budgetForm.account.trim(),
          period: budgetForm.period,
          plannedDzd: Number(budgetForm.plannedDzd) || 0,
        }),
      t(lang, 'تم حفظ الميزانية (دج) ✓', 'Budget saved (DZD) ✓')
    );
    if (ok) setBudgetForm({ account: '', period: currentPeriod(), plannedDzd: '' });
  };

  const submitAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(
      () =>
        api.createFixedAssetV2({
          nameAr: assetForm.nameAr.trim(),
          costDzd: Number(assetForm.costDzd) || 0,
          salvageDzd: Number(assetForm.salvageDzd) || 0,
          lifeMonths: Number(assetForm.lifeMonths) || 0,
          clientOpId: assetOpId,
        }),
      t(lang, 'تم تسجيل الأصل الثابت (دج) ✓', 'Fixed asset registered (DZD) ✓')
    );
    if (ok) {
      setAssetForm({ nameAr: '', costDzd: '', salvageDzd: '0', lifeMonths: '60' });
      setAssetOpId(newOpId());
    }
  };

  const postDepreciation = async (id: string) => {
    await run(
      () => api.postFixedAssetDepreciationV2(id, depPeriod),
      t(lang, `تم ترحيل اهتلاك ${depPeriod} كقيد مزدوج ✓`, `Depreciation ${depPeriod} posted ✓`)
    );
  };

  if (loadError) {
    return (
      <div className="vip-surface-gold p-5 text-sm">
        {t(lang, 'تعذر تحميل محرك المحاسبة:', 'Could not load the accounting engine:')} {loadError}
      </div>
    );
  }
  if (!overview) {
    return <div className="vip-surface-gold p-5 text-sm">{t(lang, 'جارٍ تحميل القيود المزدوجة…', 'Loading journal…')}</div>;
  }

  const tb = overview.trialBalance;
  const money = (minor: number) => formatDzd(minor / 100, lang);

  return (
    <div className="space-y-6">
      {/* Trial-balance KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'قيود مزدوجة مسجلة', 'Journal entries')}</div>
          <div className="text-2xl font-black mt-1" dir="ltr">{overview.counts.journalEntries}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'مجموع المدين (ميزان المراجعة)', 'Trial balance — debit')}</div>
          <div className="text-2xl font-black mt-1" dir="ltr">{money(tb.debitMinor)}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'مجموع الدائن (ميزان المراجعة)', 'Trial balance — credit')}</div>
          <div className="text-2xl font-black mt-1" dir="ltr">{money(tb.creditMinor)}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'توازن الميزان', 'Balance check')}</div>
          <div className={`text-2xl font-black mt-1 ${tb.balanced ? 'theme-emerald-text' : 'text-rose-400'}`}>
            {tb.balanced ? t(lang, 'متوازن ✓', 'Balanced ✓') : t(lang, 'غير متوازن ✗', 'Unbalanced ✗')}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* New balanced journal entry */}
        <div className="xl:col-span-5 vip-surface-gold p-5 space-y-4">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'قيد مزدوج جديد (بالدينار الجزائري)', 'New double-entry journal (DZD)')}</span>
          </h3>
          <form onSubmit={submitJournal} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input
                value={memoAr}
                onChange={(e) => setMemoAr(e.target.value)}
                placeholder={t(lang, 'بيان القيد', 'Memo')}
                className="vip-input px-3 py-2 text-xs"
              />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="vip-input px-3 py-2 text-xs font-mono"
              />
            </div>
            {lines.map((line, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center">
                <input
                  required
                  value={line.account}
                  onChange={(e) => setLines(lines.map((l, j) => (j === i ? { ...l, account: e.target.value } : l)))}
                  placeholder={t(lang, 'الحساب', 'Account')}
                  className="vip-input col-span-5 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={line.debitDzd}
                  onChange={(e) => setLines(lines.map((l, j) => (j === i ? { ...l, debitDzd: e.target.value, creditDzd: e.target.value ? '' : l.creditDzd } : l)))}
                  placeholder={t(lang, 'مدين دج', 'Debit DZD')}
                  className="vip-input col-span-3 px-2 py-2 text-xs font-mono"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={line.creditDzd}
                  onChange={(e) => setLines(lines.map((l, j) => (j === i ? { ...l, creditDzd: e.target.value, debitDzd: e.target.value ? '' : l.debitDzd } : l)))}
                  placeholder={t(lang, 'دائن دج', 'Credit DZD')}
                  className="vip-input col-span-3 px-2 py-2 text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={lines.length <= 2}
                  onClick={() => setLines(lines.filter((_, j) => j !== i))}
                  className="col-span-1 p-1 text-rose-400 opacity-70 hover:opacity-100 disabled:opacity-20"
                  aria-label={t(lang, 'حذف السطر', 'Remove line')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setLines([...lines, { account: '', debitDzd: '', creditDzd: '' }])}
              className="px-3 py-1.5 rounded-lg text-xs vip-btn-secondary flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t(lang, 'إضافة سطر', 'Add line')}</span>
            </button>
            <div className="text-xs font-bold" dir="ltr">
              {t(lang, 'مدين', 'Debit')} {formatDzd(totals.debit, lang)} · {t(lang, 'دائن', 'Credit')}{' '}
              {formatDzd(totals.credit, lang)} ·{' '}
              <span className={balanced ? 'theme-emerald-text' : 'text-rose-400'}>
                {balanced
                  ? t(lang, 'متوازن ✓', 'Balanced ✓')
                  : `${t(lang, 'الفرق', 'Difference')} ${formatDzd(Math.abs(totals.diff), lang)}`}
              </span>
            </div>
            <button
              type="submit"
              disabled={!balanced || busy}
              className="w-full py-2.5 rounded-xl text-xs vip-btn-primary disabled:opacity-40"
            >
              {t(lang, 'تسجيل القيد المتوازن', 'Post balanced entry')}
            </button>
          </form>
        </div>

        {/* Journal list + trial balance */}
        <div className="xl:col-span-7 space-y-6">
          <div className="vip-surface-gold p-5 space-y-3">
            <h3 className="text-base font-extrabold">{t(lang, 'دفتر القيود المزدوجة (دج)', 'Double-entry journal (DZD)')}</h3>
            {overview.journalEntries.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'لا قيود بعد — سجّل أول قيد متوازن من النموذج.', 'No entries yet — post the first balanced entry.')}
              </p>
            ) : (
              <div className="space-y-2">
                {overview.journalEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl border"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-xs sm:text-sm">{entry.memoAr || entry.id}</div>
                      <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                        {entry.date} · <span dir="ltr">{money(entry.totalMinor)}</span>
                      </div>
                    </div>
                    <div className="mt-1.5 space-y-0.5 text-[11px]">
                      {entry.lines.map((line, i) => (
                        <div key={i} className="flex justify-between gap-2">
                          <span>{line.account}</span>
                          <span className="font-mono" dir="ltr">
                            {line.debitMinor > 0
                              ? `${t(lang, 'مدين', 'Dr')} ${money(line.debitMinor)}`
                              : `${t(lang, 'دائن', 'Cr')} ${money(line.creditMinor)}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="vip-surface-gold p-5 space-y-3">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <Scale className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'ميزان المراجعة (دج)', 'Trial balance (DZD)')}</span>
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="py-2.5 text-start">{t(lang, 'الحساب', 'Account')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'مدين', 'Debit')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'دائن', 'Credit')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'الرصيد', 'Net')}</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(tb.byAccount).map(([account, sums]) => (
                    <tr key={account} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-2.5 font-bold">{account}</td>
                      <td className="py-2.5 text-end font-mono" dir="ltr">{money(sums.debitMinor)}</td>
                      <td className="py-2.5 text-end font-mono" dir="ltr">{money(sums.creditMinor)}</td>
                      <td className="py-2.5 text-end font-mono font-bold" dir="ltr">{money(sums.debitMinor - sums.creditMinor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Budget vs actual (DZD) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 vip-surface-gold p-5 space-y-4">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <Wallet className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'ميزانية حساب (دج) — مخطط مقابل فعلي من القيود', 'Account budget (DZD) — planned vs journal actual')}</span>
          </h3>
          <form onSubmit={submitBudget} className="space-y-3">
            <input
              required
              value={budgetForm.account}
              onChange={(e) => setBudgetForm({ ...budgetForm, account: e.target.value })}
              placeholder={t(lang, 'الحساب (نفس اسم حساب القيد)', 'Account (same name as journal account)')}
              className="vip-input w-full px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                pattern="\d{4}-\d{2}"
                value={budgetForm.period}
                onChange={(e) => setBudgetForm({ ...budgetForm, period: e.target.value })}
                placeholder="YYYY-MM"
                className="vip-input px-3 py-2 text-xs font-mono"
              />
              <input
                required
                type="number"
                min={0}
                step="0.01"
                value={budgetForm.plannedDzd}
                onChange={(e) => setBudgetForm({ ...budgetForm, plannedDzd: e.target.value })}
                placeholder={t(lang, 'المخطط دج', 'Planned DZD')}
                className="vip-input px-3 py-2 text-xs font-mono font-bold"
              />
            </div>
            <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl text-xs vip-btn-primary disabled:opacity-40">
              {t(lang, 'حفظ الميزانية', 'Save budget')}
            </button>
          </form>
        </div>
        <div className="xl:col-span-8 vip-surface-gold p-5 space-y-3">
          <h3 className="text-base font-extrabold">{t(lang, 'الميزانية مقابل الفعلي (دج)', 'Budget vs actual (DZD)')}</h3>
          {overview.budgets.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا ميزانيات بعد.', 'No budgets yet.')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="py-2.5 text-start">{t(lang, 'الحساب', 'Account')}</th>
                    <th className="py-2.5 text-center">{t(lang, 'الفترة', 'Period')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'المخطط', 'Planned')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'الفعلي من القيود', 'Actual (journal)')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'الانحراف', 'Variance')}</th>
                    <th className="py-2.5 text-center">{t(lang, 'الاستهلاك', 'Used')}</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.budgets.map((b) => (
                    <tr key={b.id} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-2.5 font-bold">{b.account}</td>
                      <td className="py-2.5 text-center font-mono text-xs">{b.period}</td>
                      <td className="py-2.5 text-end font-mono" dir="ltr">{money(b.plannedMinor)}</td>
                      <td className="py-2.5 text-end font-mono" dir="ltr">{money(b.actualMinor)}</td>
                      <td className={`py-2.5 text-end font-mono font-bold ${b.varianceMinor >= 0 ? 'theme-emerald-text' : 'text-rose-400'}`} dir="ltr">
                        {money(b.varianceMinor)}
                      </td>
                      <td className="py-2.5 text-center font-mono text-xs" dir="ltr">
                        {b.usedPct == null ? '—' : `${b.usedPct}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Fixed assets + depreciation (DZD) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 vip-surface-gold p-5 space-y-4">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <Building className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'أصل ثابت جديد (دج) — اهتلاك خطي شهري', 'New fixed asset (DZD) — straight-line monthly')}</span>
          </h3>
          <form onSubmit={submitAsset} className="space-y-3">
            <input
              required
              value={assetForm.nameAr}
              onChange={(e) => setAssetForm({ ...assetForm, nameAr: e.target.value })}
              placeholder={t(lang, 'اسم الأصل', 'Asset name')}
              className="vip-input w-full px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                type="number"
                min={1}
                step="0.01"
                value={assetForm.costDzd}
                onChange={(e) => setAssetForm({ ...assetForm, costDzd: e.target.value })}
                placeholder={t(lang, 'التكلفة دج', 'Cost DZD')}
                className="vip-input px-2 py-2 text-xs font-mono font-bold"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                value={assetForm.salvageDzd}
                onChange={(e) => setAssetForm({ ...assetForm, salvageDzd: e.target.value })}
                placeholder={t(lang, 'المتبقية دج', 'Salvage DZD')}
                className="vip-input px-2 py-2 text-xs font-mono"
              />
              <input
                required
                type="number"
                min={1}
                value={assetForm.lifeMonths}
                onChange={(e) => setAssetForm({ ...assetForm, lifeMonths: e.target.value })}
                placeholder={t(lang, 'العمر (شهر)', 'Life (months)')}
                className="vip-input px-2 py-2 text-xs font-mono"
              />
            </div>
            <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl text-xs vip-btn-primary disabled:opacity-40">
              {t(lang, 'تسجيل الأصل', 'Register asset')}
            </button>
          </form>
          <div>
            <label className="block text-xs font-bold mb-1">{t(lang, 'فترة ترحيل الاهتلاك', 'Depreciation period')}</label>
            <input
              pattern="\d{4}-\d{2}"
              value={depPeriod}
              onChange={(e) => setDepPeriod(e.target.value)}
              className="vip-input w-full px-3 py-2 text-xs font-mono"
            />
          </div>
        </div>
        <div className="xl:col-span-8 vip-surface-gold p-5 space-y-3">
          <h3 className="text-base font-extrabold">{t(lang, 'الأصول الثابتة والاهتلاك (دج)', 'Fixed assets & depreciation (DZD)')}</h3>
          {overview.fixedAssets.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا أصول بعد.', 'No assets yet.')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="py-2.5 text-start">{t(lang, 'الأصل', 'Asset')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'التكلفة', 'Cost')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'قسط شهري', 'Monthly')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'المتراكم', 'Accumulated')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'القيمة الدفترية', 'Book value')}</th>
                    <th className="py-2.5 text-center">{t(lang, 'فترات مرحّلة', 'Posted')}</th>
                    <th className="py-2.5 text-end">{t(lang, 'ترحيل', 'Post')}</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.fixedAssets.map((a) => (
                    <tr key={a.id} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-2.5 font-bold">{a.nameAr}</td>
                      <td className="py-2.5 text-end font-mono" dir="ltr">{money(a.costMinor)}</td>
                      <td className="py-2.5 text-end font-mono" dir="ltr">{money(a.monthlyMinor)}</td>
                      <td className="py-2.5 text-end font-mono" dir="ltr">{money(a.accumulatedMinor)}</td>
                      <td className="py-2.5 text-end font-mono font-bold theme-emerald-text" dir="ltr">{money(a.bookValueMinor)}</td>
                      <td className="py-2.5 text-center font-mono text-xs" dir="ltr">{a.postedPeriods.length}</td>
                      <td className="py-2.5 text-end">
                        <button
                          onClick={() => postDepreciation(a.id)}
                          disabled={busy || a.postedPeriods.includes(depPeriod)}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold vip-btn-primary disabled:opacity-40"
                        >
                          {a.postedPeriods.includes(depPeriod)
                            ? t(lang, 'مرحّلة ✓', 'Posted ✓')
                            : t(lang, 'ترحيل الفترة', 'Post period')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
