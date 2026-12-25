import React, { useState } from 'react';
import {
  Check,
  Crown,
  Sparkles,
  Calculator,
  CreditCard,
  ShieldCheck,
  X,
  Lock,
  TrendingUp,
  Receipt,
} from 'lucide-react';
import type { AppState, SaasPlan } from '../types';
import { formatMoney } from '../lib/format';
import { t } from '../lib/i18n';
import { api } from '../lib/api';

interface BillingViewProps {
  state: AppState;
  onStatePatch: (patch: Partial<AppState>) => void;
  onNavigate: (tab: AppState extends never ? never : 'cloud') => void;
  onToast: (msg: string) => void;
}

export const VipBillingView: React.FC<BillingViewProps> = ({
  state,
  onStatePatch,
  onNavigate,
  onToast,
}) => {
  const { settings, plans } = state;
  const lang = settings.language;
  const currency = settings.currency;

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [checkoutPlan, setCheckoutPlan] = useState<SaasPlan | null>(null);
  const [gateway, setGateway] = useState<'chargily' | 'stripe'>('chargily');
  const [processing, setProcessing] = useState(false);
  const [lastInvoice, setLastInvoice] = useState<string | null>(null);

  // Interactive SaaS Revenue Simulator state
  const [simCustomers, setSimCustomers] = useState(150);
  const [simPriceUsd, setSimPriceUsd] = useState(45);
  const [simVipShare, setSimVipShare] = useState(25);
  const [simChurn, setSimChurn] = useState(2.1);

  const effectiveArpu = simPriceUsd * (1 + (simVipShare / 100) * 1.4);
  const projectedMrr = Math.round(simCustomers * effectiveArpu);
  const projectedArr = projectedMrr * 12;
  const annualInfraUsd = 1200; // Domain + cloud + API baseline
  const projectedAnnualProfit = Math.max(0, projectedArr - annualInfraUsd);
  const breakevenCustomers = Math.max(1, Math.ceil(100 / effectiveArpu)); // covers basic $100/mo infra

  const handleConfirmSubscribe = async () => {
    if (!checkoutPlan) return;
    setProcessing(true);
    try {
      const res = await api.createBillingCheckout({
        planId: checkoutPlan.id,
        gateway,
        billingCycle,
        customerEmail: state.auth.user.email,
      });
      onStatePatch({
        plans: res.plans,
        paymentTransactions: res.paymentTransactions,
        activity: res.activity,
        metrics: res.metrics,
      });
      setLastInvoice(`${res.transaction.invoiceNo} (${res.transaction.gatewayRef})`);
      setCheckoutPlan(null);
      onToast(
        t(
          lang,
          `تمت عملية الدفع عبر ${gateway === 'chargily' ? 'Chargily Pay (CIB / الذهبية)' : 'Stripe Global'}! رقم الفاتورة: ${res.transaction.invoiceNo}`,
          `Payment completed via ${gateway === 'chargily' ? 'Chargily Pay (CIB/Edahabia)' : 'Stripe Global'}! Invoice: ${res.transaction.invoiceNo}`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Billing Cycle Switch */}
      <div className="vip-hero-banner p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--accent-bright)' }}>
            <Crown className="w-4 h-4" />
            <span>{t(lang, 'نظام الفوترة والاشتراكات VIP SaaS', 'VIP SaaS Subscriptions & Billing Engine')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            {t(
              lang,
              'باقات مصممة لتعظيم الإيراد المتكرر (MRR)',
              'Tiered Pricing Engineered to Maximize MRR & LTV'
            )}
          </h2>
          <p className="text-xs sm:text-sm max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang,
              'تجربة محاكاة فعلية لترقية الاشتراك VIP ببوابات الدفع العالمية (Stripe) والمحلية في الجزائر (Chargily Pay — CIB والبطاقة الذهبية).',
              'Test live VIP subscription upgrades with global Stripe and Algerian Chargily Pay (CIB / Edahabia) — watch your MRR update immediately.'
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
          <button
            onClick={() => onNavigate('cloud')}
            className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1.5"
          >
            <span>⚙️ {t(lang, 'إعداد مفاتيح Chargily / Stripe و Supabase', 'Gateway Keys & Supabase Setup')}</span>
          </button>
          <div
            className="inline-flex rounded-xl p-1 border text-xs font-bold"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--accent-border)',
            }}
          >
            <button
              onClick={() => setBillingCycle('monthly')}
              className="px-3.5 py-2 rounded-lg transition-colors"
              style={{
                background: billingCycle === 'monthly' ? 'var(--accent-gradient)' : 'transparent',
                color: billingCycle === 'monthly' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
              }}
            >
              {t(lang, 'شهري', 'Monthly')}
            </button>
            <button
              onClick={() => setBillingCycle('yearly')}
              className="px-3.5 py-2 rounded-lg transition-colors flex items-center gap-1.5"
              style={{
                background: billingCycle === 'yearly' ? 'var(--accent-gradient)' : 'transparent',
                color: billingCycle === 'yearly' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
              }}
            >
              <span>{t(lang, 'سنوي VIP', 'Yearly VIP')}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/20">
                -20%
              </span>
            </button>
          </div>
        </div>
      </div>

      {lastInvoice && (
        <div
          className="p-4 rounded-2xl border flex items-center justify-between gap-3 text-sm"
          style={{
            background: 'rgba(16, 185, 129, 0.1)',
            borderColor: 'rgba(16, 185, 129, 0.35)',
          }}
        >
          <div className="flex items-center gap-2.5 theme-emerald-text font-bold">
            <Receipt className="w-5 h-5 shrink-0" />
            <span>
              {t(
                lang,
                `آخر عملية فوترة تجريبية ناجحة — رقم الفاتورة ${lastInvoice} (تم تحديث MRR وعدد المشتركين في لوحة القيادة)`,
                `Latest simulated VIP invoice ${lastInvoice} settled — MRR & subscriber count updated!`
              )}
            </span>
          </div>
        </div>
      )}

      {/* 4 VIP Pricing Tiers */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {plans.map((plan) => {
          const priceUsd = billingCycle === 'yearly' ? plan.priceYearlyUsd : plan.priceMonthlyUsd;
          const features = lang === 'ar' ? plan.featuresAr : plan.featuresEn;
          return (
            <div
              key={plan.id}
              className={`rounded-2xl p-5 flex flex-col justify-between relative transition-all vip-card-hover ${
                plan.vip || plan.popular ? 'vip-surface-gold' : 'vip-surface'
              }`}
              style={
                plan.code === 'VIP_DIAMOND'
                  ? {
                      borderColor: 'var(--accent-border-strong)',
                      boxShadow: '0 20px 50px -18px rgba(212, 175, 55, 0.28)',
                    }
                  : undefined
              }
            >
              {(plan.vip || plan.popular) && (
                <div className="absolute -top-3 end-4">
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-extrabold px-3 py-0.5 rounded-full"
                    style={{
                      background: 'var(--accent-gradient)',
                      color: 'var(--accent-btn-text)',
                    }}
                  >
                    {plan.vip ? <Crown className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                    {lang === 'ar' ? plan.badgeAr : plan.badgeEn}
                  </span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                      {lang === 'ar' ? plan.sectorTagAr : plan.sectorTagEn}
                    </span>
                    <h3 className="text-lg font-black mt-1">
                      {lang === 'ar' ? plan.nameAr : plan.nameEn}
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-md" style={{ background: 'var(--bg-surface-elevated)', color: 'var(--text-muted)' }}>
                    {plan.subscribers} {t(lang, 'مشترك', 'subs')}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline gap-1.5" dir="ltr">
                  <span
                    className={`text-3xl font-black font-mono ${plan.vip ? 'vip-gold-text' : ''}`}
                  >
                    {formatMoney(priceUsd, currency, lang)}
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    /{t(lang, 'شهر', 'mo')}
                  </span>
                </div>

                {currency !== 'DZD' && (
                  <div className="text-[11px] font-mono mt-1" style={{ color: 'var(--text-muted)' }}>
                    ≈{' '}
                    {Math.round(
                      billingCycle === 'yearly' ? plan.priceMonthlyDzd * 0.8 : plan.priceMonthlyDzd
                    ).toLocaleString()}{' '}
                    {t(lang, 'دج شهرياً عبر Chargily', 'DZD/mo via Chargily')}
                  </div>
                )}

                <div className="my-4 h-px" style={{ background: 'var(--border-subtle)' }} />

                <ul className="space-y-2.5 text-xs">
                  {features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check
                        className="w-4 h-4 shrink-0 mt-0.5"
                        style={{ color: plan.vip ? 'var(--accent-bright)' : '#34d399' }}
                      />
                      <span style={{ color: 'var(--text-secondary)' }}>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => setCheckoutPlan(plan)}
                className={`mt-6 w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold ${
                  plan.vip || plan.popular ? 'vip-btn-primary' : 'vip-btn-secondary'
                }`}
              >
                {plan.vip
                  ? t(lang, 'تفعيل تجريبي VIP', 'Simulate VIP Upgrade')
                  : t(lang, 'اشترك وجرّب الآن', 'Test Subscribe')}
              </button>
            </div>
          );
        })}
      </div>

      {/* Interactive SaaS MRR & Profit Simulator */}
      <div className="vip-surface-gold p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
            >
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold">
                {t(lang, 'حاسبة أرباح ونمو الـ SaaS التفاعلية', 'Interactive SaaS MRR & Profit Simulator')}
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(
                  lang,
                  'حرّك المؤشرات لتربح رؤية فورية كم يمكن لمشروعك تحقيق MRR وأرباح سنوية وكم عميلاً تحتاج لتغطية تكاليفك.',
                  'Adjust the sliders to forecast monthly MRR, annual ARR, net profit, and break-even subscribers.'
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Sliders */}
          <div className="lg:col-span-7 space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <span className="font-bold">{t(lang, 'عدد المشتركين النشطين', 'Active Subscribers')}</span>
                <span className="font-mono font-extrabold" style={{ color: 'var(--accent-bright)' }}>
                  {simCustomers} {t(lang, 'مشترك', 'subscribers')}
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={1000}
                step={10}
                value={simCustomers}
                onChange={(e) => setSimCustomers(Number(e.target.value))}
                className="w-full vip-range"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <span className="font-bold">{t(lang, 'متوسط سعر الاشتراك الأساسي', 'Base Monthly Subscription')}</span>
                <span className="font-mono font-extrabold" style={{ color: 'var(--accent-bright)' }} dir="ltr">
                  {formatMoney(simPriceUsd, currency, lang)} / {t(lang, 'شهر', 'mo')}
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={200}
                step={5}
                value={simPriceUsd}
                onChange={(e) => setSimPriceUsd(Number(e.target.value))}
                className="w-full vip-range"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="font-bold">{t(lang, 'نسبة مشتركي VIP', 'VIP Tier Share %')}</span>
                  <span className="font-mono font-extrabold theme-amber-text">{simVipShare}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={60}
                  value={simVipShare}
                  onChange={(e) => setSimVipShare(Number(e.target.value))}
                  className="w-full vip-range"
                />
              </div>

              <div>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="font-bold">{t(lang, 'معدل الإلغاء الشهري Churn', 'Monthly Churn Rate')}</span>
                  <span className="font-mono font-extrabold theme-emerald-text">{simChurn}%</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={8}
                  step={0.1}
                  value={simChurn}
                  onChange={(e) => setSimChurn(Number(e.target.value))}
                  className="w-full vip-range"
                />
              </div>
            </div>
          </div>

          {/* Results Box */}
          <div
            className="lg:col-span-5 p-5 rounded-2xl border grid grid-cols-2 gap-4"
            style={{
              background: 'var(--bg-surface-elevated)',
              borderColor: 'var(--accent-border)',
            }}
          >
            <div>
              <div className="text-xs flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                <TrendingUp className="w-3.5 h-3.5" />
                {t(lang, 'MRR المتوقع', 'Projected MRR')}
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono mt-1 vip-gold-text" dir="ltr">
                {formatMoney(projectedMrr, currency, lang)}
              </div>
            </div>

            <div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'ARR السنوي', 'Annual ARR')}
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono mt-1" dir="ltr">
                {formatMoney(projectedArr, currency, lang)}
              </div>
            </div>

            <div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'الربح السنوي الصافي*', 'Est. Net Annual Profit*')}
              </div>
              <div className="text-lg sm:text-xl font-black font-mono mt-1 theme-emerald-text" dir="ltr">
                {formatMoney(projectedAnnualProfit, currency, lang)}
              </div>
            </div>

            <div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'نقطة التعادل', 'Break-Even Point')}
              </div>
              <div className="text-lg sm:text-xl font-black font-mono mt-1">
                {breakevenCustomers} {t(lang, 'عملاء فقط', 'clients')}
              </div>
            </div>

            <div className="col-span-2 text-[11px] pt-2 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
              {t(
                lang,
                '*محسوب بعد خصم تكاليف البنية السحابية والنطاق التقديرية ($1,200/سنة قبل ضرائب ورسوم بوابات الدفع 2.5%).',
                '*After estimated cloud/domain overhead ($1,200/yr, before taxes & ~2.5% gateway fees).'
              )}
            </div>
          </div>
        </div>
      </div>

      {/* VIP Checkout Simulation Modal */}
      {checkoutPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div
            className="w-full max-w-md rounded-2xl border p-6 relative"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--accent-border-strong)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold flex items-center gap-2">
                <CreditCard className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'إتمام اشتراك VIP التجريبي', 'Simulate VIP Checkout')}</span>
              </h3>
              <button onClick={() => setCheckoutPlan(null)} className="p-1.5 rounded-lg opacity-75 hover:opacity-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className="p-4 rounded-xl border mb-4"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {t(lang, 'الباقة المختارة', 'Selected Tier')}
                  </div>
                  <div className="text-base font-black">
                    {lang === 'ar' ? checkoutPlan.nameAr : checkoutPlan.nameEn}
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-xl font-black font-mono vip-gold-text" dir="ltr">
                    {formatMoney(
                      billingCycle === 'yearly' ? checkoutPlan.priceYearlyUsd : checkoutPlan.priceMonthlyUsd,
                      currency,
                      lang
                    )}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {billingCycle === 'yearly' ? t(lang, 'دورة سنوية (-20%)', 'Yearly (-20%)') : t(lang, 'دورة شهرية', 'Monthly')}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 mb-5">
              <div className="text-xs font-bold">{t(lang, 'اختر بوابة الدفع للمحاكاة:', 'Select Payment Gateway:')}</div>
              <button
                type="button"
                onClick={() => setGateway('chargily')}
                className="w-full p-3 rounded-xl border text-start flex items-center justify-between transition-all"
                style={{
                  background: gateway === 'chargily' ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                  borderColor: gateway === 'chargily' ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                }}
              >
                <div>
                  <div className="text-sm font-extrabold">
                    🇩🇿 Chargily Pay — CIB & Edahabia
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {t(lang, 'الدفع بالبطاقة الذهبية وبطاقة CIB (الجزائر)', 'Algeria local DZD payments (CIB / Edahabia)')}
                  </div>
                </div>
                <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              </button>

              <button
                type="button"
                onClick={() => setGateway('stripe')}
                className="w-full p-3 rounded-xl border text-start flex items-center justify-between transition-all"
                style={{
                  background: gateway === 'stripe' ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                  borderColor: gateway === 'stripe' ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                }}
              >
                <div>
                  <div className="text-sm font-extrabold">💳 Stripe Global Checkout</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {t(lang, 'فيزا، ماستركارد، Apple Pay — دولي', 'Visa, Mastercard, Apple Pay — Worldwide')}
                  </div>
                </div>
                <Lock className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              </button>
            </div>

            <button
              onClick={handleConfirmSubscribe}
              disabled={processing}
              className="w-full py-3 rounded-xl text-sm vip-btn-primary flex items-center justify-center gap-2"
            >
              <Crown className="w-4 h-4" />
              <span>
                {processing
                  ? t(lang, 'جاري تأكيد الاشتراك...', 'Processing...')
                  : t(lang, 'تأكيد الاشتراك وتحديث MRR', 'Confirm VIP Subscription & Boost MRR')}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
