import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Crown, CheckCircle2, AlertCircle } from 'lucide-react';
import type { AppState, CommerceVerticalId, NavTab, SaasSettings, ThemeMode } from './types';
import { api, setAuthCredentials } from './lib/api';
import { registerServiceWorker, initOfflineAutoSync } from './lib/offlineQueue';
import { refreshOfflineLicense } from './lib/offlineLicense';
import { SupportAiWidget } from './components/shell/SupportAiWidget';
import { t, getDir } from './lib/i18n';
import { formatVerticalName } from './lib/commerceVerticals';
import { Sidebar } from './components/shell/Sidebar';
import { Header } from './components/shell/Header';
import { ExecutiveDashboard } from './components/shell/ExecutiveDashboard';
// Phase 8U: route views are code-split (React.lazy) — the entry chunk stays
// lean on slow connections; views load on tab navigation.
const MarketplacePortalView = lazy(() => import('./components/platform/MarketplacePortalView').then((m) => ({ default: m.MarketplacePortalView })));
const AiBuilderStudioView = lazy(() => import('./components/platform/AiBuilderStudioView').then((m) => ({ default: m.AiBuilderStudioView })));
const OrganizationAdminView = lazy(() => import('./components/organization/OrganizationAdminView').then((m) => ({ default: m.OrganizationAdminView })));
const MultiSectorHubView = lazy(() => import('./components/verticals/MultiSectorHubView').then((m) => ({ default: m.MultiSectorHubView })));
const SchoolsSuiteView = lazy(() => import('./components/verticals/SchoolsSuiteView').then((m) => ({ default: m.SchoolsSuiteView })));
const SchoolSaaSProView = lazy(() => import('./components/verticals/SchoolSaaSProView').then((m) => ({ default: m.SchoolSaaSProView })));
const RetailPosSuiteView = lazy(() => import('./components/commerce/RetailPosSuiteView').then((m) => ({ default: m.RetailPosSuiteView })));
const BookstoreSupermarketProView = lazy(() => import('./components/commerce/BookstoreSupermarketProView').then((m) => ({ default: m.BookstoreSupermarketProView })));
const CommerceProHubView = lazy(() => import('./components/commerce/CommerceProHubView').then((m) => ({ default: m.CommerceProHubView })));
const AccountingSuiteView = lazy(() => import('./components/verticals/AccountingSuiteView').then((m) => ({ default: m.AccountingSuiteView })));
const ClinicsSuiteView = lazy(() => import('./components/verticals/ClinicsSuiteView').then((m) => ({ default: m.ClinicsSuiteView })));
const DeliveryWassalniView = lazy(() => import('./components/verticals/DeliveryWassalniView').then((m) => ({ default: m.DeliveryWassalniView })));
const VipClientsView = lazy(() => import('./components/organization/VipClientsView').then((m) => ({ default: m.VipClientsView })));
const CloudBillingTenantsView = lazy(() => import('./components/organization/CloudBillingTenantsView').then((m) => ({ default: m.CloudBillingTenantsView })));
const VipBillingView = lazy(() => import('./components/organization/VipBillingView').then((m) => ({ default: m.VipBillingView })));
const PricingView = lazy(() => import('./components/organization/PricingView').then((m) => ({ default: m.PricingView })));
const VipOperationsView = lazy(() => import('./components/platform/VipOperationsView').then((m) => ({ default: m.VipOperationsView })));
const LaunchCenterView = lazy(() => import('./components/platform/LaunchCenterView').then((m) => ({ default: m.LaunchCenterView })));
const DevCenterView = lazy(() => import('./components/platform/DevCenterView').then((m) => ({ default: m.DevCenterView })));
const AiEngineeringView = lazy(() => import('./components/platform/AiEngineeringView').then((m) => ({ default: m.AiEngineeringView })));
const SyncConflictsView = lazy(() => import('./components/platform/SyncConflictsView').then((m) => ({ default: m.SyncConflictsView })));
const InvoiceOcrView = lazy(() => import('./components/platform/InvoiceOcrView').then((m) => ({ default: m.InvoiceOcrView })));
const DevStoreView = lazy(() => import('./components/platform/DevStoreView').then((m) => ({ default: m.DevStoreView })));
const MyProgramsView = lazy(() => import('./components/portal/MyProgramsView').then((m) => ({ default: m.MyProgramsView })));
const OwnerLicensingView = lazy(() => import('./components/portal/OwnerLicensingView').then((m) => ({ default: m.OwnerLicensingView })));
const CustomerPortalView = lazy(() => import('./components/portal/CustomerPortalView').then((m) => ({ default: m.CustomerPortalView })));
const AutoPartsView = lazy(() => import('./components/verticals/AutoPartsView').then((m) => ({ default: m.AutoPartsView })));
const GamingView = lazy(() => import('./components/verticals/GamingView').then((m) => ({ default: m.GamingView })));
const SaasRoadmapView = lazy(() => import('./components/organization/SaasRoadmapView').then((m) => ({ default: m.SaasRoadmapView })));
const VipBrandStudioView = lazy(() => import('./components/portal/VipBrandStudioView').then((m) => ({ default: m.VipBrandStudioView })));
import { VipMemberModal } from './components/identity/VipMemberModal';
import { VipAuthModal } from './components/identity/VipAuthModal';
const StorefrontView = lazy(() => import('./components/storefront/StorefrontView').then((m) => ({ default: m.StorefrontView })));
import { getCurrentHostMode } from './lib/hostMode';
import { isBlockedNavTab } from './lib/hiddenFeatures';
import { desktopProgramFromSearch } from './lib/desktopDeepLink';

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    // Desktop installers land on their program module (?desktop=<id>);
    // the query survives the sign-in gate reload, so the module opens
    // right after login too.
    const desktop = typeof window !== 'undefined' ? desktopProgramFromSearch(window.location.search) : null;
    if (desktop && !isBlockedNavTab(desktop.tab)) return desktop.tab;
    try { return sessionStorage.getItem('elgolea-store-program') ? 'dev_store' : 'dashboard'; }
    catch { return 'dashboard'; }
  });
  useEffect(() => {
    const desktop = desktopProgramFromSearch(window.location.search);
    if (desktop) document.title = desktop.title;
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // Owner decision 2026-12-27: blocked fake tabs never render; any stale
  // shortcut or notification target falls back to the dashboard.
  const navigateTab = useCallback((tab: NavTab) => {
    setActiveTab(isBlockedNavTab(tab) ? 'dashboard' : tab);
  }, []);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  // Phase 8S — Day/Light (نهاري) vs Night/Dark (ليلي) interface mode.
  // Orthogonal to the tenant accent theme (gold/emerald/sapphire/ivory):
  // persisted per-device, defaults to the OS preference, applied pre-paint
  // by the inline script in index.html.
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('elgolea-theme-mode');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch { /* storage unavailable */ }
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-mode', themeMode);
    try { localStorage.setItem('elgolea-theme-mode', themeMode); } catch { /* storage unavailable */ }
  }, [themeMode]);

  // Flip the attribute synchronously on click (instant response); the
  // effect above then persists the choice. 8S.1 hardening.
  const handleThemeModeChange = useCallback((mode: ThemeMode) => {
    document.documentElement.setAttribute('data-mode', mode);
    setThemeMode(mode);
  }, []);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  // Wave 14A — dual interface: apex/www hosts (or /store) serve the public
  // storefront to guests; everyone else lands on the platform (ADR-049).
  const hostMode = getCurrentHostMode();
  const [forcePlatform, setForcePlatform] = useState(false);
  // Animated storefront (2026-12-27): trial CTAs carry the chosen program
  // through the login gate (sessionStorage survives the gate reload) and
  // land the customer on that program inside DevStoreView.
  const enterPlatformFromStore = (programId?: string) => {
    if (programId) {
      try { sessionStorage.setItem('elgolea-store-program', programId); } catch { /* storage unavailable */ }
      setActiveTab('dev_store');
    }
    setForcePlatform(true);
  };
  // Phase 8T: sign-in gate shown when boot is rejected (production mode
  // disables the instant-demo fallback, so /api/state answers 401).
  const [gateEmail, setGateEmail] = useState('');
  const [gatePassword, setGatePassword] = useState('');
  const [gateBusy, setGateBusy] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const handleGateLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateBusy(true);
    setGateError(null);
    try {
      const res = await api.login(gateEmail, gatePassword);
      setAuthCredentials(res.token, res.tenant.id);
      window.location.reload();
    } catch (err) {
      setGateError(err instanceof Error ? err.message : 'فشل تسجيل الدخول');
      setGateBusy(false);
    }
  };
  const [openAddClientOnMount, setOpenAddClientOnMount] = useState(false);
  // Personal installer one-click sign-in (2026-12-28): the installer opens
  // ?desktop=<id>&loginCode=<one-time code>. Exchange the code for a
  // session BEFORE booting state, scrub it from the URL, and land directly
  // on the program module — no login card. A bad/expired code shows a
  // clear message and the normal sign-in remains available.
  const [loginCodePending, setLoginCodePending] = useState(() => {
    try { return Boolean(new URLSearchParams(window.location.search).get('loginCode')); }
    catch { return false; }
  });
  const [desktopLoginError, setDesktopLoginError] = useState<string | null>(null);
  // Google return fragment must reach StorefrontView even if a stale
  // stored session already authenticated the boot state.
  const [hasAuthFragment] = useState(() =>
    typeof window !== 'undefined' && /authToken=|authError=/.test(window.location.hash));
  const loginCodeExchangedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  // Phase 8G: remember current screen + auto-capture device errors for the
  // Support AI widget (one-tap escalation to a human ticket with context).
  useEffect(() => {
    (window as unknown as { __elgoleaScreen?: string }).__elgoleaScreen = activeTab;
  }, [activeTab]);

  useEffect(() => {
    const record = (message: string) => {
      try {
        localStorage.setItem(
          'elgolea-last-error',
          JSON.stringify({
            message: message.slice(0, 500),
            at: new Date().toISOString(),
            screen: (window as unknown as { __elgoleaScreen?: string }).__elgoleaScreen || '',
          })
        );
      } catch {
        /* storage unavailable */
      }
    };
    const onErr = (e: ErrorEvent) => record(e.message || 'Script error');
    const onRej = (e: PromiseRejectionEvent) =>
      record(e.reason instanceof Error ? e.reason.message : String(e.reason || 'Unhandled rejection'));
    window.addEventListener('error', onErr);
    window.addEventListener('unhandledrejection', onRej);
    return () => {
      window.removeEventListener('error', onErr);
      window.removeEventListener('unhandledrejection', onRej);
    };
  }, []);

  useEffect(() => {
    registerServiceWorker();
    // Phase 8D: best-effort activation/renewal of the 7-day offline license.
    void refreshOfflineLicense().catch(() => undefined);
    const cleanupSync = initOfflineAutoSync((r) => {
      if (r.applied > 0 || r.failed > 0) {
        api
          .getState()
          .then((data) => setState(data))
          .catch(() => undefined);
      }
    });
    return cleanupSync;
  }, []);

  useEffect(() => {
    if (!loginCodePending || loginCodeExchangedRef.current) return;
    loginCodeExchangedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('loginCode') || '';
    // Scrub the one-time code from the URL immediately (keep ?desktop=).
    params.delete('loginCode');
    const qs = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    api.desktopLogin(code)
      .then((res) => {
        setAuthCredentials(res.token, res.tenant.id);
        setForcePlatform(true);
        const desktop = desktopProgramFromSearch(window.location.search);
        if (desktop && !isBlockedNavTab(desktop.tab)) setActiveTab(desktop.tab);
        setLoginCodePending(false); // boot state now, with the new session
      })
      .catch((err) => {
        setDesktopLoginError(
          `تعذّر الدخول المباشر من المثبت — قد يكون الرمز منتهيًا أو مستعملًا. سجّل دخولك عاديًا بالأسفل.${err instanceof Error && err.message ? ` (${err.message})` : ''}`
        );
        setLoginCodePending(false); // normal boot + normal sign-in remain
      });
  }, [loginCodePending]);

  useEffect(() => {
    if (loginCodePending) return; // wait for the desktop-login exchange
    api
      .getState()
      .then((data) => {
        setState(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load EL GOLEA CLOUD workspace');
        setLoading(false);
      });
  }, [loginCodePending]);

  useEffect(() => {
    if (!state) return;
    const html = document.documentElement;
    html.setAttribute('data-theme', state.settings.theme);
    html.setAttribute('dir', getDir(state.settings.language));
    html.setAttribute('lang', state.settings.language);
  }, [state?.settings.theme, state?.settings.language]);

  const handleStatePatch = (patch: Partial<AppState>) => {
    setState((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const handleFullState = (next: AppState) => {
    setState(next);
  };

  const handleUpdateSettings = async (patch: Partial<SaasSettings>) => {
    if (!state) return;
    setState((prev) => (prev ? { ...prev, settings: { ...prev.settings, ...patch } } : prev));
    try {
      const res = await api.updateSettings(patch);
      setState((prev) => (prev ? { ...prev, settings: res.settings, metrics: res.metrics } : prev));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error saving settings');
    }
  };

  const handleResetDemo = async () => {
    try {
      const fresh = await api.resetDemo();
      setState(fresh);
      showToast(
        t(
          fresh.settings.language,
          'تمت استعادة بيانات EL GOLEA CLOUD الافتراضية بنجاح ✓',
          'EL GOLEA CLOUD demo workspace restored ✓',
          'Données de démonstration EL GOLEA CLOUD restaurées ✓'
        )
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleQuickAddClient = () => {
    navigateTab('owner_licensing');
  };

  const handleQuickConcierge = () => {
    navigateTab('owner_licensing');
  };

  const handleOpenShopVertical = async (verticalId: CommerceVerticalId, createDedicatedOrg = false) => {
    if (!state) return;
    const lang = state.settings.language;
    const hasPosApp = (state.tenantApps || []).some(
      (sub) => sub.appId === 'app-pos' && sub.status !== 'cancelled'
    );
    const canManageOrg = ['founder', 'owner', 'admin'].includes(state.auth.user.role);
    try {
      if (createDedicatedOrg || !hasPosApp) {
        const res = await api.provisionAppTrial({
          appId: 'app-pos',
          createDedicatedOrg: true,
          shopVertical: verticalId,
        });
        if (res.tenant) setAuthCredentials(res.token || null, res.tenant.id);
        setState(res.state);
        navigateTab('commerce_pro');
        showToast(
          t(
            lang,
            `تم تجهيز مساحة عمل معزولة لـ "${formatVerticalName(verticalId, lang)}" بكتالوج جاهز! 🚀`,
            `Dedicated isolated workspace for "${formatVerticalName(verticalId, lang)}" ready with starter catalog! 🚀`,
            `Espace isolé "${formatVerticalName(verticalId, lang)}" prêt avec catalogue ! 🚀`
          )
        );
        return;
      }
      if (!canManageOrg) {
        navigateTab('commerce_pro');
        showToast(
          t(
            lang,
            `تم فتح نقطة البيع — تغيير نوع التجارة يتطلب صلاحية مالك/مدير (403 RBAC)`,
            `Opened POS — switching shop vertical requires owner/admin role (403 RBAC)`
          )
        );
        return;
      }
      const res = await api.updateShopVertical({ shopVertical: verticalId, seedStarterCatalog: true });
      setState(res.state);
      navigateTab('commerce_pro');
      showToast(
        t(
          lang,
          `تم تفعيل وضع "${formatVerticalName(verticalId, lang)}" وتجهيز الكتالوج ونقطة البيع ✓`,
          `Activated "${formatVerticalName(verticalId, lang)}" mode & ready POS catalog ✓`
        )
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error opening shop vertical');
    }
  };

  // Toast + desktop-login failure banner render on EVERY branch
  // (storefront guests included — Google-return errors surface here).
  const toastEl = toast ? (
    <div className="fixed bottom-5 end-5 z-[95] max-w-md animate-floatSlow no-print" dir="rtl">
      <div
        className="px-4 py-3 rounded-2xl border shadow-2xl flex items-center gap-2.5 text-xs sm:text-sm font-bold"
        style={{
          background: 'var(--bg-surface-elevated)',
          borderColor: 'var(--accent-border-strong)',
          color: 'var(--text-primary)',
          boxShadow: '0 20px 40px -12px rgba(0,0,0,0.65)',
        }}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
        <span>{toast}</span>
      </div>
    </div>
  ) : null;
  const desktopLoginErrorEl = desktopLoginError ? (
    <div className="fixed top-4 inset-x-4 sm:inset-x-auto sm:end-5 z-[96] max-w-md no-print" dir="rtl" role="alert">
      <div className="px-4 py-3 rounded-2xl border shadow-2xl flex items-start gap-2.5 text-xs sm:text-sm font-bold"
        style={{ background: '#2a1215', borderColor: 'rgba(244,63,94,0.55)', color: '#fecdd3' }}>
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
        <span className="flex-1">{desktopLoginError}</span>
        <button type="button" aria-label="إغلاق" className="shrink-0 text-base leading-none"
          onClick={() => setDesktopLoginError(null)}>×</button>
      </div>
    </div>
  ) : null;

  if (loading) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-4 p-6"
        style={{ background: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      >
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center animate-pulse"
          style={{ background: 'var(--accent-gradient)', color: 'var(--accent-btn-text)' }}
        >
          <Crown className="w-8 h-8" />
        </div>
        <div className="text-lg font-extrabold tracking-wide">
          {loginCodePending
            ? 'جارٍ الدخول المباشر بحسابك…'
            : 'جاري تشغيل EL GOLEA CLOUD — منصة SaaS متعددة التطبيقات...'}
        </div>
      </div>
    );
  }

  if (error || !state) {
    if (hostMode === 'storefront' && !forcePlatform) {
      return (
        <>
          <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>جارٍ تحميل المتجر…</div>}>
            <StorefrontView
              lang="ar"
              onEnterPlatform={enterPlatformFromStore}
              onToast={showToast}
            />
          </Suspense>
          {toastEl}
          {desktopLoginErrorEl}
        </>
      );
    }
    const needsAuth = /401|authentication|sign in/i.test(error || '');
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center"
        style={{ background: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      >
        <AlertCircle className="w-10 h-10 text-rose-400" />
        <div className="text-lg font-bold">{needsAuth ? 'تسجيل الدخول مطلوب للمتابعة' : (error || 'تعذر تحميل المنصة')}</div>
        {needsAuth ? (
          <form onSubmit={handleGateLogin} className="flex w-full max-w-xs flex-col gap-2">
            <input
              type="email"
              required
              value={gateEmail}
              onChange={(e) => setGateEmail(e.target.value)}
              placeholder="البريد الإلكتروني"
              className="vip-input px-3 py-2.5 rounded-xl text-sm"
              dir="ltr"
            />
            <input
              type="password"
              required
              value={gatePassword}
              onChange={(e) => setGatePassword(e.target.value)}
              placeholder="كلمة المرور"
              className="vip-input px-3 py-2.5 rounded-xl text-sm"
              dir="ltr"
            />
            <button type="submit" disabled={gateBusy} className="px-5 py-2.5 rounded-xl text-sm vip-btn-primary">
              {gateBusy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}
            </button>
            {gateError && <div className="text-xs text-rose-400">{gateError}</div>}
          </form>
        ) : (
          <button onClick={() => window.location.reload()} className="px-5 py-2.5 rounded-xl text-sm vip-btn-primary">
            إعادة المحاولة
          </button>
        )}
        {toastEl}
        {desktopLoginErrorEl}
      </div>
    );
  }

  if (hostMode === 'storefront' && !forcePlatform && state && (!state.auth.isAuthenticated || hasAuthFragment)) {
    return (
      <>
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>جارٍ تحميل المتجر…</div>}>
          <StorefrontView
            lang={state.settings.language}
            onEnterPlatform={enterPlatformFromStore}
            onToast={showToast}
          />
        </Suspense>
        {toastEl}
        {desktopLoginErrorEl}
      </>
    );
  }

  return (
    <div
      className="min-h-screen relative flex w-full"
      style={{ background: 'transparent', color: 'var(--text-primary)' }}
    >
      {state.settings.ambientGlow && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0 no-print">
          <div
            className="absolute -top-32 end-[-6rem] w-[460px] h-[460px] rounded-full blur-[120px]"
            style={{ background: 'var(--ambient-1)' }}
          />
          <div
            className="absolute bottom-[-10rem] start-[18%] w-[420px] h-[420px] rounded-full blur-[130px]"
            style={{ background: 'var(--ambient-2)' }}
          />
        </div>
      )}

      <div className="relative z-20">
        <Sidebar
          state={state}
          activeTab={activeTab}
          onSelectTab={(tab) => {
            navigateTab(tab);
            setOpenAddClientOnMount(false);
          }}
          onOpenMemberModal={() => setMemberModalOpen(true)}
          onOpenAuthModal={() => setAuthModalOpen(true)}
          onQuickConcierge={handleQuickConcierge}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      </div>

      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <Header
          state={state}
          activeTab={activeTab}
          onNavigate={navigateTab}
          onFullState={handleFullState}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onUpdateSettings={handleUpdateSettings}
          onQuickAddClient={handleQuickAddClient}
          onOpenMemberModal={() => setMemberModalOpen(true)}
          onOpenAuthModal={() => setAuthModalOpen(true)}
          themeMode={themeMode}
          onThemeModeChange={handleThemeModeChange}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6">
          <Suspense
            fallback={
              <div className="flex items-center justify-center py-16 text-sm" style={{ color: 'var(--text-muted)' }}>
                جارٍ تحميل القسم…
              </div>
            }
          >
            <div className="max-w-[1440px] mx-auto">
            {activeTab === 'dashboard' && (
              <ExecutiveDashboard
                state={state}
                onNavigate={navigateTab}
                onOpenConcierge={handleQuickConcierge}
              />
            )}

            {activeTab === 'marketplace' && (
              <MarketplacePortalView
                state={state}
                onFullState={handleFullState}
                onNavigate={navigateTab}
                onOpenShopVertical={handleOpenShopVertical}
                onToast={showToast}
              />
            )}

            {activeTab === 'ai_builder' && (
              <AiBuilderStudioView
                state={state}
                onFullState={handleFullState}
                onNavigate={navigateTab}
                onOpenShopVertical={handleOpenShopVertical}
                onToast={showToast}
              />
            )}

            {activeTab === 'organization' && (
              <OrganizationAdminView
                key={state.auth.tenant.id}
                state={state}
                onFullState={handleFullState}
                onToast={showToast}
              />
            )}

            {activeTab === 'hub' && (
              <MultiSectorHubView
                state={state}
                onNavigate={navigateTab}
                onOpenShopVertical={handleOpenShopVertical}
                onStatePatch={handleStatePatch}
                onToast={showToast}
              />
            )}

            {activeTab === 'schools' && (
              <SchoolsSuiteView
                state={state}
                onFullState={handleFullState}
                onToast={showToast}
              />
            )}

            {activeTab === 'school_saas_pro' && (
              <SchoolSaaSProView
                state={state}
                onFullState={handleFullState}
                onToast={showToast}
              />
            )}

            {activeTab === 'retail' && (
              <RetailPosSuiteView
                state={state}
                onFullState={handleFullState}
                onToast={showToast}
              />
            )}

            {activeTab === 'bookstore_market' && (
              <BookstoreSupermarketProView
                state={state}
                onFullState={handleFullState}
                onToast={showToast}
              />
            )}

            {activeTab === 'commerce_pro' && (
              <CommerceProHubView
                state={state}
                onFullState={handleFullState}
                onToast={showToast}
              />
            )}

            {activeTab === 'accounting' && (
              <AccountingSuiteView
                state={state}
                onFullState={handleFullState}
                onToast={showToast}
              />
            )}

            {activeTab === 'clinics' && (
              <ClinicsSuiteView
                state={state}
                onFullState={handleFullState}
                onStatePatch={handleStatePatch}
                onToast={showToast}
              />
            )}

            {activeTab === 'delivery_wassalni' && (
              <DeliveryWassalniView
                state={state}
                onFullState={handleFullState}
                onToast={showToast}
              />
            )}

            {activeTab === 'clients' && (
              <VipClientsView
                state={state}
                openAddModalInitially={openAddClientOnMount}
                onCloseInitialModal={() => setOpenAddClientOnMount(false)}
                onStatePatch={handleStatePatch}
                onToast={showToast}
              />
            )}

            {activeTab === 'cloud' && (
              <CloudBillingTenantsView
                state={state}
                onFullState={handleFullState}
                onOpenAuthModal={() => setAuthModalOpen(true)}
                onToast={showToast}
              />
            )}

            {activeTab === 'billing' && (
              <VipBillingView
                state={state}
                onStatePatch={handleStatePatch}
                onNavigate={navigateTab}
                onToast={showToast}
              />
            )}

            {activeTab === 'pricing' && (
              <PricingView
                lang={state.settings.language}
                onToast={showToast}
                onNavigate={navigateTab}
                onRequireAuth={() => setAuthModalOpen(true)}
              />
            )}

            {activeTab === 'operations' && (
              <VipOperationsView
                state={state}
                onStatePatch={handleStatePatch}
                onToast={showToast}
              />
            )}

            {activeTab === 'launch_center' && (
              <LaunchCenterView
                state={state}
                onFullState={handleFullState}
                onToast={showToast}
              />
            )}

            {activeTab === 'dev_center' && (
              <DevCenterView
                state={state}
                onFullState={handleFullState}
                onToast={showToast}
              />
            )}

            {activeTab === 'sync_conflicts' && (
              <SyncConflictsView
                state={state}
                onToast={showToast}
              />
            )}

            {activeTab === 'invoice_ocr' && (
              <InvoiceOcrView
                state={state}
                onToast={showToast}
              />
            )}

            {activeTab === 'ai_engineering' && (
              <AiEngineeringView
                state={state}
                onToast={showToast}
              />
            )}

            {activeTab === 'dev_store' && (
              <DevStoreView
                state={state}
                onToast={showToast}
                onNavigate={navigateTab}
                onRequireAuth={() => setAuthModalOpen(true)}
              />
            )}

            {activeTab === 'my_programs' && (
              <MyProgramsView
                state={state}
                onToast={showToast}
                onNavigate={navigateTab}
                onRequireAuth={() => setAuthModalOpen(true)}
              />
            )}

            {activeTab === 'owner_licensing' && (
              <OwnerLicensingView
                state={state}
                onToast={showToast}
                onRequireAuth={() => setAuthModalOpen(true)}
              />
            )}

            {activeTab === 'portal' && (
              <CustomerPortalView
                state={state}
                onToast={showToast}
                onNavigate={navigateTab}
                onRequireAuth={() => setAuthModalOpen(true)}
              />
            )}

            {activeTab === 'auto_parts' && (
              <AutoPartsView
                state={state}
                onToast={showToast}
              />
            )}

            {activeTab === 'gaming' && (
              <GamingView
                state={state}
                onToast={showToast}
              />
            )}

            {activeTab === 'roadmap' && (
              <SaasRoadmapView
                state={state}
                onStatePatch={handleStatePatch}
                onToast={showToast}
              />
            )}

            {activeTab === 'studio' && (
              <VipBrandStudioView
                state={state}
                onUpdateSettings={handleUpdateSettings}
                onResetDemo={handleResetDemo}
                onToast={showToast}
              />
            )}
            </div>
          </Suspense>
        </main>
      </div>


      <VipAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        state={state}
        onFullState={handleFullState}
        onToast={showToast}
      />

      <SupportAiWidget lang={state.settings.language} screen={activeTab} />

      {toastEl}
      {desktopLoginErrorEl}
    </div>
  );
}
