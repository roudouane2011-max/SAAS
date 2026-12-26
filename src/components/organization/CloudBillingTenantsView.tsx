import React, { useEffect, useState } from 'react';
import {
  Cloud,
  Database,
  CreditCard,
  ShieldCheck,
  Copy,
  Check,
  Play,
  LogIn,
  UserPlus,
  GraduationCap,
  Store,
  Calculator,
  Stethoscope,
  Crown,
  Webhook,
  FileCode2,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import type { AppState, SaasSubscriptionInvoice, TenantIndustry } from '../../types';
import { formatMoney } from '../../lib/format';
import { t } from '../../lib/i18n';
import { api, setAuthCredentials } from '../../lib/api';
import { SaasInvoiceModal } from './SaasInvoiceModal';

interface CloudViewProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onOpenAuthModal: (initialMode?: 'login' | 'register') => void;
  onToast: (msg: string) => void;
}

const ENV_EXAMPLE_TEXT = `# ==========================================
# NOKHBA ALL-IN-ONE VIP SaaS — .env Config
# ==========================================
PORT=3000
HOST=0.0.0.0
SESSION_SECRET=your-long-random-production-secret

# 1. PostgreSQL / Supabase (اتركه فارغاً للوضع المحلي أو ضع رابط Supabase الحقيقي)
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
SUPABASE_URL=https://[PROJECT-REF].supabase.co
SUPABASE_ANON_KEY=eyJhbGciOi...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...

# 2. Chargily Pay v2 — الجزائر (CIB / الذهبية)
CHARGILY_SECRET_KEY=test_sk_xxxxxxxxxxxxxxxx
CHARGILY_WEBHOOK_SECRET=whsec_chargily_xxxxxxxx
APP_BASE_URL=https://your-saas-domain.com

# 3. Stripe Checkout — دولي (Visa / Mastercard / Apple Pay)
STRIPE_SECRET_KEY=sk_live_xxxxxxxxxxxxxxxx
STRIPE_WEBHOOK_SECRET=whsec_stripe_xxxxxxxx`;

