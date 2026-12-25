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
  Grid2x2,
  LogIn,
  UserPlus,
} from 'lucide-react';
import type { AppState, TenantIndustry } from '../types';
import { t } from '../lib/i18n';
import { api, setAuthCredentials } from '../lib/api';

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
  const lang = state.settings.language;
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('founder@nokhba.vip');
  const [loginPassword, setLoginPassword] = useState('vip2026');

  // Register new tenant fields
  const [regForm, setRegForm] = useState({
    orgNameAr: '',
    orgNameEn: '',
    fullName: '',
    email: '',
    password: '',
    industry: 'schools' as TenantIndustry,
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
          `مرحباً ${res.user.fullName}! تم الدخول إلى مساحة المؤسسة: ${res.tenant.orgNameAr} 🔐`,
          `Welcome ${res.user.fullName}! Signed into isolated workspace: ${res.tenant.orgNameEn} 🔐`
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
          `تم تسجيل الدخول وعزل بيانات "${res.tenant.orgNameAr}" بنجاح 🔐`,
          `Signed into isolated tenant "${res.tenant.orgNameEn}" 🔐`
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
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
          `تم تأسيس مؤسستك "${res.tenant.orgNameAr}" بقاعدة بيانات معزولة بنجاح! 🚀`,
          `New tenant "${res.tenant.orgNameEn}" provisioned with isolated workspace! 🚀`
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md overflow-y-auto">
      <div
        className="w-full max-w-xl rounded-2xl border p-6 relative my-auto"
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
                {t(lang, 'بوابة الدخول وتعدد المستأجرين VIP', 'Multi-Tenant VIP Auth & Onboarding')}
              </h3>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(
                  lang,
                  'دخول آمن بتشفير Scrypt + JWT مع عزل تام لبيانات كل مؤسسة',
                  'Secure Scrypt + JWT Auth with strict per-organization isolation'
                )}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg opacity-75 hover:opacity-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Toggle */}
        <div
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border mb-5 text-xs font-bold"
          style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className="py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all"
            style={{
              background: mode === 'login' ? 'var(--accent-gradient)' : 'transparent',
              color: mode === 'login' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
            }}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{t(lang, 'تسجيل الدخول لمؤسسة', 'Sign In to Tenant')}</span>
          </button>
          <button
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className="py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all"
            style={{
              background: mode === 'register' ? 'var(--accent-gradient)' : 'transparent',
              color: mode === 'register' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
            }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{t(lang, 'تأسيس مؤسسة SaaS جديدة', 'Register New Tenant')}</span>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/35">
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <div className="space-y-5">
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'البريد الإلكتروني', 'Email Address')}</label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3" style={{ color: 'var(--text-muted)' }} />
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="vip-input w-full py-2.5 ps-9 pe-3 text-sm"
                    dir="ltr"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'كلمة المرور', 'Password')}</label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3" style={{ color: 'var(--text-muted)' }} />
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="vip-input w-full py-2.5 ps-9 pe-3 text-sm font-mono"
                    dir="ltr"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl text-sm vip-btn-primary flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? t(lang, 'جاري التحقق...', 'Verifying...') : t(lang, 'دخول آمن إلى مساحة العمل', 'Secure Sign In')}</span>
              </button>
            </form>

            {/* 1-Click Isolated Demo Tenant Switcher */}
            <div className="pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between text-xs font-bold mb-2.5">
                <span>{t(lang, 'جرّب الدخول الفوري لأي مؤسسة تجريبية معزولة (كلمة المرور: vip2026):', '1-Click Isolated Demo Tenants (password: vip2026):')}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {state.demoAccounts.slice(0, 5).map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickDemoLogin(acc.email)}
                    className="p-2.5 rounded-xl border text-start flex items-center gap-2.5 transition-all hover:opacity-95"
                    style={{
                      background:
                        state.auth.tenant.id === acc.tenantId ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                      borderColor:
                        state.auth.tenant.id === acc.tenantId ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                    }}
                  >
                    <span style={{ color: 'var(--accent-bright)' }}>{quickIcon(acc.tenant?.industry)}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">
                        {lang === 'ar' ? acc.tenant?.orgNameAr : acc.tenant?.orgNameEn}
                      </div>
                      <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text-muted)' }} dir="ltr">
                        {acc.email}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  <Building2 className="w-3.5 h-3.5 inline me-1" />
                  {t(lang, 'اسم المؤسسة (عربي)', 'Organization Name (AR)')}
                </label>
                <input
                  required
                  value={regForm.orgNameAr}
                  onChange={(e) => setRegForm({ ...regForm, orgNameAr: e.target.value })}
                  placeholder={t(lang, 'مثال: مدرسة الفجر / متجر البركة', 'e.g. Al Fajr School')}
                  className="vip-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {t(lang, 'الاسم بالإنجليزية (اختياري)', 'Name in English')}
                </label>
                <input
                  value={regForm.orgNameEn}
                  onChange={(e) => setRegForm({ ...regForm, orgNameEn: e.target.value })}
                  placeholder="Al Baraka Store"
                  className="vip-input w-full px-3 py-2 text-sm"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  <User className="w-3.5 h-3.5 inline me-1" />
                  {t(lang, 'اسم المدير / المؤسس', 'Admin Full Name')}
                </label>
                <input
                  required
                  value={regForm.fullName}
                  onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                  placeholder={t(lang, 'أ. محمد بن صالح', 'Mohamed Ben Salah')}
                  className="vip-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'نوع النشاط / البرنامج', 'Industry Suite')}</label>
                <select
                  value={regForm.industry}
                  onChange={(e) => setRegForm({ ...regForm, industry: e.target.value as TenantIndustry })}
                  className="vip-input w-full px-3 py-2 text-sm"
                >
                  <option value="schools">🎓 {t(lang, 'مدرسة خاصة VIP', 'Private Schools VIP')}</option>
                  <option value="retail">🏪 {t(lang, 'محل تجاري و POS VIP', 'Retail Stores & POS VIP')}</option>
                  <option value="accounting">📊 {t(lang, 'مكتب محاسبة وجباية VIP', 'Accountants & Tax VIP')}</option>
                  <option value="clinics">🩺 {t(lang, 'عيادة طبية وحجوزات VIP', 'Clinics & Bookings VIP')}</option>
                  <option value="all-in-one">👑 {t(lang, 'المنظومة الشاملة (الكل)', 'All-in-One Full Suite')}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'البريد الإلكتروني للدخول', 'Login Email')}</label>
                <input
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="director@myorg.dz"
                  className="vip-input w-full px-3 py-2 text-sm"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'كلمة المرور (4+ أحرف)', 'Password (4+ chars)')}</label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  placeholder="••••••••"
                  className="vip-input w-full px-3 py-2 text-sm font-mono"
                  dir="ltr"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">{t(lang, 'بوابة الدفع المفضلة لاشتراك المؤسسة', 'Preferred Payment Gateway')}</label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRegForm({ ...regForm, paymentProvider: 'chargily' })}
                  className="p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5"
                  style={{
                    background: regForm.paymentProvider === 'chargily' ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                    borderColor: regForm.paymentProvider === 'chargily' ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                  }}
                >
                  <span>🇩🇿 Chargily (CIB / الذهبية)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRegForm({ ...regForm, paymentProvider: 'stripe' })}
                  className="p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5"
                  style={{
                    background: regForm.paymentProvider === 'stripe' ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                    borderColor: regForm.paymentProvider === 'stripe' ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                  }}
                >
                  <span>💳 Stripe Global ($ / €)</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl text-sm vip-btn-primary flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {loading
                  ? t(lang, 'جاري إنشاء مساحة العمل المعزولة...', 'Provisioning Tenant...')
                  : t(lang, 'إنشاء المؤسسة وبدء العمل الفوري', 'Create Isolated Tenant Workspace')}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
