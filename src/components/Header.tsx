import React from 'react';
import {
  Menu,
  Plus,
  Globe,
  Crown,
  CheckCircle2,
} from 'lucide-react';
import type { AppState, Currency, NavTab, VipTheme } from '../types';
import { t, UI_TEXT } from '../lib/i18n';
import { VIP_THEMES } from '../lib/format';

interface HeaderProps {
  state: AppState;
  activeTab: NavTab;
  onOpenMobileMenu: () => void;
  onUpdateSettings: (patch: Partial<AppState['settings']>) => void;
  onQuickAddClient: () => void;
  onOpenMemberModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  state,
  activeTab,
  onOpenMobileMenu,
  onUpdateSettings,
  onQuickAddClient,
  onOpenMemberModal,
}) => {
  const { settings, metrics } = state;
  const lang = settings.language;

  const currencies: { id: Currency; label: string }[] = [
    { id: 'DZD', label: 'دج' },
    { id: 'USD', label: '$' },
    { id: 'EUR', label: '€' },
  ];

  return (
    <header
      className="sticky top-0 z-30 border-b px-4 sm:px-6 lg:px-8 py-3.5 backdrop-blur-xl"
      style={{
        background: 'color-mix(in srgb, var(--bg-canvas) 84%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3 flex-wrap">
        {/* Left / Start: Mobile menu + Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl vip-btn-secondary"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">
              {UI_TEXT.nav[activeTab][lang]}
            </h1>
            <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-flex items-center gap-1 theme-emerald-text font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {UI_TEXT.header.systemOnline[lang]}
              </span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline font-mono" dir="ltr">
                MRR {metrics.mrrUsd.toLocaleString()}$
              </span>
            </div>
          </div>
        </div>

        {/* Right / End Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* VIP Theme Dots */}
          <div
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
            title={t(lang, 'تبديل ثيم الواجهة VIP', 'Switch VIP Theme')}
          >
            {VIP_THEMES.map((th) => {
              const active = settings.theme === th.id;
              return (
                <button
                  key={th.id}
                  onClick={() => onUpdateSettings({ theme: th.id as VipTheme })}
                  title={lang === 'ar' ? th.nameAr : th.nameEn}
                  className="w-5 h-5 rounded-full transition-transform flex items-center justify-center"
                  style={{
                    background: th.swatch,
                    transform: active ? 'scale(1.18)' : 'scale(1)',
                    boxShadow: active ? '0 0 0 2px var(--bg-canvas), 0 0 0 3.5px var(--accent-primary)' : 'none',
                  }}
                />
              );
            })}
          </div>

          {/* Currency Toggle */}
          <div
            className="flex items-center rounded-xl p-0.5 border text-xs font-bold"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {currencies.map((c) => {
              const active = settings.currency === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => onUpdateSettings({ currency: c.id })}
                  className="px-2.5 py-1 rounded-lg transition-colors"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-bright)' : 'var(--text-muted)',
                  }}
                >
                  {c.label}
                </button>
              );
            })}
          </div>

          {/* Language Toggle */}
          <button
            onClick={() => onUpdateSettings({ language: lang === 'ar' ? 'en' : 'ar' })}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary"
          >
            <Globe className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
          </button>

          {/* VIP Founder Badge */}
          <button
            onClick={onOpenMemberModal}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors"
            style={{
              background: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent-bright)',
            }}
          >
            <Crown className="w-3.5 h-3.5" />
            <span className="max-w-[130px] truncate">
              {lang === 'ar' ? settings.founderName : settings.founderNameEn}
            </span>
          </button>

          {/* Primary Action CTA */}
          <button
            onClick={onQuickAddClient}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm vip-btn-primary"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span>{UI_TEXT.header.addClient[lang]}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
