import React, { useEffect, useMemo, useState } from 'react';
import {
  Store,
  Sparkles,
  Database,
  Server,
  ShieldCheck,
  CheckCircle2,
  Plus,
  Trash2,
  Play,
  Rocket,
  Cpu,
  Lock,
  Layers,
  Globe,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  Sliders,
  Crown,
  HardDrive,
  Activity,
  Download,
  CheckSquare,
  Square,
} from 'lucide-react';
import type { AcerDiagnosticsResult, AppState, CommerceVerticalId, IsolationTier, NavTab, NoCodeCustomField } from '../../types';
import { t, getLocalizedOrgName } from '../../lib/i18n';
import { formatMoney } from '../../lib/format';
import { api, setAuthCredentials } from '../../lib/api';
import { COMMERCE_VERTICALS } from '../../lib/commerceVerticals';

interface MarketplacePortalProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onNavigate: (tab: NavTab) => void;
  onOpenShopVertical?: (verticalId: CommerceVerticalId, createDedicatedOrg?: boolean) => void;
  onToast: (msg: string) => void;
}

export const MarketplacePortalView: React.FC<MarketplacePortalProps> = ({
  state,
  onFullState,
  onNavigate,
  onOpenShopVertical,
  onToast,
}) => {
  const lang = state.settings.language;
  const currency = state.settings.currency;
  const { auth, appsCatalog, tenantApps, platformOverview } = state;

  const [section, setSection] = useState<'catalog' | 'nocode' | 'control' | 'acer'>('catalog');
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [syncingDb, setSyncingDb] = useState(false);
  const [acerDiag, setAcerDiag] = useState<AcerDiagnosticsResult | null>(null);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [lastBackupMeta, setLastBackupMeta] = useState<{ filename: string; sizeKb: number; checksumSha256: string; scope: string } | null>(null);

  useEffect(() => {
    if (section === 'acer') {
      api.getAcerDiagnostics().then((r) => setAcerDiag(r.diagnostics)).catch(() => {});
    }
  }, [section, state.auth.tenant.id]);

  const handleDownloadBackupSnapshot = async () => {
    try {
      setCreatingBackup(true);
      const res = await api.createBackupSnapshot();
      const blob = new Blob([JSON.stringify(res.snapshot.payload, null, 2)], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.snapshot.filename;
      a.click();
      URL.revokeObjectURL(url);
      setLastBackupMeta({
        filename: res.snapshot.filename,
        sizeKb: res.snapshot.sizeKb,
        checksumSha256: res.snapshot.checksumSha256,
        scope: res.snapshot.scope,
      });
      onToast(t(lang, `تم تصدير النسخة الاحتياطية المعزولة (${res.snapshot.sizeKb}KB · SHA-256 ✓)`, `Exported isolated backup snapshot (${res.snapshot.sizeKb}KB · SHA-256 ✓)`));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Backup failed');
    } finally {
      setCreatingBackup(false);
    }
  };

  // No-Code Customizer state
  const subLive = (sub: { status: string; endsAt?: string; expiresAt?: string; trialEndsAt?: string }) => {
    if (sub.status === 'cancelled' || sub.status === 'expired' || sub.status === 'suspended') return false;
    const endsMs = Date.parse(sub.endsAt || sub.expiresAt || sub.trialEndsAt || '');
    return !Number.isFinite(endsMs) || Date.now() <= endsMs + 7 * 86400000;
  };
  const provisionedApps = useMemo(() => {
    return appsCatalog.filter((app) =>
      tenantApps.some((sub) => sub.appId === app.id && subLive(sub))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appsCatalog, tenantApps]);

  const [selectedConfigAppId, setSelectedConfigAppId] = useState<string>(
    provisionedApps[0]?.id || 'app-bizflow'
  );
  const activeConfigApp =
    provisionedApps.find((a) => a.id === selectedConfigAppId) || provisionedApps[0] || appsCatalog[0];
  const activeSub =
    tenantApps.find((s) => s.appId === activeConfigApp?.id && subLive(s)) || null;

  const [draftModules, setDraftModules] = useState<string[] | null>(null);
  const [draftFields, setDraftFields] = useState<NoCodeCustomField[] | null>(null);
  const [draftTier, setDraftTier] = useState<IsolationTier | null>(null);
  const [newField, setNewField] = useState<{ labelAr: string; labelFr: string; labelEn: string; type: 'text' | 'number' | 'date'; required: boolean }>({
    labelAr: '',
    labelFr: '',
    labelEn: '',
    type: 'text',
    required: false,
  });

  const currentModules = draftModules ?? activeSub?.enabledModules ?? [];
  const currentFields = draftFields ?? activeSub?.customFields ?? [];
  const currentTier: IsolationTier = draftTier ?? activeSub?.isolationTier ?? 'shared_rls';

  const canManageOrg = ['founder', 'owner', 'admin'].includes(auth.user.role);

  const handleProvision = async (appId: string, createDedicatedOrg = false) => {
    if (!canManageOrg) {
      onToast(
        t(
          lang,
          'تفعيل التطبيقات يتطلب صلاحية مالك أو مدير مؤسسة (403 RBAC)',
          'App provisioning requires owner/admin role (403 RBAC)',
          'Activation requiert le rôle propriétaire/admin (403 RBAC)'
        )
      );
      return;
    }
    setBusyAppId(appId + (createDedicatedOrg ? ':ded' : ''));
    try {
      const res = await api.provisionAppTrial({ appId, createDedicatedOrg });
      if (res.provisionedForNewOrg && res.tenant) {
        setAuthCredentials(res.token || null, res.tenant.id);
        onFullState(res.state);
        onToast(
          t(
            lang,
            `تم إنشاء مساحة معزولة جديدة (${res.tenant.orgNameAr}) وتفعيل تجربة 14 يوماً! 🚀`,
            `New isolated workspace (${res.tenant.orgNameEn}) provisioned with 14-day trial! 🚀`,
            `Nouvel espace isolé (${res.tenant.orgNameFr || res.tenant.orgNameEn}) créé avec essai 14j ! 🚀`
          )
        );
      } else {
        onFullState(res.state);
        onToast(
          t(
            lang,
            'تم تفعيل التطبيق وفترة تجريبية معزولة 14 يوماً بنجاح ✓',
            'Application provisioned with isolated 14-day trial ✓',
            'Application activée avec essai isolé de 14 jours ✓'
          )
        );
      }
      setDraftModules(null);
      setDraftFields(null);
      setDraftTier(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error provisioning app');
    } finally {
      setBusyAppId(null);
    }
  };

  const handleDeactivateApp = async (appId: string) => {
    setBusyAppId(appId);
    try {
      const res = await api.deactivateApp(appId);
      onFullState(res.state);
      setDraftModules(null);
      setDraftFields(null);
      onToast(
        t(
          lang,
          'تم إيقاف تفعيل التطبيق مع الاحتفاظ الكامل ببيانات المؤسسة ✓',
          'Application deactivated — all organization data preserved ✓',
          'Application désactivée — toutes les données conservées ✓'
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusyAppId(null);
    }
  };

  const handleSaveNoCodeConfig = async () => {
    if (!activeConfigApp || !activeSub) return;
    setBusyAppId('save-config');
    try {
      const res = await api.updateAppConfig(activeConfigApp.id, {
        enabledModules: currentModules,
        customFields: currentFields,
        isolationTier: currentTier,
      });
      onFullState(res.state);
      setDraftModules(null);
      setDraftFields(null);
      setDraftTier(null);
      onToast(
        t(
          lang,
          'تم حفظ تخصيص الوحدات والحقول المخصصة (No-Code) وتوثيقه في سجل التدقيق ✓',
          'No-Code module & custom field configuration saved & audited ✓',
          'Configuration No-Code (modules & champs) enregistrée et auditée ✓'
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error saving config');
    } finally {
      setBusyAppId(null);
    }
  };

  const handleSyncDatabase = async () => {
    setSyncingDb(true);
    try {
      const res = await api.syncDatabase();
      onFullState({ ...state, platformOverview: res.platformOverview });
      onToast(res.sync?.note || res.sync?.reason || 'Database status verified ✓');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Database sync error');
    } finally {
      setSyncingDb(false);
    }
  };

  const toggleModuleDraft = (modId: string) => {
    const exists = currentModules.includes(modId);
    const next = exists ? currentModules.filter((m) => m !== modId) : [...currentModules, modId];
    setDraftModules(next);
  };

  const handleAddCustomField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newField.labelAr.trim()) return;
    const key = `cf_${Date.now().toString().slice(-5)}`;
    setDraftFields([
      ...currentFields,
      {
        key,
        labelAr: newField.labelAr.trim(),
        labelFr: (newField.labelFr || newField.labelAr).trim(),
        labelEn: (newField.labelEn || newField.labelAr).trim(),
        type: newField.type,
        required: newField.required,
      },
    ]);
    setNewField({ labelAr: '', labelFr: '', labelEn: '', type: 'text', required: false });
  };

  const handleRemoveCustomField = (key: string) => {
    setDraftFields(currentFields.filter((f) => f.key !== key));
  };

  const categoryLabels: Record<string, { ar: string; fr: string; en: string }> = {
    business: { ar: 'إدارة أعمال ERP', fr: 'Gestion d’Entreprise ERP', en: 'Business ERP' },
    education: { ar: 'تعليم ومدارس', fr: 'Éducation & Écoles', en: 'Education & Schools' },
    retail: { ar: 'تجارة ونقاط بيع', fr: 'Commerce & POS', en: 'Retail & POS' },
    healthcare: { ar: 'عيادات وحجوزات', fr: 'Cliniques & RDV', en: 'Clinics & Booking' },
    ai_platform: { ar: 'ذكاء اصطناعي وتخصيص', fr: 'IA & Personnalisation', en: 'AI & Customization' },
  };

  return (
    <div className="space-y-6">
      {/* EL GOLEA CLOUD Hero Portal Banner */}
      <section className="vip-hero-banner p-6 relative overflow-hidden">
        <div className="vip-shimmer-line absolute top-0 inset-x-0 h-[2px] opacity-90" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-3xl">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border"
              style={{
                background: 'var(--accent-soft)',
                borderColor: 'var(--accent-border-strong)',
                color: 'var(--accent-bright)',
              }}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>
                {t(
                  lang,
                  'EL GOLEA CLOUD — البوابة المركزية ومتجر البرامج المتعددة (الجزائر أولاً، جاهز للعالم)',
                  'EL GOLEA CLOUD — Central Portal & Multi-App Marketplace (Algeria First, Global Ready)',
                  'EL GOLEA CLOUD — Portail Central & Marketplace Multi-Applications (Algérie d’abord, Mondial)'
                )}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              {t(
                lang,
                'متجر البرامج، التفعيل التلقائي، والتخصيص الذكي — ',
                'App Marketplace, Automated Provisioning & Smart Customization — ',
                'Catalogue d’Applications, Provisioning & Personnalisation — '
              )}
              <span className="vip-gold-text">{getLocalizedOrgName(auth.tenant, lang)}</span>
            </h2>

            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                `مساحة عمل معزولة (${auth.tenant.id}) • الدولة: ${auth.tenant.countryCode || 'DZ'} (${auth.tenant.taxLabel || 'TVA'}) • عزل البيانات: ${auth.tenant.isolationTier || 'shared_rls'} • خادم EL NAJAH SCHOOL الحالي: مستقل ومحمي بالكامل 🛡️`,
                `Isolated workspace (${auth.tenant.id}) • Country: ${auth.tenant.countryCode || 'DZ'} (${auth.tenant.taxLabel || 'VAT'}) • Isolation: ${auth.tenant.isolationTier || 'shared_rls'} • Legacy EL NAJAH SCHOOL server: isolated & untouched 🛡️`,
                `Espace isolé (${auth.tenant.id}) • Pays : ${auth.tenant.countryCode || 'DZ'} (${auth.tenant.taxLabel || 'TVA'}) • Isolation : ${auth.tenant.isolationTier || 'shared_rls'} • Serveur EL NAJAH SCHOOL : indépendant & protégé 🛡️`
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 shrink-0">
            <div className="p-3 rounded-2xl border text-center" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
              <div className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'تطبيقات المتجر', 'Catalog Apps', 'Apps Catalogue')}
              </div>
              <div className="text-xl font-black font-mono mt-0.5" style={{ color: 'var(--accent-bright)' }}>
                {appsCatalog.length}
              </div>
            </div>
            <div className="p-3 rounded-2xl border text-center" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
              <div className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'المفعّلة لشركتك', 'Your Active Apps', 'Vos Apps')}
              </div>
              <div className="text-xl font-black font-mono mt-0.5 text-emerald-400">
                {tenantApps.length}
              </div>
            </div>
            <div className="p-3 rounded-2xl border text-center col-span-2 sm:col-span-1" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
              <div className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'المؤسسات بالمنصة', 'Platform Orgs', 'Orgs Plateforme')}
              </div>
              <div className="text-xl font-black font-mono mt-0.5" style={{ color: 'var(--accent-bright)' }}>
                {platformOverview?.totalOrganizations || state.tenants.length}
              </div>
            </div>
          </div>
        </div>

        {/* 4 Section Tabs */}
        <div className="flex items-center gap-2 flex-wrap mt-5 pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          {[
            { id: 'catalog' as const, labelAr: 'متجر البرامج (Marketplace)', labelFr: 'Catalogue Applications', labelEn: 'App Marketplace', icon: <Store className="w-4 h-4" /> },
            { id: 'nocode' as const, labelAr: 'التخصيص الذكي بدون كود (AI Builder)', labelFr: 'Personnalisation No-Code', labelEn: 'No-Code AI Customizer', icon: <Sliders className="w-4 h-4" /> },
            { id: 'control' as const, labelAr: 'المنصة المركزية و PostgreSQL RLS', labelFr: 'Control Plane & PostgreSQL', labelEn: 'Control Plane & PostgreSQL', icon: <Database className="w-4 h-4" /> },
            { id: 'acer' as const, labelAr: 'جاهزية خادم Acer والنشر', labelFr: 'Serveur Acer & Déploiement', labelEn: 'Acer Server & Governance', icon: <Server className="w-4 h-4" /> },
          ].map((tab) => {
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSection(tab.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                style={{
                  background: active ? 'var(--accent-gradient)' : 'var(--bg-surface)',
                  color: active ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                  border: active ? '1px solid transparent' : '1px solid var(--border-subtle)',
                }}
              >
                {tab.icon}
                <span>{t(lang, tab.labelAr, tab.labelEn, tab.labelFr)}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onNavigate('ai_builder')}
            className="ms-auto px-4 py-2 rounded-xl text-xs font-extrabold vip-btn-primary flex items-center gap-1.5 shadow-lg"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t(lang, 'استوديو AI Builder المتقدم (تقارير • سير عمل • 14 قالب)', 'AI Builder Studio (Reports • Workflows • 14 Verticals)', 'Studio AI Builder (Rapports • Workflows • 14 Modèles)')}</span>
          </button>
        </div>
      </section>

      {/* SECTION 1: MULTI-APP MARKETPLACE & AUTOMATED TRIAL PROVISIONING */}
      {section === 'catalog' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-lg font-extrabold">
                {t(
                  lang,
                  'كتالوج تطبيقات EL GOLEA CLOUD — تفعيل معزول بضغطة زر',
                  'EL GOLEA CLOUD App Catalog — 1-Click Isolated Provisioning',
                  'Catalogue EL GOLEA CLOUD — Provisioning isolé en 1 clic'
                )}
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(
                  lang,
                  'استقلال التطبيقات يعني نسخة تشغيل مشتركة للمنتج وعزل بيانات صارم لكل شركة (Shared RLS) أو مساحة مخصصة عند الطلب.',
                  'Independent apps share runtime infrastructure while enforcing strict per-tenant data isolation (Shared RLS) or dedicated workspaces.',
                  'Les applications partagent l’infrastructure avec isolation stricte par organisation (Shared RLS) ou espace dédié.'
                )}
              </p>
            </div>
          </div>

          {/* Universal Commerce & Shops 1-Click Launch Bar */}
          <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs font-extrabold" style={{ color: 'var(--accent-bright)' }}>
                {t(
                  lang,
                  '🏪 تفعيل فوري لمحل تجاري أو مطعم أو متجر — اختر نوع التجارة بضغطة زر:',
                  '🏪 1-Click Shop & Commerce Launch — Pick Your Business Vertical:',
                  '🏪 Lancement Rapide Commerce — Choisissez votre Activité :'
                )}
              </div>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {t(lang, 'المكتبات • الهواتف وتصليحها • الجملة والتقسيط • المخزون • كل التجارة', 'Bookstores • Phones & Repair • Wholesale & Installments • Inventory • All Commerce')}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {COMMERCE_VERTICALS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => (onOpenShopVertical ? onOpenShopVertical(v.id, false) : onNavigate('retail'))}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all hover:scale-[1.02]"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <span>{v.emoji}</span>
                  <span>{lang === 'ar' ? v.labelAr : lang === 'fr' ? v.labelFr : v.labelEn}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {appsCatalog.map((app) => {
              const sub = tenantApps.find((s) => s.appId === app.id && subLive(s)) || null;
              const isEnabled = Boolean(sub);
              const isProgramApp = Boolean(app.programId);
              const isBusy = busyAppId === app.id || busyAppId === `${app.id}:ded`;
              const cat = categoryLabels[app.category] || categoryLabels.business;

              let trialDaysLeft = 0;
              if (sub?.status === 'trial' && sub.trialEndsAt) {
                trialDaysLeft = Math.max(
                  0,
                  Math.ceil((new Date(sub.trialEndsAt).getTime() - Date.now()) / 86400000)
                );
              }

              return (
                <div
                  key={app.id}
                  className="p-5 rounded-2xl border flex flex-col justify-between gap-4 relative overflow-hidden"
                  style={{
                    background: app.isFlagship
                      ? 'linear-gradient(145deg, var(--accent-soft), var(--bg-surface))'
                      : 'var(--bg-surface)',
                    borderColor: app.isFlagship ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {app.isFlagship && (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold"
                              style={{ background: 'var(--accent-gradient)', color: 'var(--accent-btn-text)' }}
                            >
                              <Crown className="w-3 h-3" />
                              {t(lang, 'المنتج التجاري الأول', 'Flagship Product', 'Produit Phare')}
                            </span>
                          )}
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                            style={{ background: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)' }}
                          >
                            {t(lang, cat.ar, cat.en, cat.fr)}
                          </span>
                          <span className="text-[10px] font-mono font-bold" style={{ color: 'var(--text-muted)' }}>
                            v{app.version}
                          </span>
                        </div>
                        <h4 className="text-base font-extrabold leading-snug">
                          {lang === 'ar' ? app.nameAr : lang === 'fr' ? app.nameFr : app.nameEn}
                        </h4>
                        <p className="text-xs font-semibold" style={{ color: 'var(--accent-bright)' }}>
                          {lang === 'ar' ? app.taglineAr : lang === 'fr' ? app.taglineFr : app.taglineEn}
                        </p>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                          isEnabled
                            ? sub?.status === 'trial'
                              ? 'theme-gold-badge'
                              : 'theme-pro-badge'
                            : 'border opacity-75'
                        }`}
                        style={!isEnabled ? { borderColor: 'var(--border-strong)', color: 'var(--text-muted)' } : undefined}
                      >
                        {isEnabled
                          ? sub?.status === 'trial'
                            ? t(lang, `تجريبي (${trialDaysLeft} يوم)`, `Trial (${trialDaysLeft}d)`, `Essai (${trialDaysLeft}j)`)
                            : t(lang, 'مفعّل ✓', 'Active ✓', 'Actif ✓')
                          : app.status === 'beta'
                            ? t(lang, 'نسخة تجريبية Beta', 'Beta', 'Bêta')
                            : t(lang, 'متاح للتفعيل', 'Available', 'Disponible')}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? app.descriptionAr : lang === 'fr' ? app.descriptionFr : app.descriptionEn}
                    </p>

                    {app.legacyServerNote && (
                      <div
                        className="p-2.5 rounded-xl border text-[11px] flex items-start gap-2"
                        style={{ background: 'rgba(16, 185, 129, 0.08)', borderColor: 'rgba(16, 185, 129, 0.35)', color: 'var(--text-primary)' }}
                      >
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{app.legacyServerNote[lang]}</span>
                      </div>
                    )}

                    {/* Modules preview */}
                    <div className="flex flex-wrap gap-1.5">
                      {app.supportedModules.map((m) => {
                        const on = isEnabled ? sub?.enabledModules?.includes(m.id) : m.defaultOn;
                        return (
                          <span
                            key={m.id}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-lg border flex items-center gap-1"
                            style={{
                              background: on ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                              borderColor: on ? 'var(--accent-border)' : 'var(--border-subtle)',
                              color: on ? 'var(--accent-bright)' : 'var(--text-muted)',
                            }}
                          >
                            {on && <CheckCircle2 className="w-3 h-3" />}
                            <span>{lang === 'ar' ? m.labelAr : lang === 'fr' ? m.labelFr : m.labelEn}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pricing & Actions */}
                  <div
                    className="pt-3 border-t flex items-center justify-between gap-2 flex-wrap"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div>
                      {isProgramApp ? (
                        <>
                          <div className="text-sm font-black font-mono" style={{ color: 'var(--accent-bright)' }} dir="ltr">
                            {(app.priceDzd || 0).toLocaleString('en-US')} {lang === 'ar' ? 'دج' : 'DZD'}{' '}
                            <span className="text-[10px] font-normal" style={{ color: 'var(--text-muted)' }}>
                              / {t(lang, 'سنة', 'year', 'an')}{app.sample ? ` · ${t(lang, 'سعر تجريبي', 'sample price', 'prix d’essai')}` : ''}
                            </span>
                          </div>
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                            {t(lang, `تجربة مجانية ${app.trialDays} يوماً من المتجر • قطاع: ${app.sectorKey || ''}`, `${app.trialDays}-day free trial from the store • sector: ${app.sectorKey || ''}`, `Essai ${app.trialDays}j depuis la boutique • secteur : ${app.sectorKey || ''}`)}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-sm font-black font-mono" style={{ color: 'var(--accent-bright)' }} dir="ltr">
                            {formatMoney(app.monthlyPriceUsd, currency, lang)}{' '}
                            <span className="text-[10px] font-normal" style={{ color: 'var(--text-muted)' }}>
                              / {t(lang, 'شهرياً', 'mo', 'mois')}
                            </span>
                          </div>
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                            {t(
                              lang,
                              `تجربة مجانية ${app.trialDays} يوماً • ${formatMoney(app.yearlyPriceUsd, currency, lang)} سنوياً`,
                              `${app.trialDays}-day free trial • ${formatMoney(app.yearlyPriceUsd, currency, lang)}/yr`,
                              `Essai ${app.trialDays}j • ${formatMoney(app.yearlyPriceUsd, currency, lang)}/an`
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {isEnabled && app.launchTab && app.launchTab !== 'marketplace' && (
                        <button
                          onClick={() => onNavigate(app.launchTab!)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-primary flex items-center gap-1"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{t(lang, 'فتح', 'Open', 'Ouvrir')}</span>
                        </button>
                      )}

                      {isEnabled && isProgramApp && (
                        <button
                          onClick={() => onNavigate('my_programs')}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{t(lang, 'برامجي والتنزيل', 'My programs & download', 'Mes programmes')}</span>
                        </button>
                      )}

                      {isEnabled && (
                        <button
                          onClick={() => {
                            setSelectedConfigAppId(app.id);
                            setDraftModules(null);
                            setDraftFields(null);
                            setDraftTier(null);
                            setSection('nocode');
                          }}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1"
                        >
                          <Sliders className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                          <span>{t(lang, 'تخصيص', 'Configure', 'Configurer')}</span>
                        </button>
                      )}

                      {!isEnabled ? (
                        <button
                          disabled={isBusy || (!isProgramApp && !canManageOrg)}
                          onClick={() => (isProgramApp ? onNavigate('dev_store') : handleProvision(app.id, false))}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-bold vip-btn-primary flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Rocket className="w-3.5 h-3.5" />
                          <span>
                            {isBusy
                              ? t(lang, 'جاري التفعيل...', 'Provisioning...', 'Activation...')
                              : isProgramApp
                                ? t(lang, `تجربة ${app.trialDays} يوم من المتجر`, `${app.trialDays}d trial in store`, `Essai ${app.trialDays}j en boutique`)
                                : t(lang, `تفعيل تجربة ${app.trialDays} يوم`, `Start ${app.trialDays}d Trial`, `Essai ${app.trialDays}j`)}
                          </span>
                        </button>
                      ) : app.id !== 'app-bizflow' && !isProgramApp && canManageOrg ? (
                        <button
                          disabled={isBusy}
                          onClick={() => handleDeactivateApp(app.id)}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 disabled:opacity-50"
                        >
                          {t(lang, 'إيقاف', 'Disable', 'Désactiver')}
                        </button>
                      ) : null}

                      {canManageOrg && !isProgramApp && (
                        <button
                          disabled={isBusy}
                          onClick={() => handleProvision(app.id, true)}
                          title={t(
                            lang,
                            'إنشاء مساحة عمل جديدة معزولة تماماً ومخصصة لهذا التطبيق',
                            'Provision a brand-new isolated workspace dedicated to this app',
                            'Créer un nouvel espace isolé dédié à cette application'
                          )}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold vip-btn-secondary flex items-center gap-1 disabled:opacity-50"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{t(lang, 'مساحة معزولة', 'New Isolated Org', 'Espace Dédié')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 2: AI BUILDER — TRACK 1 (NO-CODE MODULE & CUSTOM FIELDS CUSTOMIZER) */}
      {section === 'nocode' && (
        <section className="space-y-4">
          <div
            className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border-strong)' }}
          >
            <div className="space-y-1">
              <div className="text-sm font-extrabold flex items-center gap-2">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                <span>
                  {t(
                    lang,
                    'محرك التخصيص الذكي AI Builder — المسار 1: التخصيص دون برمجة (مفعّل الآن)',
                    'AI Customization Engine — Track 1: No-Code Customizer (Live Now)',
                    'Moteur AI Builder — Volet 1 : Personnalisation No-Code (Actif)'
                  )}
                </span>
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {t(
                  lang,
                    'المسار 2 (توليد وظائف برمجية جديدة بالذكاء الاصطناعي داخل Sandbox معزول) محكوم بضوابط صارمة: اختبارات آمنة + مراجعة بشرية قبل أي نشر، ولن يُسمح للـ AI بتعديل قاعدة الإنتاج مباشرة.',
                  'Track 2 (AI code generation in isolated Sandbox) is strictly governed: automated tests + human approval required before deployment; AI never modifies production DB directly.',
                  'Volet 2 (génération de code IA en Sandbox isolé) strictement gouverné : tests automatiques + validation humaine obligatoire avant déploiement.'
                )}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
              {t(lang, 'حوكمة Sandbox صارمة 🛡️', 'Sandbox Governance Active 🛡️', 'Gouvernance Sandbox 🛡️')}
            </span>
          </div>

          {provisionedApps.length === 0 ? (
            <div className="p-6 rounded-2xl border text-center text-sm" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              {t(lang, 'فعّل أي تطبيق من متجر البرامج أولاً لتخصيصه بدون برمجة.', 'Provision an app from the Marketplace first.', 'Activez une application d’abord.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Left: App Picker + Isolation Tier */}
              <div className="p-4 rounded-2xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="text-xs font-extrabold">{t(lang, '1. اختر التطبيق المفعّل', '1. Select Provisioned App', '1. Choisir l’application')}</div>
                <div className="space-y-1.5">
                  {provisionedApps.map((app) => {
                    const active = activeConfigApp?.id === app.id;
                    return (
                      <button
                        key={app.id}
                        onClick={() => {
                          setSelectedConfigAppId(app.id);
                          setDraftModules(null);
                          setDraftFields(null);
                          setDraftTier(null);
                        }}
                        className="w-full p-2.5 rounded-xl text-start text-xs font-bold border flex items-center justify-between transition-all"
                        style={{
                          background: active ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                          borderColor: active ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent-bright)' : 'var(--text-primary)',
                        }}
                      >
                        <span className="truncate">{lang === 'ar' ? app.nameAr : lang === 'fr' ? app.nameFr : app.nameEn}</span>
                        <span className="text-[10px] font-mono">v{app.version}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="text-xs font-extrabold flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                    <span>{t(lang, 'طبقة عزل البيانات', 'Data Isolation Tier', 'Niveau d’isolation')}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setDraftTier('shared_rls')}
                      className="p-2.5 rounded-xl border font-bold text-start"
                      style={{
                        background: currentTier === 'shared_rls' ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                        borderColor: currentTier === 'shared_rls' ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                      }}
                    >
                      <div>Shared RLS</div>
                      <div className="text-[10px] font-normal opacity-75">{t(lang, 'قياسي واقتصادي', 'Standard & lean', 'Standard & léger')}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftTier('dedicated_db')}
                      className="p-2.5 rounded-xl border font-bold text-start"
                      style={{
                        background: currentTier === 'dedicated_db' ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                        borderColor: currentTier === 'dedicated_db' ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                      }}
                    >
                      <div>Dedicated DB</div>
                      <div className="text-[10px] font-normal opacity-75">{t(lang, 'قاعدة خاصة بالعميل', 'Dedicated client DB', 'Base dédiée client')}</div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Middle: Module Toggles */}
              <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="text-xs font-extrabold">{t(lang, '2. تشغيل / إيقاف الوحدات بدون كود', '2. Enable / Disable Modules', '2. Activer / Désactiver les modules')}</div>
                <div className="space-y-2">
                  {(activeConfigApp?.supportedModules || []).map((mod) => {
                    const enabled = currentModules.includes(mod.id);
                    return (
                      <label
                        key={mod.id}
                        className="p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer text-xs font-bold"
                        style={{
                          background: enabled ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                          borderColor: enabled ? 'var(--accent-border)' : 'var(--border-subtle)',
                        }}
                      >
                        <span>{lang === 'ar' ? mod.labelAr : lang === 'fr' ? mod.labelFr : mod.labelEn}</span>
                        <input
                          type="checkbox"
                          disabled={!canManageOrg}
                          checked={enabled}
                          onChange={() => toggleModuleDraft(mod.id)}
                          className="w-4 h-4 accent-amber-500"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Right: Custom Fields Builder */}
              <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="text-xs font-extrabold">{t(lang, '3. إضافة حقول مخصصة لشركتك (Custom Fields)', '3. Custom Fields Builder', '3. Champs personnalisés (No-Code)')}</div>

                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {currentFields.length === 0 ? (
                    <div className="text-xs py-3 text-center" style={{ color: 'var(--text-muted)' }}>
                      {t(lang, 'لا توجد حقول مخصصة بعد — أضف حقلاً أدناه', 'No custom fields yet — add one below', 'Aucun champ personnalisé')}
                    </div>
                  ) : (
                    currentFields.map((cf) => (
                      <div
                        key={cf.key}
                        className="p-2 rounded-xl border flex items-center justify-between gap-2 text-xs"
                        style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">{lang === 'ar' ? cf.labelAr : lang === 'fr' ? cf.labelFr || cf.labelAr : cf.labelEn}</div>
                          <div className="text-[10px] font-mono opacity-70">
                            {cf.type} {cf.required ? '• required' : ''}
                          </div>
                        </div>
                        {canManageOrg && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomField(cf.key)}
                            className="p-1 text-rose-400 hover:bg-rose-500/10 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {canManageOrg && (
                  <form onSubmit={handleAddCustomField} className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <input
                      type="text"
                      value={newField.labelAr}
                      onChange={(e) => setNewField({ ...newField, labelAr: e.target.value })}
                      placeholder={t(lang, 'اسم الحقل (مثال: رقم السجل أو رمز المنطقة)', 'Field label (e.g. License / Zone Code)', 'Nom du champ (ex: Code Zone)')}
                      className="w-full px-3 py-1.5 rounded-xl border text-xs bg-transparent"
                      style={{ borderColor: 'var(--border-strong)' }}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newField.type}
                        onChange={(e) => setNewField({ ...newField, type: e.target.value as 'text' | 'number' | 'date' })}
                        className="px-2.5 py-1.5 rounded-xl border text-xs bg-transparent"
                        style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                      >
                        <option value="text">{t(lang, 'نص Text', 'Text', 'Texte')}</option>
                        <option value="number">{t(lang, 'رقم Number', 'Number', 'Nombre')}</option>
                        <option value="date">{t(lang, 'تاريخ Date', 'Date', 'Date')}</option>
                      </select>
                      <button type="submit" className="py-1.5 px-2.5 rounded-xl text-xs font-bold vip-btn-secondary flex items-center justify-center gap-1">
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t(lang, 'إضافة حقل', 'Add Field', 'Ajouter')}</span>
                      </button>
                    </div>
                  </form>
                )}

                {canManageOrg && (
                  <button
                    type="button"
                    disabled={busyAppId === 'save-config'}
                    onClick={handleSaveNoCodeConfig}
                    className="w-full py-2 rounded-xl text-xs font-bold vip-btn-primary disabled:opacity-50"
                  >
                    {busyAppId === 'save-config'
                      ? t(lang, 'جاري الحفظ...', 'Saving...', 'Enregistrement...')
                      : t(lang, 'حفظ التخصيص وتوثيقه في سجل التدقيق ✓', 'Save & Audit Configuration ✓', 'Enregistrer & Auditer ✓')}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('ai_builder')}
                  className="w-full py-2 rounded-xl text-xs font-bold vip-btn-secondary flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-bright)' }} />
                  <span>{t(lang, 'فتح استوديو التخصيص الذكي AI Builder المتقدم ←', 'Open Advanced AI Builder Studio →', 'Ouvrir AI Builder Studio Avancé →')}</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* SECTION 3: CENTRAL CONTROL PLANE & POSTGRESQL 16 / DRIZZLE RLS */}
      {section === 'control' && platformOverview && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5" style={{ color: 'var(--accent-bright)' }} />
                <h3 className="text-base font-extrabold">
                  {t(lang, 'طبقة البيانات: PostgreSQL 16 + Drizzle ORM + RLS', 'Data Layer: PostgreSQL 16 + Drizzle ORM + RLS', 'Couche Données : PostgreSQL 16 + Drizzle ORM + RLS')}
                </h3>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${platformOverview.database.connected ? 'theme-pro-badge' : 'theme-gold-badge'}`}>
                {platformOverview.database.connected
                  ? t(lang, 'متصل حياً ✓', 'Live Connected ✓', 'Connecté ✓')
                  : t(lang, 'جاهز للمعاينة / PG16', 'Preview / PG16 Ready', 'Aperçu / PG16 Prêt')}
              </span>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {platformOverview.database.message}
            </p>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Drizzle Schema</div>
                <div className="text-base font-black font-mono mt-0.5">{platformOverview.database.schemaTables} Tables</div>
              </div>
              <div className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>PostgreSQL RLS</div>
                <div className="text-base font-black font-mono text-emerald-400 mt-0.5">9 Policies</div>
              </div>
              <div className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Engine Mode</div>
                <div className="text-xs font-black font-mono mt-1.5 truncate" style={{ color: 'var(--accent-bright)' }}>
                  {platformOverview.database.mode}
                </div>
              </div>
            </div>

            {platformOverview.database.lastSync && (
              <div className="p-3 rounded-xl border text-xs space-y-1" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>{t(lang, 'آخر فحص ومزامنة:', 'Last Sync Verification:', 'Dernière vérification :')}</span>
                  <span className="font-mono text-[11px]" dir="ltr">{platformOverview.database.lastSync.executedAt}</span>
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {platformOverview.database.lastSync.note || platformOverview.database.lastSync.reason}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleSyncDatabase}
                disabled={syncingDb || !canManageOrg}
                className="px-4 py-2 rounded-xl text-xs font-bold vip-btn-primary flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingDb ? 'animate-spin' : ''}`} />
                <span>{t(lang, 'فحص الاتصال ومزامنة PostgreSQL RLS', 'Verify & Sync PostgreSQL RLS', 'Vérifier & Synchroniser PostgreSQL RLS')}</span>
              </button>
              <button
                onClick={() => onNavigate('cloud')}
                className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{t(lang, 'عرض ونسخ database/schema.sql', 'View schema.sql', 'Voir schema.sql')}</span>
              </button>
            </div>
          </div>

          <div className="p-5 rounded-2xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="text-base font-extrabold">
                {t(lang, 'الحوكمة والعزل والجاهزية العالمية', 'Governance, Isolation & Global Readiness', 'Gouvernance, Isolation & Mondial')}
              </h3>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-xl border flex items-start gap-2.5" style={{ background: 'rgba(16,185,129,0.08)', borderColor: 'rgba(16,185,129,0.35)' }}>
                <Lock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold">{t(lang, 'استقلال خادم EL NAJAH SCHOOL محفوظ 100%', 'Legacy EL NAJAH SCHOOL Server 100% Isolated', 'Serveur EL NAJAH SCHOOL 100% Indépendant')}</div>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    {t(
                      lang,
                      'لا يتم نقل بيانات المدرسة الحالية ولا المساس باستقرار خادمها؛ يعمل School SaaS هنا كتطبيق مستقل تماماً.',
                      'No migration or interference with your existing EL NAJAH SCHOOL server; School SaaS runs independently here.',
                      'Aucune migration risquée sur le serveur EL NAJAH SCHOOL ; School SaaS fonctionne indépendamment.'
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl border space-y-1" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-extrabold">{t(lang, 'عدم ربط منطق الأعمال بالجزائر فقط (Global Ready)', 'Not Locked to Algeria Only (Global Ready)', 'Non limité à l’Algérie (Prêt pour le Monde)')}</div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {t(
                    lang,
                    'يمكنك الآن تخصيص الدولة (DZ / MA / TN / FR / AE / US)، المنطقة الزمنية (Africa/Algiers...)، واسم الضريبة (TVA / VAT / None) من صفحة المؤسسة والفروع.',
                    'Configure Country (DZ / MA / TN / FR / AE / US), Timezone & Tax Label (TVA / VAT) anytime in Organization & RBAC.',
                    'Configurez le pays (DZ / MA / TN / FR / AE / US), fuseau horaire et libellé de taxe dans Organisation & RBAC.'
                  )}
                </div>
              </div>

              <div className="p-3 rounded-xl border space-y-1" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-extrabold">{t(lang, 'مسار الإدارة المركزية (القليعة / غرداية)', 'Central Platform Control Plane (El Goléa / Ghardaïa)', 'Plan de Contrôle Central (El Goléa / Ghardaïa)')}</div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono">
                  <div><span className="opacity-60">Orgs:</span> <strong>{platformOverview.totalOrganizations}</strong></div>
                  <div><span className="opacity-60">App Subs:</span> <strong>{platformOverview.totalProvisionedApps}</strong></div>
                  <div><span className="opacity-60">Portal:</span> <strong>elgoleacloud.dz</strong></div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 4: ACER SERVER READINESS & OPERATIONAL GUARDRAILS */}
      {section === 'acer' && platformOverview && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5" style={{ color: 'var(--accent-bright)' }} />
              <h3 className="text-base font-extrabold">
                {t(lang, 'ضوابط خادم Acer (8GB RAM / 128GB SSD)', 'Acer Central Server Guardrails (8GB RAM / 128GB SSD)', 'Garde-fous Serveur Acer (8GB RAM / 128GB SSD)')}
              </h3>
            </div>

            <div
              className="p-3.5 rounded-xl border flex items-start gap-2.5 text-xs"
              style={{ background: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.4)' }}
            >
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-extrabold text-amber-300">
                  {t(lang, 'تنبيه هندسي: Ollama المحلي معطّل افتراضياً على 8GB RAM', 'Engineering Warning: Local Ollama Disabled by Default on 8GB RAM', 'Alerte : Ollama local désactivé par défaut sur 8 GB RAM')}
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'ar'
                    ? platformOverview.acerHostingGuardrails.ollamaRecommendationAr
                    : lang === 'fr'
                      ? platformOverview.acerHostingGuardrails.ollamaRecommendationFr
                      : platformOverview.acerHostingGuardrails.ollamaRecommendationEn}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl border space-y-1" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center gap-1.5 font-bold"><Activity className="w-3.5 h-3.5 text-emerald-400" /> RAM Budget</div>
                <div className="font-mono text-base font-black">{platformOverview.acerHostingGuardrails.ramTotalGb} GB</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Postgres ≤512MB • App ≤768MB • Caddy ≤128MB
                </div>
              </div>
              <div className="p-3 rounded-xl border space-y-1" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center gap-1.5 font-bold"><HardDrive className="w-3.5 h-3.5 text-sky-400" /> Storage Limit</div>
                <div className="font-mono text-base font-black">{platformOverview.acerHostingGuardrails.diskTotalGb} GB SSD</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {t(lang, 'النسخ الاحتياطي يُحفظ خارج الجهاز', 'Backups stored offsite', 'Sauvegardes hors site')}
                </div>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-2">
              <Server className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              <h3 className="text-base font-extrabold">
                {t(lang, 'ملفات النشر والتشغيل المُعدّة في المستودع', 'Production Deployment Artifacts Ready in Repo', 'Fichiers de déploiement prêts dans le dépôt')}
              </h3>
            </div>

            <div className="space-y-2 text-xs">
              {[
                { file: 'docker-compose.yml', descAr: 'تشغيل Postgres 16 + App + Caddy بحدود ذاكرة آمنة', descEn: 'Postgres 16 + App + Caddy with strict memory limits', descFr: 'Postgres 16 + App + Caddy avec limites mémoire' },
                { file: 'Dockerfile', descAr: 'صورة Alpine خفيفة (~95MB) تعمل بمستخدم غير جذري + Healthcheck', descEn: 'Lightweight ~95MB Alpine image, non-root + healthcheck', descFr: 'Image Alpine légère (~95MB), non-root + healthcheck' },
                { file: 'Caddyfile', descAr: 'توجيه عكسي تلقائي لـ portal.elgoleacloud.dz و *.elgoleacloud.dz و Tailscale', descEn: 'Automatic TLS for portal.elgoleacloud.dz, *.elgoleacloud.dz & Tailscale', descFr: 'Reverse proxy TLS pour portal.elgoleacloud.dz, *.elgoleacloud.dz & Tailscale' },
                { file: 'scripts/backup-offsite.sh', descAr: 'نسخ احتياطي مشفّر مع SHA-256 وجدول احتفاظ 14 يوماً', descEn: 'Encrypted pg_dump + archive backup with SHA-256 & 14d retention', descFr: 'Sauvegarde chiffrée pg_dump + archive SHA-256 (14j)' },
                { file: 'scripts/acer-health-monitor.sh', descAr: 'مراقب وقائي للـ RAM والقرص مصمم خصيصاً لـ 8GB/128GB', descEn: 'Proactive RAM & disk guardrail built for 8GB / 128GB SSD', descFr: 'Moniteur préventif RAM & disque conçu pour 8GB / 128GB' },
                { file: 'docs/ADR-001 & ADR-002', descAr: 'توثيق القرارات المعمارية وحوكمة EL GOLEA CLOUD', descEn: 'Architecture Decision Records & EL GOLEA CLOUD governance', descFr: 'Décisions architecturales & gouvernance EL GOLEA CLOUD' },
              ].map((item) => (
                <div key={item.file} className="p-2.5 rounded-xl border flex items-center justify-between gap-2" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <div className="font-mono font-bold text-[11px]" style={{ color: 'var(--accent-bright)' }} dir="ltr">{item.file}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {t(lang, item.descAr, item.descEn, item.descFr)}
                    </div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                </div>
              ))}
            </div>
          </div>

          {/* Phase 5: Live Acer Diagnostics, Pilot Onboarding Readiness & Isolated SHA-256 Backup */}
          <div className="lg:col-span-2 grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  <h4 className="text-sm font-extrabold">{t(lang, 'تشخيص خادم Acer الحي', 'Live Acer Diagnostics')}</h4>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold theme-pro-badge">
                  {acerDiag?.hostProfile.ramHeadroomSafe ? 'RAM SAFE ✓' : 'LIVE'}
                </span>
              </div>
              {acerDiag ? (
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="p-2.5 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] opacity-70">Node RSS RAM</div>
                    <div className="text-sm font-black text-emerald-400">{acerDiag.hostProfile.rssMb} MB</div>
                  </div>
                  <div className="p-2.5 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] opacity-70">Schema / RLS</div>
                    <div className="text-sm font-black" style={{ color: 'var(--accent-bright)' }}>{acerDiag.database.schemaTables}T · {acerDiag.database.rlsPolicyCount} RLS</div>
                  </div>
                  <div className="p-2.5 rounded-xl border col-span-2 flex items-center justify-between" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <span className="text-[11px]">Uptime / Node</span>
                    <strong>{acerDiag.hostProfile.uptimeSec}s · {acerDiag.hostProfile.nodeVersion}</strong>
                  </div>
                </div>
              ) : (
                <div className="text-xs opacity-70">{t(lang, 'جاري قياس الأداء...', 'Measuring...')}</div>
              )}
            </div>

            <div className="p-5 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold">{t(lang, 'جاهزية الإطلاق الميداني للمؤسسة', 'Pilot Launch Readiness')}</h4>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black font-mono theme-diamond-badge">
                  {acerDiag?.onboarding.scorePct ?? 0}%
                </span>
              </div>
              {acerDiag && (
                <div className="space-y-1.5">
                  {acerDiag.onboarding.items.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => onNavigate(it.tab)}
                      className="w-full text-start p-1.5 rounded-lg hover:bg-[var(--accent-soft)] flex items-center gap-2 text-[11px]"
                    >
                      {it.done ? <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <Square className="w-3.5 h-3.5 opacity-50 shrink-0" />}
                      <span className={it.done ? 'line-through opacity-70' : 'font-semibold'}>{lang === 'ar' ? it.labelAr : it.labelEn}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 rounded-2xl border space-y-3 flex flex-col justify-between" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                  <h4 className="text-sm font-extrabold">{t(lang, 'نسخة احتياطية فورية معزولة (SHA-256)', 'Isolated Backup Snapshot (SHA-256)')}</h4>
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t(
                    lang,
                    'يُصدّر أرشيف JSON كامل يخص مؤسستك الحالية فقط مع بصمة تحقق SHA-256 — المؤسس العام وحده يمكنه تصدير أرشيف المنصة الكاملة.',
                    'Exports a strictly tenant-isolated JSON archive with SHA-256 integrity checksum (HQ founder exports full platform scope).'
                  )}
                </p>
                {lastBackupMeta && (
                  <div className="p-2.5 rounded-xl border text-[10px] font-mono space-y-0.5" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}>
                    <div className="font-bold text-emerald-400">✓ {lastBackupMeta.filename} ({lastBackupMeta.sizeKb} KB)</div>
                    <div className="truncate opacity-75">SHA-256: {lastBackupMeta.checksumSha256}</div>
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={creatingBackup}
                onClick={handleDownloadBackupSnapshot}
                className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>{creatingBackup ? t(lang, 'جاري التجهيز...', 'Archiving...') : t(lang, 'تصدير نسخة احتياطية معزولة الآن ↓', 'Export Isolated Backup Snapshot ↓')}</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
