import React from 'react';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  KanbanSquare,
  Compass,
  Palette,
  Sparkles,
  Crown,
  X,
  Headphones,
} from 'lucide-react';
import type { AppState, NavTab } from '../types';
import { t, UI_TEXT } from '../lib/i18n';
import { VipEmblem } from './VipEmblem';

interface SidebarProps {
  state: AppState;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenMemberModal: () => void;
  onQuickConcierge: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  state,
  activeTab,
  onSelectTab,
  onOpenMemberModal,
  onQuickConcierge,
  mobileOpen,
  onCloseMobile,
}) => {
  const { settings, metrics } = state;
  const lang = settings.language;
  const brandName = lang === 'ar' ? settings.brandNameAr : settings.brandNameEn;

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    {
      id: 'dashboard',
      label: UI_TEXT.nav.dashboard[lang],
      icon: <LayoutDashboard className="w-[18px] h-[18px]" />,
    },
    {
      id: 'clients',
      label: UI_TEXT.nav.clients[lang],
      icon: <Users className="w-[18px] h-[18px]" />,
      badge: `${state.clients.length}`,
    },
    {
      id: 'billing',
      label: UI_TEXT.nav.billing[lang],
      icon: <CreditCard className="w-[18px] h-[18px]" />,
    },
    {
      id: 'operations',
      label: UI_TEXT.nav.operations[lang],
      icon: <KanbanSquare className="w-[18px] h-[18px]" />,
    },
    {
      id: 'roadmap',
      label: UI_TEXT.nav.roadmap[lang],
      icon: <Compass className="w-[18px] h-[18px]" />,
      badge: lang === 'ar' ? '7 مراحل' : '7 Phases',
    },
    {
      id: 'studio',
      label: UI_TEXT.nav.studio[lang],
      icon: <Palette className="w-[18px] h-[18px]" />,
    },
  ];

  const navContent = (
    <div
      className="flex flex-col h-full w-[276px] border-e"
      style={{
        background: 'var(--bg-sidebar)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Brand Header */}
      <div className="p-5 pb-4 flex items-center justify-between gap-3">
        <button
          onClick={() => {
            onSelectTab('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-start group"
        >
          <VipEmblem size="md" />
          <div className="min-w-0">
            <div className="font-extrabold text-base tracking-tight truncate">
              {brandName}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  background: 'var(--accent-soft)',
                  color: 'var(--accent-bright)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                <Crown className="w-3 h-3" />
                VIP DIAMOND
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

      <div className="mx-5 h-px" style={{ background: 'var(--border-subtle)' }} />

      {/* Navigation Links */}
      <nav className="flex-1 px-3.5 py-4 space-y-1.5 overflow-y-auto">
        <div
          className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider"
          style={{ color: 'var(--text-muted)' }}
        >
          {t(lang, 'القيادة التنفيذية', 'Executive Suite')}
        </div>

        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all relative"
              style={{
                background: active ? 'var(--accent-soft)' : 'transparent',
                color: active ? 'var(--accent-bright)' : 'var(--text-secondary)',
                border: active ? '1px solid var(--accent-border-strong)' : '1px solid transparent',
              }}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span style={{ color: active ? 'var(--accent-bright)' : 'var(--text-muted)' }}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge && (
                <span
                  className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0"
                  style={{
                    background: item.id === 'roadmap' ? 'var(--accent-gradient)' : 'var(--bg-surface-elevated)',
                    color: item.id === 'roadmap' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                  }}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Launch Readiness Widget */}
      <div className="p-4 space-y-3">
        <div
          className="p-3.5 rounded-2xl border"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--accent-border)',
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              {t(lang, 'جاهزية إطلاق SaaS', 'SaaS Launch Readiness')}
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
          <div className="mt-2 flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span>
              {metrics.completedSteps}/{metrics.totalSteps} {t(lang, 'خطوة منجزة', 'steps done')}
            </span>
            <button
              onClick={() => onSelectTab('roadmap')}
              className="font-bold hover:underline"
              style={{ color: 'var(--accent-bright)' }}
            >
              {t(lang, 'متابعة الخطة ←', 'Open Playbook →')}
            </button>
          </div>
        </div>

        {/* VIP Concierge & Founder Card */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onQuickConcierge}
            className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold vip-btn-secondary"
          >
            <Headphones className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'كونسيرج VIP', 'Concierge')}</span>
          </button>
          <button
            onClick={onOpenMemberModal}
            className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold vip-btn-primary"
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
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">{navContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
};
