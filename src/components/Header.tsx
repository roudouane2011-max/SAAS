import React from 'react';
import {
  Menu,
  Plus,
  Globe,
  Crown,
  CheckCircle2,
  GraduationCap,
  Store,
  Calculator,
  Stethoscope,
  Cloud,
  Building2,
} from 'lucide-react';
import type { AppState, Currency, NavTab, VipTheme } from '../types';
import { t } from '../lib/i18n';
import { VIP_THEMES } from '../lib/format';

interface HeaderProps {
  state: AppState;
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  onOpenMobileMenu: () => void;
  onUpdateSettings: (patch: Partial<AppState['settings']>) => void;
  onQuickAddClient: () => void;
  onOpenMemberModal: () => void;
  onOpenAuthModal: () => void;
}

const TAB_TITLES: Record<NavTab, { ar: string; en: string }> = {
  dashboard: { ar: 'لوحة القيادة الشاملة VIP', en: 'Executive All-in-One VIP' },
  hub: { ar: 'مركز القطاعات والمنظومات (وغيرها)', en: 'Multi-Industry Suites Hub' },
  schools: { ar: 'المدارس الخاصة وكشوف النقاط A4', en: 'Private Schools & A4 Report Cards' },
  retail: { ar: 'المحلات التجارية و POS (حراري و A4)', en: 'Retail POS (Thermal 80mm & A4)' },
  accounting: { ar: 'المحاسبة والميزانية وجدول الاهتلاكات', en: 'Accounting, Budgets & Depreciation' },
  clinics: { ar: 'برنامج العيادات والحجوزات VIP', en: 'Clinics & Bookings Suite' },
  clients: { ar: 'العملاء والكونسيرج VIP', en: 'VIP Clients & Concierge CRM' },
  cloud: { ar: 'المؤسسات والدفع السحابي (Chargily & Stripe)', en: 'Multi-Tenants, Chargily & Stripe Cloud' },
  billing: { ar: 'الباقات والفوترة والأرباح', en: 'VIP Plans, Billing & Profit' },
  operations: { ar: 'مركز العمليات والإطلاق', en: 'Launch Operations Board' },
  roadmap: { ar: 'خارطة طريق بناء SaaS VIP', en: 'SaaS VIP Execution Playbook' },
  studio: { ar: 'استوديو الهوية والتخصيص VIP', en: 'VIP Brand Studio' },
};

export const Header: React.FC<HeaderProps> = ({
  state,
  activeTab,
  onNavigate,
  onOpenMobileMenu,
  onUpdateSettings,
  onQuickAddClient,
  onOpenMemberModal,
  onOpenAuthModal,
}) => {
  const { settings, metrics, auth } = state;
  const lang = settings.language;

  const currencies: { id: Currency; label: string }[] = [
    { id: 'DZD', label: 'دج' },
    { id: 'USD', label: '$' },
    { id: 'EUR', label: '€' },
  ];

  const quickSectors: { id: NavTab; labelAr: string; labelEn: string; icon: React.ReactNode }[] = [
    { id: 'schools', labelAr: 'مدارس', labelEn: 'Schools', icon: <GraduationCap className="w-3.5 h-3.5" /> },
    { id: 'retail', labelAr: 'محلات POS', labelEn: 'Retail POS', icon: <Store className="w-3.5 h-3.5" /> },
    { id: 'accounting', labelAr: 'محاسبين', labelEn: 'CPAs', icon: <Calculator className="w-3.5 h-3.5" /> },
    { id: 'clinics', labelAr: 'عيادات', labelEn: 'Clinics', icon: <Stethoscope className="w-3.5 h-3.5" /> },
    { id: 'cloud', labelAr: 'السحابة والدفع', labelEn: 'Cloud/Pay', icon: <Cloud className="w-3.5 h-3.5" /> },
  ];

  return (
    <header
      className="sticky top-0 z-30 border-b px-4 sm:px-6 lg:px-8 py-3 backdrop-blur-xl no-print"
      style={{
        background: 'color-mix(in srgb, var(--bg-canvas) 86%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3 flex-wrap">
        {/* Title + Status */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl vip-btn-secondary"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight truncate">
              {TAB_TITLES[activeTab][lang]}
            </h1>
            <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-flex items-center gap-1 theme-emerald-text font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {lang === 'ar' ? auth.tenant.orgNameAr : auth.tenant.orgNameEn}
              </span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline font-mono" dir="ltr">
                MRR {metrics.mrrUsd.toLocaleString()}$
              </span>
            </div>
          </div>
        </div>

        {/* Quick Sector Switcher Pills */}
        <div className="hidden 2xl:flex items-center gap-1">
          {quickSectors.map((sec) => {
            const active = activeTab === sec.id;
            return (
              <button
                key={sec.id}
                onClick={() => onNavigate(sec.id)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all"
                style={{
                  background: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  color: active ? 'var(--accent-bright)' : 'var(--text-secondary)',
                  border: active ? '1px solid var(--accent-border-strong)' : '1px solid var(--border-subtle)',
                }}
              >
                {sec.icon}
                <span>{lang === 'ar' ? sec.labelAr : sec.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* VIP Theme Dots */}
          <div
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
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
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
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

          {/* Multi-Tenant Login / Switcher Button */}
          <button
            onClick={onOpenAuthModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors vip-btn-secondary"
            title={t(lang, 'تسجيل الدخول / تبديل المؤسسة المستأجرة', 'Login / Switch Tenant')}
          >
            <Building2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span className="hidden sm:inline">{t(lang, 'دخول / مؤسسة', 'Tenant Auth')}</span>
          </button>

          {/* Founder VIP Pass */}
          <button
            onClick={onOpenMemberModal}
            className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors"
            style={{
              background: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent-bright)',
            }}
          >
            <Crown className="w-3.5 h-3.5" />
            <span className="max-w-[120px] truncate">
              {lang === 'ar' ? settings.founderName : settings.founderNameEn}
            </span>
          </button>

          {/* CTA */}
          <button
            onClick={onQuickAddClient}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm vip-btn-primary"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span>{t(lang, 'عميل / مؤسسة VIP', 'New VIP Account')}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
