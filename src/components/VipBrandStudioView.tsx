import React, { useState } from 'react';
import {
  Palette,
  Crown,
  RotateCcw,
  Sparkles,
  Check,
  Wand2,
  Globe,
  Coins,
} from 'lucide-react';
import type { AppState, Currency, Language, SaasSettings, VipTheme } from '../types';
import { VIP_THEMES } from '../lib/format';
import { t } from '../lib/i18n';
import { VipMembershipCard } from './VipEmblem';

interface BrandStudioProps {
  state: AppState;
  onUpdateSettings: (patch: Partial<SaasSettings>) => void;
  onResetDemo: () => void;
  onToast: (msg: string) => void;
}

const NICHE_PRESETS = [
  {
    id: 'vip-crm',
    labelAr: 'CRM وإدارة الشركات VIP',
    labelEn: 'VIP B2B CRM & Ops',
    brandNameAr: 'رِواق VIP',
    brandNameEn: 'RIWAQ VIP',
    taglineAr: 'منصة إدارة العملاء والصفقات التنفيذية للشركات الطموحة',
    taglineEn: 'Executive B2B CRM & Deal Command Center',
  },
  {
    id: 'vip-clinic',
    labelAr: 'حجوزات وعيادات فاخرة',
    labelEn: 'Luxury Clinics & Booking',
    brandNameAr: 'إيلاف كلينك VIP',
    brandNameEn: 'ELAF CLINIC VIP',
    taglineAr: 'نظام إدارة العيادات والحجوزات الفاخرة وتجربة المرضى',
    taglineEn: 'Luxury Clinic Booking & Private Patient Suite',
  },
  {
    id: 'vip-agency',
    labelAr: 'وكالات وخدمات رقمية',
    labelEn: 'Digital Agency & Clients',
    brandNameAr: 'سيادة ديجيتال VIP',
    brandNameEn: 'SIYADA DIGITAL VIP',
    taglineAr: 'بوابة إدارة مشاريع الوكالات والفوترة والكونسيرج',
    taglineEn: 'Agency Client Portal, Billing & VIP Concierge',
  },
  {
    id: 'vip-academy',
    labelAr: 'منصة تعليم واستشارات VIP',
    labelEn: 'Elite Academy & Advisory',
    brandNameAr: 'مِداد التعليمي VIP',
    brandNameEn: 'MIDAD ELITE VIP',
    taglineAr: 'منصة الاشتراكات التعليمية والاستشارات التنفيذية',
    taglineEn: 'Executive Knowledge & Advisory Membership Platform',
  },
];

