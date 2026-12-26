import React, { useState } from 'react';
import {
  GraduationCap,
  Store,
  Calculator,
  Stethoscope,
  Briefcase,
  Utensils,
  Building2,
  Dumbbell,
  Truck,
  Sparkles,
  Plus,
  ArrowLeft,
  ArrowRight,
  Trash2,
  TrendingUp,
  Crown,
} from 'lucide-react';
import type { AppState, CommerceVerticalId, NavTab } from '../../types';
import { formatMoney } from '../../lib/format';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';
import { COMMERCE_VERTICALS } from '../../lib/commerceVerticals';

interface HubProps {
  state: AppState;
  onNavigate: (tab: NavTab) => void;
  onOpenShopVertical?: (verticalId: CommerceVerticalId, createDedicatedOrg?: boolean) => void;
  onStatePatch: (patch: Partial<AppState>) => void;
  onToast: (msg: string) => void;
}

export const MultiSectorHubView: React.FC<HubProps> = ({
  state,
  onNavigate,
  onOpenShopVertical,
  onStatePatch,
  onToast,
}) => {
  const { settings, metrics, customSectors } = state;
  const lang = settings.language;
  const currency = settings.currency;
  const isRtl = lang === 'ar';

  const [form, setForm] = useState({
    nameAr: '',
    nameEn: '',
    descAr: '',
    descEn: '',
    iconKey: 'sparkles',
    monthlyRevUsd: 350,
    activeAccounts: 4,
  });

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const coreSuites: {
    tab: NavTab;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    metricLabelAr: string;
    metricLabelEn: string;
    metricValue: string;
    icon: React.ReactNode;
    badgeAr: string;
    badgeEn: string;
  }[] = [
    {
      tab: 'schools',
      titleAr: 'برنامج المدارس الخاصة VIP',
      titleEn: 'Private Schools VIP Suite',
      descAr: 'إدارة التلاميذ، رصد النقاط حسب المعاملات، وطباعة كشوف النقاط وشهادات التفوق الرسمية A4',
      descEn: 'Students, weighted subject grades, A4 printable Report Cards & VIP Honor Certificates',
      metricLabelAr: 'تلميذ مسجل',
      metricLabelEn: 'Enrolled Students',
      metricValue: `${metrics.schoolStudentsCount}`,
      icon: <GraduationCap className="w-6 h-6" />,
      badgeAr: 'كشوف وشهادات A4',
      badgeEn: 'A4 Certificates',
    },
    {
      tab: 'retail',
      titleAr: 'التجارة والمحلات و POS الشامل (مكتبات، هواتف وتصليحها، جملة، تقسيط، مطاعم، ملابس...)',
      titleEn: 'Universal Commerce & POS (Bookstores, Phones & Repair, Wholesale, Installments, Restaurants...)',
      descAr: 'نقطة بيع متكيفة لكل أنواع التجارة والمحلات: مكتبات، بيع الهواتف وتصليحها بـ IMEI، بيع بالجملة والتقسيط، إدارة المخزون والفروع، عروض أسعار ومشتريات، وطباعة 80mm و A4',
      descEn: 'Adaptive POS for bookstores, mobile phone sales & repair (IMEI), wholesale, installments, multi-branch inventory, quotes, 80mm & A4 tax invoices',
      metricLabelAr: 'مبيعات التجارة',
      metricLabelEn: 'Commerce Sales',
      metricValue: formatMoney(metrics.retailTotalSalesUsd, currency, lang),
      icon: <Store className="w-6 h-6" />,
      badgeAr: '11 قطاعاً + تقسيط ومخزون',
      badgeEn: '11 Verticals + Inventory',
    },
    {
      tab: 'accounting',
      titleAr: 'برنامج المحاسبين والمالية VIP',
      titleEn: 'Accountants & Financial VIP',
      descAr: 'إعداد الميزانية (Budget vs Actual)، جدول اهتلاك الأصول الثابتة والترحيل لليومية، وطباعة A4',
      descEn: 'Budget vs Actual, Fixed Assets Depreciation Schedule, auto-post to journal & A4 print',
      metricLabelAr: 'الميزانية المخططة',
      metricLabelEn: 'Planned Budget',
      metricValue: formatMoney(metrics.budgetPlannedUsd, currency, lang),
      icon: <Calculator className="w-6 h-6" />,
      badgeAr: 'ميزانية واهتلاكات',
      badgeEn: 'Budget & Assets',
    },
    {
      tab: 'clinics',
      titleAr: 'برنامج العيادات والحجوزات VIP',
      titleEn: 'Clinics & Appointments VIP',
      descAr: 'إدارة مواعيد المرضى، جدول الأطباء، الكشوفات والفوترة السريعة',
      descEn: 'Patient appointments, doctor schedules, consultations & billing',
      metricLabelAr: 'موعد مجدول',
      metricLabelEn: 'Appointments',
      metricValue: `${metrics.clinicAppointmentsCount}`,
      icon: <Stethoscope className="w-6 h-6" />,
      badgeAr: 'عيادات وحجوزات',
      badgeEn: 'Clinics',
    },
    {
      tab: 'clients',
      titleAr: 'الشركات والعملاء والكونسيرج VIP',
      titleEn: 'Enterprises, CRM & VIP Concierge',
      descAr: 'إدارة اشتراكات الشركات، الوكالات، الحسابات الماسية، وتذاكر الدعم 24/7',
      descEn: 'Enterprise subscriptions, agencies, Diamond VIP accounts & 24/7 desk',
      metricLabelAr: 'حسابات مؤسسات',
      metricLabelEn: 'Organizations',
      metricValue: `${metrics.activeClientsCount}`,
      icon: <Briefcase className="w-6 h-6" />,
      badgeAr: 'شركات و CRM',
      badgeEn: 'B2B CRM',
    },
  ];

  const sectorIcon = (key: string) => {
    switch (key) {
      case 'utensils':
        return <Utensils className="w-5 h-5" />;
      case 'building':
        return <Building2 className="w-5 h-5" />;
      case 'dumbbell':
        return <Dumbbell className="w-5 h-5" />;
      case 'truck':
        return <Truck className="w-5 h-5" />;
      default:
        return <Sparkles className="w-5 h-5" />;
    }
  };

  const handleAddCustomSector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nameAr.trim()) return;
    try {
      const res = await api.addCustomSector({
        ...form,
        nameEn: form.nameEn.trim() || form.nameAr.trim(),
        descAr: form.descAr.trim() || 'منظومة أعمال مخصصة بواجهة VIP',
        descEn: form.descEn.trim() || 'Custom VIP business vertical module',
        monthlyRevUsd: Number(form.monthlyRevUsd) || 350,
        activeAccounts: Number(form.activeAccounts) || 4,
      });
      onStatePatch({
        customSectors: res.customSectors,
        activity: res.activity,
        metrics: res.metrics,
      });
      setForm({
        nameAr: '',
        nameEn: '',
        descAr: '',
        descEn: '',
        iconKey: 'sparkles',
        monthlyRevUsd: 350,
        activeAccounts: 4,
      });
      onToast(
        t(
          lang,
          'تمت إضافة القطاع الجديد إلى منظومتك الشاملة VIP بنجاح! 🚀',
          'New custom industry vertical added to your VIP Suite! 🚀'
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleQuickAddAccount = async (id: string) => {
    try {
      const res = await api.updateCustomSector(id, { addAccount: true });
      onStatePatch({ customSectors: res.customSectors, metrics: res.metrics });
      onToast(t(lang, 'تمت إضافة مشترك جديد لهذا القطاع (+MRR)', 'New subscriber added (+MRR)'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDeleteSector = async (id: string) => {
    try {
      const res = await api.deleteCustomSector(id);
      onStatePatch({ customSectors: res.customSectors, metrics: res.metrics });
      onToast(t(lang, 'تم حذف القطاع المخصص', 'Custom sector removed'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="vip-hero-banner p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-3xl">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border"
            style={{
              background: 'var(--accent-soft)',
              borderColor: 'var(--accent-border-strong)',
              color: 'var(--accent-bright)',
            }}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>{t(lang, 'منظومة SaaS VIP الشاملة متعددة القطاعات', 'All-in-One Multi-Industry VIP SaaS Hub')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            {t(
              lang,
              'كل البرامج التي طلبتها في منصة واحدة مترابطة وفاخرة',
              'Schools, Retail Stores, Accountants, Clinics & More — Unified'
            )}
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang,
              'اختر أي برنامج للدخول المباشر وتجربته (المدارس الخاصة، المحلات التجارية وPOS، المحاسبين والمالية، العيادات، الشركات وCRM)، أو أضف أي قطاع إضافي تريده بالأسفل ("وغيرها").',
              'Launch any integrated VIP operational suite below or build your own custom industry vertical in seconds.'
            )}
          </p>
        </div>

        <div
          className="p-4 rounded-2xl border shrink-0 min-w-[210px]"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}
        >
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'إجمالي القطاعات المفعّلة', 'Active Verticals')}
          </div>
          <div className="text-3xl font-black font-mono mt-1 vip-gold-text">
            {metrics.sectorsCount} {t(lang, 'قطاعات', 'Suites')}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {t(lang, 'إيراد القطاعات الإضافية:', 'Extra Verticals MRR:')}{' '}
            <strong className="font-mono" dir="ltr">
              {formatMoney(metrics.customSectorsRevUsd, currency, lang)}
            </strong>
          </div>
        </div>
      </div>

      {/* Core Operational Suites Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {coreSuites.map((suite) => (
          <div
            key={suite.tab}
            className="vip-surface-gold vip-card-hover p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                  style={{ background: 'var(--accent-gradient)', color: 'var(--accent-btn-text)' }}
                >
                  {suite.icon}
                </div>
                <span
                  className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
                >
                  {lang === 'ar' ? suite.badgeAr : suite.badgeEn}
                </span>
              </div>

              <h3 className="text-base font-extrabold mt-4">
                {lang === 'ar' ? suite.titleAr : suite.titleEn}
              </h3>
              <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {lang === 'ar' ? suite.descAr : suite.descEn}
              </p>
            </div>

            <div className="pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {lang === 'ar' ? suite.metricLabelAr : suite.metricLabelEn}
                </div>
                <div className="font-mono font-black text-base" style={{ color: 'var(--accent-bright)' }} dir="ltr">
                  {suite.metricValue}
                </div>
              </div>

              <button
                onClick={() => onNavigate(suite.tab)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-primary flex items-center gap-1.5"
              >
                <span>{t(lang, 'فتح البرنامج', 'Open Suite')}</span>
                <ArrowIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* UNIVERSAL COMMERCE & SHOPS VERTICALS SHOWCASE (Phase 3 BizFlow Commercial Core) */}
      <div className="vip-surface-gold p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-extrabold flex items-center gap-2">
              <Store className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              <span>
                {t(
                  lang,
                  'منظومة التجارة والمحلات الشاملة — اختر نشاطك وافتح نقطة البيع فوراً',
                  'Universal Commerce & Shops Suite — Pick Your Shop & Launch POS Instantly',
                  'Suite Universelle Commerce & Magasins — Lancez votre Caisse en 1 clic'
                )}
              </span>
            </h3>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'المكتبات والقرطاسية، محلات بيع الهواتف وتصليحها، محلات البيع بالجملة والتقسيط، إدارة المخزون والفروع، المطاعم والمقاهي، الملابس والأزياء، الحلويات، الخردوات والبقالة، مواد البناء، الإلكترونيات، العطور، وأي محل تجاري تريده — بكتالوج ونقطة بيع متكيفة تلقائياً.',
                'Bookstores & stationery, mobile phone sales & repair workshops, wholesale & installment sales, multi-branch inventory management, restaurants, clothing, pastry, grocery, hardware, electronics, cosmetics & any custom shop.'
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {COMMERCE_VERTICALS.map((v) => (
            <div
              key={v.id}
              className="p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all hover:scale-[1.01]"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{v.emoji}</span>
                    <span className="font-extrabold text-sm">
                      {lang === 'ar' ? v.labelAr : lang === 'fr' ? v.labelFr : v.labelEn}
                    </span>
                  </div>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
                  >
                    {lang === 'ar' ? v.badgeAr : lang === 'fr' ? v.badgeFr : v.badgeEn}
                  </span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t(lang, v.descAr, v.descEn, v.descFr)}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <button
                  type="button"
                  onClick={() => (onOpenShopVertical ? onOpenShopVertical(v.id, false) : onNavigate('retail'))}
                  className="flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-extrabold vip-btn-primary flex items-center justify-center gap-1"
                >
                  <span>{t(lang, 'تفعيل بالمحل الحالي', 'Open in Current Shop', 'Activer ici')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => (onOpenShopVertical ? onOpenShopVertical(v.id, true) : onNavigate('retail'))}
                  className="py-1.5 px-2.5 rounded-xl text-[11px] font-bold vip-btn-secondary flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t(lang, 'مساحة معزولة', 'New Workspace', 'Espace Dédié')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Extra & Expandable Sectors ("وغيرها") + Custom Sector Builder */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Extra Verticals List */}
        <div className="xl:col-span-7 vip-surface-gold p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-lg font-extrabold">
              {t(lang, 'قطاعات إضافية جاهزة ومخصصة ("وغيرها")', 'Additional & Custom Verticals ("& More")')}
            </h3>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'يمكنك توسيع نفس المنصة لتشمل المطاعم، العقارات، النوادي، النقل، أو أي مجال آخر تختاره.',
                'Scale the same VIP architecture into restaurants, real estate, gyms, logistics, or any niche you create.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {customSectors.map((sec) => (
              <div
                key={sec.id}
                className="p-4 rounded-2xl border flex flex-col justify-between gap-3"
                style={{
                  background: 'var(--bg-surface-elevated)',
                  borderColor: sec.status === 'vip_concierge' ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                }}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center"
                        style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
                      >
                        {sectorIcon(sec.iconKey)}
                      </div>
                      <div className="font-extrabold text-sm">
                        {lang === 'ar' ? sec.nameAr : sec.nameEn}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteSector(sec.id)}
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
                      title={t(lang, 'حذف القطاع', 'Delete sector')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'ar' ? sec.descAr : sec.descEn}
                  </p>
                </div>

                <div className="pt-2.5 border-t flex items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-bold" style={{ color: 'var(--accent-bright)' }} dir="ltr">
                      {formatMoney(sec.monthlyRevUsd, currency, lang)}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-emerald-400 font-bold">
                      <TrendingUp className="w-3 h-3" />+{sec.growthPct}%
                    </span>
                  </div>
                  <button
                    onClick={() => handleQuickAddAccount(sec.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold vip-btn-secondary"
                  >
                    + {sec.activeAccounts} {t(lang, 'مشترك', 'subs')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Add Custom Sector Builder Form */}
        <div className="xl:col-span-5 vip-surface-gold p-5 sm:p-6">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <Plus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'أضف قطاعاً جديداً خاصاً بك ("وغيرها")', 'Create Your Own Custom Industry Vertical')}</span>
          </h3>
          <p className="text-xs mt-1 mb-4" style={{ color: 'var(--text-muted)' }}>
            {t(
              lang,
              'مثال: صيدليات، ورشات صناعية، صالونات، فنادق، مقاولات، منصات تعليم...',
              'e.g. Pharmacies, Factories, Salons, Hotels, Consulting, Auto Repair...'
            )}
          </p>

          <form onSubmit={handleAddCustomSector} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {t(lang, 'اسم القطاع (عربي)', 'Sector Name (AR)')}
                </label>
                <input
                  required
                  value={form.nameAr}
                  onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                  placeholder={t(lang, 'مثال: الصيدليات والمختبرات', 'e.g. Pharmacies')}
                  className="vip-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {t(lang, 'الاسم بالإنجليزية (اختياري)', 'Name (EN)')}
                </label>
                <input
                  value={form.nameEn}
                  onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                  placeholder="Pharmacies & Labs"
                  className="vip-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">
                {t(lang, 'وصف استخدام البرنامج', 'Module Description')}
              </label>
              <input
                value={form.descAr}
                onChange={(e) => setForm({ ...form, descAr: e.target.value })}
                placeholder={t(
                  lang,
                  'مثال: إدارة الأدوية، الصلاحية، الفواتير، وتنبيهات المخزون',
                  'Inventory, expiry alerts, POS & insurance billing'
                )}
                className="vip-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {t(lang, 'الإيراد الشهري المتوقع ($)', 'Est. Monthly MRR ($)')}
                </label>
                <input
                  type="number"
                  min={20}
                  value={form.monthlyRevUsd}
                  onChange={(e) => setForm({ ...form, monthlyRevUsd: Number(e.target.value) })}
                  className="vip-input w-full px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {t(lang, 'عدد المشتركين الأوائل', 'Initial Accounts')}
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.activeAccounts}
                  onChange={(e) => setForm({ ...form, activeAccounts: Number(e.target.value) })}
                  className="vip-input w-full px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl text-sm vip-btn-primary flex items-center justify-center gap-2 mt-1"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'إضافة القطاع إلى المنظومة الشاملة VIP', 'Add Vertical to VIP Suite')}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
