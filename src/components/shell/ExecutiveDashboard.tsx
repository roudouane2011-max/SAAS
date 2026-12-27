import React, { useEffect, useMemo, useState } from 'react';
import {
  TrendingUp,
  Crown,
  Users,
  ShieldCheck,
  Sparkles,
  ArrowUpLeft,
  ArrowUpRight,
  GraduationCap,
  Store,
  Calculator,
  Stethoscope,
  Grid2x2,
  RefreshCw,
  Receipt,
  CheckCircle2,
  Clock,
  Gem,
  Compass,
  Palette,
  Building2,
  GitBranch,
  Cloud,
} from 'lucide-react';
import type { AiAdvisorResponse, AppState, NavTab } from '../../types';
import { formatCompactMoney, formatMoney, getTierMeta } from '../../lib/format';
import { t, getLocalizedOrgName } from '../../lib/i18n';
import { api } from '../../lib/api';
import { VipMembershipCard } from '../identity/VipEmblem';

interface DashboardProps {
  state: AppState;
  onNavigate: (tab: NavTab) => void;
  onOpenConcierge: () => void;
}

export const ExecutiveDashboard: React.FC<DashboardProps> = ({
  state,
  onNavigate,
  onOpenConcierge,
}) => {
  const { settings, metrics, clients, activity } = state;
  const lang = settings.language;
  const currency = settings.currency;
  const isRtl = lang === 'ar';

  const [chartMetric, setChartMetric] = useState<'mrr' | 'vip'>('mrr');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [advisor, setAdvisor] = useState<AiAdvisorResponse | null>(null);
  const [advisorLoading, setAdvisorLoading] = useState(false);

  const loadAdvisor = async () => {
    setAdvisorLoading(true);
    try {
      const res = await api.getAiAdvisor();
      setAdvisor(res);
    } catch {
      // silent
    } finally {
      setAdvisorLoading(false);
    }
  };

  useEffect(() => {
    loadAdvisor();
  }, [metrics.mrrUsd, metrics.launchReadiness, metrics.retailTotalSalesUsd, metrics.schoolStudentsCount]);

  const history = useMemo(() => {
    const base = metrics.monthlyHistory || [];
    return base.length >= 6 ? base : state.monthlyHistory || [];
  }, [metrics.monthlyHistory, state.monthlyHistory]);

  const chartW = 620;
  const chartH = 230;
  const padX = 46;
  const padTop = 24;
  const padBottom = 36;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padTop - padBottom;

  const values = history.map((d) => (chartMetric === 'mrr' ? d.mrrUsd : d.vipClients));
  const maxVal = Math.max(...values, 10) * 1.15;

  const points = history.map((d, idx) => {
    const x = padX + (idx / Math.max(1, history.length - 1)) * innerW;
    const val = chartMetric === 'mrr' ? d.mrrUsd : d.vipClients;
    const y = padTop + innerH - (val / maxVal) * innerH;
    return { x, y, data: d, val };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';

  const activityIcon = (type: string) => {
    switch (type) {
      case 'school':
        return <GraduationCap className="w-4 h-4 theme-amber-text" />;
      case 'retail':
        return <Store className="w-4 h-4 theme-emerald-text" />;
      case 'accounting':
        return <Calculator className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />;
      case 'clinic':
        return <Stethoscope className="w-4 h-4 text-sky-400" />;
      case 'vip':
        return <Crown className="w-4 h-4 theme-amber-text" />;
      case 'billing':
        return <Receipt className="w-4 h-4 theme-emerald-text" />;
      case 'roadmap':
        return <CheckCircle2 className="w-4 h-4 text-sky-400" />;
      default:
        return <Users className="w-4 h-4 theme-amber-text" />;
    }
  };

  const ArrowIcon = isRtl ? ArrowUpLeft : ArrowUpRight;

  const sectorCards: {
    tab: NavTab;
    titleAr: string;
    titleEn: string;
    statAr: string;
    statEn: string;
    subAr: string;
    subEn: string;
    icon: React.ReactNode;
  }[] = [
    {
      tab: 'schools',
      titleAr: 'المدارس الخاصة',
      titleEn: 'Private Schools',
      statAr: `${metrics.schoolStudentsCount} تلميذ`,
      statEn: `${metrics.schoolStudentsCount} Students`,
      subAr: `رسوم محصّلة: ${formatMoney(metrics.schoolCollectedUsd, currency, lang)}`,
      subEn: `Collected: ${formatMoney(metrics.schoolCollectedUsd, currency, lang)}`,
      icon: <GraduationCap className="w-5 h-5" />,
    },
    {
      tab: 'retail',
      titleAr: 'التجارة والمحلات (مطاعم، ملابس، حلويات، خردوات)',
      titleEn: 'Commerce & Shops (Dining, Fashion, Pastry, Retail)',
      statAr: formatMoney(metrics.retailTotalSalesUsd, currency, lang),
      statEn: formatMoney(metrics.retailTotalSalesUsd, currency, lang),
      subAr: `أرباح: ${formatMoney(metrics.retailTotalProfitUsd, currency, lang)} • ${state.bizflowQuotes?.length || 0} عروض`,
      subEn: `Profit: ${formatMoney(metrics.retailTotalProfitUsd, currency, lang)} • ${state.bizflowQuotes?.length || 0} Quotes`,
      icon: <Store className="w-5 h-5" />,
    },
    {
      tab: 'accounting',
      titleAr: 'المحاسبين والمالية',
      titleEn: 'Accountants & Tax',
      statAr: formatMoney(metrics.accountingNetProfitUsd, currency, lang),
      statEn: formatMoney(metrics.accountingNetProfitUsd, currency, lang),
      subAr: `صافي الربح • ${state.accountantFilings.length} ملفات جباية`,
      subEn: `Net Profit • ${state.accountantFilings.length} tax filings`,
      icon: <Calculator className="w-5 h-5" />,
    },
    {
      tab: 'clinics',
      titleAr: 'العيادات والحجوزات',
      titleEn: 'Clinics & Bookings',
      statAr: `${metrics.clinicAppointmentsCount} موعد`,
      statEn: `${metrics.clinicAppointmentsCount} Bookings`,
      subAr: `إيراد الكشوفات: ${formatMoney(metrics.clinicRevenueUsd, currency, lang)}`,
      subEn: `Revenue: ${formatMoney(metrics.clinicRevenueUsd, currency, lang)}`,
      icon: <Stethoscope className="w-5 h-5" />,
    },
    {
      tab: 'hub',
      titleAr: 'قطاعات إضافية ("وغيرها")',
      titleEn: 'More Verticals (& Custom)',
      statAr: `${metrics.sectorsCount} قطاعات`,
      statEn: `${metrics.sectorsCount} Sectors`,
      subAr: 'مطاعم، عقارات، أندية + إضافة قطاعك',
      subEn: 'Dining, Real Estate, Gyms + Build Yours',
      icon: <Grid2x2 className="w-5 h-5" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Executive Hero Banner */}
      <section className="vip-hero-banner p-6 sm:p-7">
        <div className="vip-shimmer-line absolute top-0 inset-x-0 h-[2px] opacity-90" />
        <div
          className="pointer-events-none absolute -top-24 -end-24 w-72 h-72 rounded-full blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--ambient-1) 0%, transparent 70%)' }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border"
              style={{
                background: 'var(--accent-soft)',
                borderColor: 'var(--accent-border-strong)',
                color: 'var(--accent-bright)',
              }}
            >
              <Gem className="w-3.5 h-3.5" />
              <span>
                {t(
                  lang,
                  'EL GOLEA CLOUD — منصة SaaS متعددة التطبيقات (BizFlow • School • POS • Booking • Marketplace • PG16 RLS)',
                  'EL GOLEA CLOUD — Multi-App SaaS Platform (BizFlow • School • POS • Booking • Marketplace • PG16 RLS)',
                  'EL GOLEA CLOUD — Plateforme SaaS Multi-Applications (BizFlow • School • POS • Booking • PG16 RLS)'
                )}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black leading-tight tracking-tight">
              {t(lang, 'مرحباً بك في مركز القيادة الشامل — ', 'Welcome to Your All-in-One Command Center — ')}
              <span className="vip-gold-text">
                {lang === 'ar' ? settings.founderName : settings.founderNameEn}
              </span>
            </h2>

            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {lang === 'ar'
                ? 'تم بناء وتفعيل جميع البرامج التي طلبتها داخل منصة واحدة متكاملة بواجهة فاخرة: برامج المدارس الخاصة، المحلات التجارية ونقطة البيع POS، المحاسبين والقيود والضرائب TVA/G50، العيادات والحجوزات، الشركات والكونسيرج، مع إمكانية إضافة أي قطاع آخر تريده.'
                : 'Every requested business system is live inside one unified luxury platform: Private Schools, Retail Stores & POS, Accountants & VAT/TVA Ledger, Clinics & Bookings, Corporate CRM & Concierge, plus unlimited custom verticals.'}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                onClick={() => onNavigate('hub')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm vip-btn-primary"
              >
                <Grid2x2 className="w-4 h-4" />
                <span>{t(lang, 'تصفح كل القطاعات والبرامج', 'Explore All Suites & Verticals')}</span>
              </button>
              <button
                onClick={() => onNavigate('schools')}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm vip-btn-secondary"
              >
                <GraduationCap className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'المدارس', 'Schools')}</span>
              </button>
              <button
                onClick={() => onNavigate('retail')}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm vip-btn-secondary"
              >
                <Store className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'التجارة والمحلات (POS)', 'Commerce & Shops POS')}</span>
              </button>
              <button
                onClick={() => onNavigate('accounting')}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm vip-btn-secondary"
              >
                <Calculator className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'المحاسبين', 'Accountants')}</span>
              </button>
              <button
                onClick={() => onNavigate('studio')}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm vip-btn-secondary"
              >
                <Palette className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'تخصيص الهوية', 'Brand Studio')}</span>
              </button>
            </div>
          </div>

          <div className="w-full lg:w-[340px] shrink-0">
            <VipMembershipCard
              settings={settings}
              readinessScore={metrics.launchReadiness}
              compact
            />
          </div>
        </div>
      </section>

      {/* 1.5 EL GOLEA CLOUD Phase 1 — Active Tenant & RBAC Foundation Bar */}
      <section
        className="p-4 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          background: 'linear-gradient(135deg, var(--accent-soft), var(--bg-surface))',
          borderColor: 'var(--accent-border-strong)',
        }}
      >
        <div className="flex items-start sm:items-center gap-3">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: 'var(--accent-gradient)', color: 'var(--accent-btn-text)' }}
          >
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-black">
                {t(
                  lang,
                  'النواة السحابية متعددة الشركات (BizFlow SaaS — Phase 1)',
                  'Multi-Tenant SaaS Foundation (BizFlow SaaS — Phase 1)',
                  'Fondation SaaS Multi-Entreprises (BizFlow — Phase 1)'
                )}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase" style={{ background: 'var(--bg-surface-elevated)', color: 'var(--accent-bright)' }}>
                {state.auth.tenant.planCode} • {state.auth.subscriptionLifecycle?.status || state.auth.tenant.subscriptionStatus}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-emerald-500/15 text-emerald-400">
                RBAC: {state.auth.user.role}
              </span>
            </div>
            <div className="text-xs mt-1 flex items-center gap-3 flex-wrap" style={{ color: 'var(--text-secondary)' }}>
              <span>
                {t(lang, 'المؤسسة النشطة:', 'Active Org:', 'Organisation :')}{' '}
                <strong>{getLocalizedOrgName(state.auth.tenant, lang)}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <GitBranch className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                {state.branches?.length || 1} {t(lang, 'فروع نشطة', 'active branches', 'agences')}
              </span>
              <span>
                {state.members?.length || 1} {t(lang, 'عضو وصلاحيات', 'members & RBAC', 'membres & RBAC')}
              </span>
              <span>
                {state.auditLogs?.length || 0} {t(lang, 'حدث في سجل التدقيق', 'audit events', 'événements audit')}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onNavigate('marketplace')}
            className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-primary flex items-center gap-1.5"
          >
            <Store className="w-3.5 h-3.5" />
            <span>{t(lang, 'متجر EL GOLEA CLOUD والتخصيص', 'EL GOLEA Marketplace & AI', 'Marketplace & IA EL GOLEA')}</span>
          </button>
          <button
            onClick={() => onNavigate('organization')}
            className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t(lang, 'المؤسسة و RBAC والتدقيق', 'Org, RBAC & Audit', 'Org, RBAC & Audit')}</span>
          </button>
          <button
            onClick={() => onNavigate('cloud')}
            className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1.5"
          >
            <Cloud className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'تبديل الشركات و Chargily/Stripe', 'Switch Org & Payments', 'Changer d’Org & Paiements')}</span>
          </button>
        </div>
      </section>

      {/* 2. Multi-Industry Operational Suites Quick Launcher */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {sectorCards.map((sc) => (
          <button
            key={sc.tab}
            onClick={() => onNavigate(sc.tab)}
            className="vip-surface-gold vip-card-hover p-4 text-start flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
              >
                {sc.icon}
              </div>
              <ArrowIcon className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
            </div>
            <div>
              <div className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                {lang === 'ar' ? sc.titleAr : sc.titleEn}
              </div>
              <div className="text-lg font-black font-mono mt-1 vip-gold-text truncate" dir="ltr">
                {lang === 'ar' ? sc.statAr : sc.statEn}
              </div>
              <div className="text-[11px] mt-1 truncate" style={{ color: 'var(--text-muted)' }}>
                {lang === 'ar' ? sc.subAr : sc.subEn}
              </div>
            </div>
          </button>
        ))}
      </section>

      {/* 3. Executive Aggregate SaaS KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="vip-surface-gold vip-card-hover p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'الإيراد الشهري الشامل (SaaS MRR)', 'Unified SaaS MRR')}
              </div>
              <div className="mt-2 text-2xl font-black font-mono tracking-tight vip-gold-text" dir="ltr">
                {formatMoney(metrics.mrrUsd, currency, lang)}
              </div>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
            >
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 font-bold theme-emerald-text bg-emerald-500/10 px-2 py-0.5 rounded-full">
              <ArrowIcon className="w-3.5 h-3.5" />
              {metrics.growthRate === null ? t(lang, 'النمو غير مقاس', 'Growth not measured') : `${metrics.growthRate >= 0 ? '+' : ''}${metrics.growthRate}%`}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              ARR {formatCompactMoney(metrics.arrUsd, currency, lang)}
            </span>
          </div>
        </div>

        <div className="vip-surface-gold vip-card-hover p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'المؤسسات والمشتركون', 'Organizations & Subs')}
              </div>
              <div className="mt-2 text-2xl font-black font-mono tracking-tight">
                {metrics.totalSubscribers}
              </div>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
            >
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="font-bold theme-amber-text">
              {metrics.vipClientsCount} {t(lang, 'حساب / ماسي', '/ Diamond')}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {metrics.activeClientsCount} {t(lang, 'مؤسسة بالـ CRM', 'CRM accounts')}
            </span>
          </div>
        </div>

        <div className="vip-surface-gold vip-card-hover p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'العمليات التشغيلية النشطة', 'Live Operations Tracked')}
              </div>
              <div className="mt-2 text-2xl font-black font-mono tracking-tight">
                {metrics.schoolStudentsCount + state.retailProducts.length + state.accountantFilings.length + metrics.clinicAppointmentsCount}
              </div>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
            >
              <Crown className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="font-bold" style={{ color: 'var(--accent-bright)' }}>
              {metrics.sectorsCount} {t(lang, 'قطاعات مترابطة', 'connected verticals')}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'تحديث فوري DB', 'Live DB sync')}
            </span>
          </div>
        </div>

        <div className="vip-surface-gold vip-card-hover p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'الاحتفاظ وجاهزية الإطلاق', 'Retention & Launch Score')}
              </div>
              <div className="mt-2 text-2xl font-black font-mono tracking-tight theme-emerald-text">
                {metrics.retentionRate === null ? t(lang, 'غير مقاس', 'Not measured') : `${metrics.retentionRate}%`}
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-emerald-500/12 theme-emerald-text">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="font-mono font-bold theme-emerald-text">
              {t(lang, 'جاهزية', 'Ready')} {metrics.launchReadiness}%
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {metrics.uptime === null ? t(lang, 'التوفر غير مقاس', 'Uptime not measured') : `SLA ${metrics.uptime}%`}
            </span>
          </div>
        </div>
      </section>

      {/* 4. Revenue Chart + Multi-Industry AI Advisor */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 vip-surface-gold p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold">
                {t(lang, 'مسار نمو إيرادات المنظومة الشاملة', 'All-in-One Revenue & Subscriber Growth')}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'مرّر المؤشر فوق النقاط لاستعراض النمو الشهري', 'Hover points to inspect monthly growth')}
              </p>
            </div>
            <div
              className="inline-flex rounded-xl p-1 border text-xs font-bold self-start"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                onClick={() => setChartMetric('mrr')}
                className="px-3 py-1.5 rounded-lg transition-colors"
                style={{
                  background: chartMetric === 'mrr' ? 'var(--accent-gradient)' : 'transparent',
                  color: chartMetric === 'mrr' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                }}
              >
                {t(lang, 'الإيراد MRR', 'MRR Revenue')}
              </button>
              <button
                onClick={() => setChartMetric('vip')}
                className="px-3 py-1.5 rounded-lg transition-colors"
                style={{
                  background: chartMetric === 'vip' ? 'var(--accent-gradient)' : 'transparent',
                  color: chartMetric === 'vip' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                }}
              >
                {t(lang, 'عملاء', 'Clients')}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs mb-3 px-1">
            <span style={{ color: 'var(--text-secondary)' }}>
              {hoveredIdx !== null
                ? `${
                    lang === 'ar' ? history[hoveredIdx].monthAr : history[hoveredIdx].monthEn
                  }: ${
                    chartMetric === 'mrr'
                      ? formatMoney(history[hoveredIdx].mrrUsd, currency, lang)
                      : `${history[hoveredIdx].vipClients} ${t(lang, 'عميل', 'clients')}`
                  }`
                : t(lang, 'نمو متسارع عبر جميع القطاعات المفعّلة', 'Compounding multi-vertical growth')}
            </span>
            <span className="font-mono font-bold" style={{ color: 'var(--accent-bright)' }} dir="ltr">
              {chartMetric === 'mrr'
                ? formatMoney(metrics.mrrUsd, currency, lang)
                : `${metrics.vipClientsCount}`}
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-[220px] select-none">
              <defs>
                <linearGradient id="vipAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="vipLineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="var(--accent-deep)" />
                  <stop offset="55%" stopColor="var(--accent-primary)" />
                  <stop offset="100%" stopColor="var(--accent-bright)" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padTop + innerH * (1 - ratio);
                return (
                  <line
                    key={ratio}
                    x1={padX}
                    x2={chartW - padX}
                    y1={y}
                    y2={y}
                    stroke="var(--border-subtle)"
                    strokeDasharray="4 4"
                  />
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#vipAreaGrad)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="url(#vipLineGrad)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {points.map((pt, idx) => {
                const isHovered = hoveredIdx === idx;
                return (
                  <g
                    key={idx}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect x={pt.x - 30} y={padTop} width={60} height={innerH + 24} fill="transparent" />
                    {isHovered && (
                      <line
                        x1={pt.x}
                        x2={pt.x}
                        y1={padTop}
                        y2={padTop + innerH}
                        stroke="var(--accent-border-strong)"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 7 : 4.5}
                      fill="var(--bg-surface)"
                      stroke="var(--accent-bright)"
                      strokeWidth={isHovered ? 3.2 : 2.4}
                    />
                    <text
                      x={pt.x}
                      y={chartH - 10}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight={isHovered ? 700 : 500}
                      fill={isHovered ? 'var(--accent-bright)' : 'var(--text-muted)'}
                    >
                      {lang === 'ar' ? pt.data.monthAr : pt.data.monthEn}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* AI Strategic Advisor */}
        <div className="xl:col-span-4 vip-surface-gold p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: 'var(--accent-gradient)', color: 'var(--accent-btn-text)' }}
                >
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold">
                    {t(lang, 'المستشار التنفيذي متعدد القطاعات', 'Multi-Vertical AI Advisor')}
                  </h3>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {t(lang, 'توصيات ذكية حسب أرقام مشاريعك الحالية', 'Live strategic insights from your data')}
                  </div>
                </div>
              </div>
              <button
                onClick={loadAdvisor}
                disabled={advisorLoading}
                className="p-2 rounded-xl vip-btn-secondary"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${advisorLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="space-y-3">
              {(advisor
                ? lang === 'ar'
                  ? advisor.recommendationsAr
                  : advisor.recommendationsEn
                : []
              ).map((rec, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-extrabold" style={{ color: 'var(--accent-bright)' }}>
                      {rec.title}
                    </span>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
                    >
                      {rec.impact}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {rec.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              onClick={() => onNavigate('roadmap')}
              className="py-2.5 px-3 rounded-xl text-xs font-bold vip-btn-secondary flex items-center justify-center gap-1.5"
            >
              <Compass className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'خارطة الإطلاق', 'Playbook')}</span>
            </button>
            <button
              onClick={onOpenConcierge}
              className="py-2.5 px-3 rounded-xl text-xs font-bold vip-btn-primary flex items-center justify-center gap-1.5"
            >
              <Crown className="w-4 h-4" />
              <span>{t(lang, 'كونسيرج', 'Desk')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 5. Bottom Row: Live Multi-Sector Activity & Top Organizations */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 vip-surface-gold p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-extrabold">
                {t(lang, 'المؤسسات المشتركة عبر جميع القطاعات', 'Client Organizations Across Verticals')}
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'مدارس، محلات، مكاتب محاسبة، عيادات، وشركات', 'Schools, retail stores, CPA offices, clinics & enterprises')}
              </p>
            </div>
            <button
              onClick={() => onNavigate('clients')}
              className="text-xs font-bold px-3 py-1.5 rounded-xl vip-btn-secondary"
            >
              {t(lang, 'إدارة الكل', 'Manage All')}
            </button>
          </div>

          <div className="space-y-2.5">
            {clients.slice(0, 5).map((client) => {
              const meta = getTierMeta(client.tier, lang);
              return (
                <div
                  key={client.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0"
                      style={{
                        background: 'var(--accent-soft)',
                        color: 'var(--accent-bright)',
                        border: '1px solid var(--accent-border)',
                      }}
                    >
                      {(lang === 'ar' ? client.name : client.nameEn).slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">
                        {lang === 'ar' ? client.name : client.nameEn}
                      </div>
                      <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                        {lang === 'ar' ? client.countryAr : client.countryEn}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                    <span className="font-mono font-extrabold text-sm" dir="ltr">
                      {formatMoney(client.mrrUsd, currency, lang)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-5 vip-surface-gold p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-extrabold">
              {t(lang, 'النشاط المباشر عبر كل القطاعات', 'Live Multi-Sector Activity')}
            </h3>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold theme-emerald-text">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {t(lang, 'مباشر', 'Live')}
            </span>
          </div>

          <div className="space-y-2.5">
            {activity.slice(0, 6).map((ev) => (
              <div
                key={ev.id}
                className="flex items-start gap-3 p-3 rounded-xl border"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                  style={{ background: 'var(--accent-soft)' }}
                >
                  {activityIcon(ev.type)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold leading-relaxed">
                    {lang === 'ar' ? ev.textAr : ev.textEn}
                  </div>
                  <div className="text-[11px] mt-1 flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                    <Clock className="w-3 h-3" />
                    <span>{lang === 'ar' ? ev.timeAr : ev.timeEn}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
