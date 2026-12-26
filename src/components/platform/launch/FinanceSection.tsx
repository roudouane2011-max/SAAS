// Wave 13B — FinanceSection section of LaunchCenterView, extracted verbatim (ADR-048).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Plus, RefreshCwIcon, Coins, Calculator, BadgePercent, TrendingUp } from 'lucide-react';
import type {
  FinanceSummary,
  Language,
  LaunchCenterResult,
  PlatformPromo,
  PricingCatalog,
  PricingQuote,
} from '../../../types';
import { t } from '../../../lib/i18n';
import { fmtDzd } from './launchHelpers';

interface QuoteDraft {
  planCode: string;
  addonKeys: string[];
  promoCode: string;
}

interface PromoDraft {
  code: string;
  percent: string;
  days: string;
  maxUses: string;
  note: string;
}

interface PromoApply {
  code: string;
  tenantId: string;
}

interface TenantAddonEdit {
  tenantId: string;
  addonKeys: string[];
}

interface FinanceSectionProps {
  lang: Language;
  isHq: boolean;
  busy: boolean;
  boxCls: string;
  center: LaunchCenterResult | null;
  pricingCatalog: PricingCatalog | null;
  financeSummary: FinanceSummary | null;
  platformPromos: PlatformPromo[];
  quoteDraft: QuoteDraft;
  setQuoteDraft: Dispatch<SetStateAction<QuoteDraft>>;
  quoteResult: PricingQuote | null;
  promoDraft: PromoDraft;
  setPromoDraft: Dispatch<SetStateAction<PromoDraft>>;
  promoApply: PromoApply;
  setPromoApply: Dispatch<SetStateAction<PromoApply>>;
  tenantAddonEdit: TenantAddonEdit;
  setTenantAddonEdit: Dispatch<SetStateAction<TenantAddonEdit>>;
  toggleAddonKey: (list: string[], key: string) => string[];
  handleQuote: () => Promise<void>;
  handleCreatePromo: () => Promise<void>;
  handleTogglePromo: (code: string, active: boolean) => Promise<void>;
  handleApplyPromo: () => Promise<void>;
  handleSaveTenantAddons: () => Promise<void>;
  reloadPricing: () => Promise<void>;
  runAction: (fn: () => Promise<void>, okMsg: string) => Promise<void>;
}

