import React, { useState } from 'react';
import {
  X,
  Lock,
  Mail,
  Building2,
  User,
  ShieldCheck,
  Crown,
  Sparkles,
  GraduationCap,
  Store,
  Calculator,
  Stethoscope,
  LogIn,
  UserPlus,
  CheckCircle2,
  Plus,
  Repeat,
} from 'lucide-react';
import type { AppState, CommerceVerticalId, Language, TenantIndustry } from '../../types';
import { t, getLocalizedOrgName } from '../../lib/i18n';
import { api, setAuthCredentials } from '../../lib/api';
import { COMMERCE_VERTICALS } from '../../lib/commerceVerticals';

interface VipAuthModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

export const VipAuthModal: React.FC<VipAuthModalProps> = ({
  open,
  onClose,
  state,
  onFullState,
  onToast,
}) => {
  const lang: Language = state.settings.language;
  const [mode, setMode] = useState<'login' | 'register' | 'add_org'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('founder@nokhba.vip');
  const [loginPassword, setLoginPassword] = useState('vip2026');

  // Register new tenant fields
  const [regForm, setRegForm] = useState({
    orgNameAr: '',
    orgNameFr: '',
    orgNameEn: '',
    fullName: '',
    email: '',
    password: '',
    industry: 'business' as TenantIndustry,
    shopVertical: 'grocery' as CommerceVerticalId,
    shopVerticalCustomName: '',
    paymentProvider: 'chargily' as 'chargily' | 'stripe',
  });

  if (!open) return null;

  const quickIcon = (ind?: string) => {
    switch (ind) {
      case 'schools':
        return <GraduationCap className="w-4 h-4" />;
      case 'retail':
        return <Store className="w-4 h-4" />;
      case 'accounting':
        return <Calculator className="w-4 h-4" />;
      case 'clinics':
        return <Stethoscope className="w-4 h-4" />;
      default:
        return <Crown className="w-4 h-4" />;
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(loginEmail, loginPassword);
      setAuthCredentials(res.token, res.tenant.id);
      onFullState(res.state);
      onClose();
      onToast(
        t(
          lang,
          `مرحباً ${res.user.fullName}! تم الدخول إلى: ${res.tenant.orgNameAr} (${res.user.role}) 🔐`,
          `Welcome ${res.user.fullName}! Signed into: ${res.tenant.orgNameEn} (${res.user.role}) 🔐`,
          `Bienvenue ${res.user.fullName} ! Connecté à : ${res.tenant.orgNameFr || res.tenant.orgNameEn} 🔐`
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLogin = async (email: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(email, 'vip2026');
      setAuthCredentials(res.token, res.tenant.id);
      onFullState(res.state);
      onClose();
      onToast(
        t(
          lang,
          `تم تسجيل الدخول إلى "${res.tenant.orgNameAr}" بصلاحية (${res.user.role}) 🔐`,
          `Signed into "${res.tenant.orgNameEn}" with role (${res.user.role}) 🔐`,
          `Connecté à "${res.tenant.orgNameFr || res.tenant.orgNameEn}" (${res.user.role}) 🔐`
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchOrg = async (tenantId: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.switchTenant(tenantId);
      setAuthCredentials(res.token, res.tenant.id);
      onFullState(res.state);
      onClose();
      onToast(
        t(
          lang,
          `تم التبديل إلى "${res.tenant.orgNameAr}" بصلاحية (${res.user.role}) 🔄`,
          `Switched to "${res.tenant.orgNameEn}" as (${res.user.role}) 🔄`,
          `Basculé vers "${res.tenant.orgNameFr || res.tenant.orgNameEn}" (${res.user.role}) 🔄`
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Switch failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.registerTenant(regForm);
      setAuthCredentials(res.token, res.tenant.id);
      onFullState(res.state);
      onClose();
      onToast(
        t(
          lang,
          `تم تأسيس مؤسستك "${res.tenant.orgNameAr}" بفترة تجريبية 14 يوماً وفرع رئيسي تلقائي! 🚀`,
          `Organization "${res.tenant.orgNameEn}" created with 14-day free trial & HQ branch! 🚀`,
          `Organisation "${res.tenant.orgNameFr || res.tenant.orgNameEn}" créée (Essai 14 jours) ! 🚀`
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAdditionalOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regForm.orgNameAr.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await api.createAdditionalOrganization({
        orgNameAr: regForm.orgNameAr,
        orgNameFr: regForm.orgNameFr,
        orgNameEn: regForm.orgNameEn,
        industry: regForm.industry,
        shopVertical: regForm.shopVertical,
        shopVerticalCustomName: regForm.shopVerticalCustomName,
        paymentProvider: regForm.paymentProvider,
      });
      setAuthCredentials(res.token, res.tenant.id);
      onFullState(res.state);
      onClose();
      onToast(
        t(
          lang,
          `تم إنشاء شركة إضافية "${res.tenant.orgNameAr}" ضمن حسابك الحالي! 🏢`,
          `Additional organization "${res.tenant.orgNameEn}" created under your login! 🏢`,
          `Organisation supplémentaire "${res.tenant.orgNameFr || res.tenant.orgNameEn}" créée ! 🏢`
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  const userOrgs = state.auth.userOrganizations || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md overflow-y-auto">
      <div
        className="w-full max-w-2xl rounded-2xl border p-6 relative my-auto"
        style={{
          background: 'var(--bg-surface)',
          borderColor: 'var(--accent-border-strong)',
          boxShadow: 'var(--card-shadow)',
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'var(--accent-gradient)', color: 'var(--accent-btn-text)' }}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold">
                {t(lang, 'بوابة الدخول وتعدد الشركات — BizFlow VIP', 'Multi-Org Auth & Onboarding — BizFlow VIP', 'Authentification Multi-Organisations — BizFlow VIP')}
              </h3>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(
                  lang,
                  `المستخدم الحالي: ${state.auth.user.fullName} • الدور: ${state.auth.user.role}`,
                  `Active user: ${state.auth.user.fullName} • Role: ${state.auth.user.role}`,
                  `Utilisateur actif : ${state.auth.user.fullName} • Rôle : ${state.auth.user.role}`
                )}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg opacity-75 hover:opacity-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active User's Multi-Org Switcher (Requirement A5) */}
        {userOrgs.length > 0 && (
          <div className="mb-4 p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="flex items-center gap-1.5">
                <Repeat className="w-3.5 h-3.5" />
                <span>
                  {t(
                    lang,
                    `الشركات المتاحة لحسابك الحالي (${userOrgs.length}) — انقر للتبديل الفوري:`,
                    `Your accessible organizations (${userOrgs.length}) — click to switch workspace:`,
                    `Vos organisations accessibles (${userOrgs.length}) — cliquez pour basculer :`
                  )}
                </span>
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {userOrgs.map((uo) => (
                <button
                  key={uo.id}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSwitchOrg(uo.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-all"
                  style={{
                    background: uo.isCurrent ? 'var(--accent-gradient)' : 'var(--bg-surface)',
                    color: uo.isCurrent ? 'var(--accent-btn-text)' : 'var(--text-primary)',
                    borderColor: uo.isCurrent ? 'transparent' : 'var(--border-subtle)',
                  }}
                >
                  {uo.isCurrent && <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>{getLocalizedOrgName(uo, lang)}</span>
                  <span className="text-[10px] font-mono opacity-80">({uo.role})</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Mode Toggle */}
        <div
          className="grid grid-cols-3 gap-1.5 p-1 rounded-xl border mb-4 text-[11px] font-bold"
          style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className="py-2 rounded-lg flex items-center justify-center gap-1 transition-all"
            style={{
              background: mode === 'login' ? 'var(--accent-gradient)' : 'transparent',
              color: mode === 'login' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
            }}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{t(lang, 'تسجيل الدخول', 'Sign In', 'Connexion')}</span>
          </button>
          <button
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className="py-2 rounded-lg flex items-center justify-center gap-1 transition-all"
            style={{
              background: mode === 'register' ? 'var(--accent-gradient)' : 'transparent',
              color: mode === 'register' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
            }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{t(lang, 'شركة جديدة + حساب', 'New Org + User', 'Nouvelle Org')}</span>
          </button>
          <button
            onClick={() => {
              setMode('add_org');
              setError(null);
            }}
            className="py-2 rounded-lg flex items-center justify-center gap-1 transition-all"
            style={{
              background: mode === 'add_org' ? 'var(--accent-gradient)' : 'transparent',
              color: mode === 'add_org' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t(lang, 'إضافة شركة لحسابي', 'Add Another Org', 'Ajouter Org')}</span>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/35">
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <div className="space-y-5">
            <form onSubmit={handleLogin} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'البريد الإلكتروني', 'Email Address', 'Adresse Email')}</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3" style={{ color: 'var(--text-muted)' }} />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      className="vip-input w-full py-2 ps-9 pe-3 text-sm"
                      dir="ltr"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'كلمة المرور', 'Password', 'Mot de Passe')}</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3" style={{ color: 'var(--text-muted)' }} />
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="vip-input w-full py-2 ps-9 pe-3 text-sm font-mono"
                      dir="ltr"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl text-sm vip-btn-primary flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? t(lang, 'جاري التحقق...', 'Verifying...', 'Vérification...') : t(lang, 'دخول آمن إلى مساحة العمل', 'Secure Sign In', 'Connexion Sécurisée')}</span>
              </button>
            </form>

            {/* 1-Click Demo Logins including Multi-Org Consultant! */}
            <div className="pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="text-xs font-bold mb-2">
                {t(
                  lang,
                  'حسابات تجريبية جاهزة (كلمة المرور للجميع: vip2026) — جرّب العزل وتعدد الشركات:',
                  '1-Click Demo Accounts (password: vip2026) — test isolation & multi-org membership:',
                  'Comptes de démo (mot de passe : vip2026) — testez l’isolation et le multi-organisations :'
                )}
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemoLogin('consultant@bizflow.dz')}
                className="w-full mb-2 p-2.5 rounded-xl border text-start flex items-center justify-between gap-2 transition-all"
                style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border-strong)' }}
              >
                <div className="flex items-center gap-2.5">
                  <Repeat className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                  <div>
                    <div className="text-xs font-extrabold">
                      {t(lang, 'أ. يوسف الحمداني — عضو في شركتين معاً! (محاسب في الميزان + مشاهد في الأصيل)', 'Youcef Hamdani — Multi-Org User! (Accountant @ Al Mizan + Viewer @ Al Aseel)', 'Youcef Hamdani — Multi-Org ! (Comptable @ Al Mizan + Lecteur @ Al Aseel)')}
                    </div>
                    <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }} dir="ltr">
                      consultant@bizflow.dz
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full theme-diamond-badge">
                  {t(lang, 'متعدد الشركات', 'Multi-Org', 'Multi-Org')}
                </span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {state.demoAccounts.slice(0, 5).map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickDemoLogin(acc.email)}
                    className="p-2.5 rounded-xl border text-start flex items-center gap-2.5 transition-all"
                    style={{
                      background: state.auth.tenant.id === acc.tenantId ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                      borderColor: state.auth.tenant.id === acc.tenantId ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                    }}
                  >
                    <span style={{ color: 'var(--accent-bright)' }}>{quickIcon(acc.tenant?.industry)}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{getLocalizedOrgName(acc.tenant, lang)}</div>
                      <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text-muted)' }} dir="ltr">
                        {acc.email} ({acc.role})
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : mode === 'register' ? (
          <form onSubmit={handleRegister} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'اسم الشركة (عربي)', 'Org Name (AR)', 'Nom (AR)')}</label>
                <input
                  required
                  value={regForm.orgNameAr}
                  onChange={(e) => setRegForm({ ...regForm, orgNameAr: e.target.value })}
                  placeholder="مؤسسة البركة الحديثة"
                  className="vip-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Français</label>
                <input
                  value={regForm.orgNameFr}
                  onChange={(e) => setRegForm({ ...regForm, orgNameFr: e.target.value })}
                  placeholder="El Baraka Moderne"
                  className="vip-input w-full px-3 py-2 text-xs"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">English</label>
                <input
                  value={regForm.orgNameEn}
                  onChange={(e) => setRegForm({ ...regForm, orgNameEn: e.target.value })}
                  placeholder="Al Baraka Corp"
                  className="vip-input w-full px-3 py-2 text-xs"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">
                  <User className="w-3.5 h-3.5 inline me-1" />
                  {t(lang, 'اسم المدير / المالك', 'Owner Full Name', 'Nom du Dirigeant')}
                </label>
                <input
                  required
                  value={regForm.fullName}
                  onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                  className="vip-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'القطاع / النشاط', 'Industry', 'Secteur')}</label>
                <select
                  value={regForm.industry}
                  onChange={(e) => setRegForm({ ...regForm, industry: e.target.value as TenantIndustry })}
                  className="vip-input w-full px-3 py-2 text-xs"
                >
                  <option value="business">🏢 {t(lang, 'شركة وخدمات عامة', 'General Business', 'Entreprise & Services')}</option>
                  <option value="schools">🎓 {t(lang, 'مدرسة خاصة VIP', 'Private Schools VIP', 'École Privée VIP')}</option>
                  <option value="retail">🏪 {t(lang, 'محل تجاري و POS VIP', 'Retail Stores & POS VIP', 'Commerce & POS VIP')}</option>
                  <option value="accounting">📊 {t(lang, 'مكتب محاسبة وجباية', 'Accountants & Tax', 'Comptabilité & Fiscalité')}</option>
                  <option value="clinics">🩺 {t(lang, 'عيادة طبية', 'Medical Clinic', 'Clinique Médicale')}</option>
                  <option value="all-in-one">👑 {t(lang, 'المنظومة الشاملة (الكل)', 'All-in-One Full Suite', 'Suite Complète VIP')}</option>
                </select>
              </div>
            </div>

            {(regForm.industry === 'retail' || regForm.industry === 'business' || regForm.industry === 'all-in-one') && (
              <div className="p-3 rounded-xl border space-y-2" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
                <div className="text-xs font-extrabold" style={{ color: 'var(--accent-bright)' }}>
                  {t(
                    lang,
                    '🏪 نوع التجارة أو المحل (المطاعم، الملابس، الحلويات، الخردوات، أو أي محل آخر):',
                    '🏪 Shop / Commerce Type (Restaurants, Clothing, Pastry, Grocery, or Any Shop):',
                    '🏪 Type de Commerce (Restaurants, Habillement, Pâtisserie, Épicerie, Tous Commerces) :'
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {COMMERCE_VERTICALS.map((v) => {
                    const selected = regForm.shopVertical === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setRegForm({ ...regForm, shopVertical: v.id })}
                        className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5"
                        style={{
                          background: selected ? 'var(--accent-gradient)' : 'var(--bg-surface)',
                          color: selected ? 'var(--accent-btn-text)' : 'var(--text-primary)',
                          borderColor: selected ? 'transparent' : 'var(--border-subtle)',
                        }}
                      >
                        <span>{v.emoji}</span>
                        <span className="truncate">{lang === 'ar' ? v.labelAr : lang === 'fr' ? v.labelFr : v.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
                {regForm.shopVertical === 'custom_shop' && (
                  <input
                    value={regForm.shopVerticalCustomName}
                    onChange={(e) => setRegForm({ ...regForm, shopVerticalCustomName: e.target.value })}
                    placeholder={t(lang, 'اكتب اسم نشاطك التجاري (مثال: مكتبة، قطع غيار، محل هدايا...)', 'Enter your custom shop name...', 'Nom de votre commerce...')}
                    className="vip-input w-full px-3 py-1.5 text-xs"
                  />
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'البريد الإلكتروني للدخول', 'Login Email', 'Email de Connexion')}</label>
                <input
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="director@myorg.dz"
                  className="vip-input w-full px-3 py-2 text-xs"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'كلمة المرور (4+ أحرف)', 'Password (4+ chars)', 'Mot de passe (4+)')}</label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  placeholder="••••••••"
                  className="vip-input w-full px-3 py-2 text-xs font-mono"
                  dir="ltr"
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl text-sm vip-btn-primary flex items-center justify-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>{t(lang, 'تأسيس الشركة (تجربة مجانية 14 يوماً + فرع رئيسي)', 'Create Org (14-Day Free Trial + HQ Branch)', 'Créer l’Organisation (Essai 14 Jours)')}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleCreateAdditionalOrg} className="space-y-3">
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'يمكنك إضافة شركة ثانية أو ثالثة وإدارتها بنفس البريد الإلكتروني وكلمة المرور، مع عزل تام لبيانات كل شركة!',
                'Add a second or third company under your SAME login credentials with strict per-company isolation!',
                'Ajoutez une deuxième entreprise sous le même compte utilisateur avec isolation totale !'
              )}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                required
                value={regForm.orgNameAr}
                onChange={(e) => setRegForm({ ...regForm, orgNameAr: e.target.value })}
                placeholder={t(lang, 'اسم الشركة الإضافية (عربي)', 'New Org Name (AR)', 'Nom de la nouvelle org')}
                className="vip-input px-3 py-2 text-xs"
              />
              <input
                value={regForm.orgNameFr}
                onChange={(e) => setRegForm({ ...regForm, orgNameFr: e.target.value })}
                placeholder={t(lang, 'Nom (Français / English)', 'Name (FR / EN)', 'Nom (FR / EN)')}
                className="vip-input px-3 py-2 text-xs"
                dir="ltr"
              />
            </div>
            <select
              value={regForm.industry}
              onChange={(e) => setRegForm({ ...regForm, industry: e.target.value as TenantIndustry })}
              className="vip-input w-full px-3 py-2 text-xs"
            >
              <option value="business">🏢 {t(lang, 'شركة وخدمات عامة', 'General Business', 'Entreprise & Services')}</option>
              <option value="schools">🎓 {t(lang, 'مدرسة خاصة VIP', 'Private Schools VIP', 'École Privée VIP')}</option>
              <option value="retail">🏪 {t(lang, 'محل تجاري و POS VIP', 'Retail Stores & POS VIP', 'Commerce & POS VIP')}</option>
              <option value="accounting">📊 {t(lang, 'مكتب محاسبة وجباية', 'Accountants & Tax', 'Comptabilité & Fiscalité')}</option>
              <option value="clinics">🩺 {t(lang, 'عيادة طبية', 'Medical Clinic', 'Clinique Médicale')}</option>
            </select>
            <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl text-sm vip-btn-primary flex items-center justify-center gap-2">
              <Building2 className="w-4 h-4" />
              <span>{t(lang, 'إنشاء الشركة الإضافية والتبديل إليها فوراً', 'Create Additional Org & Switch Now', 'Créer et Basculer vers l’Organisation')}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