export const VipBrandStudioView: React.FC<BrandStudioProps> = ({
  state,
  onUpdateSettings,
  onResetDemo,
  onToast,
}) => {
  const { settings, metrics } = state;
  const lang = settings.language;

  const [draft, setDraft] = useState({
    brandNameAr: settings.brandNameAr,
    brandNameEn: settings.brandNameEn,
    taglineAr: settings.taglineAr,
    taglineEn: settings.taglineEn,
    founderName: settings.founderName,
    founderNameEn: settings.founderNameEn,
    founderEmail: settings.founderEmail,
  });

  const livePreviewSettings: SaasSettings = {
    ...settings,
    ...draft,
  };

  const handleSaveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(draft);
    onToast(
      t(
        lang,
        'تم حفظ وتطبيق الهوية VIP الجديدة عبر كامل المنصة! ✨',
        'Your VIP Brand Identity is now live across the entire SaaS! ✨'
      )
    );
  };

  const applyPreset = (preset: (typeof NICHE_PRESETS)[number]) => {
    const patch = {
      brandNameAr: preset.brandNameAr,
      brandNameEn: preset.brandNameEn,
      taglineAr: preset.taglineAr,
      taglineEn: preset.taglineEn,
    };
    setDraft((prev) => ({ ...prev, ...patch }));
    onUpdateSettings(patch);
    onToast(
      t(
        lang,
        `تم تطبيق هوية "${preset.labelAr}" فوراً!`,
        `Applied "${preset.labelEn}" SaaS identity live!`
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="vip-hero-banner p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--accent-bright)' }}>
              <Palette className="w-4 h-4" />
              <span>{t(lang, 'استوديو تخصيص الهوية والواجهة VIP', 'VIP Brand & Interface Customizer Studio')}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black">
              {t(
                lang,
                'صمّم هوية مشروعك SaaS الخاصة بلمسة فاخرة',
                'Make This VIP SaaS 100% Yours in Real Time'
              )}
            </h2>
            <p className="text-xs sm:text-sm max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'غيّر اسم منصتك، ثيم الألوان الملكي، اللغة، العملة، واضغط على أحد القوالب المقترحة لترى كيف تتحول الواجهة بالكامل لتناسب فكرة مشروعك الخاص.',
                'Customize your SaaS name, VIP luxury palette, language, currency, or apply a ready-made niche preset and watch the entire platform transform live.'
              )}
            </p>
          </div>
          <button
            onClick={onResetDemo}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold vip-btn-secondary self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t(lang, 'استعادة الافتراضي', 'Reset Default')}</span>
          </button>
        </div>
      </div>

      {/* Quick SaaS Niche Presets */}
      <div className="vip-surface-gold p-5">
        <div className="flex items-center gap-2 text-sm font-extrabold mb-3">
          <Wand2 className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          <span>{t(lang, 'أفكار وقوالب جاهزة لتخصيص منصتك فوراً:', 'Instant SaaS Niche Identity Presets:')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {NICHE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset)}
              className="p-3.5 rounded-xl border text-start transition-all vip-card-hover"
              style={{
                background: 'var(--bg-surface-elevated)',
                borderColor: 'var(--accent-border)',
              }}
            >
              <div className="text-sm font-extrabold" style={{ color: 'var(--accent-bright)' }}>
                {lang === 'ar' ? preset.brandNameAr : preset.brandNameEn}
              </div>
              <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                {lang === 'ar' ? preset.labelAr : preset.labelEn}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Main Customizer Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Form Controls */}
        <div className="xl:col-span-7 vip-surface-gold p-5 sm:p-6 space-y-6">
          {/* 1. Brand Identity Form */}
          <form onSubmit={handleSaveBrand} className="space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <Crown className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'بيانات العلامة التجارية والمؤسس', 'Brand & Founder Details')}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {t(lang, 'اسم المنصة (عربي)', 'Brand Name (Arabic)')}
                </label>
                <input
                  value={draft.brandNameAr}
                  onChange={(e) => setDraft({ ...draft, brandNameAr: e.target.value })}
                  className="vip-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {t(lang, 'اسم المنصة (English)', 'Brand Name (English)')}
                </label>
                <input
                  value={draft.brandNameEn}
                  onChange={(e) => setDraft({ ...draft, brandNameEn: e.target.value })}
                  className="vip-input w-full px-3.5 py-2.5 text-sm"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {t(lang, 'الوصف المختصر (عربي)', 'Tagline (Arabic)')}
                </label>
                <input
                  value={draft.taglineAr}
                  onChange={(e) => setDraft({ ...draft, taglineAr: e.target.value })}
                  className="vip-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {t(lang, 'الوصف المختصر (English)', 'Tagline (English)')}
                </label>
                <input
                  value={draft.taglineEn}
                  onChange={(e) => setDraft({ ...draft, taglineEn: e.target.value })}
                  className="vip-input w-full px-3.5 py-2.5 text-sm"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {t(lang, 'اسم المؤسس (عربي)', 'Founder Name (AR)')}
                </label>
                <input
                  value={draft.founderName}
                  onChange={(e) => setDraft({ ...draft, founderName: e.target.value })}
                  className="vip-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {t(lang, 'اسم المؤسس (EN)', 'Founder Name (EN)')}
                </label>
                <input
                  value={draft.founderNameEn}
                  onChange={(e) => setDraft({ ...draft, founderNameEn: e.target.value })}
                  className="vip-input w-full px-3.5 py-2.5 text-sm"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  {t(lang, 'البريد الرسمي', 'Official Email')}
                </label>
                <input
                  value={draft.founderEmail}
                  onChange={(e) => setDraft({ ...draft, founderEmail: e.target.value })}
                  className="vip-input w-full px-3.5 py-2.5 text-sm"
                  dir="ltr"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-sm vip-btn-primary flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t(lang, 'حفظ الهوية وتطبيقها فوراً', 'Save & Apply VIP Identity')}</span>
            </button>
          </form>

          <div className="h-px" style={{ background: 'var(--border-subtle)' }} />

          {/* 2. Theme Selector */}
          <div className="space-y-3">
            <h3 className="text-base font-extrabold">
              {t(lang, 'اختر طابع الواجهة VIP', 'Select Luxury VIP Theme')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {VIP_THEMES.map((th) => {
                const active = settings.theme === th.id;
                return (
                  <button
                    key={th.id}
                    onClick={() => {
                      onUpdateSettings({ theme: th.id });
                      onToast(t(lang, `تم تفعيل ثيم "${th.nameAr}"`, `Activated "${th.nameEn}"`));
                    }}
                    className="p-3.5 rounded-2xl border text-start flex items-center gap-3.5 transition-all"
                    style={{
                      background: active ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                      borderColor: active ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                    }}
                  >
                    <span
                      className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center border border-white/20"
                      style={{ background: th.swatch }}
                    >
                      {active && <Check className="w-5 h-5 text-white drop-shadow" />}
                    </span>
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm">
                        {lang === 'ar' ? th.nameAr : th.nameEn}
                      </div>
                      <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                        {lang === 'ar' ? th.descAr : th.descEn}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Language, Currency & Luxury Effects */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              className="p-4 rounded-xl border space-y-2.5"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="text-xs font-bold flex items-center gap-1.5">
                <Globe className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'لغة الواجهة والاتجاه (RTL / LTR)', 'Interface Language & Direction')}</span>
              </div>
              <div className="flex gap-2">
                {(['ar', 'en'] as Language[]).map((l) => (
                  <button
                    key={l}
                    onClick={() => onUpdateSettings({ language: l })}
                    className="flex-1 py-2 rounded-lg text-xs font-bold transition-all"
                    style={{
                      background: settings.language === l ? 'var(--accent-gradient)' : 'var(--bg-surface)',
                      color: settings.language === l ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                    }}
                  >
                    {l === 'ar' ? 'العربية (RTL)' : 'English (LTR)'}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="p-4 rounded-xl border space-y-2.5"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="text-xs font-bold flex items-center gap-1.5">
                <Coins className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'عملة عرض الأرقام والأسعار', 'Display Currency')}</span>
              </div>
              <div className="flex gap-2">
                {(['DZD', 'USD', 'EUR'] as Currency[]).map((c) => (
                  <button
                    key={c}
                    onClick={() => onUpdateSettings({ currency: c })}
                    className="flex-1 py-2 rounded-lg text-xs font-bold transition-all"
                    style={{
                      background: settings.currency === c ? 'var(--accent-gradient)' : 'var(--bg-surface)',
                      color: settings.currency === c ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live VIP Preview Column */}
        <div className="xl:col-span-5 space-y-5">
          <div className="vip-surface-gold p-5 sm:p-6 space-y-4">
            <div className="text-xs font-bold" style={{ color: 'var(--accent-bright)' }}>
              {t(lang, 'معاينة مباشرة — بطاقة المؤسس التنفيذية VIP', 'Live Preview — VIP Executive Founder Pass')}
            </div>
            <VipMembershipCard
              settings={livePreviewSettings}
              readinessScore={metrics.launchReadiness}
            />

            <div
              className="p-4 rounded-xl border space-y-2 text-xs"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="font-extrabold text-sm">
                {lang === 'ar' ? draft.brandNameAr : draft.brandNameEn}
              </div>
              <p style={{ color: 'var(--text-secondary)' }}>
                {lang === 'ar' ? draft.taglineAr : draft.taglineEn}
              </p>
              <div className="pt-2 border-t flex items-center justify-between font-mono text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                <span>{draft.founderEmail}</span>
                <span>{settings.theme.toUpperCase()}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