export function FinanceSection({ lang, isHq, busy, boxCls, center, pricingCatalog, financeSummary, platformPromos, quoteDraft, setQuoteDraft, quoteResult, promoDraft, setPromoDraft, promoApply, setPromoApply, tenantAddonEdit, setTenantAddonEdit, toggleAddonKey, handleQuote, handleCreatePromo, handleTogglePromo, handleApplyPromo, handleSaveTenantAddons, reloadPricing, runAction }: FinanceSectionProps) {
  return (
    <>
      {/* Phase 8J — Finance, pricing & promotions (HQ-only) */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Coins className="w-5 h-5 text-emerald-300" />
            {t(lang, 'المالية والتسعير والعروض', 'Finance, Pricing & Promotions', 'Finances, tarifs et promotions')}
          </h3>
          {isHq && financeSummary && (
            <button onClick={() => void runAction(reloadPricing, t(lang, 'حُدّثت البيانات المالية', 'Finance data refreshed', 'Données financières actualisées'))} disabled={busy} className="vip-btn-secondary px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60">
              <RefreshCwIcon className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              {t(lang, 'تحديث', 'Refresh', 'Actualiser')}
            </button>
          )}
        </div>
        <p className="text-[11px] mb-3" style={{ color: 'var(--text-muted)' }}>
          {t(lang, 'السعر = أساس الخطة + إضافات مدفوعة (نسب مئوية من الأساس: تقسيط +10%، زكاة +5%، مخازن متعددة +5%…) − أكواد خصم ترويجية. الخبير المالي وخبير العروض يحسبان الأرقام ويرصدان الفرص في غرفة العمليات أعلاه.', 'Price = plan base + paid add-ons (% of base: installments +10%, Zakat +5%, multi-warehouse +5%…) − promo codes. The Finance Economist and Offers agent compute numbers and spot opportunities in the ops room above.', 'Prix = base du plan + options payantes (% de la base : vente à tempérament +10%, zakat +5%, multi-entrepôts +5%…) − codes promotionnels. Les agents Finance et Promotions calculent et détectent les opportunités ci-dessus.')}
        </p>
        {!isHq ? (
          <p className="text-[12px] py-3 text-center" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'هذا القسم لفريق EL GOLEA (HQ) فقط.', 'This section is EL GOLEA HQ-only.', 'Section réservée à la direction EL GOLEA.')}
          </p>
        ) : (
          <>
            {financeSummary && (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mb-4">
                {[
                  { label: t(lang, 'الإيرادات الشهرية MRR', 'Monthly revenue (MRR)', 'Revenus mensuels (MRR)'), value: financeSummary.mrrDzd, plain: false },
                  { label: t(lang, 'الإيرادات السنوية ARR', 'Annual revenue (ARR)', 'Revenus annuels (ARR)'), value: financeSummary.arrDzd, plain: false },
                  { label: 'ARPU', value: financeSummary.arpuDzd, plain: false },
                  { label: t(lang, 'زبائن دافعون', 'Paying tenants', 'Tenants payants'), value: financeSummary.payingCount, plain: true },
                  { label: t(lang, 'إمكانية التجارب', 'Trial potential', 'Potentiel des essais'), value: financeSummary.trialPotentialMrrDzd, plain: false },
                  { label: t(lang, 'إيرادات الإضافات', 'Add-on revenue', 'Revenus des options'), value: financeSummary.addonRevenueMrrDzd, plain: false },
                  { label: t(lang, 'تنتهي خلال 30 يوماً', 'Expiring in 30d', 'Expire sous 30 jours'), value: financeSummary.expiringRevenueDzd, plain: false },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-2xl border p-3 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
                    <p className="font-black text-[15px]" style={{ color: 'var(--text-primary)' }} dir="ltr">{kpi.plain ? kpi.value : `${fmtDzd(kpi.value)} ${t(lang, 'دج', 'DZD', 'DA')}`}</p>
                    <p className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>{kpi.label}</p>
                  </div>
                ))}
              </div>
            )}

            {financeSummary && (
              <div className="rounded-2xl border mb-4 overflow-x-auto" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="grid grid-cols-[1.6fr_1fr_0.9fr_1.4fr_1fr] gap-2 px-3 py-2 text-[10px] font-black min-w-[640px]" style={{ color: 'var(--text-muted)' }}>
                  <span>{t(lang, 'المؤسسة', 'Tenant', 'Tenant')}</span>
                  <span>{t(lang, 'الخطة', 'Plan', 'Plan')}</span>
                  <span>{t(lang, 'الحالة', 'Status', 'Statut')}</span>
                  <span>{t(lang, 'الإضافات', 'Add-ons', 'Options')}</span>
                  <span className="text-end">{t(lang, 'الشهري', 'Monthly', 'Mensuel')}</span>
                </div>
                {financeSummary.rows.map((r) => (
                  <div key={r.tenantId} className="grid grid-cols-[1.6fr_1fr_0.9fr_1.4fr_1fr] gap-2 px-3 py-2 text-[11px] border-t items-center min-w-[640px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                    <span className="font-bold truncate" title={lang === 'ar' ? r.orgNameAr : r.orgNameEn} style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? r.orgNameAr : r.orgNameEn}</span>
                    <span className="font-mono" dir="ltr">{r.planCode}</span>
                    <span>{r.status}{r.promoCode ? ` · -${r.promoPercent}%` : ''}</span>
                    <span className="flex flex-wrap gap-1">{r.addonKeys.length === 0 ? <span style={{ color: 'var(--text-muted)' }}>—</span> : r.addonKeys.map((k) => <span key={k} className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-400/30" dir="ltr">{k}</span>)}</span>
                    <span className="text-end font-black" dir="ltr" style={{ color: 'var(--text-primary)' }}>{fmtDzd(r.monthlyDzd)} {t(lang, 'دج', 'DZD', 'DA')}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl border p-3.5 mb-4 space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="font-black text-[13px] flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <TrendingUp className="w-4 h-4 text-emerald-300" />
                {t(lang, 'إضافات مدفوعة لكل مؤسسة (نسب من سعر الخطة)', 'Paid add-ons per tenant (% of plan price)', 'Options payantes par tenant (% du prix du plan)')}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select value={tenantAddonEdit.tenantId} onChange={(e) => { const id = e.target.value; const row = financeSummary?.rows.find((r) => r.tenantId === id); setTenantAddonEdit({ tenantId: id, addonKeys: row ? [...row.addonKeys] : [] }); }} className="vip-input px-3 py-2 text-[12px] font-bold" disabled={busy}>
                  {(financeSummary?.rows || []).map((r) => (
                    <option key={r.tenantId} value={r.tenantId}>{lang === 'ar' ? r.orgNameAr : r.orgNameEn} — {r.planCode}</option>
                  ))}
                </select>
                <button type="button" onClick={handleSaveTenantAddons} disabled={busy || !tenantAddonEdit.tenantId} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
                  {t(lang, 'حفظ الإضافات', 'Save Add-ons', 'Enregistrer les options')}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(pricingCatalog?.addons || []).map((a) => {
                  const on = tenantAddonEdit.addonKeys.includes(a.key);
                  return (
                    <button key={a.key} type="button" disabled={busy} onClick={() => setTenantAddonEdit((cur) => ({ ...cur, addonKeys: toggleAddonKey(cur.addonKeys, a.key) }))} className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border disabled:opacity-60 ${on ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40' : 'border-slate-400/30'}`} style={on ? undefined : { color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? a.nameAr : a.nameEn} <span dir="ltr">+{a.percent}%</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border p-3.5 mb-4 space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="font-black text-[13px] flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <Calculator className="w-4 h-4 text-sky-300" />
                {t(lang, 'حاسبة التسعير', 'Pricing Quote Calculator', 'Calculateur de tarifs')}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select value={quoteDraft.planCode} onChange={(e) => setQuoteDraft((d) => ({ ...d, planCode: e.target.value }))} className="vip-input px-3 py-2 text-[12px] font-bold font-mono" dir="ltr" disabled={busy}>
                  {(pricingCatalog?.plans || []).map((pl) => (
                    <option key={pl.planCode} value={pl.planCode}>{pl.planCode} — {fmtDzd(pl.monthlyDzd)} {t(lang, 'دج/شهر', 'DZD/mo', 'DA/mois')}</option>
                  ))}
                </select>
                <input value={quoteDraft.promoCode} onChange={(e) => setQuoteDraft((d) => ({ ...d, promoCode: e.target.value }))} className="vip-input px-3 py-2 text-[12px] font-mono uppercase" dir="ltr" placeholder={t(lang, 'كود خصم (اختياري)', 'Promo code (optional)', 'Code promo (optionnel)')} disabled={busy} />
                <button type="button" onClick={handleQuote} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
                  {t(lang, 'احسب التسعيرة', 'Compute Quote', 'Calculer')}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(pricingCatalog?.addons || []).map((a) => {
                  const on = quoteDraft.addonKeys.includes(a.key);
                  return (
                    <button key={a.key} type="button" disabled={busy} onClick={() => setQuoteDraft((d) => ({ ...d, addonKeys: toggleAddonKey(d.addonKeys, a.key) }))} className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border disabled:opacity-60 ${on ? 'bg-sky-500/15 text-sky-300 border-sky-400/40' : 'border-slate-400/30'}`} style={on ? undefined : { color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? a.nameAr : a.nameEn} <span dir="ltr">+{a.percent}%</span>
                    </button>
                  );
                })}
              </div>
              {quoteResult && (
                <div className="rounded-xl border p-3 text-[12px] space-y-1" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <p className="flex justify-between"><span>{t(lang, 'سعر الخطة الأساسي', 'Plan base price', 'Prix de base du plan')}</span><b dir="ltr">{fmtDzd(quoteResult.baseDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b></p>
                  {quoteResult.addons.map((a) => (
                    <p key={a.key} className="flex justify-between"><span>+ {lang === 'ar' ? a.nameAr : a.nameEn} <span dir="ltr">(+{a.percent}%)</span></span><b dir="ltr">+{fmtDzd(a.amountDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b></p>
                  ))}
                  {quoteResult.promoPercent > 0 && (
                    <p className="flex justify-between text-rose-300"><span>− {t(lang, 'خصم ترويجي', 'Promo discount', 'Remise promotionnelle')} <span dir="ltr">(−{quoteResult.promoPercent}%)</span></span><b dir="ltr">−{fmtDzd(quoteResult.discountDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b></p>
                  )}
                  <p className="flex justify-between text-[13px] pt-1 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                    <span className="font-black">{t(lang, 'الإجمالي الشهري', 'Monthly total', 'Total mensuel')}</span>
                    <b dir="ltr">{fmtDzd(quoteResult.monthlyDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b>
                  </p>
                  <p className="flex justify-between"><span>{t(lang, 'الإجمالي السنوي', 'Yearly total', 'Total annuel')}</span><b dir="ltr">{fmtDzd(quoteResult.yearlyDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b></p>
                  {quoteResult.annualSavingsDzd > 0 && (
                    <p className="flex justify-between text-emerald-300 font-bold"><span>{t(lang, 'توفير سنوي (شهران مجاناً)', 'Annual savings (2 months free)', 'Économies annuelles (2 mois offerts)')}</span><b dir="ltr">−{fmtDzd(quoteResult.annualSavingsDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b></p>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-2xl border p-3.5 space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="font-black text-[13px] flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <BadgePercent className="w-4 h-4 text-amber-300" />
                {t(lang, 'العروض وأكواد الخصم', 'Promotions & Discount Codes', 'Promotions et codes de remise')}
              </p>
              <div className="grid sm:grid-cols-5 gap-2">
                <input value={promoDraft.code} onChange={(e) => setPromoDraft((d) => ({ ...d, code: e.target.value }))} className="vip-input w-full px-3 py-2 text-[12px] font-mono uppercase" dir="ltr" placeholder={t(lang, 'الكود (مثال SAVE20)', 'Code (e.g. SAVE20)', 'Code (ex. SAVE20)')} disabled={busy} />
                <input value={promoDraft.percent} onChange={(e) => setPromoDraft((d) => ({ ...d, percent: e.target.value }))} type="number" min={1} max={90} className="vip-input w-full px-3 py-2 text-[12px] font-mono" dir="ltr" placeholder={t(lang, 'النسبة %', 'Percent %', 'Pourcent %')} disabled={busy} />
                <input value={promoDraft.days} onChange={(e) => setPromoDraft((d) => ({ ...d, days: e.target.value }))} type="number" min={1} max={365} className="vip-input w-full px-3 py-2 text-[12px] font-mono" dir="ltr" placeholder={t(lang, 'الصلاحية (أيام)', 'Validity (days)', 'Validité (jours)')} disabled={busy} />
                <input value={promoDraft.maxUses} onChange={(e) => setPromoDraft((d) => ({ ...d, maxUses: e.target.value }))} type="number" min={1} className="vip-input w-full px-3 py-2 text-[12px] font-mono" dir="ltr" placeholder={t(lang, 'أقصى استعمالات (اختياري)', 'Max uses (optional)', 'Usages max (optionnel)')} disabled={busy} />
                <input value={promoDraft.note} onChange={(e) => setPromoDraft((d) => ({ ...d, note: e.target.value }))} className="vip-input w-full px-3 py-2 text-[12px] font-bold" placeholder={t(lang, 'ملاحظة (اختياري)', 'Note (optional)', 'Note (optionnel)')} disabled={busy} />
              </div>
              <button type="button" onClick={handleCreatePromo} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                {t(lang, 'إنشاء كود الخصم', 'Create Promo Code', 'Créer le code promo')}
              </button>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input value={promoApply.code} onChange={(e) => setPromoApply((d) => ({ ...d, code: e.target.value }))} className="vip-input px-3 py-2 text-[12px] font-mono uppercase" dir="ltr" placeholder={t(lang, 'كود للتطبيق', 'Code to apply', 'Code à appliquer')} disabled={busy} />
                <select value={promoApply.tenantId} onChange={(e) => setPromoApply((d) => ({ ...d, tenantId: e.target.value }))} className="vip-input px-3 py-2 text-[12px] font-bold" disabled={busy}>
                  <option value="">{t(lang, 'اختر مؤسسة…', 'Select tenant…', 'Choisir un tenant…')}</option>
                  {(financeSummary?.rows || []).map((r) => (
                    <option key={r.tenantId} value={r.tenantId}>{lang === 'ar' ? r.orgNameAr : r.orgNameEn}</option>
                  ))}
                </select>
                <button type="button" onClick={handleApplyPromo} disabled={busy || !promoApply.code.trim() || !promoApply.tenantId} className="vip-btn-secondary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
                  {t(lang, 'تطبيق على المؤسسة', 'Apply to Tenant', 'Appliquer au tenant')}
                </button>
              </div>
              <div className="space-y-1.5 pt-1">
                {platformPromos.length === 0 ? (
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{t(lang, 'لا أكواد خصم بعد — أنشئ أول عرض.', 'No promo codes yet — create your first offer.', 'Aucun code promo — créez votre première offre.')}</p>
                ) : platformPromos.map((pm) => (
                  <div key={pm.code} className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl border text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                    <span className="font-mono font-black px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30" dir="ltr">{pm.code}</span>
                    <span dir="ltr">−{pm.percent}%</span>
                    <span>{pm.uses}{pm.maxUses ? `/${pm.maxUses}` : ''} {t(lang, 'استعمال', 'uses', 'usages')}</span>
                    <span><span dir="ltr">{pm.expiresAt.slice(0, 10)}</span>{t(lang, 'حتى', 'until', 'expire le')}</span>
                    {pm.note && <span className="truncate">{pm.note}</span>}
                    <button type="button" disabled={busy} onClick={() => void handleTogglePromo(pm.code, !pm.active)} className="ms-auto vip-btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-bold disabled:opacity-60">
                      {pm.active ? t(lang, 'إيقاف', 'Disable', 'Désactiver') : t(lang, 'تفعيل', 'Enable', 'Activer')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
