import React, { useEffect, useMemo, useState } from 'react';
import {
  TrendingUp,
  Crown,
  Users,
  ShieldCheck,
  Sparkles,
  ArrowUpLeft,
  ArrowUpRight,
  Compass,
  Palette,
  RefreshCw,
  Receipt,
  CheckCircle2,
  Clock,
  Gem,
} from 'lucide-react';
import type { AiAdvisorResponse, AppState, NavTab } from '../types';
import { formatCompactMoney, formatMoney, getTierMeta } from '../lib/format';
import { t } from '../lib/i18n';
import { api } from '../lib/api';
import { VipMembershipCard } from './VipEmblem';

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
      // silent fallback
    } finally {
      setAdvisorLoading(false);
    }
  };

  useEffect(() => {
    loadAdvisor();
  }, [metrics.mrrUsd, metrics.launchReadiness]);

  const history = useMemo(() => {
    const base = metrics.monthlyHistory || [];
    if (base.length >= 6) return base;
    return state.monthlyHistory || [];
  }, [metrics.monthlyHistory, state.monthlyHistory]);

  // SVG Chart Calculations
  const chartW = 620;
  const chartH = 240;
  const padX = 46;
  const padTop = 26;
  const padBottom = 38;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padTop - padBottom;

  const values = history.map((d) => (chartMetric === 'mrr' ? d.mrrUsd : d.vipClients));
  const maxVal = Math.max(...values, 10) * 1.15;
  const minVal = 0;

  const points = history.map((d, idx) => {
    const x = padX + (idx / Math.max(1, history.length - 1)) * innerW;
    const val = chartMetric === 'mrr' ? d.mrrUsd : d.vipClients;
    const y = padTop + innerH - ((val - minVal) / (maxVal - minVal)) * innerH;
    return { x, y, data: d, val };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';

  const topVipClients = useMemo(
    () => [...clients].sort((a, b) => b.mrrUsd - a.mrrUsd).slice(0, 5),
    [clients]
  );

  const activityIcon = (type: string) => {
    switch (type) {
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

  return (
    <div className="space-y-6">
      {/* 1. VIP Executive Hero Banner */}
      <section className="vip-hero-banner p-6 sm:p-7">
        <div className="vip-shimmer-line absolute top-0 inset-x-0 h-[2px] opacity-90" />
        <div
          className="pointer-events-none absolute -top-24 -end-24 w-72 h-72 rounded-full blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--ambient-1) 0%, transparent 70%)' }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border"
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
                  'منصة SaaS VIP جاهزة للتخصيص والإطلاق التجاري',
                  'Live VIP SaaS Blueprint & Executive Command Center'
                )}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black leading-tight tracking-tight">
              {t(lang, 'مرحباً بك في مقعد القيادة VIP — ', 'Welcome to your VIP Command Center — ')}
              <span className="vip-gold-text">
                {lang === 'ar' ? settings.founderName : settings.founderNameEn}
              </span>
            </h2>

            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {lang === 'ar'
                ? 'لقد جهّزنا لك منصة SaaS متكاملة بواجهة VIP فاخرة تشمل لوحة القيادة، إدارة العملاء والكونسيرج، باقات الاشتراك (Stripe + Chargily Pay)، وحاسبة الأرباح، بالإضافة إلى خارطة طريق تفاعلية من 7 مراحل تنفيذية لبناء مشروعك وإطلاقه باحتراف.'
                : 'Your full-stack VIP SaaS platform is live — featuring an Executive Dashboard, VIP CRM & Concierge, Tiered Billing (Stripe + Chargily Pay), Revenue Simulator, and an interactive 7-phase SaaS Launch Playbook.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => onNavigate('roadmap')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm vip-btn-primary"
              >
                <Compass className="w-4 h-4" />
                <span>{t(lang, 'استكشف خطوات التنفيذ (7 مراحل)', 'Explore 7-Phase SaaS Playbook')}</span>
              </button>
              <button
                onClick={() => onNavigate('studio')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm vip-btn-secondary"
              >
                <Palette className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'خصّص هويتك وألوان VIP', 'Customize VIP Brand & Themes')}</span>
              </button>
              <button
                onClick={onOpenConcierge}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm vip-btn-secondary"
              >
                <Crown className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'طلب كونسيرج VIP', 'VIP Concierge Desk')}</span>
              </button>
            </div>
          </div>

          {/* Compact VIP Card Preview on Desktop Hero */}
          <div className="w-full lg:w-[340px] shrink-0">
            <VipMembershipCard
              settings={settings}
              readinessScore={metrics.launchReadiness}
              compact
            />
          </div>
        </div>
      </section>

      {/* 2. Executive KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: MRR */}
        <div className="vip-surface-gold vip-card-hover p-5 relative overflow-hidden">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'الإيراد الشهري المتكرر (MRR)', 'Monthly Recurring Revenue (MRR)')}
              </div>
              <div className="mt-2 text-2xl sm:text-[26px] font-black font-mono tracking-tight" dir="ltr">
                <span className="vip-gold-text">{formatMoney(metrics.mrrUsd, currency, lang)}</span>
              </div>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
            >
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 font-bold theme-emerald-text bg-emerald-500/10 px-2 py-0.5 rounded-full">
              {isRtl ? <ArrowUpLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
              +{metrics.growthRate}%
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'نمو شهري متسارع', 'MoM VIP Growth')}
            </span>
          </div>
        </div>

        {/* KPI 2: ARR */}
        <div className="vip-surface-gold vip-card-hover p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'الإيراد السنوي المتوقع (ARR)', 'Annual Run Rate (ARR)')}
              </div>
              <div className="mt-2 text-2xl sm:text-[26px] font-black font-mono tracking-tight" dir="ltr">
                {formatCompactMoney(metrics.arrUsd, currency, lang)}
              </div>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
            >
              <Crown className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="font-bold" style={{ color: 'var(--accent-bright)' }}>
              12× MRR {t(lang, 'مضاعف سنوي', 'Annualized')}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'قيمة سوقية عالية', 'Enterprise Valuation')}
            </span>
          </div>
        </div>

        {/* KPI 3: VIP Subscribers */}
        <div className="vip-surface-gold vip-card-hover p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'المشتركون وعملاء VIP', 'Subscribers & VIP Accounts')}
              </div>
              <div className="mt-2 text-2xl sm:text-[26px] font-black font-mono tracking-tight">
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
          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="font-bold theme-amber-text">
              {metrics.vipClientsCount} {t(lang, 'عميل VIP / ماسي', 'VIP / Diamond')}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {metrics.activeClientsCount} {t(lang, 'حساب مباشر بالـ CRM', 'direct CRM accounts')}
            </span>
          </div>
        </div>

        {/* KPI 4: Retention & SLA */}
        <div className="vip-surface-gold vip-card-hover p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'الاحتفاظ واستقرار المنصة', 'VIP Retention & SLA')}
              </div>
              <div className="mt-2 text-2xl sm:text-[26px] font-black font-mono tracking-tight theme-emerald-text">
                {metrics.retentionRate}%
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-emerald-500/12 theme-emerald-text">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="font-mono theme-emerald-text font-bold">
              SLA {metrics.uptime}%
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              Churn {metrics.churnRate}%
            </span>
          </div>
        </div>
      </section>

      {/* 3. Analytics Chart + Executive AI Advisor */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Revenue Growth Interactive SVG Chart */}
        <div className="xl:col-span-8 vip-surface-gold p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold">
                {t(lang, 'مسار نمو الإيرادات وعملاء VIP', 'Revenue & VIP Subscriber Trajectory')}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {t(
                  lang,
                  'مرّر المؤشر فوق النقاط لاستعراض الأداء الشهري بدقة',
                  'Hover over each month to inspect exact monthly telemetry'
                )}
              </p>
            </div>
            <div
              className="inline-flex rounded-xl p-1 border text-xs font-bold self-start"
              style={{
                background: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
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
                {t(lang, 'عملاء VIP', 'VIP Clients')}
              </button>
            </div>
          </div>

          {/* Hover summary strip */}
          <div className="flex items-center justify-between text-xs mb-3 px-1">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ background: 'var(--accent-primary)' }}
              />
              <span style={{ color: 'var(--text-secondary)' }}>
                {hoveredIdx !== null
                  ? `${
                      lang === 'ar'
                        ? history[hoveredIdx].monthAr
                        : history[hoveredIdx].monthEn
                    }: ${
                      chartMetric === 'mrr'
                        ? formatMoney(history[hoveredIdx].mrrUsd, currency, lang)
                        : `${history[hoveredIdx].vipClients} ${t(lang, 'عميل VIP', 'VIP clients')}`
                    }`
                  : t(
                      lang,
                      'آخر 6 أشهر — نمو متصاعد بنسبة +343%',
                      'Last 6 Months — Compounding +343% trajectory'
                    )}
              </span>
            </div>
            <span className="font-mono font-bold" style={{ color: 'var(--accent-bright)' }} dir="ltr">
              {chartMetric === 'mrr'
                ? formatMoney(metrics.mrrUsd, currency, lang)
                : `${metrics.vipClientsCount} VIP`}
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-[230px] select-none"
              role="img"
              aria-label="Revenue chart"
            >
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

              {/* Horizontal gridlines */}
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

              {/* Area fill */}
              {areaPath && <path d={areaPath} fill="url(#vipAreaGrad)" />}

              {/* Smooth line */}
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

              {/* Interactive data points */}
              {points.map((pt, idx) => {
                const isHovered = hoveredIdx === idx;
                return (
                  <g
                    key={idx}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    {/* Invisible generous hover zone */}
                    <rect
                      x={pt.x - 32}
                      y={padTop}
                      width={64}
                      height={innerH + 24}
                      fill="transparent"
                    />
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
                      y={chartH - 12}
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

        {/* Executive AI Strategic Advisor */}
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
                    {t(lang, 'المستشار التنفيذي الذكي VIP', 'VIP Executive AI Advisor')}
                  </h3>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {t(lang, 'تحليل مباشر لمؤشرات مشروعك الحالية', 'Live analysis based on your metrics')}
                  </div>
                </div>
              </div>
              <button
                onClick={loadAdvisor}
                disabled={advisorLoading}
                className="p-2 rounded-xl vip-btn-secondary"
                title={t(lang, 'تحديث التحليل', 'Refresh insights')}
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
                  style={{
                    background: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-extrabold" style={{ color: 'var(--accent-bright)' }}>
                      {rec.title}
                    </span>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                      style={{
                        background: 'var(--accent-soft)',
                        color: 'var(--accent-bright)',
                      }}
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

          <button
            onClick={() => onNavigate('roadmap')}
            className="mt-4 w-full py-2.5 px-4 rounded-xl text-xs font-bold vip-btn-secondary flex items-center justify-center gap-2"
          >
            <Compass className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>
              {t(
                lang,
                `فتح خطة الإطلاق (${metrics.launchReadiness}% مكتمل)`,
                `Open Launch Blueprint (${metrics.launchReadiness}% ready)`
              )}
            </span>
          </button>
        </div>
      </section>

      {/* 4. Bottom Row: Top VIP Clients & Live Activity */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Top VIP Accounts */}
        <div className="xl:col-span-7 vip-surface-gold p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-extrabold">
                {t(lang, 'نخبة العملاء VIP (Diamond & Platinum)', 'Top VIP Accounts (Diamond & Platinum)')}
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'أعلى الحسابات مساهمة في الإيراد الشهري', 'Highest contributing accounts to MRR')}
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
            {topVipClients.map((client) => {
              const meta = getTierMeta(client.tier, lang);
              return (
                <div
                  key={client.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border transition-colors"
                  style={{
                    background: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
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
                  <div className="flex items-center gap-3 shrink-0">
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

        {/* Live VIP Activity Stream */}
        <div className="xl:col-span-5 vip-surface-gold p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-extrabold">
              {t(lang, 'سجل النشاط التنفيذي المباشر', 'Live VIP Executive Activity')}
            </h3>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold theme-emerald-text">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {t(lang, 'مباشر', 'Live')}
            </span>
          </div>

          <div className="space-y-3">
            {activity.slice(0, 6).map((ev) => (
              <div
                key={ev.id}
                className="flex items-start gap-3 p-3 rounded-xl border"
                style={{
                  background: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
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
