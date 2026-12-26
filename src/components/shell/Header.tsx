import React, { useState } from 'react';
import {
  Menu,
  Plus,
  Globe,
  Crown,
  CheckCircle2,
  Building2,
  GraduationCap,
  Store,
  Calculator,
  Cloud,
  Wand2,
  Bell,
  Sun,
  Moon,
  CheckCheck,
  AlertTriangle,
  Info,
} from 'lucide-react';
import type { AppState, Currency, Language, NavTab, ThemeMode, VipTheme } from '../../types';
import { t, getLocalizedOrgName } from '../../lib/i18n';
import { VIP_THEMES } from '../../lib/format';
import { api } from '../../lib/api';

interface HeaderProps {
  state: AppState;
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  onFullState?: (next: AppState) => void;
  onOpenMobileMenu: () => void;
  onUpdateSettings: (patch: Partial<AppState['settings']>) => void;
  onQuickAddClient: () => void;
  onOpenMemberModal: () => void;
  onOpenAuthModal: () => void;
  themeMode?: ThemeMode;
  onThemeModeChange?: (mode: ThemeMode) => void;
}

const TAB_TITLES: Record<NavTab, { ar: string; fr: string; en: string }> = {
  dashboard: { ar: 'لوحة القيادة الشاملة — EL GOLEA CLOUD', fr: 'Tableau de Bord Exécutif — EL GOLEA CLOUD', en: 'Executive All-in-One — EL GOLEA CLOUD' },
  marketplace: { ar: 'متجر برامج EL GOLEA CLOUD، التخصيص بدون كود و PostgreSQL RLS', fr: 'Marketplace EL GOLEA CLOUD, No-Code & PostgreSQL RLS', en: 'EL GOLEA CLOUD Marketplace, No-Code & PostgreSQL RLS' },
  ai_builder: { ar: 'التخصيص الذكي AI Builder — تقارير مخصصة، سير عمل آلي وقوالب 14 قطاعاً', fr: 'AI Builder — Rapports Personnalisés, Workflows & 14 Modèles', en: 'AI Builder Studio — Custom Reports, Workflows & 14 Verticals' },
  organization: { ar: 'إدارة المؤسسة، الفروع، RBAC وسجل التدقيق', fr: 'Organisation, Agences, RBAC & Audit', en: 'Organization, Branches, RBAC & Audit Log' },
  hub: { ar: 'مركز القطاعات والمنظومات (وغيرها)', fr: 'Centre Multi-Secteurs & Modules', en: 'Multi-Industry Suites Hub' },
  schools: { ar: 'المدارس الخاصة وكشوف النقاط A4', fr: 'Écoles Privées & Bulletins Scolaires A4', en: 'Private Schools & A4 Report Cards' },
  school_saas_pro: { ar: 'المدارس SaaS Pro + الاستيراد الآمن Excel/CSV وماسح فواتير AI (الموجة 6E)', fr: 'Écoles SaaS Pro + Import Sécurisé & Scanner Factures IA (6E)', en: 'School SaaS Pro + Safe CSV/Excel Import & AI Invoice Scanner (6E)' },
  retail: { ar: 'المحلات التجارية و POS (حراري و A4)', fr: 'Commerce, POS & Factures (80mm / A4)', en: 'Retail POS (Thermal 80mm & A4)' },
  bookstore_market: { ar: 'المكتبة والسوبرماركت المتقدم Pro — باركود وميزان ورادار DLC', fr: 'Librairie & Supermarché Pro — Balance, Listes & Radar DLC', en: 'Bookstore & Supermarket Pro — Scale POS, School Lists & DLC Radar' },
  commerce_pro: { ar: 'مركز التجارة والمحلات Pro — تراث EL GOLEA DEV (الموجة 6A+6B)', fr: 'Centre Commerce Pro — Héritage EL GOLEA DEV (6A+6B)', en: 'Commerce & POS Pro Hub — EL GOLEA DEV Heritage (6A+6B)' },
  accounting: { ar: 'المحاسبة والميزانية وجدول الاهتلاكات', fr: 'Comptabilité, Budgets & Amortissements', en: 'Accounting, Budgets & Depreciation' },
  clinics: { ar: 'برنامج العيادات والأسنان والحجوزات VIP — تراث ClinicPro (6C)', fr: 'Cliniques, Dentaire & RDV — Héritage ClinicPro (6C)', en: 'Clinics, Dental & Public Booking — ClinicPro (6C)' },
  delivery_wassalni: { ar: 'محرك التوصيل والمندوبين وتسعيرة 58 ولاية — تراث وصلني (6D)', fr: 'Livraison, Livreurs & 58 Wilayas — Héritage Wassalni (6D)', en: 'Delivery, Couriers & 58-Wilaya Engine — Wassalni (6D)' },
  clients: { ar: 'العملاء والكونسيرج VIP', fr: 'Clients CRM & Concierge VIP', en: 'VIP Clients & Concierge CRM' },
  cloud: { ar: 'المؤسسات والدفع السحابي (Chargily & Stripe)', fr: 'Multi-Tenant, Chargily & Stripe Cloud', en: 'Multi-Tenants, Chargily & Stripe Cloud' },
  billing: { ar: 'الباقات والفوترة والأرباح', fr: 'Forfaits, Facturation & Revenus', en: 'VIP Plans, Billing & Profit' },
  pricing: { ar: 'الأسعار والمزايا', fr: 'Tarifs & Fonctionnalités', en: 'Pricing & Features' },
  operations: { ar: 'مركز العمليات والإطلاق', fr: 'Centre des Opérations & Lancement', en: 'Launch Operations Board' },
  launch_center: { ar: 'مركز الإطلاق الميداني Phase 7 — جاهزية Go-Live وبرنامج 15 مؤسسة تجريبية', fr: 'Centre de Lancement Terrain Phase 7 — Prêt Go-Live & 15 Pilotes', en: 'Field Launch Center Phase 7 — Go-Live Readiness & 15-Pilot Program' },
  dev_center: { ar: 'مركز التطوير — قيادة النظام والمزوّدات وسجل التدقيق والنسخ الاحتياطي', fr: 'Centre Développement — Supervision système, fournisseurs, audit & sauvegarde', en: 'Developer Center — System, providers, audit explorer & backup' },
  ai_engineering: { ar: 'هندسة الذكاء الاصطناعي — مركز الوكلاء وأنظمة الذكاء', fr: 'Ingénierie IA — Centre des agents & systèmes IA', en: 'AI Engineering — Agents & AI Systems Center' },
  dev_store: { ar: 'متجر EL GOLEA DEV — برامج سطح مكتب تعمل بلا إنترنت', fr: 'Boutique EL GOLEA DEV — logiciels desktop hors-ligne', en: 'EL GOLEA DEV Store — offline desktop programs' },
  my_programs: { ar: 'حسابي — برامجي وتراخيصي وأجهزتي وفواتيري', fr: 'Mon compte — programmes, licences, appareils & factures', en: 'My Account — programs, licenses, devices & invoices' },
  owner_licensing: { ar: 'لوحة المالك — التراخيص والبرامج والأسعار', fr: 'Console propriétaire — licences, programmes & prix', en: 'Owner Console — licenses, programs & pricing' },
  portal: { ar: 'بوابة الزبون — اشتراكي وحدوده وفواتيري ودعمي في مكان واحد', fr: 'Portail Client — abonnement, limites, factures et support', en: 'Customer Portal — my subscription, limits, invoices & support' },
  auto_parts: { ar: 'متجر قطع غيار السيارات والآليات والدراجات — توافق مركبات وسلاسل استبدال واسترجاع قلب وضمان', fr: 'Pièces auto, engins & motos — compatibilité, supersession, consignes et garanties', en: 'Auto Parts, Machinery & Motorcycles — fitment, supersession, core returns & warranty' },
  gaming: { ar: 'صالة ألعاب الفيديو — محطات PC وPS5 وVR، جلسات مباشرة بفوترة بالدقيقة وحزم ساعات مسبقة ومحافظ أعضاء', fr: 'Salon de jeux vidéo — stations PC/PS5/VR, sessions en direct facturées à la minute, forfaits & portefeuilles', en: 'Video Game Lounge — PC/PS5/VR stations, live per-minute sessions, prepaid packages & member wallets' },
  roadmap: { ar: 'خارطة طريق بناء SaaS VIP', fr: 'Feuille de Route SaaS VIP', en: 'SaaS VIP Execution Playbook' },
  studio: { ar: 'استوديو الهوية والتخصيص VIP', fr: 'Studio Identité & Thèmes VIP', en: 'VIP Brand Studio' },
};

