import React, { useEffect, useState } from 'react';
import {
  Wallet,
  RefreshCw,
  Lock,
  Users,
  Building2,
  FileText,
  LifeBuoy,
  BellRing,
  ArrowUpCircle,
  CreditCard,
  CalendarClock,
  Sparkles,
} from 'lucide-react';
import type { AppState, NavTab, PortalSubscription } from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface Props {
  state: AppState;
  onToast: (msg: string) => void;
  onNavigate?: (tab: NavTab) => void;
  onRequireAuth?: () => void;
}

function fmtDate(ts: string | null | undefined, lang: string): string {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-DZ' : 'en-GB', { dateStyle: 'medium' });
}

function fmtDzd(n: number): string {
  return `${Math.round(n).toLocaleString('en-US')} ${'دج'}`;
}

const STATUS_COLORS: Record<string, string> = {
  active: 'var(--success)',
  trial: 'var(--warning)',
  past_due: 'var(--danger)',
  suspended: 'var(--danger)',
  cancelled: 'var(--text-muted)',
};

function UsageBar({ label, used, limit, icon }: { label: string; used: number; limit: number; icon: React.ReactNode }) {
  const unlimited = !limit || limit <= 0;
  const pct = unlimited ? 0 : Math.min(100, Math.round((used / limit) * 100));
  return (
    <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface-elevated)' }}>
      <div className="flex items-center justify-between mb-2">
        <span className="flex items-center gap-1.5 text-[12px] font-black">
          {icon}
          {label}
        </span>
        <span className="text-[12px] font-mono" dir="ltr">
          {used} / {unlimited ? '∞' : limit}
        </span>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--border-subtle)' }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${unlimited ? 12 : pct}%`, background: pct >= 90 && !unlimited ? 'var(--danger)' : 'var(--accent-gradient)' }}
        />
      </div>
    </div>
  );
}

