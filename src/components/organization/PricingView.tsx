import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgePercent,
  Calculator,
  Check,
  Gem,
  GraduationCap,
  Minus,
  ShoppingBag,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import type {
  Language,
  NavTab,
  PlanRecommendation,
  PricingAddon,
  PricingQuote,
  ProductComparison,
  ProductSummary,
} from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

const fmtDzd = (n: number) => Number(n || 0).toLocaleString('en-US');

const PRODUCT_ICONS: Record<string, React.ReactNode> = {
  retail: <ShoppingBag className="w-6 h-6" />,
  schools: <GraduationCap className="w-6 h-6" />,
  accounting: <Calculator className="w-6 h-6" />,
  clinics: <Stethoscope className="w-6 h-6" />,
  allinone: <Gem className="w-6 h-6" />,
};

interface Props {
  lang: Language;
  onToast: (msg: string) => void;
  onNavigate?: (tab: NavTab) => void;
  onRequireAuth?: () => void;
}

/**
 * Phase 8K — Public customer pricing page: pick a product, compare EVERY
 * Basic vs Premium feature (limits included), then tailor the price with
 * % add-ons + promo codes via the live quote engine, or let the advisor
 * recommend a plan from your declared needs.
 */
export function PricingView({ lang, onToast, onNavigate, onRequireAuth }: Props) {
  const tr = (ar: string, en: string, fr: string) => t(lang, ar, en, fr);
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [comparison, setComparison] = useState<ProductComparison | null>(null);
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('yearly');
  const [chosenTier, setChosenTier] = useState('premium');
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [promoCode, setPromoCode] = useState('');
  const [quote, setQuote] = useState<PricingQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [needs, setNeeds] = useState({ users: '5', branches: '1', invoicesMonthly: '500' });
  const [desiredAddons, setDesiredAddons] = useState<string[]>([]);
  const [recommendation, setRecommendation] = useState<PlanRecommendation | null>(null);
  const [busy, setBusy] = useState(false);
  const totalizerRef = useRef<HTMLDivElement | null>(null);

  const toggleKey = (list: string[], k: string) =>
    list.includes(k) ? list.filter((x) => x !== k) : [...list, k];

  useEffect(() => {
    (async () => {
      try {
        const r = await api.getPublicProducts();
        setProducts(r.products);
        const first = r.products.find((p) => p.key === 'retail') || r.products[0];
        if (first) setSelectedKey(first.key);
      } catch {
        setProducts([]);
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedKey) return;
    (async () => {
      try {
        const r = await api.getPublicProduct(selectedKey);
        setComparison(r.comparison);
        setSelectedAddons([]);
        setPromoCode('');
        setQuote(null);
        setQuoteError(null);
        setRecommendation(null);
        setDesiredAddons([]);
        setChosenTier('premium');
      } catch {
        setComparison(null);
      }
    })();
  }, [selectedKey]);

  useEffect(() => {
    if (!selectedKey) return;
    let cancelled = false;
    (async () => {
      try {
        const code = promoCode.trim();
        const r = await api.quotePublicPricing({
          productKey: selectedKey,
          tierKey: chosenTier,
          addonKeys: selectedAddons,
          promoCode: code.length >= 2 ? code : undefined,
        });
        if (!cancelled) {
          setQuote(r.quote);
          setQuoteError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setQuote(null);
          setQuoteError(err instanceof Error ? err.message : 'خطأ في التسعير');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedKey, chosenTier, selectedAddons, promoCode]);

  const productAddons = useMemo<PricingAddon[]>(() => {
    if (!comparison) return [];
    const keys = Array.from(new Set(comparison.rows.filter((r) => r.addonKey).map((r) => r.addonKey as string)));
    return comparison.addons.filter((a) => keys.includes(a.key));
  }, [comparison]);

  const chosenTierInfo = comparison?.tiers.find((x) => x.key === chosenTier) || comparison?.tiers[0];
  const priceFor = (monthly: number) => (period === 'monthly' ? monthly : monthly * 12);
  const periodSuffix = period === 'monthly' ? tr('/شهر', '/mo', '/mois') : tr('/سنة', '/yr', '/an');
  const cur = tr('دج', 'DZD', 'DA');

  const handleRecommend = async () => {
    setBusy(true);
    try {
      const r = await api.recommendPlan({
        productKey: selectedKey,
        needs: {
          users: Number(needs.users) || 1,
          branches: Number(needs.branches) || 1,
          invoicesMonthly: Number(needs.invoicesMonthly) || 0,
          desiredAddonKeys: desiredAddons,
        },
      });
      setRecommendation(r.recommendation);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'خطأ');
    } finally {
      setBusy(false);
    }
  };

  const [submitting, setSubmitting] = useState(false);

  const handleStartSubscription = async () => {
    if (!quote || submitting) return;
    // Phase 8Q — visitor funnel: pricing is public, checkout needs a session.
    if (!api.hasSessionToken()) {
      onToast(tr('سجّل الدخول أولاً لإتمام الاشتراك — بدخولك بحساب مؤسستك يصبح هذا الطلب جاهزاً للدفع فوراً', 'Sign in first to complete your subscription — with your organization account this request becomes payable immediately', 'Connectez-vous d’abord pour finaliser — votre demande devient payable immédiatement'));
      onRequireAuth?.();
      return;
    }
    setSubmitting(true);
    try {
      await api.createCheckoutIntent({
        productKey: selectedKey,
        tierKey: chosenTier,
        addonKeys: selectedAddons,
        promoCode: promoCode.trim() || undefined,
        period,
        gateway: 'chargily',
      });
      onToast(tr('تم تجهيز طلب اشتراكك — أكمل الدفع الآن في صفحة الباقات', 'Your subscription request is ready — complete payment in Billing', 'Votre demande est prête — finalisez le paiement dans Facturation'));
      onNavigate?.('billing');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ';
      if (/\(401\)|401/.test(msg)) {
        onToast(tr('انتهت الجلسة — سجّل الدخول مجدداً لإتمام الاشتراك', 'Session expired — sign in again to complete your subscription', 'Session expirée — reconnectez-vous'));
        onRequireAuth?.();
      } else {
        onToast(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const applyRecommendation = () => {
    if (!recommendation) return;
    setChosenTier(recommendation.tierKey);
    setSelectedAddons([...recommendation.addonKeys]);
    onToast(tr('طُبّقت التوصية على الحاسبة', 'Recommendation applied to the calculator', 'Recommandation appliquée au calculateur'));
    totalizerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const renderCell = (row: ProductComparison['rows'][number], tierKey: string) => {
    const v = row.values[tierKey];
    if (row.kind === 'limit') {
      return (
        <span className="font-mono font-bold text-[12px]" dir="ltr" style={{ color: 'var(--text-primary)' }}>
          {fmtDzd(Number(v))}
        </span>
      );
    }
    if (row.addonKey) {
      const on = selectedAddons.includes(row.addonKey);
      return (
        <button
          type="button"
          onClick={() => setSelectedAddons((cur2) => toggleKey(cur2, row.addonKey as string))}
          className={`px-2 py-1 min-h-[28px] inline-flex items-center rounded-full text-[11px] font-bold border transition ${
            on ? 'bg-amber-500/20 text-amber-300 border-amber-400/50' : 'border-slate-400/30'
          }`}
          style={on ? undefined : { color: 'var(--text-secondary)' }}
          title={tr('اضغط لإضافة/إزالة هذا الخيار من السعر', 'Click to add/remove from price', 'Cliquez pour ajouter ou retirer du prix')}
        >
          {tr('إضافة', 'Add-on', 'Option')} <span dir="ltr">+{row.addonPercent}%</span>
        </button>
      );
    }
    if (v === true)
      return (
        <>
          <Check className="w-4 h-4 inline" style={{ color: 'var(--success)' }} aria-hidden="true" />
          <span className="sr-only">{tr('مشمول', 'Included', 'Inclus')}</span>
        </>
      );
    return (
      <>
        <Minus className="w-4 h-4 inline" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
        <span className="sr-only">{tr('غير مشمول', 'Not included', 'Non inclus')}</span>
      </>
    );
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* Header */}
      <div className="text-center space-y-1.5 pt-2">
        <h2 className="text-2xl font-black" style={{ color: 'var(--text-primary)' }}>
          {tr('أسعار EL GOLEA CLOUD', 'EL GOLEA CLOUD Pricing', 'Tarifs EL GOLEA CLOUD')}
        </h2>
        <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
          {tr(
            'اختر منتجك وقارن كل المزايا بين Basic وPremium — ثم خصّص سعرك بالإضافات وكود الخصم',
            'Pick your product and compare every Basic vs Premium feature — then tailor your price with add-ons and a promo code',
            'Choisissez votre produit et comparez toutes les fonctionnalités Basic et Premium — puis personnalisez votre prix avec les options et un code promo'
          )}
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          <div className="flex rounded-full border p-0.5" style={{ borderColor: 'var(--border-subtle)' }}>
            {(['monthly', 'yearly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-4 py-1.5 rounded-full text-[12px] font-bold transition ${
                  period === p ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : 'border border-transparent'
                }`}
                style={period === p ? undefined : { color: 'var(--text-muted)' }}
              >
                {p === 'monthly' ? tr('شهرياً', 'Monthly', 'Mensuel') : tr('سنوياً', 'Yearly', 'Annuel')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Product picker */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {products.map((p) => {
          const active = p.key === selectedKey;
          const from = Math.min(...p.tiers.map((x) => x.monthlyDzd));
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => setSelectedKey(p.key)}
              className={`rounded-2xl border p-3.5 text-start space-y-1 transition ${
                active ? 'border-emerald-400/60 bg-emerald-500/10' : ''
              }`}
              style={active ? undefined : { borderColor: 'var(--border-subtle)' }}
            >
              <div style={{ color: active ? '#6ee7b7' : 'var(--text-secondary)' }}>{PRODUCT_ICONS[p.key]}</div>
              <p className="font-black text-[13px] leading-snug" style={{ color: 'var(--text-primary)' }}>
                {tr(p.nameAr, p.nameEn, p.nameEn)}
              </p>
              <p className="text-[10px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {tr(p.taglineAr, p.taglineEn, p.taglineEn)}
              </p>
              <p className="text-[11px] font-bold" style={{ color: active ? '#6ee7b7' : 'var(--text-secondary)' }}>
                {tr('ابتداءً من', 'From', 'À partir de')}{' '}
                <span dir="ltr">
                  {fmtDzd(from)} {cur}
                </span>
                /{tr('شهر', 'mo', 'mois')}
              </p>
            </button>
          );
        })}
      </div>

      {comparison && (
        <>
          {/* Tier cards */}
          <div className="grid md:grid-cols-2 gap-3">
            {comparison.tiers.map((tier) => {
              const chosen = chosenTier === tier.key;
              return (
                <div
                  key={tier.key}
                  className={`rounded-3xl border p-5 space-y-3 ${chosen ? 'border-emerald-400/60' : ''}`}
                  style={{ borderColor: chosen ? undefined : 'var(--border-subtle)', background: chosen ? 'rgba(16,185,129,0.06)' : undefined }}
                >
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-lg" style={{ color: 'var(--text-primary)' }}>
                      {tr(tier.nameAr, tier.nameEn, tier.nameEn)}
                    </h3>
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-slate-500/15 border border-slate-400/25" dir="ltr" style={{ color: 'var(--text-muted)' }}>
                      {tier.planCode}
                    </span>
                    {(tier.badgeAr || tier.badgeEn) && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-amber-500/15 text-amber-300 border-amber-400/30">
                        {tr(tier.badgeAr || '', tier.badgeEn || '', tier.badgeEn || '')}
                      </span>
                    )}
                    {chosen && (
                      <span className="ms-auto text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                        {tr('الخطة المختارة', 'Selected', 'Plan sélectionné')}
                      </span>
                    )}
                  </div>
                  <p>
                    <span className="font-black text-2xl" dir="ltr" style={{ color: 'var(--text-primary)' }}>
                      {fmtDzd(priceFor(tier.monthlyDzd))}
                    </span>{' '}
                    <span className="text-[12px] font-bold" style={{ color: 'var(--text-muted)' }}>
                      {cur}
                      {periodSuffix}
                    </span>
                  </p>
                  {period === 'yearly' && tier.annualSavingsDzd > 0 && (
                    <p className="text-[11px] font-bold -mt-1" style={{ color: 'var(--success)' }}>
                      <span dir="ltr" className="line-through opacity-70">
                        {fmtDzd(tier.yearlyGrossDzd)} {cur}
                      </span>{' '}
                      {tr('وفّر', 'Save', 'Économisez')} <span dir="ltr">{fmtDzd(tier.annualSavingsDzd)} {cur}</span> — {tr('شهران مجاناً', '2 months free', '2 mois offerts')}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    <span className="px-2 py-1 rounded-full border" style={{ borderColor: 'var(--border-subtle)' }}>
                      {fmtDzd(tier.limits.maxUsers)} {tr('مستخدم', 'users', 'utilisateurs')}
                    </span>
                    <span className="px-2 py-1 rounded-full border" style={{ borderColor: 'var(--border-subtle)' }}>
                      {fmtDzd(tier.limits.maxBranches)} {tr('فروع', 'branches', 'succursales')}
                    </span>
                    <span className="px-2 py-1 rounded-full border" style={{ borderColor: 'var(--border-subtle)' }}>
                      {fmtDzd(tier.limits.maxInvoicesMonthly)} {tr('فاتورة/شهر', 'invoices/mo', 'factures/mois')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChosenTier(tier.key)}
                    className={`w-full py-2.5 rounded-xl text-[13px] font-black transition ${
                      chosen ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50' : 'vip-btn-secondary'
                    }`}
                  >
                    {chosen ? tr('هذه خطتك الحالية', 'This is your current plan', 'Plan actuel sélectionné') : tr('اختر هذه الخطة', 'Choose this plan', 'Choisir ce plan')}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Full comparison table */}
          <div className="rounded-3xl border overflow-x-auto" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="px-4 py-3 flex items-center gap-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <Sparkles className="w-4 h-4 text-emerald-300" />
              <p className="font-black text-[14px]" style={{ color: 'var(--text-primary)' }}>
                {tr('كل المزايا — مقارنة كاملة', 'All features — full comparison', 'Toutes les fonctionnalités — comparaison complète')}
              </p>
              <span className="ms-auto text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {tr('صفوف «إضافة» اختيارية: تُحسب نسبتها من سعر خطتك، وتُضاف بنقرة من الجدول', 'Add-on rows are optional: priced as % of your plan, click to add', 'Les lignes Option sont facultatives : pourcentage du plan, cliquez pour ajouter')}
              </span>
            </div>
            <div className="grid grid-cols-[1.6fr_1fr_1fr] gap-2 px-4 py-2.5 text-[11px] font-black min-w-[620px]" style={{ color: 'var(--text-muted)' }}>
              <span>{tr('المزايا والحدود', 'Features & limits', 'Fonctionnalités et limites')}</span>
              {comparison.tiers.map((tier) => (
                <span key={tier.key} className="text-center">
                  {tr(tier.nameAr, tier.nameEn, tier.nameEn)}{' '}
                  <span className="font-mono" dir="ltr">
                    ({fmtDzd(priceFor(tier.monthlyDzd))} {cur})
                  </span>
                </span>
              ))}
            </div>
            {comparison.rows.map((row) => (
              <div
                key={row.key}
                className="grid grid-cols-[1.6fr_1fr_1fr] gap-2 px-4 py-2 text-[12px] border-t items-center min-w-[620px]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <span className={row.kind === 'limit' ? 'font-bold' : ''} style={row.kind === 'limit' ? { color: 'var(--text-primary)' } : undefined}>
                  {tr(row.nameAr, row.nameEn, row.nameEn)}
                </span>
                {comparison.tiers.map((tier) => (
                  <span key={tier.key} className="text-center rounded-lg py-0.5" style={tier.key === 'premium' ? { background: 'rgba(16,185,129,0.07)' } : undefined}>
                    {renderCell(row, tier.key)}
                  </span>
                ))}
              </div>
            ))}
          </div>

          {/* Totalizer */}
          <div ref={totalizerRef} className="rounded-3xl border p-5 space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="font-black text-[15px] flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Calculator className="w-5 h-5 text-sky-300" />
              {tr('حاسبة السعر — خطتك بالتفصيل', 'Price calculator — your plan in detail', 'Calculateur de prix — votre plan en détail')}
              {chosenTierInfo && (
                <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
                  {tr(chosenTierInfo.nameAr, chosenTierInfo.nameEn, chosenTierInfo.nameEn)} · <span className="font-mono" dir="ltr">{chosenTierInfo.planCode}</span>
                </span>
              )}
            </p>
            <div>
              <p className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                {tr('إضافات اختيارية (نسب من سعر الخطة)', 'Optional add-ons (% of plan price)', 'Options facultatives (% du prix du plan)')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {productAddons.map((a) => {
                  const on = selectedAddons.includes(a.key);
                  return (
                    <button
                      key={a.key}
                      type="button"
                      onClick={() => setSelectedAddons((cur2) => toggleKey(cur2, a.key))}
                      className={`px-3 py-1.5 min-h-[36px] rounded-full text-[12px] font-bold border transition ${
                        on ? 'bg-amber-500/20 text-amber-300 border-amber-400/50' : 'border-slate-400/30'
                      }`}
                      style={on ? undefined : { color: 'var(--text-secondary)' }}
                    >
                      {tr(a.nameAr, a.nameEn, a.nameEn)} <span dir="ltr">+{a.percent}%</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <BadgePercent className="w-4 h-4 text-amber-300" />
              <input
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                className="vip-input px-3 py-2 text-[12px] font-mono uppercase w-52"
                dir="ltr"
                placeholder={tr('كود خصم (اختياري)', 'Promo code (optional)', 'Code promo (optionnel)')}
              />
              {quoteError && <span className="text-[11px] font-bold text-rose-300">{quoteError}</span>}
              {quote && quote.promoPercent > 0 && (
                <span className="text-[11px] font-bold" dir="ltr" style={{ color: 'var(--success)' }}>
                  −{quote.promoPercent}% ✓
                </span>
              )}
            </div>
            {quote ? (
              <div className="rounded-2xl border p-4 text-[12.5px] space-y-1.5" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                <p className="flex justify-between">
                  <span>{tr('سعر الخطة الأساسي', 'Plan base price', 'Prix de base du plan')}</span>
                  <b dir="ltr" style={{ color: 'var(--text-primary)' }}>
                    {fmtDzd(quote.baseDzd)} {cur}
                  </b>
                </p>
                {quote.addons.map((a) => (
                  <p key={a.key} className="flex justify-between">
                    <span>
                      + {tr(a.nameAr, a.nameEn, a.nameEn)} <span dir="ltr">(+{a.percent}%)</span>
                    </span>
                    <b dir="ltr">+{fmtDzd(a.amountDzd)} {cur}</b>
                  </p>
                ))}
                {quote.promoPercent > 0 && (
                  <p className="flex justify-between text-rose-300">
                    <span>
                      − {tr('خصم ترويجي', 'Promo discount', 'Remise promotionnelle')} <span dir="ltr">(−{quote.promoPercent}%)</span>
                    </span>
                    <b dir="ltr">−{fmtDzd(quote.discountDzd)} {cur}</b>
                  </p>
                )}
                <p className="flex justify-between text-[15px] pt-2 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                  <span className="font-black">{tr('الإجمالي الشهري', 'Monthly total', 'Total mensuel')}</span>
                  <b dir="ltr">
                    {fmtDzd(quote.monthlyDzd)} {cur}
                  </b>
                </p>
                <p className="flex justify-between">
                  <span>{tr('الإجمالي السنوي', 'Yearly total', 'Total annuel')}</span>
                  <b dir="ltr">
                    {fmtDzd(quote.yearlyDzd)} {cur}
                  </b>
                </p>
                {quote.annualSavingsDzd > 0 && (
                  <p className="flex justify-between font-bold" style={{ color: 'var(--success)' }}>
                    <span>{tr('توفير الفوترة السنوية (شهران مجاناً)', 'Annual billing savings (2 months free)', 'Économies annuelles (2 mois offerts)')}</span>
                    <b dir="ltr">−{fmtDzd(quote.annualSavingsDzd)} {cur}</b>
                  </p>
                )}
              </div>
            ) : (
              chosenTierInfo && (
                <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                  {tr('سعر الخطة', 'Plan price', 'Prix du plan')}:{' '}
                  <b dir="ltr" style={{ color: 'var(--text-primary)' }}>
                    {fmtDzd(chosenTierInfo.monthlyDzd)} {cur}
                  </b>{' '}
                  /{tr('شهر', 'mo', 'mois')}
                </p>
              )
            )}
            <button
              type="button"
              disabled={!quote || submitting}
              onClick={() => void handleStartSubscription()}
              className="vip-btn-primary w-full py-3 rounded-2xl text-[14px] font-black disabled:opacity-60"
            >
              {tr('ابدأ الاشتراك الآن', 'Start your subscription now', 'Commencer maintenant')}
            </button>
          </div>

          {/* Advisor */}
          <div className="rounded-3xl border p-5 space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="font-black text-[15px] flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Sparkles className="w-5 h-5 text-violet-300" />
              {tr('مستشار الخطة الذكي — لا تعرف أيهما يناسبك؟', 'Smart plan advisor — not sure which fits?', 'Conseiller intelligent — vous hésitez entre les plans ?')}
            </p>
            <div className="grid sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
                  {tr('كم مستخدماً سيستعمل النظام؟', 'How many users?', 'Combien de personnes utiliseront le système ?')}
                </label>
                <input type="number" min={1} value={needs.users} onChange={(e) => setNeeds((n) => ({ ...n, users: e.target.value }))} className="vip-input w-full px-3 py-2 text-[12px] font-mono" dir="ltr" />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
                  {tr('كم فرعاً لديك؟', 'How many branches?', 'Combien de succursales avez-vous ?')}
                </label>
                <input type="number" min={1} value={needs.branches} onChange={(e) => setNeeds((n) => ({ ...n, branches: e.target.value }))} className="vip-input w-full px-3 py-2 text-[12px] font-mono" dir="ltr" />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
                  {tr('كم فاتورة / عملية شهرياً؟', 'Invoices / month?', 'Combien de factures par mois ?')}
                </label>
                <input type="number" min={0} value={needs.invoicesMonthly} onChange={(e) => setNeeds((n) => ({ ...n, invoicesMonthly: e.target.value }))} className="vip-input w-full px-3 py-2 text-[12px] font-mono" dir="ltr" />
              </div>
            </div>
            <div>
              <p className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                {tr('مزايا إضافية تتمناها (اختياري)', 'Wished add-ons (optional)', 'Options souhaitées (optionnel)')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {productAddons.map((a) => {
                  const on = desiredAddons.includes(a.key);
                  return (
                    <button
                      key={a.key}
                      type="button"
                      onClick={() => setDesiredAddons((cur2) => toggleKey(cur2, a.key))}
                      className={`px-3 py-1.5 min-h-[36px] rounded-full text-[12px] font-bold border transition ${
                        on ? 'bg-violet-500/20 text-violet-300 border-violet-400/50' : 'border-slate-400/30'
                      }`}
                      style={on ? undefined : { color: 'var(--text-secondary)' }}
                    >
                      {tr(a.nameAr, a.nameEn, a.nameEn)} <span dir="ltr">+{a.percent}%</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <button type="button" onClick={() => void handleRecommend()} disabled={busy} className="vip-btn-primary px-5 py-2.5 rounded-xl text-[13px] font-black disabled:opacity-60">
              {tr('أوصِني بخطة', 'Recommend a plan for me', 'Recommander un plan')}
            </button>
            {recommendation && (
              <div className="rounded-2xl border p-4 space-y-2" style={{ borderColor: recommendation.limitsFit ? 'rgba(52,211,153,0.4)' : 'rgba(251,191,36,0.5)', color: 'var(--text-secondary)' }}>
                <p className="font-black text-[14px]" style={{ color: 'var(--text-primary)' }}>
                  {tr('الخطة الموصى بها', 'Recommended plan', 'Plan recommandé')}: {tr(recommendation.tierNameAr, recommendation.tierNameEn, recommendation.tierNameEn)}{' '}
                  <span className="font-mono text-[11px]" dir="ltr" style={{ color: 'var(--text-muted)' }}>
                    {recommendation.planCode}
                  </span>
                </p>
                <ul className="text-[12px] space-y-1">
                  {recommendation.reasons.map((r, i) => (
                    <li key={i}>• {tr(r.ar, r.en, r.en)}</li>
                  ))}
                </ul>
                <p className="text-[13px] font-black" style={{ color: 'var(--text-primary)' }}>
                  <span dir="ltr">
                    {fmtDzd(recommendation.monthlyDzd)} {cur}
                  </span>{' '}
                  /{tr('شهر', 'mo', 'mois')} ·{' '}
                  <span dir="ltr">
                    {fmtDzd(recommendation.yearlyDzd)} {cur}
                  </span>{' '}
                  /{tr('سنة', 'yr', 'an')}
                  {recommendation.addonsPercent > 0 && (
                    <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
                      {' '}({tr('مع إضافات', 'with add-ons', 'avec options')} <span dir="ltr">+{recommendation.addonsPercent}%</span>)
                    </span>
                  )}
                </p>
                <button type="button" onClick={applyRecommendation} className="vip-btn-secondary px-4 py-2 rounded-xl text-[12px] font-bold">
                  {tr('تطبيق التوصية في الحاسبة', 'Apply recommendation to calculator', 'Appliquer au calculateur')}
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