export const Header: React.FC<HeaderProps> = ({
  state,
  activeTab,
  onNavigate,
  onFullState,
  onOpenMobileMenu,
  onUpdateSettings,
  onQuickAddClient,
  onOpenMemberModal,
  onOpenAuthModal,
  themeMode = 'dark',
  onThemeModeChange,
}) => {
  const { settings, metrics, auth, bizflowNotifications = [] } = state;
  const lang: Language = settings.language;
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = bizflowNotifications.filter((n) => !n.read).length;

  const handleOpenNotif = async (id: string, targetTab: NavTab) => {
    try {
      const res = await api.markNotificationRead(id);
      onFullState?.(res.state);
    } catch {
      // ignore
    }
    setNotifOpen(false);
    onNavigate(targetTab);
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await api.markAllNotificationsRead();
      onFullState?.(res.state);
    } catch {
      // ignore
    }
  };

  const currencies: { id: Currency; label: string }[] = [
    { id: 'DZD', label: lang === 'ar' ? 'دج' : 'DA' },
    { id: 'EUR', label: '€' },
    { id: 'USD', label: '$' },
  ];

  const languages: { id: Language; label: string }[] = [
    { id: 'ar', label: 'عربي' },
    { id: 'fr', label: 'FR' },
    { id: 'en', label: 'EN' },
  ];

  const quickSectors: { id: NavTab; labelAr: string; labelFr: string; labelEn: string; icon: React.ReactNode }[] = [
    { id: 'marketplace', labelAr: 'متجر البرامج', labelFr: 'Marketplace', labelEn: 'Marketplace', icon: <Store className="w-3.5 h-3.5" /> },
    { id: 'ai_builder', labelAr: 'AI Builder', labelFr: 'AI Builder', labelEn: 'AI Builder', icon: <Wand2 className="w-3.5 h-3.5" /> },
    { id: 'organization', labelAr: 'المؤسسة RBAC', labelFr: 'Org & RBAC', labelEn: 'Org/RBAC', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'schools', labelAr: 'مدارس', labelFr: 'Écoles', labelEn: 'Schools', icon: <GraduationCap className="w-3.5 h-3.5" /> },
    { id: 'retail', labelAr: 'محلات POS', labelFr: 'POS', labelEn: 'Retail', icon: <Store className="w-3.5 h-3.5" /> },
    { id: 'accounting', labelAr: 'محاسبين', labelFr: 'Compta', labelEn: 'CPAs', icon: <Calculator className="w-3.5 h-3.5" /> },
    { id: 'cloud', labelAr: 'السحابة والدفع', labelFr: 'Cloud/Paiement', labelEn: 'Cloud/Pay', icon: <Cloud className="w-3.5 h-3.5" /> },
  ];

  return (
    <header
      className="sticky top-0 z-30 border-b px-4 sm:px-6 lg:px-8 py-3 backdrop-blur-xl no-print"
      style={{
        background: 'var(--glass-bg-strong)',
        backdropFilter: 'blur(22px) saturate(170%)',
        WebkitBackdropFilter: 'blur(22px) saturate(170%)',
        borderColor: 'var(--glass-border-soft)',
      }}
    >
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3 flex-wrap">
        {/* Title + Active Organization & Status */}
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
            <div className="flex items-center gap-2 text-xs flex-wrap" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-flex items-center gap-1 theme-emerald-text font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {getLocalizedOrgName(auth.tenant, lang)}
              </span>
              <span className="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                {auth.user.role}
              </span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline font-mono" dir="ltr">
                MRR {metrics.mrrUsd.toLocaleString()}$
              </span>
            </div>
          </div>
        </div>

        {/* Quick Switcher Pills */}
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
                <span>{t(lang, sec.labelAr, sec.labelEn, sec.labelFr)}</span>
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
            title={t(lang, 'تبديل ثيم الواجهة VIP', 'Switch VIP Theme', 'Changer de thème VIP')}
          >
            {VIP_THEMES.map((th) => {
              const active = settings.theme === th.id;
              return (
                <button
                  key={th.id}
                  onClick={() => onUpdateSettings({ theme: th.id as VipTheme })}
                  title={lang === 'ar' ? th.nameAr : lang === 'fr' ? th.nameFr : th.nameEn}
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

          {/* Currency Switcher: DZD / EUR / USD */}
          <div
            className="flex items-center rounded-xl p-0.5 border text-xs font-bold"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            title={t(lang, 'العملة (DZD / EUR / USD)', 'Currency (DZD / EUR / USD)', 'Devise (DZD / EUR / USD)')}
          >
            {currencies.map((c) => {
              const active = settings.currency === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => onUpdateSettings({ currency: c.id })}
                  className="px-2 py-1 rounded-lg transition-colors"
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

          {/* Trilingual Switcher: AR / FR / EN */}
          <div
            className="flex items-center rounded-xl p-0.5 border text-xs font-bold"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            title={t(lang, 'اللغة: العربية / Français / English', 'Language: AR / FR / EN', 'Langue : AR / FR / EN')}
          >
            <Globe className="w-3.5 h-3.5 mx-1.5" style={{ color: 'var(--accent-primary)' }} />
            {languages.map((l) => {
              const active = lang === l.id;
              return (
                <button
                  key={l.id}
                  onClick={() => onUpdateSettings({ language: l.id })}
                  className="px-2 py-1 rounded-lg transition-colors"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-bright)' : 'var(--text-muted)',
                  }}
                >
                  {l.label}
                </button>
              );
            })}
          </div>

          {/* Phase 8S — Day (نهاري) / Night (ليلي) interface mode toggle */}
          {onThemeModeChange && (
            <button
              type="button"
              onClick={() => onThemeModeChange(themeMode === 'light' ? 'dark' : 'light')}
              className="p-2 rounded-xl border transition-colors vip-btn-secondary inline-flex items-center gap-1.5"
              title={t(lang, themeMode === 'light' ? 'الوضع الليلي — بدّل إلى الواجهة الليلية' : 'الوضع النهاري — بدّل إلى الواجهة النهارية', themeMode === 'light' ? 'Night mode — switch to dark interface' : 'Day mode — switch to light interface', themeMode === 'light' ? 'Mode nuit' : 'Mode jour')}
              aria-label={t(lang, themeMode === 'light' ? 'التبديل إلى الوضع الليلي' : 'التبديل إلى الوضع النهاري', themeMode === 'light' ? 'Switch to night mode' : 'Switch to day mode', themeMode === 'light' ? 'Passer en mode nuit' : 'Passer en mode jour')}
              aria-pressed={themeMode === 'light'}
            >
              {themeMode === 'light' ? (
                <Moon className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              ) : (
                <Sun className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              )}
              <span className="text-[11px] font-bold hidden sm:inline">
                {themeMode === 'light'
                  ? t(lang, 'ليلي', 'Night', 'Nuit')
                  : t(lang, 'نهاري', 'Day', 'Jour')}
              </span>
            </button>
          )}

          {/* Phase 5 VIP Notifications Bell & Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2 rounded-xl border transition-colors vip-btn-secondary"
              title={t(lang, 'مركز الإشعارات والتنبيهات التشغيلية', 'Notifications & Operational Alerts', 'Centre de notifications')}
            >
              <Bell className="w-4 h-4" style={{ color: unreadCount > 0 ? 'var(--accent-bright)' : 'var(--text-secondary)' }} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black font-mono flex items-center justify-center bg-rose-500 text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="absolute end-0 mt-2 w-80 sm:w-96 rounded-2xl border p-3 shadow-2xl z-50 space-y-2.5"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-1.5 text-xs font-extrabold">
                    <Bell className="w-3.5 h-3.5" style={{ color: 'var(--accent-bright)' }} />
                    <span>{t(lang, `الإشعارات التشغيلية (${unreadCount} غير مقروء)`, `Alerts (${unreadCount} unread)`, `Alertes (${unreadCount})`)}</span>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] font-bold inline-flex items-center gap-1 hover:underline"
                      style={{ color: 'var(--accent-bright)' }}
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>{t(lang, 'قراءة الكل', 'Mark all read')}</span>
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto space-y-1.5">
                  {bizflowNotifications.length === 0 ? (
                    <div className="py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                      {t(lang, 'لا توجد إشعارات جديدة — كل شيء يعمل بسلاسة ✓', 'No alerts — all systems operational ✓')}
                    </div>
                  ) : (
                    bizflowNotifications.slice(0, 12).map((ntf) => (
                      <button
                        key={ntf.id}
                        type="button"
                        onClick={() => handleOpenNotif(ntf.id, ntf.targetTab)}
                        className="w-full p-2.5 rounded-xl border text-start transition-all flex items-start gap-2"
                        style={{
                          background: ntf.read ? 'var(--bg-surface-elevated)' : 'var(--accent-soft)',
                          borderColor: ntf.read ? 'var(--border-subtle)' : 'var(--accent-border)',
                          opacity: ntf.read ? 0.72 : 1,
                        }}
                      >
                        {ntf.severity === 'critical' || ntf.severity === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                        ) : (
                          <Info className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold truncate">{lang === 'ar' ? ntf.titleAr : ntf.titleEn}</div>
                          <div className="text-[11px] opacity-80 line-clamp-2 mt-0.5">{lang === 'ar' ? ntf.messageAr : ntf.messageEn}</div>
                        </div>
                        {!ntf.read && <span className="w-2 h-2 rounded-full shrink-0 mt-1.5" style={{ background: 'var(--accent-primary)' }} />}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Multi-Org Login / Switcher Button */}
          <button
            onClick={onOpenAuthModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors vip-btn-secondary"
            title={t(lang, 'تسجيل الدخول / تبديل الشركة', 'Login / Switch Organization', 'Connexion / Changer d’Organisation')}
          >
            <Building2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span className="hidden sm:inline">{t(lang, 'دخول / شركاتي', 'My Orgs', 'Mes Orgs')}</span>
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
            <span className="max-w-[110px] truncate">
              {lang === 'ar' ? settings.founderName : lang === 'fr' ? settings.founderNameFr || settings.founderNameEn : settings.founderNameEn}
            </span>
          </button>

          {/* CTA */}
          <button
            onClick={onQuickAddClient}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm vip-btn-primary"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span>{t(lang, 'عميل / مؤسسة VIP', 'New VIP Account', 'Nouveau Compte')}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
