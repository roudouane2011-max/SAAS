import React, { useState } from 'react';
import {
  CreditCard,
  Wrench,
  Plus,
  Smartphone,
  Calendar,
  Banknote,
  User,
  Trash2,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import type { AppState, PhoneRepairStatus } from '../../types';
import { formatDzd, formatDzdFirst } from '../../lib/format';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';
import { POS_PAYMENT_LABELS } from '../../lib/commerceVerticals';

interface InstallmentsRepairProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

const REPAIR_STATUS_LABELS: Record<PhoneRepairStatus, { ar: string; fr: string; en: string; color: string }> = {
  received: { ar: 'مستلم بالورشة', fr: 'Reçu', en: 'Received', color: '#38bdf8' },
  diagnosing: { ar: 'قيد الفحص', fr: 'Diagnostic', en: 'Diagnosing', color: '#fbbf24' },
  repairing: { ar: 'جاري التصليح', fr: 'En Réparation', en: 'Repairing', color: '#fb923c' },
  ready: { ar: 'جاهز للتسليم', fr: 'Prêt', en: 'Ready', color: '#34d399' },
  delivered: { ar: 'تم التسليم', fr: 'Livré', en: 'Delivered', color: '#a3e635' },
  cancelled: { ar: 'ملغى', fr: 'Annulé', en: 'Cancelled', color: '#f87171' },
};

const NEXT_REPAIR_STATUS: Record<PhoneRepairStatus, PhoneRepairStatus | null> = {
  received: 'diagnosing',
  diagnosing: 'repairing',
  repairing: 'ready',
  ready: 'delivered',
  delivered: null,
  cancelled: null,
};

export const CommerceInstallmentsRepairView: React.FC<InstallmentsRepairProps> = ({
  state,
  onFullState,
  onToast,
}) => {
  const lang = state.settings.language;
  const isRtl = lang === 'ar';
  const NextArrow = isRtl ? ArrowLeft : ArrowRight;
  const { clients, retailProducts, bizflowInstallments, bizflowPhoneRepairs, commerceAnalytics } = state;

  const [subMode, setSubMode] = useState<'installments' | 'repairs'>('installments');
  const [busy, setBusy] = useState(false);

  // New Installment Contract Form
  const [instForm, setInstForm] = useState({
    clientId: '',
    clientName: '',
    clientPhone: '',
    productId: '',
    productNameAr: '',
    totalAmountDzd: 45000,
    downPaymentDzd: 10000,
    installmentsCount: 3,
    firstDueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    deductStock: true,
    notes: '',
  });

  // Quick payment amount per installment plan
  const [payAmountMap, setPayAmountMap] = useState<Record<string, number>>({});
  const [payMethodMap, setPayMethodMap] = useState<Record<string, 'cash' | 'cib' | 'edahabia' | 'card'>>({});

  // New Phone Repair Ticket Form
  const [repForm, setRepForm] = useState({
    clientName: '',
    clientPhone: '',
    deviceModel: '',
    imei: '',
    faultDescription: '',
    repairCostDzd: 4500,
    partsCostDzd: 2000,
    advanceDepositDzd: 0,
    warrantyDays: 30,
    technicianName: 'الفني طارق',
    spareProductId: '',
    notes: '',
  });

  const handleCreateInstallment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instForm.clientName.trim() || !instForm.productNameAr.trim()) return;
    setBusy(true);
    try {
      const res = await api.createInstallment({
        ...instForm,
        clientId: instForm.clientId || undefined,
        productId: instForm.productId || undefined,
        deductStock: Boolean(instForm.productId && instForm.deductStock),
        totalAmountDzd: Number(instForm.totalAmountDzd),
        downPaymentDzd: Number(instForm.downPaymentDzd),
        installmentsCount: Number(instForm.installmentsCount),
        verticalType: state.auth.tenant.shopVertical || 'wholesale',
      });
      onFullState({
        ...state,
        bizflowInstallments: res.bizflowInstallments,
        clients: res.clients,
        retailProducts: res.retailProducts || state.retailProducts,
        bizflowStockMovements: res.bizflowStockMovements || state.bizflowStockMovements,
        commerceAnalytics: res.commerceAnalytics,
      });
      setInstForm({
        ...instForm,
        clientName: '',
        clientPhone: '',
        productId: '',
        productNameAr: '',
        notes: '',
      });
      onToast(
        t(
          lang,
          `تم إنشاء عقد التقسيط ${res.installment.planNo} بنجاح ✓`,
          `Installment contract ${res.installment.planNo} created ✓`,
          `Contrat ${res.installment.planNo} créé ✓`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handlePayInstallment = async (planId: string, defaultAmount: number, isDzdPlan = true) => {
    setBusy(true);
    try {
      const amount = payAmountMap[planId] ?? defaultAmount;
      const method = payMethodMap[planId] || 'cash';
      const res = await api.payInstallment(planId, isDzdPlan ? { amountDzd: amount, method } : { amountUsd: amount, method });
      onFullState({
        ...state,
        bizflowInstallments: res.bizflowInstallments,
        clients: res.clients,
        commerceAnalytics: res.commerceAnalytics,
      });
      onToast(
        t(
          lang,
          `تم تحصيل دفعة ${isDzdPlan ? formatDzd(amount, lang) : `$${amount} (قديم)`} (${POS_PAYMENT_LABELS[method][lang]}) ✓`,
          `Collected ${isDzdPlan ? formatDzd(amount, lang) : `$${amount} (legacy)`} installment ✓`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repForm.clientName.trim() || !repForm.deviceModel.trim() || !repForm.faultDescription.trim()) return;
    setBusy(true);
    try {
      const res = await api.createPhoneRepair({
        ...repForm,
        repairCostDzd: Number(repForm.repairCostDzd),
        partsCostDzd: Number(repForm.partsCostDzd),
        advanceDepositDzd: Number(repForm.advanceDepositDzd),
        warrantyDays: Number(repForm.warrantyDays),
        spareProductId: repForm.spareProductId || undefined,
      });
      onFullState({
        ...state,
        bizflowPhoneRepairs: res.bizflowPhoneRepairs,
        commerceAnalytics: res.commerceAnalytics,
      });
      setRepForm({
        ...repForm,
        clientName: '',
        clientPhone: '',
        deviceModel: '',
        imei: '',
        faultDescription: '',
        notes: '',
      });
      onToast(
        t(
          lang,
          `تم فتح تذكرة صيانة الهاتف ${res.repair.ticketNo} بنجاح 🛠️`,
          `Repair ticket ${res.repair.ticketNo} opened ✓`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleAdvanceRepair = async (repairId: string, nextStatus: PhoneRepairStatus) => {
    setBusy(true);
    try {
      const res = await api.updatePhoneRepair(repairId, { status: nextStatus });
      onFullState({
        ...state,
        bizflowPhoneRepairs: res.bizflowPhoneRepairs,
        retailSales: res.retailSales,
        retailProducts: res.retailProducts,
        bizflowStockMovements: res.bizflowStockMovements,
        commerceAnalytics: res.commerceAnalytics,
        metrics: res.metrics,
      });
      onToast(
        res.sale
          ? t(lang, `تم تسليم الهاتف وإصدار فاتورة الصيانة ${res.sale.invoiceNo} تلقائياً ✓`, `Phone delivered & invoice ${res.sale.invoiceNo} issued ✓`)
          : t(lang, `تم تحديث حالة الصيانة إلى: ${REPAIR_STATUS_LABELS[nextStatus][lang]} ✓`, `Repair status updated ✓`)
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Mode Switcher + KPI Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 vip-surface-gold p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="inline-flex gap-1.5 p-1 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => setSubMode('installments')}
                className="px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all"
                style={{
                  background: subMode === 'installments' ? 'var(--accent-gradient)' : 'transparent',
                  color: subMode === 'installments' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                }}
              >
                <CreditCard className="w-4 h-4" />
                <span>{t(lang, `البيع بالتقسيط والأقساط (${bizflowInstallments.length})`, `Installment Plans (${bizflowInstallments.length})`, `Ventes à Tempérament (${bizflowInstallments.length})`)}</span>
              </button>
              <button
                type="button"
                onClick={() => setSubMode('repairs')}
                className="px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all"
                style={{
                  background: subMode === 'repairs' ? 'var(--accent-gradient)' : 'transparent',
                  color: subMode === 'repairs' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                }}
              >
                <Wrench className="w-4 h-4" />
                <span>{t(lang, `ورشة تصليح الهواتف (${bizflowPhoneRepairs.length})`, `Phone Repair Workshop (${bizflowPhoneRepairs.length})`, `Atelier Réparation (${bizflowPhoneRepairs.length})`)}</span>
              </button>
            </div>
          </div>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {subMode === 'installments'
              ? t(
                  lang,
                  'أدر عقود البيع بالتقسيط (المكتبات، الجملة، الهواتف، الألبسة...) مع العربون، مواعيد الاستحقاق، تحصيل الأقساط، والمزامنة الفورية مع ديون العملاء CRM.',
                  'Manage installment sales across any shop vertical with down payments, due dates, instant installment collection & CRM balance sync.'
                )
              : t(
                  lang,
                  'نظام متكامل لمحلات بيع الهواتف وتصليحها: استلام الهاتف بـ IMEI، وصف العطل، تسبيق الزبون، تتبع مراحل الصيانة، وخصم قطع الغيار وإصدار الفاتورة عند التسليم.',
                  'Built for mobile phone sales & repair shops: IMEI intake, fault tracking, deposit, repair pipeline, spare-part stock deduction & instant invoice on delivery.'
                )}
          </p>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-3">
          <div className="vip-surface-gold p-4">
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'متبقي أقساط لدى الزبائن', 'Open Installments Balance')}</div>
            <div className="text-xl font-black font-mono mt-1 text-amber-400" dir="ltr">
              {formatDzdFirst(commerceAnalytics?.totalInstallmentRemainingDzd, commerceAnalytics?.totalInstallmentRemainingUsd ?? 0, lang)}
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {commerceAnalytics?.activeInstallmentsCount ?? 0} {t(lang, 'عقود تقسيط نشطة', 'active plans')}
            </div>
          </div>
          <div className="vip-surface-gold p-4">
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'هواتف قيد الصيانة بالورشة', 'Active Phone Repairs')}</div>
            <div className="text-xl font-black font-mono mt-1" style={{ color: 'var(--accent-bright)' }}>
              {commerceAnalytics?.openRepairsCount ?? 0} / {bizflowPhoneRepairs.length}
            </div>
            <div className="text-[11px] mt-0.5 text-emerald-400">
              {bizflowPhoneRepairs.filter((r) => r.status === 'ready').length} {t(lang, 'جاهزة للتسليم الآن', 'ready for pickup')}
            </div>
          </div>
        </div>
      </div>

      {/* INSTALLMENTS VIEW */}
      {subMode === 'installments' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Create New Installment Plan */}
          <div className="xl:col-span-5 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <CreditCard className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'إنشاء عقد بيع بالتقسيط جديد', 'New Installment Sale Contract', 'Nouveau Contrat à Tempérament')}</span>
            </h3>

            <form onSubmit={handleCreateInstallment} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'اختيار عميل CRM (اختياري)', 'CRM Client (optional)')}</label>
                  <select
                    value={instForm.clientId}
                    onChange={(e) => {
                      const cl = clients.find((c) => c.id === e.target.value);
                      setInstForm({
                        ...instForm,
                        clientId: e.target.value,
                        clientName: cl ? cl.name : instForm.clientName,
                        clientPhone: cl?.phone || instForm.clientPhone,
                      });
                    }}
                    className="vip-input w-full px-2.5 py-2 text-xs"
                  >
                    <option value="">{t(lang, 'إدخال يدوي', 'Manual entry')}</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'اسم الزبون *', 'Client Name *')}</label>
                  <input
                    required
                    value={instForm.clientName}
                    onChange={(e) => setInstForm({ ...instForm, clientName: e.target.value })}
                    placeholder={t(lang, 'مثال: أحمد بن يوسف', 'e.g. Ahmed Benyoucef')}
                    className="vip-input w-full px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'رقم الهاتف', 'Phone')}</label>
                  <input
                    value={instForm.clientPhone}
                    onChange={(e) => setInstForm({ ...instForm, clientPhone: e.target.value })}
                    placeholder="0660..."
                    className="vip-input w-full px-2.5 py-2 text-xs font-mono"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'اختيار صنف من المخزون (اختياري)', 'Catalog Item (optional)')}</label>
                  <select
                    value={instForm.productId}
                    onChange={(e) => {
                      const p = retailProducts.find((x) => x.id === e.target.value);
                      setInstForm({
                        ...instForm,
                        productId: e.target.value,
                        productNameAr: p ? p.nameAr : instForm.productNameAr,
                        totalAmountDzd: p?.sellPriceDzd ? p.sellPriceDzd : instForm.totalAmountDzd,
                      });
                    }}
                    className="vip-input w-full px-2.5 py-2 text-xs"
                  >
                    <option value="">{t(lang, 'بضاعة / سلعة حرة', 'Custom Item')}</option>
                    {retailProducts.map((p) => (
                      <option key={p.id} value={p.id}>{p.nameAr} ({formatDzdFirst(p.sellPriceDzd, p.sellPriceUsd, lang)})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">{t(lang, 'السلعة / موضوع عقد التقسيط *', 'Item / Contract Subject *')}</label>
                <input
                  required
                  value={instForm.productNameAr}
                  onChange={(e) => setInstForm({ ...instForm, productNameAr: e.target.value })}
                  placeholder={t(lang, 'مثال: هاتف ذكي Samsung A55 / كتب مدرسية بالجملة / أجهزة منزلية', 'e.g. Samsung A55 / School Books Bulk')}
                  className="vip-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'الإجمالي (دج)', 'Total (دج)')}</label>
                  <input type="number" min={1} step="1" value={instForm.totalAmountDzd} onChange={(e) => setInstForm({ ...instForm, totalAmountDzd: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'العربون (دج)', 'Down Pay (دج)')}</label>
                  <input type="number" min={0} step="1" value={instForm.downPaymentDzd} onChange={(e) => setInstForm({ ...instForm, downPaymentDzd: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'عدد الأقساط', 'Months')}</label>
                  <input type="number" min={1} max={36} value={instForm.installmentsCount} onChange={(e) => setInstForm({ ...instForm, installmentsCount: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 font-mono" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'أول تاريخ استحقاق', 'First Due Date')}</label>
                  <input type="date" value={instForm.firstDueDate} onChange={(e) => setInstForm({ ...instForm, firstDueDate: e.target.value })} className="vip-input w-full px-2.5 py-1.5 font-mono" />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 cursor-pointer pb-1.5">
                    <input type="checkbox" checked={instForm.deductStock} onChange={(e) => setInstForm({ ...instForm, deductStock: e.target.checked })} />
                    <span className="font-bold text-[11px]">{t(lang, 'خصم من المخزون تلقائياً', 'Deduct stock automatically')}</span>
                  </label>
                </div>
              </div>

              {/* Live Calculation Box */}
              <div className="p-3 rounded-xl border flex items-center justify-between text-xs" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
                <div>
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{t(lang, 'المتبقي بعد العربون:', 'Remaining after down payment:')}</div>
                  <div className="font-black font-mono text-sm" dir="ltr">
                    {formatDzd(Math.max(0, instForm.totalAmountDzd - instForm.downPaymentDzd), lang)}
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{t(lang, 'قيمة القسط الشهري:', 'Monthly Installment:')}</div>
                  <div className="font-black font-mono text-sm text-emerald-400" dir="ltr">
                    {formatDzd(
                      Math.round((Math.max(0, instForm.totalAmountDzd - instForm.downPaymentDzd) / Math.max(1, instForm.installmentsCount)) * 100) / 100,
                      lang
                    )}
                  </div>
                </div>
              </div>

              <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl font-extrabold vip-btn-primary flex items-center justify-center gap-1.5">
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'تسجيل عقد التقسيط ✓', 'Create Installment Contract ✓', 'Enregistrer le Contrat ✓')}</span>
              </button>
            </form>
          </div>

          {/* Active Installment Plans List & 1-Click Collect */}
          <div className="xl:col-span-7 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold">{t(lang, 'سجل عقود التقسيط والتحصيل الفوري', 'Installment Contracts & Instant Collection')}</h3>
            <div className="space-y-3 max-h-[540px] overflow-y-auto pe-1">
              {bizflowInstallments.map((plan) => {
                const isDzdPlan = Number(plan.totalAmountDzd || 0) > 0;
                const pct = isDzdPlan
                  ? Math.min(100, Math.round((Number(plan.paidAmountDzd || 0) / Number(plan.totalAmountDzd)) * 100))
                  : plan.totalAmountUsd > 0 ? Math.min(100, Math.round((plan.paidAmountUsd / plan.totalAmountUsd) * 100)) : 100;
                const isDone = plan.status === 'completed' || (isDzdPlan ? Number(plan.remainingDzd || 0) <= 0 : plan.remainingUsd <= 0);
                const nextPayAmt = isDzdPlan
                  ? Math.min(Number(plan.remainingDzd || 0), Number(plan.installmentAmountDzd || 0))
                  : Math.min(plan.remainingUsd, plan.installmentAmountUsd);
                return (
                  <div key={plan.id} className="p-4 rounded-2xl border space-y-3 text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-black" style={{ color: 'var(--accent-bright)' }}>{plan.planNo}</span>
                          <span className="font-extrabold text-sm">{plan.clientName}</span>
                          {plan.clientPhone && <span className="font-mono text-[11px] opacity-70" dir="ltr">📞 {plan.clientPhone}</span>}
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          {plan.productNameAr} {plan.invoiceNo ? `(${plan.invoiceNo})` : ''}
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${isDone ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-300'}`}>
                        {isDone ? t(lang, 'مسدد بالكامل ✓', 'Paid in Full ✓') : t(lang, 'نشط — جاري السداد', 'Active')}
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span>
                          {t(lang, 'المدفوع:', 'Paid:')} <strong className="font-mono text-emerald-400">{formatDzdFirst(plan.paidAmountDzd, plan.paidAmountUsd, lang)}</strong> / {formatDzdFirst(plan.totalAmountDzd, plan.totalAmountUsd, lang)}
                        </span>
                        <span>
                          {t(lang, 'المتبقي:', 'Remaining:')} <strong className="font-mono text-amber-400">{formatDzdFirst(plan.remainingDzd, plan.remainingUsd, lang)}</strong>
                        </span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface-elevated)' }}>
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: 'var(--accent-gradient)' }} />
                      </div>
                      <div className="flex justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        <span>{t(lang, 'الأقساط المسددة:', 'Paid installments:')} {plan.paidInstallmentsCount} / {plan.installmentsCount} ({formatDzdFirst(plan.installmentAmountDzd, plan.installmentAmountUsd, lang)}/{t(lang, 'شهر', 'mo')})</span>
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {t(lang, 'الاستحقاق:', 'Due:')} {plan.nextDueDate}</span>
                      </div>
                    </div>

                    {/* Collect Installment Action Row */}
                    {!isDone && (
                      <div className="pt-2 border-t flex items-center gap-2 flex-wrap" style={{ borderColor: 'var(--border-subtle)' }}>
                        <input
                          type="number"
                          min={1}
                          step="0.5"
                          value={payAmountMap[plan.id] ?? nextPayAmt}
                          onChange={(e) => setPayAmountMap({ ...payAmountMap, [plan.id]: Number(e.target.value) })}
                          className="vip-input w-24 px-2.5 py-1 text-xs font-mono"
                        />
                        <select
                          value={payMethodMap[plan.id] || 'cash'}
                          onChange={(e) => setPayMethodMap({ ...payMethodMap, [plan.id]: e.target.value as 'cash' | 'cib' | 'edahabia' | 'card' })}
                          className="vip-input px-2.5 py-1 text-xs font-bold"
                        >
                          <option value="cash">{POS_PAYMENT_LABELS.cash[lang]}</option>
                          <option value="cib">{POS_PAYMENT_LABELS.cib[lang]}</option>
                          <option value="edahabia">{POS_PAYMENT_LABELS.edahabia[lang]}</option>
                          <option value="card">{POS_PAYMENT_LABELS.card[lang]}</option>
                        </select>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handlePayInstallment(plan.id, nextPayAmt, isDzdPlan)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold vip-btn-primary flex items-center gap-1"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          <span>{t(lang, 'تحصيل قسط الآن ✓', 'Collect Installment ✓', 'Encaisser ✓')}</span>
                        </button>
                      </div>
                    )}

                    {plan.paymentHistory?.length > 0 && (
                      <div className="text-[10px] pt-1 flex items-center gap-2 flex-wrap" style={{ color: 'var(--text-muted)' }}>
                        <span className="font-bold">{t(lang, 'آخر الدفعات:', 'History:')}</span>
                        {plan.paymentHistory.slice(-3).map((h) => (
                          <span key={h.id} className="px-1.5 py-0.5 rounded font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>
                            {h.paidAt}: {Number(h.amountDzd || 0) > 0 ? formatDzd(Number(h.amountDzd), lang) : `$${h.amountUsd} (قديم)`} ({h.method})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE PHONE REPAIR WORKSHOP VIEW */}
      {subMode === 'repairs' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* New Repair Ticket Form */}
          <div className="xl:col-span-5 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <Wrench className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'استلام هاتف للتصليح — فتح تذكرة ورشة', 'Phone Repair Intake Ticket', 'Nouveau Ticket Réparation Mobile')}</span>
            </h3>

            <form onSubmit={handleCreateRepair} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'اسم الزبون *', 'Customer Name *')}</label>
                  <input required value={repForm.clientName} onChange={(e) => setRepForm({ ...repForm, clientName: e.target.value })} className="vip-input w-full px-2.5 py-2" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'رقم الهاتف', 'Phone')}</label>
                  <input value={repForm.clientPhone} onChange={(e) => setRepForm({ ...repForm, clientPhone: e.target.value })} placeholder="0770..." className="vip-input w-full px-2.5 py-2 font-mono" dir="ltr" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'نوع وموديل الهاتف *', 'Device Model *')}</label>
                  <input required value={repForm.deviceModel} onChange={(e) => setRepForm({ ...repForm, deviceModel: e.target.value })} placeholder="Samsung A54 / iPhone 14..." className="vip-input w-full px-2.5 py-2" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'رقم IMEI / التسلسلي', 'IMEI / Serial')}</label>
                  <input value={repForm.imei} onChange={(e) => setRepForm({ ...repForm, imei: e.target.value })} placeholder="356789..." className="vip-input w-full px-2.5 py-2 font-mono" dir="ltr" />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">{t(lang, 'وصف العطل المشخّص *', 'Fault Description *')}</label>
                <input required value={repForm.faultDescription} onChange={(e) => setRepForm({ ...repForm, faultDescription: e.target.value })} placeholder={t(lang, 'كسر شاشة، تبديل بطارية، منفذ شحن، لا يشحن...', 'Broken screen, battery replacement...')} className="vip-input w-full px-3 py-2" />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'أجرة التصليح (دج)', 'Repair Price (دج)')}</label>
                  <input type="number" min={0} value={repForm.repairCostDzd} onChange={(e) => setRepForm({ ...repForm, repairCostDzd: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'تكلفة القطعة (دج)', 'Part Cost (دج)')}</label>
                  <input type="number" min={0} value={repForm.partsCostDzd} onChange={(e) => setRepForm({ ...repForm, partsCostDzd: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'التسبيق (دج)', 'Deposit (دج)')}</label>
                  <input type="number" min={0} value={repForm.advanceDepositDzd} onChange={(e) => setRepForm({ ...repForm, advanceDepositDzd: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 font-mono" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'الفني المسؤول', 'Technician')}</label>
                  <input value={repForm.technicianName} onChange={(e) => setRepForm({ ...repForm, technicianName: e.target.value })} className="vip-input w-full px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'ضمان الإصلاح (يوم)', 'Warranty (days)')}</label>
                  <input type="number" min={0} value={repForm.warrantyDays} onChange={(e) => setRepForm({ ...repForm, warrantyDays: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'قطعة غيار من المخزن', 'Spare Part SKU')}</label>
                  <select value={repForm.spareProductId} onChange={(e) => setRepForm({ ...repForm, spareProductId: e.target.value })} className="vip-input w-full px-2 py-1.5">
                    <option value="">{t(lang, 'بدون خصم مخزون', 'None')}</option>
                    {retailProducts.map((p) => (
                      <option key={p.id} value={p.id}>{p.nameAr} ({p.stock})</option>
                    ))}
                  </select>
                </div>
              </div>

              <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl font-extrabold vip-btn-primary flex items-center justify-center gap-1.5">
                <Smartphone className="w-4 h-4" />
                <span>{t(lang, 'فتح تذكرة صيانة وطباعة وصل استلام ✓', 'Open Repair Ticket ✓', 'Ouvrir Ticket Réparation ✓')}</span>
              </button>
            </form>
          </div>

          {/* Active Repair Workshop Board */}
          <div className="xl:col-span-7 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold">{t(lang, 'لوحة متابعة ورشة تصليح الهواتف', 'Phone Repair Workshop Pipeline')}</h3>
            <div className="space-y-3 max-h-[540px] overflow-y-auto pe-1">
              {bizflowPhoneRepairs.map((rep) => {
                const stMeta = REPAIR_STATUS_LABELS[rep.status];
                const nextSt = NEXT_REPAIR_STATUS[rep.status];
                const isDzdRep = Number(rep.repairCostDzd || 0) > 0;
                const dueOnDelivery = isDzdRep
                  ? Math.max(0, Number(rep.repairCostDzd || 0) - Number(rep.advanceDepositDzd || 0))
                  : Math.max(0, rep.repairCostUsd - rep.advanceDepositUsd);
                return (
                  <div key={rep.id} className="p-4 rounded-2xl border space-y-2.5 text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-black" style={{ color: 'var(--accent-bright)' }}>{rep.ticketNo}</span>
                          <span className="font-extrabold text-sm flex items-center gap-1">
                            <Smartphone className="w-3.5 h-3.5" /> {rep.deviceModel}
                          </span>
                          {rep.imei && <span className="font-mono text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-surface-elevated)' }}>IMEI: {rep.imei}</span>}
                        </div>
                        <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                          <User className="w-3 h-3 inline me-1" />{rep.clientName} {rep.clientPhone ? `(${rep.clientPhone})` : ''} • <strong>{t(lang, 'العطل:', 'Fault:')}</strong> {rep.faultDescription}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-black" style={{ background: `${stMeta.color}22`, color: stMeta.color }}>
                        {stMeta[lang]}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="flex items-center gap-3 flex-wrap">
                        <span>{t(lang, 'الأجرة:', 'Fee:')} <strong className="font-mono" dir="ltr">{formatDzdFirst(rep.repairCostDzd, rep.repairCostUsd, lang)}</strong></span>
                        {(Number(rep.advanceDepositDzd || 0) > 0 || rep.advanceDepositUsd > 0) && <span className="text-emerald-400">{t(lang, 'التسبيق:', 'Dep:')} <strong className="font-mono" dir="ltr">{formatDzdFirst(rep.advanceDepositDzd, rep.advanceDepositUsd, lang)}</strong></span>}
                        <span className="text-amber-300">{t(lang, 'عند التسليم:', 'Due:')} <strong className="font-mono" dir="ltr">{isDzdRep ? formatDzd(dueOnDelivery, lang) : `$${dueOnDelivery} (قديم)`}</strong></span>
                        <span className="opacity-70">👨‍🔧 {rep.technicianName} • 🛡️ {rep.warrantyDays} {t(lang, 'يوم', 'd')}</span>
                        {rep.deliveredInvoiceNo && <span className="font-mono text-emerald-400">🧾 {rep.deliveredInvoiceNo}</span>}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {nextSt && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAdvanceRepair(rep.id, nextSt)}
                            className="px-3 py-1 rounded-lg text-[11px] font-bold vip-btn-primary flex items-center gap-1"
                          >
                            <span>
                              {nextSt === 'delivered'
                                ? t(lang, 'تسليم وإصدار فاتورة 🧾', 'Deliver & Invoice 🧾')
                                : `${t(lang, 'نقل إلى:', 'Move to:')} ${REPAIR_STATUS_LABELS[nextSt][lang]}`}
                            </span>
                            <NextArrow className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await api.deletePhoneRepair(rep.id);
                              onFullState({ ...state, bizflowPhoneRepairs: res.bizflowPhoneRepairs, commerceAnalytics: res.commerceAnalytics });
                            } catch (err) {
                              onToast(err instanceof Error ? err.message : 'Error');
                            }
                          }}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
