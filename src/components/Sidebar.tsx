import React from 'react';
import {
  LayoutDashboard,
  Grid2x2,
  GraduationCap,
  Store,
  Calculator,
  Stethoscope,
  Users,
  Cloud,
  CreditCard,
  KanbanSquare,
  Compass,
  Palette,
  Sparkles,
  Crown,
  X,
  Headphones,
  ShieldCheck,
} from 'lucide-react';
import type { AppState, NavTab } from '../types';
import { t } from '../lib/i18n';
import { VipEmblem } from './VipEmblem';

interface SidebarProps {
  state: AppState;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenMemberModal: () => void;
  onOpenAuthModal: () => void;
  onQuickConcierge: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  state,
  activeTab,
  onSelectTab,
  onOpenMemberModal,
  onOpenAuthModal,
  onQuickConcierge,
  mobileOpen,
  onCloseMobile,
}) => {
  const { settings, metrics, auth } = state;
  const lang = settings.language;
  const brandName = lang === 'ar' ? settings.brandNameAr : settings.brandNameEn;

  const groups: {
    titleAr: string;
    titleEn: string;
    items: { id: NavTab; labelAr: string; labelEn: string; icon: React.ReactNode; badge?: string }[];
  }[] = [
    {
      titleAr: 'القيادة والقطاعات',
      titleEn: 'Command & Hub',
      items: [
        {
          id: 'dashboard',
          labelAr: 'لوحة القيادة الشاملة',
          labelEn: 'Executive Command',
          icon: <LayoutDashboard className="w-[17px] h-[17px]" />,
        },
        {
          id: 'hub',
          labelAr: 'مركز القطاعات (وغيرها)',
          labelEn: 'All Sectors & More',
          icon: <Grid2x2 className="w-[17px] h-[17px]" />,
          badge: `${metrics.sectorsCount}`,
        },
      ],
    },
    {
      titleAr: 'البرامج التخصصية VIP',
      titleEn: 'Industry VIP Suites',
      items: [
        {
          id: 'schools',
          labelAr: 'المدارس وكشوف النقاط',
          labelEn: 'Schools & Report Cards',
          icon: <GraduationCap className="w-[17px] h-[17px]" />,
          badge: `${metrics.schoolStudentsCount}`,
        },
        {
          id: 'retail',
          labelAr: 'المحلات وفواتير POS',
          labelEn: 'Retail & POS Invoices',
          icon: <Store className="w-[17px] h-[17px]" />,
          badge: metrics.retailLowStockCount > 0 ? `!${metrics.retailLowStockCount}` : undefined,
        },
        {
          id: 'accounting',
          labelAr: 'المحاسبة والميزانية والاهتلاك',
          labelEn: 'Accounting & Depreciation',
          icon: <Calculator className="w-[17px] h-[17px]" />,
        },
        {
          id: 'clinics',
          labelAr: 'العيادات والحجوزات',
          labelEn: 'Clinics & Bookings',
          icon: <Stethoscope className="w-[17px] h-[17px]" />,
          badge: `${metrics.clinicAppointmentsCount}`,
        },
        {
          id: 'clients',
          labelAr: 'العملاء والكونسيرج VIP',
          labelEn: 'VIP CRM & Concierge',
          icon: <Users className="w-[17px] h-[17px]" />,
        },
      ],
    },
    {
      titleAr: 'السحابة والدفع وإدارة الـ SaaS',
      titleEn: 'Cloud, Billing & SaaS Ops',
      items: [
        {
          id: 'cloud',
          labelAr: 'المؤسسات والدفع السحابي',
          labelEn: 'Tenants, Chargily & Stripe',
          icon: <Cloud className="w-[17px] h-[17px]" />,
          badge: 'LIVE',
        },
        {
          id: 'billing',
          labelAr: 'الباقات والأرباح',
          labelEn: 'Plans & VIP Billing',
          icon: <CreditCard className="w-[17px] h-[17px]" />,
        },
        {
          id: 'operations',
          labelAr: 'مركز العمليات',
          labelEn: 'Launch Operations',
          icon: <KanbanSquare className="w-[17px] h-[17px]" />,
        },
        {
          id: 'roadmap',
          labelAr: 'خارطة طريق SaaS',
          labelEn: 'SaaS VIP Playbook',
          icon: <Compass className="w-[17px] h-[17px]" />,
          badge: lang === 'ar' ? '7 مراحل' : '7 Phases',
        },
        {
          id: 'studio',
          labelAr: 'استوديو الهوية VIP',
          labelEn: 'VIP Brand Studio',
          icon: <Palette className="w-[17px] h-[17px]" />,
        },
      ],
    },
  ];

  const navContent = (
    <div
      className="flex flex-col h-full w-[278px] border-e"
      style={{
        background: 'var(--bg-sidebar)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Brand Header */}
      <div className="p-4 pb-3 flex items-center justify-between gap-2.5">
        <button
          onClick={() => {
            onSelectTab('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-start group min-w-0"
        >
          <VipEmblem size="md" />
          <div className="min-w-0">
            <div className="font-extrabold text-sm tracking-tight truncate">{brandName}</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  background: 'var(--accent-soft)',
                  color: 'var(--accent-bright)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                <Crown className="w-3 h-3" />
                ALL-IN-ONE VIP
              </span>
            </div>
          </div>
        </button>

        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg opacity-75 hover:opacity-100"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Tenant Isolation Switcher Card */}
      <div className="px-3 pb-2">
        <button
          onClick={() => {
            onOpenAuthModal();
            onCloseMobile();
          }}
          className="w-full p-2.5 rounded-xl border text-start transition-all hover:opacity-95 flex items-center gap-2.5"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--accent-border)',
          }}
        >
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
          >
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold" style={{ color: 'var(--accent-bright)' }}>
              {t(lang, 'المؤسسة النشطة (معزولة)', 'Active Tenant')}
            </div>
            <div className="text-xs font-extrabold truncate">
              {lang === 'ar' ? auth.tenant.orgNameAr : auth.tenant.orgNameEn}
            </div>
          </div>
        </button>
      </div>

      <div className="mx-4 h-px" style={{ background: 'var(--border-subtle)' }} />

      {/* Grouped Navigation Links */}
      <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto">
        {groups.map((group, gIdx) => (
          <div key={gIdx} className="space-y-1">
            <div
              className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              {lang === 'ar' ? group.titleAr : group.titleEn}
            </div>
            {group.items.map((item) => {
              const active = activeTab === item.id;
              const isWarningBadge = item.id === 'retail' && item.badge?.startsWith('!');
              const isLiveBadge = item.id === 'cloud';
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    onCloseMobile();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13px] font-semibold transition-all"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-bright)' : 'var(--text-secondary)',
                    border: active ? '1px solid var(--accent-border-strong)' : '1px solid transparent',
                  }}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span style={{ color: active ? 'var(--accent-bright)' : 'var(--text-muted)' }}>
                      {item.icon}
                    </span>
                    <span className="truncate">{lang === 'ar' ? item.labelAr : item.labelEn}</span>
                  </span>
                  {item.badge && (
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                      style={{
                        background: isWarningBadge
                          ? 'rgba(245, 158, 11, 0.2)'
                          : item.id === 'roadmap' || isLiveBadge
                            ? 'var(--accent-gradient)'
                            : 'var(--bg-surface-elevated)',
                        color:
                          item.id === 'roadmap' || isLiveBadge
                            ? 'var(--accent-btn-text)'
                            : isWarningBadge
                              ? 'var(--warning)'
                              : 'var(--text-secondary)',
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Launch Readiness Widget */}
      <div className="p-3.5 space-y-2.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <div
          className="p-3 rounded-2xl border"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--accent-border)',
          }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              {t(lang, 'جاهزية إطلاق المنظومة', 'Suite Launch Readiness')}
            </span>
            <span className="text-xs font-mono font-bold" style={{ color: 'var(--accent-bright)' }}>
              {metrics.launchReadiness}%
            </span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface-elevated)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${metrics.launchReadiness}%`,
                background: 'var(--accent-gradient)',
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onQuickConcierge}
            className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold vip-btn-secondary"
          >
            <Headphones className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'كونسيرج VIP', 'Concierge')}</span>
          </button>
          <button
            onClick={onOpenMemberModal}
            className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold vip-btn-primary"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>{t(lang, 'بطاقتي VIP', 'VIP Pass')}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen no-print">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
};