export const CloudBillingTenantsView: React.FC<CloudViewProps> = ({
  state,
  onFullState,
  onOpenAuthModal,
  onToast,
}) => {
  const { settings, tenants, auth, billingConfig, paymentTransactions, plans } = state;
  const lang = settings.language;
  const currency = settings.currency;

  const [testingGateway, setTestingGateway] = useState<'chargily' | 'stripe' | null>(null);
  const [selectedPlanCode, setSelectedPlanCode] = useState('VIP_DIAMOND_ALL');
  const [selectedCycle, setSelectedCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [schemaSql, setSchemaSql] = useState<string>('');
  const [showSql, setShowSql] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<SaasSubscriptionInvoice | null>(null);

  const handleOpenInvoice = async (paymentId?: string) => {
    try {
      const res = await api.getSaasInvoice(paymentId);
      setActiveInvoice(res.invoice);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر جلب الفاتورة');
    }
  };

  useEffect(() => {
    api.getSchemaSql().then((r) => setSchemaSql(r.sql)).catch(() => {});
  }, []);

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
      onToast(t(lang, 'تم النسخ إلى الحافظة ✓', 'Copied to clipboard ✓'));
    });
  };

  const handleSwitchTenant = async (tenantId: string) => {
    try {
      const res = await api.switchTenant(tenantId);
      setAuthCredentials(res.token, res.tenant.id);
      onFullState(res.state);
      onToast(
        t(
          lang,
          `تم التبديل إلى مساحة المؤسسة المعزولة: ${res.tenant.orgNameAr} 🔐`,
          `Switched to isolated tenant workspace: ${res.tenant.orgNameEn} 🔐`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleRunCheckoutTest = async (gateway: 'chargily' | 'stripe') => {
    setTestingGateway(gateway);
    try {
      const res = await api.createBillingCheckout({
        planCode: selectedPlanCode,
        gateway,
        billingCycle: selectedCycle,
        customerEmail: auth.user.email,
      });
      if (res.transaction.checkoutUrl && res.transaction.mode === 'live') {
        window.open(res.transaction.checkoutUrl, '_blank');
      }
      const fresh = await api.getState();
      onFullState(fresh);
      onToast(
        t(
          lang,
          `تمت عملية الدفع عبر ${gateway === 'chargily' ? 'Chargily Pay (CIB / الذهبية)' : 'Stripe Global'}! رقم الفاتورة: ${res.transaction.invoiceNo}`,
          `Checkout succeeded via ${gateway === 'chargily' ? 'Chargily Pay (CIB/Edahabia)' : 'Stripe Global'}! Invoice: ${res.transaction.invoiceNo}`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Checkout error');
    } finally {
      setTestingGateway(null);
    }
  };

  const industryIcon = (ind: TenantIndustry) => {
    switch (ind) {
      case 'schools':
        return <GraduationCap className="w-4 h-4" />;
      case 'retail':
        return <Store className="w-4 h-4" />;
      case 'accounting':
        return <Calculator className="w-4 h-4" />;
      case 'clinics':
        return <Stethoscope className="w-4 h-4" />;
      default:
        return <Crown className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="vip-hero-banner p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border"
            style={{
              background: 'var(--accent-soft)',
              borderColor: 'var(--accent-border-strong)',
              color: 'var(--accent-bright)',
            }}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>
              {t(
                lang,
                'البنية السحابية: تعدد المستأجرين • Supabase / PostgreSQL • Chargily Pay & Stripe',
                'Cloud Production Core: Multi-Tenant Auth • PostgreSQL/Supabase • Chargily & Stripe'
              )}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            {t(
              lang,
              'إدارة المؤسسات المستأجرة، بوابات الدفع السحابي، وجاهزية PostgreSQL / Supabase',
              'Multi-Tenant Directory, Chargily/Stripe Gateways & PostgreSQL / Supabase Console'
            )}
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang,
              'كل مدرسة أو محل أو مكتب محاسبة يمتلك مساحة عمل معزولة تماماً (Tenant Isolation). يمكنك اختبار التبديل بين المؤسسات، تجربة الدفع عبر Chargily (CIB/الذهبية) و Stripe، ونسخ إعدادات الإنتاج الجاهزة.',
              'Every school, retail store, and CPA office runs in a strictly isolated tenant workspace. Switch tenants, test Chargily & Stripe checkout, and copy production Supabase & .env configs below.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            onClick={() => onOpenAuthModal('register')}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm vip-btn-primary flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t(lang, 'تأسيس مؤسسة جديدة معزولة', 'Provision New Tenant')}</span>
          </button>
          <button
            onClick={() => onOpenAuthModal('login')}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm vip-btn-secondary flex items-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            <span>{t(lang, 'تسجيل الدخول / تبديل الحساب', 'Auth Portal')}</span>
          </button>
        </div>
      </div>

      {/* 1. Multi-Tenant Organizations Directory */}
      <div className="vip-surface-gold p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'المؤسسات المستأجرة وعزل البيانات (Multi-Tenant Isolation)', 'Registered Tenants & Data Isolation')}</span>
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {t(
                lang,
                'المؤسسة النشطة حالياً:',
                'Active isolated workspace:'
              )}{' '}
              <strong style={{ color: 'var(--accent-bright)' }}>
                {lang === 'ar' ? auth.tenant.orgNameAr : auth.tenant.orgNameEn}
              </strong>{' '}
              ({auth.user.role.toUpperCase()})
            </p>
          </div>
          <span className="text-xs font-mono font-bold px-3 py-1 rounded-full self-start" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
            {tenants.length} {t(lang, 'مؤسسات نشطة', 'tenants')}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {tenants.map((ten) => {
            const isActive = ten.id === auth.tenant.id;
            return (
              <div
                key={ten.id}
                className="p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all"
                style={{
                  background: isActive ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                  borderColor: isActive ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                }}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{ background: 'var(--bg-surface)', color: 'var(--accent-bright)' }}
                      >
                        {industryIcon(ten.industry)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm truncate">
                          {lang === 'ar' ? ten.orgNameAr : ten.orgNameEn}
                        </div>
                        <div className="text-[11px] font-mono truncate" style={{ color: 'var(--text-muted)' }} dir="ltr">
                          {ten.customDomain || `${ten.slug}.nokhba.vip`}
                        </div>
                      </div>
                    </div>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 uppercase"
                      style={{
                        background: ten.subscriptionStatus === 'active' ? 'rgba(16,185,129,0.16)' : 'var(--bg-surface)',
                        color: ten.subscriptionStatus === 'active' ? 'var(--success)' : 'var(--warning)',
                      }}
                    >
                      {ten.subscriptionStatus}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-2 flex-wrap text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    <span className="font-mono px-2 py-0.5 rounded-md" style={{ background: 'var(--bg-surface)' }}>
                      {ten.planCode}
                    </span>
                    <span>
                      {ten.paymentProvider === 'stripe' ? '💳 Stripe' : '🇩🇿 Chargily CIB/ذهبية'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleSwitchTenant(ten.id)}
                  disabled={isActive}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                    isActive ? 'vip-btn-secondary opacity-75' : 'vip-btn-primary'
                  }`}
                >
                  {isActive ? <CheckCircle2 className="w-3.5 h-3.5 theme-emerald-text" /> : <LogIn className="w-3.5 h-3.5" />}
                  <span>
                    {isActive
                      ? t(lang, 'المساحة النشطة حالياً ✓', 'Active Workspace ✓')
                      : t(lang, 'دخول وعرض بيانات هذه المؤسسة فقط', 'Enter Isolated Workspace')}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Payment Gateways Console: Chargily Pay (CIB / Edahabia) & Stripe Global */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-6 vip-surface-gold p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <CreditCard className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'بوابات الدفع الإلكتروني الجاهزة (Chargily & Stripe)', 'Chargily Pay (CIB/Edahabia) & Stripe Engine')}</span>
            </h3>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full theme-pro-badge">
              {billingConfig.chargily.mode === 'live' || billingConfig.stripe.mode === 'live'
                ? t(lang, 'وضع إنتاجي LIVE', 'LIVE MODE')
                : t(lang, 'وضع تجريبي جاهز للمفاتيح', 'SANDBOX READY')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Chargily Card */}
            <div className="p-4 rounded-2xl border space-y-2.5" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}>
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-sm">🇩🇿 Chargily Pay v2</span>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                  {billingConfig.chargily.mode.toUpperCase()}
                </span>
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {t(lang, 'دفع محلي بالدينار الجزائري عبر CIB والبطاقة الذهبية Edahabia مع Webhook مؤمّن.', 'Local Algerian DZD payments via CIB & Edahabia with HMAC webhooks.')}
              </p>
              <button
                onClick={() => handleRunCheckoutTest('chargily')}
                disabled={testingGateway !== null}
                className="w-full py-2 px-3 rounded-xl text-xs font-bold vip-btn-primary flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>
                  {testingGateway === 'chargily'
                    ? t(lang, 'جاري إنشاء فاتورة Chargily...', 'Creating Chargily checkout...')
                    : t(lang, 'اختبار دفع Chargily (CIB / الذهبية)', 'Test Chargily Checkout (DZD)')}
                </span>
              </button>
            </div>

            {/* Stripe Card */}
            <div className="p-4 rounded-2xl border space-y-2.5" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}>
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-sm">💳 Stripe Global</span>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                  {billingConfig.stripe.mode.toUpperCase()}
                </span>
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {t(lang, 'دفع دولي بالدولار واليورو (Visa / Mastercard / Apple Pay) مع Checkout Session و Webhook.', 'Worldwide USD/EUR Visa, Mastercard & Apple Pay with Checkout Sessions.')}
              </p>
              <button
                onClick={() => handleRunCheckoutTest('stripe')}
                disabled={testingGateway !== null}
                className="w-full py-2 px-3 rounded-xl text-xs font-bold vip-btn-secondary flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>
                  {testingGateway === 'stripe'
                    ? t(lang, 'جاري إنشاء جلسة Stripe...', 'Creating Stripe session...')
                    : t(lang, 'اختبار دفع Stripe الدولي ($ USD)', 'Test Stripe Checkout (USD)')}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <select
              value={selectedPlanCode}
              onChange={(e) => setSelectedPlanCode(e.target.value)}
              className="vip-input px-3 py-2 text-xs font-bold"
            >
              {plans.map((p) => (
                <option key={p.id} value={p.code}>
                  {lang === 'ar' ? p.nameAr : p.nameEn}
                </option>
              ))}
            </select>
            <select
              value={selectedCycle}
              onChange={(e) => setSelectedCycle(e.target.value as 'monthly' | 'yearly')}
              className="vip-input px-3 py-2 text-xs font-bold"
            >
              <option value="yearly">{t(lang, 'اشتراك سنوي VIP (-20%)', 'Yearly VIP (-20%)')}</option>
              <option value="monthly">{t(lang, 'اشتراك شهري', 'Monthly Billing')}</option>
            </select>
          </div>
        </div>

        {/* Supabase / PostgreSQL + Webhooks Readiness */}
        <div className="xl:col-span-6 vip-surface-gold p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <Database className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'قاعدة بيانات Supabase / PostgreSQL و Webhooks', 'Supabase / PostgreSQL & Webhooks Console')}</span>
          </h3>

          <div className="p-3.5 rounded-xl border space-y-2 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between">
              <span className="font-bold">{t(lang, 'وضع قاعدة البيانات الحالي:', 'Active Database Mode:')}</span>
              <span className="font-mono font-bold theme-emerald-text">
                {billingConfig.database.postgresConfigured
                  ? 'PostgreSQL / Supabase Live'
                  : 'Local Multi-Tenant DB (JSON ACID)'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="flex items-center gap-1.5 font-mono text-[11px] truncate" dir="ltr">
                <Webhook className="w-3.5 h-3.5 shrink-0" />
                {billingConfig.chargily.webhookUrl}
              </span>
              <button
                onClick={() => copyText(billingConfig.chargily.webhookUrl, 'wh-chg')}
                className="px-2 py-1 rounded-lg text-[11px] font-bold vip-btn-secondary shrink-0"
              >
                {copiedKey === 'wh-chg' ? <Check className="w-3 h-3 theme-emerald-text" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-mono text-[11px] truncate" dir="ltr">
                <Webhook className="w-3.5 h-3.5 shrink-0" />
                {billingConfig.stripe.webhookUrl}
              </span>
              <button
                onClick={() => copyText(billingConfig.stripe.webhookUrl, 'wh-str')}
                className="px-2 py-1 rounded-lg text-[11px] font-bold vip-btn-secondary shrink-0"
              >
                {copiedKey === 'wh-str' ? <Check className="w-3 h-3 theme-emerald-text" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => copyText(ENV_EXAMPLE_TEXT, 'env')}
              className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-primary flex items-center gap-1.5"
            >
              {copiedKey === 'env' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{t(lang, 'نسخ قالب .env للإنتاج (Supabase + Chargily + Stripe)', 'Copy .env Production Template')}</span>
            </button>
            <button
              onClick={() => setShowSql(!showSql)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1.5"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>{showSql ? t(lang, 'إخفاء schema.sql', 'Hide schema.sql') : t(lang, 'عرض ونسخ database/schema.sql', 'View PostgreSQL schema.sql')}</span>
            </button>
          </div>

          {showSql && (
            <div className="space-y-2">
              <div className="flex justify-end">
                <button
                  onClick={() => copyText(schemaSql, 'sql')}
                  className="px-3 py-1 rounded-lg text-xs font-bold vip-btn-secondary flex items-center gap-1"
                >
                  {copiedKey === 'sql' ? <Check className="w-3.5 h-3.5 theme-emerald-text" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{t(lang, 'نسخ كود SQL بالكامل للصقه في Supabase', 'Copy Full SQL for Supabase SQL Editor')}</span>
                </button>
              </div>
              <pre
                dir="ltr"
                className="p-3 rounded-xl text-[11px] font-mono max-h-48 overflow-auto border"
                style={{ background: 'var(--bg-canvas)', borderColor: 'var(--accent-border)' }}
              >
                {schemaSql}
              </pre>
            </div>
          )}
        </div>
      </div>

      {/* 3. Payment Transactions Ledger */}
      <div className="vip-surface-gold p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
          <h3 className="text-base font-extrabold">
            {t(lang, 'سجل معاملات الدفع الإلكتروني (Chargily Pay & Stripe)', 'Payment Transactions Ledger (Chargily & Stripe)')}
          </h3>
          <button
            type="button"
            onClick={() => handleOpenInvoice()}
            className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" style={{ color: 'var(--accent-bright)' }} />
            <span>{t(lang, 'فاتورة اشتراكي الرسمية A4', 'My Official A4 Invoice')}</span>
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                <th className="py-2.5 text-start">{t(lang, 'رقم الفاتورة', 'Invoice')}</th>
                <th className="py-2.5 text-start">{t(lang, 'المؤسسة', 'Tenant')}</th>
                <th className="py-2.5 text-start">{t(lang, 'البوابة', 'Gateway')}</th>
                <th className="py-2.5 text-start">{t(lang, 'المرجع', 'Gateway Ref')}</th>
                <th className="py-2.5 text-end">{t(lang, 'المبلغ', 'Amount')}</th>
                <th className="py-2.5 text-end">{t(lang, 'الحالة والفاتورة', 'Status & A4')}</th>
              </tr>
            </thead>
            <tbody>
              {paymentTransactions.map((tx) => (
                <tr key={tx.id} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="py-3 font-mono font-bold" style={{ color: 'var(--accent-bright)' }}>{tx.invoiceNo}</td>
                  <td className="py-3 font-semibold">{lang === 'ar' ? tx.orgNameAr : tx.orgNameEn}</td>
                  <td className="py-3">
                    {tx.gateway === 'stripe' ? '💳 Stripe' : '🇩🇿 Chargily CIB/ذهبية'}{' '}
                    <span className="text-[10px] font-mono opacity-70">({tx.mode})</span>
                  </td>
                  <td className="py-3 font-mono text-xs" style={{ color: 'var(--text-muted)' }} dir="ltr">{tx.gatewayRef}</td>
                  <td className="py-3 text-end font-mono font-extrabold" dir="ltr">
                    {tx.currency === 'DZD' ? `${tx.amountDzd.toLocaleString()} دج` : formatMoney(tx.amountUsd, currency, lang)}
                  </td>
                  <td className="py-3 text-end">
                    <div className="inline-flex items-center gap-2">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full theme-pro-badge">
                        {tx.status === 'paid' ? t(lang, 'مدفوع ✓', 'Paid ✓') : tx.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenInvoice(tx.id)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold vip-btn-secondary inline-flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3" />
                        <span>A4</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {activeInvoice && (
        <SaasInvoiceModal invoice={activeInvoice} lang={lang} onClose={() => setActiveInvoice(null)} />
      )}
    </div>
  );
};
