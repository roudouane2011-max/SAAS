import React from 'react';
import {
  LayoutDashboard,
  Gamepad2,
  Store,
  KeyRound,
  Building2,
  Grid2x2,
  GraduationCap,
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
  Repeat,
  Wand2,
  Zap,
  Truck,
  BookOpen,
  BrainCircuit,
  Bot,
  Rocket,
  Code2,
  Wallet,
  Cog,
  BadgePercent,
} from 'lucide-react';
import type { AppState, NavTab } from '../../types';
import { t, getLocalizedOrgName } from '../../lib/i18n';
import { TenantBrandMark } from '../identity/TenantBrandMark';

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
  const brandName =
    lang === 'ar'
      ? settings.brandNameAr || 'BizFlow VIP'
      : lang === 'fr'
        ? settings.brandNameFr || settings.brandNameEn || 'BizFlow VIP'
        : settings.brandNameEn || 'BizFlow VIP';

  const groups: {
    titleAr: string;
    titleFr: string;
    titleEn: string;
    items: { id: NavTab; labelAr: string; labelFr: string; labelEn: string; icon: React.ReactNode; badge?: string }[];
  }[] = [
    {
      titleAr: 'القيادة والنواة السحابية',
      titleFr: 'Direction & Fondation SaaS',
      titleEn: 'Command & SaaS Foundation',
      items: [
        {
          id: 'dashboard',
          labelAr: 'لوحة القيادة الشاملة',
          labelFr: 'Tableau de Bord Exécutif',
          labelEn: 'Executive Command',
          icon: <LayoutDashboard className="w-[17px] h-[17px]" />,
        },
        {
          id: 'marketplace',
          labelAr: 'متجر EL GOLEA CLOUD',
          labelFr: 'Marketplace EL GOLEA',
          labelEn: 'EL GOLEA Marketplace',
          icon: <Store className="w-[17px] h-[17px]" />,
          badge: `${state.tenantApps?.length || 1}`,
        },
        {
          id: 'ai_builder',
          labelAr: 'التخصيص الذكي AI Builder',
          labelFr: 'AI Builder & No-Code',
          labelEn: 'AI Builder & No-Code',
          icon: <Wand2 className="w-[17px] h-[17px]" />,
          badge: `${(state.bizflowCustomReports?.length || 0) + (state.bizflowWorkflows?.length || 0)}`,
        },
        {
          id: 'organization',
          labelAr: 'المؤسسة والفروع و RBAC',
          labelFr: 'Organisation & RBAC',
          labelEn: 'Organization & RBAC',
          icon: <Building2 className="w-[17px] h-[17px]" />,
          badge: `${state.branches?.length || 1}`,
        },
        {
          id: 'hub',
          labelAr: 'مركز القطاعات (وغيرها)',
          labelFr: 'Secteurs & Modules',
          labelEn: 'All Sectors & More',
          icon: <Grid2x2 className="w-[17px] h-[17px]" />,
          badge: `${metrics.sectorsCount}`,
        },
      ],
    },
    {
      titleAr: 'البرامج التخصصية VIP',
      titleFr: 'Suites Métiers VIP',
      titleEn: 'Industry VIP Suites',
      items: [
        {
          id: 'schools',
          labelAr: 'المدارس وكشوف النقاط',
          labelFr: 'Écoles & Bulletins',
          labelEn: 'Schools & Report Cards',
          icon: <GraduationCap className="w-[17px] h-[17px]" />,
          badge: `${metrics.schoolStudentsCount}`,
        },
        {
          id: 'school_saas_pro',
          labelAr: 'المدارس SaaS + استيراد وفواتير AI',
          labelFr: 'Écoles SaaS + Import & IA',
          labelEn: 'School SaaS + Import & AI',
          icon: <BrainCircuit className="w-[17px] h-[17px]" />,
          badge: `${(state.aiSupplierInvoices || []).filter((i) => i.status === 'scanned').length || '6E'}`,
        },
        {
          id: 'retail',
          labelAr: 'التجارة والمحلات و POS',
          labelFr: 'Commerce & POS',
          labelEn: 'Commerce & Shops POS',
          icon: <Store className="w-[17px] h-[17px]" />,
          badge: metrics.retailLowStockCount > 0 ? `!${metrics.retailLowStockCount}` : `${state.retailProducts?.length || 0}`,
        },
        {
          id: 'bookstore_market',
          labelAr: 'المكتبة والسوبرماركت Pro',
          labelFr: 'Librairie & Supermarché Pro',
          labelEn: 'Bookstore & Supermarket Pro',
          icon: <BookOpen className="w-[17px] h-[17px]" />,
          badge: `${(state.marketBatches || []).length || 'PRO'}`,
        },
        {
          id: 'auto_parts',
          labelAr: 'قطع الغيار والآليات Pro',
          labelFr: 'Pièces Auto & Engins Pro',
          labelEn: 'Auto Parts & Machinery Pro',
          icon: <Cog className="w-[17px] h-[17px]" />,
          badge: '8R',
        },
        {
          id: 'gaming',
          labelAr: 'صالة ألعاب الفيديو',
          labelFr: 'Salon de Jeux Vidéo',
          labelEn: 'Video Game Lounge',
          icon: <Gamepad2 className="w-[17px] h-[17px]" />,
          badge: '15',
        },
        {
          id: 'commerce_pro',
          labelAr: 'التجارة Pro (تراث 6A+6B)',
          labelFr: 'Commerce Pro (6A+6B)',
          labelEn: 'Commerce Pro (6A+6B)',
          icon: <Zap className="w-[17px] h-[17px]" />,
          badge: `${(state.bizflowApprovals || []).filter((a) => a.status === 'pending').length + (state.bizflowParkedSales || []).filter((p) => p.status === 'parked').length || 'PRO'}`,
        },
        {
          id: 'accounting',
          labelAr: 'المحاسبة والميزانية والاهتلاك',
          labelFr: 'Comptabilité & Amort.',
          labelEn: 'Accounting & Depreciation',
          icon: <Calculator className="w-[17px] h-[17px]" />,
        },
        {
          id: 'clinics',
          labelAr: 'العيادات والأسنان (ClinicPro)',
          labelFr: 'Cliniques & Dentaire',
          icon: <Stethoscope className="w-[17px] h-[17px]" />,
          labelEn: 'Clinics & Dental Pro',
          badge: `${(state.clinicPublicBookings || []).length || metrics.clinicAppointmentsCount}`,
        },
        {
          id: 'delivery_wassalni',
          labelAr: 'التوصيل والمندوبين (وصلني 58)',
          labelFr: 'Livraison & Livreurs (58)',
          icon: <Truck className="w-[17px] h-[17px]" />,
          labelEn: 'Delivery & Couriers (58)',
          badge: `${(state.deliveryOrders || []).filter((o) => ['pending', 'assigned', 'picked_up', 'in_transit'].includes(o.status)).length || '58'}`,
        },
        {
          id: 'clients',
          labelAr: 'العملاء والكونسيرج VIP',
          labelFr: 'Clients & Concierge',
          labelEn: 'VIP CRM & Concierge',
          icon: <Users className="w-[17px] h-[17px]" />,
        },
      ],
    },
    {
      titleAr: 'السحابة والدفع وإدارة الـ SaaS',
      titleFr: 'Cloud, Paiement & SaaS',
      titleEn: 'Cloud, Billing & SaaS Ops',
      items: [
        {
          id: 'dev_store',
          labelAr: 'متجر البرامج — EL GOLEA DEV',
          labelFr: 'Boutique — EL GOLEA DEV',
          labelEn: 'Program Store — EL GOLEA DEV',
          icon: <Store className="w-[17px] h-[17px]" />,
          badge: '9A',
        },
        {
          id: 'my_programs',
          labelAr: 'حسابي — برامجي وتراخيصي',
          labelFr: 'Mon compte — programmes & licences',
          labelEn: 'My Account — Programs & Licenses',
          icon: <KeyRound className="w-[17px] h-[17px]" />,
          badge: '9B',
        },
        {
          id: 'owner_licensing',
          labelAr: 'لوحة المالك — التراخيص',
          labelFr: 'Console propriétaire — licences',
          labelEn: 'Owner Console — Licensing',
          icon: <LayoutDashboard className="w-[17px] h-[17px]" />,
          badge: '9C',
        },
        {
          id: 'portal',
          labelAr: 'بوابة الزبون — اشتراكي',
          labelFr: 'Portail Client — Mon abonnement',
          labelEn: 'Customer Portal — My Subscription',
          icon: <Wallet className="w-[17px] h-[17px]" />,
          badge: '8Q',
        },
        {
          id: 'cloud',
          labelAr: 'المؤسسات والدفع السحابي',
          labelFr: 'Multi-Tenant & Paiement',
          labelEn: 'Tenants, Chargily & Stripe',
          icon: <Cloud className="w-[17px] h-[17px]" />,
          badge: 'LIVE',
        },
        {
          id: 'billing',
          labelAr: 'الباقات والأرباح',
          labelFr: 'Abonnements & Revenus',
          labelEn: 'Plans & VIP Billing',
          icon: <CreditCard className="w-[17px] h-[17px]" />,
        },
        {
          id: 'pricing',
          labelAr: 'الأسعار والمزايا',
          labelFr: 'Tarifs & Fonctionnalités',
          labelEn: 'Pricing & Features',
          icon: <BadgePercent className="w-[17px] h-[17px]" />,
          badge: '8K',
        },
        {
          id: 'operations',
          labelAr: 'مركز العمليات',
          labelFr: 'Centre Opérations',
          labelEn: 'Launch Operations',
          icon: <KanbanSquare className="w-[17px] h-[17px]" />,
        },
        {
          id: 'launch_center',
          labelAr: 'مركز الإطلاق الميداني Phase 7',
          labelFr: 'Centre Lancement Phase 7',
          labelEn: 'Field Launch Center Phase 7',
          icon: <Rocket className="w-[17px] h-[17px]" />,
          badge: `${(state.launchPilots || []).filter((p) => p.status === 'active_pilot').length || 0}/15`,
        },
        {
          id: 'dev_center',
          labelAr: 'مركز التطوير',
          labelFr: 'Centre Développement',
          labelEn: 'Developer Center',
          icon: <Code2 className="w-[17px] h-[17px]" />,
          badge: '8P',
        },
        {
          id: 'ai_engineering',
          labelAr: 'هندسة الذكاء الاصطناعي',
          labelFr: 'Ingénierie IA',
          labelEn: 'AI Engineering',
          icon: <Bot className="w-[17px] h-[17px]" />,
          badge: '8Y',
        },
        {
          id: 'roadmap',
          labelAr: 'خارطة طريق SaaS',
          labelFr: 'Feuille de Route SaaS',
          labelEn: 'SaaS VIP Playbook',
          icon: <Compass className="w-[17px] h-[17px]" />,
          badge: lang === 'ar' ? '7 مراحل' : lang === 'fr' ? '7 Phases' : '7 Phases',
        },
        {
          id: 'studio',
          labelAr: 'استوديو الهوية VIP',
          labelFr: 'Studio Identité VIP',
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
        background: 'var(--glass-bg)',
        backdropFilter: 'blur(24px) saturate(165%)',
        WebkitBackdropFilter: 'blur(24px) saturate(165%)',
        borderColor: 'var(--glass-border-soft)',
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
          <TenantBrandMark settings={settings} lang={lang} size={40} />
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
                EL GOLEA CLOUD • VIP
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

      {/* Active Tenant & Multi-Org Switcher Card */}
      <div className="px-3 pb-2 space-y-1.5">
        <button
          onClick={() => {
            onSelectTab('organization');
            onCloseMobile();
          }}
          className="w-full p-2.5 rounded-xl border text-start transition-all hover:opacity-95 flex items-center gap-2.5"
          style={{
            background: activeTab === 'organization' ? 'var(--accent-soft)' : 'var(--bg-surface)',
            borderColor: activeTab === 'organization' ? 'var(--accent-border-strong)' : 'var(--accent-border)',
          }}
        >
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
          >
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold" style={{ color: 'var(--accent-bright)' }}>
                {t(lang, 'المؤسسة المعزولة', 'Active Tenant', 'Organisation')}
              </span>
              <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded uppercase" style={{ background: 'var(--bg-surface-elevated)' }}>
                {auth.user.role}
              </span>
            </div>
            <div className="text-xs font-extrabold truncate">{getLocalizedOrgName(auth.tenant, lang)}</div>
          </div>
        </button>

        {(auth.userOrganizations?.length || 0) > 1 && (
          <button
            onClick={() => {
              onOpenAuthModal();
              onCloseMobile();
            }}
            className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold vip-btn-secondary flex items-center justify-center gap-1.5"
          >
            <Repeat className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>
              {t(
                lang,
                `تبديل الشركة (${auth.userOrganizations.length} شركات متاحة)`,
                `Switch Org (${auth.userOrganizations.length} accessible)`,
                `Changer d’Org (${auth.userOrganizations.length})`
              )}
            </span>
          </button>
        )}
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
              {t(lang, group.titleAr, group.titleEn, group.titleFr)}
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
                    <span className="truncate">{t(lang, item.labelAr, item.labelEn, item.labelFr)}</span>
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
              {t(lang, 'جاهزية إطلاق المنظومة', 'Suite Launch Readiness', 'Maturité Plateforme')}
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
            <span>{t(lang, 'كونسيرج VIP', 'Concierge', 'Concierge')}</span>
          </button>
          <button
            onClick={onOpenMemberModal}
            className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold vip-btn-primary"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>{t(lang, 'بطاقتي VIP', 'VIP Pass', 'Pass VIP')}</span>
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