export const CustomerPortalView: React.FC<Props> = ({ state, onToast, onNavigate, onRequireAuth }) => {
  const lang = state.settings.language;
  const [portal, setPortal] = useState<PortalSubscription | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true);
    try {
      const r = await api.getMySubscription();
      setPortal(r.portal);
      setNeedsAuth(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/401|403/.test(msg)) setNeedsAuth(true);
      else onToast(msg || t(lang, 'تعذّر تحميل بوابتك', 'Failed to load your portal', 'Échec du chargement'));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (needsAuth) {
    return (
      <div className="vip-surface-gold p-8 text-center">
        <Lock className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--accent-primary)' }} />
        <h3 className="text-lg font-black mb-2">{t(lang, 'سجّل الدخول لعرض اشتراكك', 'Sign in to view your subscription', 'Connectez-vous pour voir votre abonnement')}</h3>
        <p className="text-[13px] mb-4" style={{ color: 'var(--text-secondary)' }}>
          {t(lang, 'بوابة الزبون تعرض خطة مؤسستك وحدودها وفواتيرها وطلبات دفعها المعلّقة.', 'The customer portal shows your organization plan, limits, invoices and pending payment requests.', 'Le portail client affiche votre plan, limites, factures et demandes en attente.')}
        </p>
        <button type="button" onClick={() => onRequireAuth?.()} className="vip-btn-primary px-5 py-2.5 rounded-xl text-sm font-bold">
          {t(lang, 'تسجيل الدخول', 'Sign In', 'Se connecter')}
        </button>
      </div>
    );
  }

  if (!portal) {
    return (
      <div className="vip-surface p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        {t(lang, 'جارٍ تحميل بوابتك…', 'Loading your portal…', 'Chargement de votre portail…')}
      </div>
    );
  }

  const { tenant, lifecycle, quote, subscription, invoices, support, notifications, pendingIntents } = portal;
  const orgName = lang === 'ar' ? tenant.orgNameAr : tenant.orgNameEn;
  const endsAt = tenant.subscriptionEndsAt || tenant.trialEndsAt;
  const statusColor = STATUS_COLORS[lifecycle.status] || 'var(--text-secondary)';

  return (
    <div className="space-y-5">
      {/* Hero: identity + plan + status */}
      <div className="vip-hero-banner p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-[12px] font-black" style={{ color: 'var(--accent-primary)' }}>
              <Wallet className="w-4 h-4" />
              {t(lang, 'بوابة الزبون — اشتراكي', 'Customer Portal — My Subscription', 'Portail Client — Mon abonnement')}
            </p>
            <h3 className="text-[22px] font-black mt-1.5">{orgName}</h3>
            <p className="text-[12px] mt-1 flex flex-wrap items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
              <span className="font-mono font-bold" dir="ltr">{tenant.planCode}</span>
              <span className="px-2 py-0.5 rounded-full border text-[10px] font-black" style={{ color: statusColor, borderColor: 'var(--border-subtle)' }}>
                {lifecycle.status === 'trial'
                  ? `${t(lang, 'تجربة', 'Trial', 'Essai')} · ${lifecycle.trialDaysLeft} ${t(lang, 'يوم متبقٍ', 'days left', 'jours restants')}`
                  : lifecycle.status === 'active'
                    ? `${t(lang, 'نشط', 'Active', 'Actif')} · ${lifecycle.daysRemaining} ${t(lang, 'يوم متبقٍ', 'days left', 'jours restants')}`
                    : lifecycle.status}
              </span>
              {endsAt && (
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="w-3.5 h-3.5" />
                  {t(lang, 'ينتهي في', 'ends on', 'expire le')} {fmtDate(endsAt, lang)}
                </span>
              )}
              {tenant.paymentProvider && <span className="font-mono" dir="ltr">{tenant.paymentProvider}</span>}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void load()} disabled={busy} className="vip-btn-secondary px-3.5 py-2 rounded-xl text-xs font-bold disabled:opacity-60 inline-flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" />
              {t(lang, 'تحديث', 'Refresh', 'Actualiser')}
            </button>
            <button type="button" onClick={() => onNavigate?.('pricing')} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
              <ArrowUpCircle className="w-3.5 h-3.5" />
              {t(lang, 'ترقية / تجديد (الأسعار)', 'Upgrade / Renew (Pricing)', 'Améliorer / Renouveler')}
            </button>
          </div>
        </div>
        {lifecycle.isReadOnlySuspended && (
          <p className="mt-3 text-[12px] font-bold rounded-xl border px-3 py-2" style={{ color: 'var(--danger)', borderColor: 'var(--border-subtle)' }}>
            {t(lang, 'اشتراكك موقوف مؤقتاً (قراءة فقط). جدّد من صفحة الأسعار لاستعادة الوصول الكامل فوراً عند تأكيد الدفع.', 'Your subscription is suspended (read-only). Renew from Pricing to restore full access instantly on payment confirmation.', 'Abonnement suspendu (lecture seule). Renouvelez depuis les Tarifs.')}
          </p>
        )}
      </div>

      {/* Pending payment intents */}
      {pendingIntents.length > 0 && (
        <div className="vip-surface-gold p-5">
          <h4 className="flex items-center gap-2 text-[14px] font-black mb-2">
            <CreditCard className="w-4.5 h-4.5" style={{ color: 'var(--warning)' }} />
            {t(lang, 'طلب دفع بانتظارك', 'Payment request waiting for you', 'Demande de paiement en attente')}
          </h4>
          <ul className="space-y-2">
            {pendingIntents.map((it) => (
              <li key={it.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3" style={{ borderColor: 'var(--accent-border)', background: 'var(--bg-surface-elevated)' }}>
                <div className="text-[12px]">
                  <p className="font-black">{lang === 'ar' ? it.productNameAr : it.productNameEn} — {it.tierNameAr}</p>
                  <p style={{ color: 'var(--text-secondary)' }}>
                    {it.period === 'yearly' ? t(lang, 'سنوي', 'Yearly', 'Annuel') : t(lang, 'شهري', 'Monthly', 'Mensuel')}
                    {it.addonKeys.length > 0 && ` · +${it.addonKeys.join(', ')}`}
                    {it.promoCode && <span className="font-mono" dir="ltr"> · {it.promoCode}</span>}
                    {' · '}
                    {t(lang, 'ينتهي', 'expires', 'expire')} {fmtDate(it.expiresAt, lang)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[16px] font-black" style={{ color: 'var(--accent-primary)' }}>{fmtDzd(it.amountDzd)}</span>
                  <button type="button" onClick={() => onNavigate?.('billing')} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold">
                    {t(lang, 'إتمام الدفع', 'Complete Payment', 'Payer')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Price breakdown + usage */}
      <div className="grid lg:grid-cols-5 gap-4">
        <div className="vip-surface p-5 lg:col-span-2">
          <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
            <Sparkles className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
            {t(lang, 'تركيبة سعر اشتراكك الشهري', 'Your Monthly Price Breakdown', 'Détail de votre prix mensuel')}
          </h4>
          <ul className="space-y-1.5 text-[12px]">
            <li className="flex justify-between">
              <span>{t(lang, 'أساس الخطة', 'Plan base', 'Base du plan')} <span className="font-mono" dir="ltr">({quote.planCode})</span></span>
              <span className="font-bold">{fmtDzd(quote.baseDzd)}</span>
            </li>
            {quote.addons.map((a) => (
              <li key={a.key} className="flex justify-between">
                <span>{lang === 'ar' ? a.nameAr : a.nameEn} <span className="font-mono" dir="ltr">+{a.percent}%</span></span>
                <span className="font-bold">+{fmtDzd(a.amountDzd)}</span>
              </li>
            ))}
            {subscription.promo && (
              <li className="flex justify-between font-bold" style={{ color: 'var(--success)' }}>
                <span>{t(lang, 'كود الخصم', 'Promo code', 'Code promo')} <span className="font-mono" dir="ltr">{subscription.promo.code} (−{quote.promoPercent}%)</span></span>
                <span>−{fmtDzd(quote.discountDzd)}</span>
              </li>
            )}
            <li className="flex justify-between border-t pt-2 mt-2 font-black text-[14px]" style={{ borderColor: 'var(--border-subtle)' }}>
              <span>{t(lang, 'شهرياً', 'Monthly', 'Mensuel')}</span>
              <span style={{ color: 'var(--accent-primary)' }}>{fmtDzd(quote.monthlyDzd)}</span>
            </li>
            <li className="flex justify-between text-[12px]" style={{ color: 'var(--text-secondary)' }}>
              <span>{t(lang, 'سنوياً (10 أشهر)', 'Yearly (10 months)', 'Annuel (10 mois)')}</span>
              <span className="font-bold">{fmtDzd(quote.yearlyDzd)}</span>
            </li>
            <li className="flex justify-between text-[12px] font-bold" style={{ color: 'var(--success)' }}>
              <span>{t(lang, 'توفير سنوي', 'Annual savings', 'Économies')} (2 {t(lang, 'شهرين مجاناً', 'free months', 'mois offerts')})</span>
              <span>{fmtDzd(quote.annualSavingsDzd)}</span>
            </li>
          </ul>
          <button type="button" onClick={() => onNavigate?.('pricing')} className="vip-btn-secondary w-full mt-4 px-4 py-2.5 rounded-xl text-xs font-bold">
            {t(lang, 'تغيير الخطة أو الإضافات من صفحة الأسعار', 'Change plan or add-ons in Pricing', 'Modifier plan ou options dans Tarifs')}
          </button>
        </div>

        <div className="lg:col-span-3 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <UsageBar
              label={t(lang, 'المستخدمون', 'Users', 'Utilisateurs')}
              used={lifecycle.usage.users}
              limit={lifecycle.limits.maxUsers}
              icon={<Users className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />}
            />
            <UsageBar
              label={t(lang, 'الفروع', 'Branches', 'Succursales')}
              used={lifecycle.usage.branches}
              limit={lifecycle.limits.maxBranches}
              icon={<Building2 className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />}
            />
          </div>
          <div className="vip-surface p-4 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[12px] font-black">
              <FileText className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              {t(lang, 'حد الفواتير الشهرية', 'Monthly invoices limit', 'Limite de factures mensuelles')}
            </span>
            <span className="text-[12px] font-mono" dir="ltr">{lifecycle.limits.maxInvoicesMonthly > 0 ? lifecycle.limits.maxInvoicesMonthly : '∞'}</span>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'مهلة سماح بعد الانتهاء: 3 أيام', 'Grace period after expiry: 3 days', 'Délai de grâce : 3 jours')}
            </span>
          </div>
        </div>
      </div>

      {/* Invoices */}
      <div className="vip-surface-gold p-5">
        <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
          <FileText className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
          {t(lang, 'سجل فواتيري ودفعي', 'My Invoices & Payments', 'Mes factures et paiements')}
        </h4>
        {invoices.length === 0 ? (
          <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'لا مدفوعات بعد — أول عملية دفع ستظهر هنا برقم فاتورتها الرسمي.', 'No payments yet — your first payment will appear here with its official invoice number.', 'Aucun paiement — le premier apparaîtra ici avec son numéro de facture.')}
          </p>
        ) : (
          <div className="rounded-2xl border overflow-x-auto" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="grid grid-cols-[110px_140px_150px_110px_110px_120px_100px] gap-2 px-3 py-2 text-[10px] font-black min-w-[820px]" style={{ color: 'var(--text-muted)' }}>
              <span>{t(lang, 'التاريخ', 'Date', 'Date')}</span>
              <span>{t(lang, 'رقم الفاتورة', 'Invoice', 'Facture')}</span>
              <span>{t(lang, 'الخطة', 'Plan', 'Plan')}</span>
              <span>{t(lang, 'الدورة', 'Cycle', 'Cycle')}</span>
              <span>{t(lang, 'البوابة', 'Gateway', 'Passerelle')}</span>
              <span>{t(lang, 'المبلغ', 'Amount', 'Montant')}</span>
              <span>{t(lang, 'الحالة', 'Status', 'Statut')}</span>
            </div>
            {invoices.map((inv) => (
              <div key={inv.id} className="grid grid-cols-[110px_140px_150px_110px_110px_120px_100px] gap-2 px-3 py-2 text-[11px] border-t items-center min-w-[820px]" style={{ borderColor: 'var(--border-subtle)' }}>
                <span style={{ color: 'var(--text-muted)' }}>{fmtDate(inv.createdAt, lang)}</span>
                <span className="font-mono font-bold" dir="ltr">{inv.invoiceNo}</span>
                <span className="font-mono truncate" dir="ltr">{inv.planCode}</span>
                <span>{inv.billingCycle === 'yearly' ? t(lang, 'سنوي', 'Yearly', 'Annuel') : t(lang, 'شهري', 'Monthly', 'Mensuel')}</span>
                <span className="font-mono" dir="ltr">{inv.gateway}{inv.mode === 'sandbox' ? ' (sandbox)' : ''}</span>
                <span className="font-bold">{fmtDzd(inv.amountDzd)}</span>
                <span className="font-bold" style={{ color: inv.status === 'paid' ? 'var(--success)' : 'var(--warning)' }}>{inv.status}</span>
              </div>
            ))}
          </div>
        )}
        <p className="text-[11px] mt-2" style={{ color: 'var(--text-muted)' }}>
          {t(lang, 'الفاتورة الرسمية A4 جاهزة للطباعة من تبويب «الباقات والفوترة».', 'The official A4 invoice is printable from the Billing tab.', 'La facture A4 officielle est imprimable depuis Facturation.')}
        </p>
      </div>

      {/* Support + notifications */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="vip-surface p-5">
          <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
            <LifeBuoy className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
            {t(lang, 'الدعم الفني (تذاكري)', 'Support (My Tickets)', 'Support (mes tickets')}
          </h4>
          <div className="flex flex-wrap gap-1.5 mb-3 text-[11px] font-bold">
            <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--warning)' }}>
              {t(lang, 'مفتوحة', 'Open', 'Ouverts')}: {support.open}
            </span>
            <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent-primary)' }}>
              {t(lang, 'قيد المعالجة', 'In progress', 'En cours')}: {support.inProgress}
            </span>
            <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--success)' }}>
              {t(lang, 'محلولة', 'Resolved', 'Résolus')}: {support.resolved}
            </span>
          </div>
          {support.recent.length === 0 ? (
            <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا تذاكر بعد — اسأل مساعد الدعم الذكي أسفل الشاشة في أي وقت، وسيُصعَّد لبشر عند الحاجة.', 'No tickets yet — ask the AI support assistant (bottom of screen) anytime; it escalates to humans when needed.', 'Aucun ticket — leassistant IA en bas d’écran répond à tout moment.')}
            </p>
          ) : (
            <ul className="space-y-1.5 text-[12px]">
              {support.recent.map((tk) => (
                <li key={tk.id} className="flex items-center justify-between gap-2">
                  <span className="truncate" title={tk.message}>{tk.message}</span>
                  <span className="font-bold shrink-0" style={{ color: tk.status === 'resolved' || tk.status === 'closed' ? 'var(--success)' : 'var(--warning)' }}>
                    {tk.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="vip-surface p-5">
          <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
            <BellRing className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
            {t(lang, 'آخر إشعارات مؤسستك', 'Your Organization Notifications', 'Dernières notifications')}
          </h4>
          {notifications.length === 0 ? (
            <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا إشعارات بعد — تأكيدات الدفع وتنبيهات المؤسسة ستظهر هنا.', 'No notifications yet — payment confirmations and organization alerts will appear here.', 'Aucune notification — les confirmations de paiement apparaîtront ici.')}
            </p>
          ) : (
            <ul className="space-y-2 text-[12px]">
              {notifications.map((n) => (
                <li key={n.id} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 w-2 h-2 rounded-full shrink-0"
                    style={{ background: n.severity === 'success' ? 'var(--success)' : n.severity === 'critical' || n.severity === 'danger' ? 'var(--danger)' : 'var(--warning)' }}
                    aria-hidden="true"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="font-bold block truncate" title={lang === 'ar' ? n.titleAr : n.titleEn}>{lang === 'ar' ? n.titleAr : n.titleEn}</span>
                    <span style={{ color: 'var(--text-muted)' }}>{fmtDate(n.createdAt, lang)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
