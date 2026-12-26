import React, { useState } from 'react';
import {
  Compass,
  CheckCircle2,
  Circle,
  Clock,
  Wallet,
  Layers,
  Cpu,
  CreditCard,
  Rocket,
  Copy,
  Check,
  Crown,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { AppState } from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface RoadmapProps {
  state: AppState;
  onStatePatch: (patch: Partial<AppState>) => void;
  onToast: (msg: string) => void;
}

export const SaasRoadmapView: React.FC<RoadmapProps> = ({
  state,
  onStatePatch,
  onToast,
}) => {
  const { settings, roadmap, metrics } = state;
  const lang = settings.language;

  const [viewMode, setViewMode] = useState<'phases' | 'architecture' | 'stack'>('phases');
  const [expandedPhase, setExpandedPhase] = useState<string>(roadmap[3]?.id || roadmap[0]?.id || '');
  const [activeArchNode, setActiveArchNode] = useState<number>(0);
  const [copiedTree, setCopiedTree] = useState(false);

  const handleToggleStep = async (stepId: string, currentDone: boolean) => {
    try {
      const res = await api.toggleRoadmapStep(stepId, !currentDone);
      onStatePatch({
        roadmap: res.roadmap,
        activity: res.activity,
        metrics: res.metrics,
      });
      if (!currentDone) {
        onToast(t(lang, 'تم إنجاز الخطوة وتقدّم مؤشر جاهزية SaaS VIP! ✓', 'Blueprint milestone completed! Readiness increased ✓'));
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const archNodes = [
    {
      titleAr: '1. واجهة المستخدم VIP (Frontend)',
      titleEn: '1. VIP Client Interface (Frontend)',
      icon: <Crown className="w-5 h-5" />,
      tech: 'React / Next.js + TypeScript + Tailwind CSS',
      descAr:
        'واجهة فائقة السرعة بتصميم VIP (Dark Luxury / RTL عربي وإنجليزي)، متجاوبة مع الجوال، وتمنح العميل تجربة دخول سلسة ولوحة قيادة فورية.',
      descEn:
        'Ultra-fast luxury VIP interface (Dark Luxury / Arabic RTL & EN), mobile-first, delivering effortless onboarding and executive UX.',
    },
    {
      titleAr: '2. الهوية والأمان (Auth & Multi-Tenant)',
      titleEn: '2. Auth & Multi-Tenant Security',
      icon: <Cpu className="w-5 h-5" />,
      tech: 'Supabase Auth / Clerk + JWT + Row-Level Security',
      descAr:
        'عزل تام لبيانات كل شركة (Tenant Isolation)، تسجيل دخول بجوجل والبريد، وصلاحيات دقيقة (Admin / VIP Manager / Member).',
      descEn:
        'Strict tenant data isolation, Google/Email authentication, and fine-grained RBAC (Admin / VIP Manager / Member).',
    },
    {
      titleAr: '3. الخادم ومنطق الأعمال (Backend API)',
      titleEn: '3. Core Backend & Business Logic',
      icon: <Layers className="w-5 h-5" />,
      tech: 'Node.js / Express / Next API Routes / Python FastAPI',
      descAr:
        'معالجة الاشتراكات، حدود الاستخدام حسب الباقة، تنفيذ المهام الثقيلة في الخلفية (Queues)، وربط خدمات الذكاء الاصطناعي بأمان.',
      descEn:
        'Handles subscription entitlements, usage metering, async background jobs, and secure AI service orchestration.',
    },
    {
      titleAr: '4. قاعدة البيانات السحابية (Database)',
      titleEn: '4. Cloud PostgreSQL Database',
      icon: <Layers className="w-5 h-5" />,
      tech: 'PostgreSQL / Supabase / Neon + Automated Backups',
      descAr:
        'تخزين منظم للعملاء، المؤسسات، الاشتراكات، والفواتير مع نسخ احتياطي تلقائي يومي وتشفير كامل أثناء النقل والتخزين.',
      descEn:
        'Structured relational storage for tenants, users, subscriptions, and audit logs with daily automated backups & encryption.',
    },
    {
      titleAr: '5. الفوترة والنمو والذكاء الاصطناعي (Billing & AI)',
      titleEn: '5. Billing, Payments & VIP Automations',
      icon: <CreditCard className="w-5 h-5" />,
      tech: 'Stripe Global + Chargily Pay (CIB/Edahabia) + Resend + AI',
      descAr:
        'الاشتراكات المتكررة بالدولار أو الدينار الجزائري، إرسال الفواتير تلقائياً، وتنبيهات تقليل الإلغاء (Churn) ورفع ولاء عملاء VIP.',
      descEn:
        'Recurring global & local DZD billing, automated invoicing, email lifecycle flows, and VIP retention automations.',
    },
  ];

  const saasFolderBlueprint = `my-vip-saas/
├── src/
│   ├── app/                 # واجهات Next.js / React (Landing, Auth, VIP Dashboard)
│   ├── components/
│   │   ├── ui/              # أزرار وبطاقات VIP الفاخرة (Gold / Emerald / Ivory)
│   │   ├── billing/         # جداول الباقات، حاسبة الأرباح، ونوافذ الدفع
│   │   └── concierge/       # مكتب الكونسيرج VIP وتذاكر الأولوية
│   ├── server/
│   │   ├── auth/            # تسجيل الدخول الآمن وعزل المستأجرين (Multi-Tenant)
│   │   ├── billing/         # Webhooks لـ Stripe & Chargily Pay (CIB / الذهبية)
│   │   └── ai/              # المساعد التنفيذي الذكي وتحليلات النمو
│   └── lib/                 # تنسيق العملات (دج / $ / €) ودعم RTL/LTR
├── database/
│   └── schema.sql           # جداول: users, tenants, plans, subscriptions, invoices
└── README.md                # دليل التشغيل والنشر على Vercel / VPS`;

  const handleCopyTree = () => {
    navigator.clipboard?.writeText(saasFolderBlueprint).then(() => {
      setCopiedTree(true);
      setTimeout(() => setCopiedTree(false), 1800);
    });
  };

  return (
    <div className="space-y-6">
      {/* Executive Playbook Hero Banner */}
      <section className="vip-hero-banner p-6 sm:p-7">
        <div className="vip-shimmer-line absolute top-0 inset-x-0 h-[2px]" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border"
              style={{
                background: 'var(--accent-soft)',
                borderColor: 'var(--accent-border-strong)',
                color: 'var(--accent-bright)',
              }}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{t(lang, 'الدليل التنفيذي الكامل لبناء SaaS VIP', 'Complete Executive SaaS VIP Execution Blueprint')}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black">
              {t(
                lang,
                'الخطوات الصحيحة لبناء وإطلاق SaaS بواجهة VIP احترافية',
                'The Exact 7-Phase Playbook to Build & Launch a Luxury VIP SaaS'
              )}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'اتبع هذه المراحل السبع بالترتيب، وعلّم على كل خطوة تنجزها ليتم حفظ تقدمك ورفع مؤشر جاهزية الإطلاق. صُممت هذه الخطة لتناسب السوق العربي والمحلي (الجزائر CIB/الذهبية) والأسواق العالمية (Stripe).',
                'Execute these 7 proven phases sequentially and check off each milestone to persist your progress and raise your Launch Readiness Score.'
              )}
            </p>
          </div>

          {/* Progress Medallion */}
          <div
            className="p-5 rounded-2xl border min-w-[230px] shrink-0"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--accent-border-strong)',
            }}
          >
            <div className="flex items-center justify-between text-xs font-bold mb-2">
              <span>{t(lang, 'إنجاز خارطة الطريق', 'Blueprint Progress')}</span>
              <span className="font-mono text-base" style={{ color: 'var(--accent-bright)' }}>
                {metrics.roadmapPercent}%
              </span>
            </div>
            <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface-elevated)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${metrics.roadmapPercent}%`, background: 'var(--accent-gradient)' }}
              />
            </div>
            <div className="mt-2.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              {t(
                lang,
                `${metrics.completedSteps} من ${metrics.totalSteps} خطوة مكتملة • جاهزية ${metrics.launchReadiness}%`,
                `${metrics.completedSteps} of ${metrics.totalSteps} steps done • ${metrics.launchReadiness}% Ready`
              )}
            </div>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {[
            { id: 'phases', labelAr: 'المراحل الـ 7 التنفيذية', labelEn: '7 Execution Phases', icon: <Rocket className="w-4 h-4" /> },
            { id: 'architecture', labelAr: 'مخطط البنية التقنية للـ SaaS', labelEn: 'SaaS System Architecture', icon: <Layers className="w-4 h-4" /> },
            { id: 'stack', labelAr: 'التقنيات وهيكلية المشروع', labelEn: 'Tech Stack & Folder Blueprint', icon: <Cpu className="w-4 h-4" /> },
          ].map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setViewMode(tab.id as typeof viewMode)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all"
                style={{
                  background: active ? 'var(--accent-gradient)' : 'var(--bg-surface)',
                  color: active ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                  border: active ? '1px solid transparent' : '1px solid var(--border-subtle)',
                }}
              >
                {tab.icon}
                <span>{lang === 'ar' ? tab.labelAr : tab.labelEn}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: 7 INTERACTIVE EXECUTION PHASES */}
      {viewMode === 'phases' && (
        <div className="space-y-4">
          {roadmap.map((phase) => {
            const doneCount = phase.steps.filter((s) => s.done).length;
            const allDone = doneCount === phase.steps.length;
            const isOpen = expandedPhase === phase.id;

            return (
              <div
                key={phase.id}
                className="vip-surface-gold overflow-hidden transition-all"
                style={{
                  borderColor: allDone
                    ? 'rgba(16, 185, 129, 0.45)'
                    : isOpen
                      ? 'var(--accent-border-strong)'
                      : 'var(--accent-border)',
                }}
              >
                {/* Phase Header */}
                <button
                  onClick={() => setExpandedPhase(isOpen ? '' : phase.id)}
                  className="w-full p-5 text-start flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center font-black text-base shrink-0"
                      style={{
                        background: allDone ? 'rgba(16, 185, 129, 0.18)' : 'var(--accent-gradient)',
                        color: allDone ? '#34d399' : 'var(--accent-btn-text)',
                        border: allDone ? '1px solid rgba(16, 185, 129, 0.4)' : 'none',
                      }}
                    >
                      {allDone ? <CheckCircle2 className="w-5 h-5" /> : `0${phase.number}`}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base sm:text-lg font-extrabold">
                          {lang === 'ar' ? phase.titleAr : phase.titleEn}
                        </h3>
                        {allDone && (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 theme-emerald-text">
                            {t(lang, 'مكتملة ✓', 'Completed ✓')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {lang === 'ar' ? phase.subtitleAr : phase.subtitleEn}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                    <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                        {lang === 'ar' ? phase.durationAr : phase.durationEn}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Wallet className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                        {lang === 'ar' ? phase.budgetAr : phase.budgetEn}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg" style={{ background: 'var(--bg-surface-elevated)', color: 'var(--accent-bright)' }}>
                      {doneCount}/{phase.steps.length}
                    </span>
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </button>

                {/* Expanded Milestones */}
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 border-t space-y-4" style={{ borderColor: 'var(--border-subtle)' }}>
                    {/* Goal & Tools strip */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3">
                      <div
                        className="md:col-span-7 p-3.5 rounded-xl border text-xs sm:text-sm"
                        style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                      >
                        <span className="font-bold" style={{ color: 'var(--accent-bright)' }}>
                          {t(lang, 'الهدف التنفيذي للمرحلة: ', 'Phase Target: ')}
                        </span>
                        <span style={{ color: 'var(--text-primary)' }}>
                          {lang === 'ar' ? phase.goalAr : phase.goalEn}
                        </span>
                      </div>
                      <div
                        className="md:col-span-5 p-3.5 rounded-xl border flex items-center flex-wrap gap-1.5"
                        style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                      >
                        {phase.tools.map((tool) => (
                          <span
                            key={tool}
                            className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg"
                            style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
                          >
                            {tool}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Interactive Checkable Steps */}
                    <div className="space-y-2.5">
                      {phase.steps.map((step) => (
                        <button
                          key={step.id}
                          onClick={() => handleToggleStep(step.id, step.done)}
                          className="w-full p-3.5 rounded-xl border text-start flex items-center gap-3 transition-all hover:opacity-95"
                          style={{
                            background: step.done ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                            borderColor: step.done ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                          }}
                        >
                          {step.done ? (
                            <CheckCircle2 className="w-5 h-5 shrink-0 theme-emerald-text" />
                          ) : (
                            <Circle className="w-5 h-5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                          )}
                          <span
                            className={`text-xs sm:text-sm font-semibold ${
                              step.done ? 'line-through opacity-80' : ''
                            }`}
                          >
                            {lang === 'ar' ? step.labelAr : step.labelEn}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: INTERACTIVE 5-LAYER ARCHITECTURE BLUEPRINT */}
      {viewMode === 'architecture' && (
        <div className="vip-surface-gold p-6 space-y-6">
          <div>
            <h3 className="text-lg font-extrabold">
              {t(
                lang,
                'الهندسة المعمارية القياسية لأي منصة SaaS ناجحة بواجهة VIP',
                'Standard Production Architecture for a Scalable VIP SaaS'
              )}
            </h3>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'اضغط على أي طبقة أدناه لمعرفة دورها الدقيق والتقنيات الموصى بها لتنفيذها باحتراف.',
                'Click each architectural layer below to explore its exact role and recommended technologies.'
              )}
            </p>
          </div>

          {/* Interactive Layer Flow */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {archNodes.map((node, idx) => {
              const active = activeArchNode === idx;
              return (
                <button
                  key={idx}
                  onClick={() => setActiveArchNode(idx)}
                  className="p-4 rounded-2xl border text-start transition-all flex flex-col gap-2"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                    borderColor: active ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                    transform: active ? 'translateY(-2px)' : 'none',
                  }}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{
                      background: active ? 'var(--accent-gradient)' : 'var(--bg-surface)',
                      color: active ? 'var(--accent-btn-text)' : 'var(--accent-bright)',
                    }}
                  >
                    {node.icon}
                  </div>
                  <div className="font-extrabold text-sm leading-snug">
                    {lang === 'ar' ? node.titleAr : node.titleEn}
                  </div>
                  <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                    {node.tech}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Layer Detail */}
          <div
            className="p-5 rounded-2xl border"
            style={{
              background: 'var(--bg-surface-elevated)',
              borderColor: 'var(--accent-border-strong)',
            }}
          >
            <div className="flex items-center gap-2 text-sm font-black" style={{ color: 'var(--accent-bright)' }}>
              <span>{lang === 'ar' ? archNodes[activeArchNode].titleAr : archNodes[activeArchNode].titleEn}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed">
              {lang === 'ar' ? archNodes[activeArchNode].descAr : archNodes[activeArchNode].descEn}
            </p>
            <div className="mt-3 inline-flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
              <span>{t(lang, 'التقنيات المقترحة:', 'Recommended Stack:')}</span>
              <strong>{archNodes[activeArchNode].tech}</strong>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RECOMMENDED STACK & REAL PROJECT STRUCTURE */}
      {viewMode === 'stack' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-6 vip-surface-gold p-6 space-y-4">
            <h3 className="text-lg font-extrabold">
              {t(lang, 'حزمة التقنيات الذهبية لبناء SaaS سريع وفاخر', 'Golden VIP SaaS Tech Stack (Fast & Scalable)')}
            </h3>
            <div className="space-y-3 text-sm">
              {[
                {
                  roleAr: 'الواجهة الأمامية (VIP Frontend)',
                  roleEn: 'VIP Frontend UI',
                  pick: 'React + TypeScript + Tailwind CSS (أو Next.js 15)',
                  whyAr: 'سرعة فائقة، تحكم كامل بالثيمات الفاخرة، ودعم ممتاز للعربية RTL والإنجليزية.',
                  whyEn: 'Ultra-fast, pixel-perfect luxury theme control, and native Arabic RTL + EN support.',
                },
                {
                  roleAr: 'الخادم وقاعدة البيانات (Backend & DB)',
                  roleEn: 'Backend & Database',
                  pick: 'Supabase (PostgreSQL + Auth) أو Node.js + Express',
                  whyAr: 'يوفر لك قاعدة بيانات علائقية قوية + تسجيل دخول جاهز + أمان عزل البيانات (RLS) خلال ساعات.',
                  whyEn: 'Instant PostgreSQL, built-in Auth, and multi-tenant Row-Level Security in hours.',
                },
                {
                  roleAr: 'الدفع والفوترة (Payments — محلي + دولي)',
                  roleEn: 'Payments (Local DZ + Global)',
                  pick: 'Chargily Pay (CIB / الذهبية) + Stripe / Paddle',
                  whyAr: 'إذا كنت في الجزائر تستطيع تحصيل الاشتراك الشهري بالبطاقة الذهبية و CIB، ومع Stripe تستهدف العالم بالدولار.',
                  whyEn: 'Collect DZD locally via Edahabia/CIB while charging USD globally via Stripe or Paddle.',
                },
                {
                  roleAr: 'النشر والمراقبة (Hosting & Ops)',
                  roleEn: 'Hosting & Observability',
                  pick: 'Vercel / Railway + Cloudflare + Resend + PostHog',
                  whyAr: 'تكلفة شبه صفرية في البداية، سرعة عالمية، إرسال إيميلات احترافية، وتحليل سلوك المستخدمين.',
                  whyEn: 'Near-zero starting cost, global CDN speed, transactional emails, and product analytics.',
                },
              ].map((row, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl border"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                    {lang === 'ar' ? row.roleAr : row.roleEn}
                  </div>
                  <div className="font-mono font-extrabold text-sm mt-0.5" style={{ color: 'var(--accent-bright)' }}>
                    {row.pick}
                  </div>
                  <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'ar' ? row.whyAr : row.whyEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="xl:col-span-6 vip-surface-gold p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-lg font-extrabold">
                  {t(lang, 'الهيكلية القياسية لمشروع SaaS VIP', 'Standard VIP SaaS Project Blueprint')}
                </h3>
                <button
                  onClick={handleCopyTree}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary"
                >
                  {copiedTree ? <Check className="w-3.5 h-3.5 theme-emerald-text" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedTree ? t(lang, 'تم النسخ', 'Copied') : t(lang, 'نسخ الهيكل', 'Copy Structure')}</span>
                </button>
              </div>
              <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
                {t(
                  lang,
                  'هذه هي نفس الهيكلية النظيفة المطبقة في مشروعك الحالي داخل المستودع، ويمكنك البناء عليها فوراً وتحويلها لفكرتك الخاصة.',
                  'This clean modular architecture matches your live workspace repository — ready to customize for any SaaS niche.'
                )}
              </p>
              <pre
                className="p-4 rounded-xl text-xs font-mono overflow-x-auto leading-relaxed border"
                dir="ltr"
                style={{
                  background: 'var(--bg-canvas)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--text-primary)',
                }}
              >
                {saasFolderBlueprint}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
