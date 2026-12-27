import React, { useState } from 'react';
import {
  Building2,
  GitBranch,
  Users,
  ShieldCheck,
  FileClock,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Save,
  Crown,
  Search,
  RefreshCw,
  UserPlus,
  KeyRound,
} from 'lucide-react';
import type { AppState, IsolationTier, Language, OrgRole } from '../../types';
import { t, getLocalizedOrgName } from '../../lib/i18n';
import { api } from '../../lib/api';

interface OrgAdminProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

export const OrganizationAdminView: React.FC<OrgAdminProps> = ({ state, onFullState, onToast }) => {
  const { auth, branches, members, auditLogs } = state;
  const lang: Language = state.settings.language;
  const org = auth.tenant;
  const user = auth.user;
  const roleMeta = auth.roleMeta || {};
  const rolePermissions = auth.rolePermissions || {};
  const lifecycle = auth.subscriptionLifecycle;

  const canManageOrg = auth.permissions.includes('org.manage');
  // Wave 10: entitlement is server-derived (payment proof / trial grant /
  // owner grant). Only the platform founder may drive lifecycle directly;
  // tenant accounts renew by paying — their lifecycle writes are refused
  // server-side and audit-logged.
  const isFounder = user.role === 'founder';
  const canManageBranches = auth.permissions.includes('branches.manage');
  const canManageMembers = auth.permissions.includes('members.manage');
  const canReadAudit = auth.permissions.includes('audit.read');

  const [subTab, setSubTab] = useState<'profile' | 'branches' | 'team' | 'audit'>('profile');
  const [auditSearch, setAuditSearch] = useState('');
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // Org profile form (Algeria First, Global Ready)
  const [profileForm, setProfileForm] = useState({
    orgNameAr: org.orgNameAr || '',
    orgNameFr: org.orgNameFr || '',
    orgNameEn: org.orgNameEn || '',
    countryCode: org.countryCode || 'DZ',
    timezone: org.timezone || 'Africa/Algiers',
    taxLabel: org.taxLabel || 'TVA',
    isolationTier: org.isolationTier || 'shared_rls',
    nif: org.nif || '',
    rc: org.rc || '',
    nis: org.nis || '',
    ai: org.ai || '',
    tvaRate: org.tvaRate ?? 19,
    defaultCurrency: org.defaultCurrency || state.settings.currency || 'DZD',
    defaultLocale: org.defaultLocale || lang || 'ar',
    phone: org.phone || '',
    address: org.address || '',
  });

  // Branch form
  const [branchForm, setBranchForm] = useState({
    code: '',
    nameAr: '',
    nameFr: '',
    city: 'الجزائر',
    address: '',
    phone: '',
  });

  // Member invite form
  const [memberForm, setMemberForm] = useState({
    fullName: '',
    email: '',
    role: 'sales' as OrgRole,
    branchId: branches[0]?.id || '',
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.updateOrgProfile(profileForm);
      onFullState(res.state);
      onToast(
        t(
          lang,
          'تم حفظ بيانات المؤسسة والهوية القانونية بنجاح ✓',
          'Organization profile & legal identity updated ✓',
          'Profil de l’organisation et identité légale mis à jour ✓'
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess(false);

    if (!passwordForm.currentPassword) {
      setPasswordError(t(lang, 'أدخل كلمة السر الحالية.', 'Enter your current password.', 'Saisissez votre mot de passe actuel.'));
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      setPasswordError(
        t(
          lang,
          'كلمة السر الجديدة يجب أن تكون 8 أحرف على الأقل.',
          'The new password must be at least 8 characters.',
          'Le nouveau mot de passe doit contenir au moins 8 caractères.'
        )
      );
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError(
        t(lang, 'تأكيد كلمة السر لا يطابق كلمة السر الجديدة.', 'Password confirmation does not match.', 'La confirmation ne correspond pas.')
      );
      return;
    }
    if (passwordForm.newPassword === passwordForm.currentPassword) {
      setPasswordError(
        t(
          lang,
          'اختر كلمة سر جديدة مختلفة عن الحالية.',
          'Choose a new password different from the current one.',
          'Choisissez un mot de passe différent de l’actuel.'
        )
      );
      return;
    }

    setPasswordBusy(true);
    try {
      await api.changePassword(passwordForm.currentPassword, passwordForm.newPassword);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordSuccess(true);
      onToast(
        t(
          lang,
          'تم تغيير كلمة السر بنجاح — سجّل الدخول مجددًا ✓',
          'Password changed successfully — please sign in again ✓',
          'Mot de passe modifié — veuillez vous reconnecter ✓'
        )
      );
      window.setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Error');
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchForm.nameAr.trim()) return;
    try {
      const res = await api.addBranch(branchForm);
      onFullState(res.state);
      setBranchForm({ code: '', nameAr: '', nameFr: '', city: 'الجزائر', address: '', phone: '' });
      onToast(t(lang, 'تمت إضافة الفرع الجديد بنجاح ✓', 'New branch created ✓', 'Nouvelle agence créée ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleToggleBranch = async (id: string, current: 'active' | 'inactive') => {
    try {
      const res = await api.updateBranch(id, { status: current === 'active' ? 'inactive' : 'active' });
      onFullState(res.state);
      onToast(t(lang, 'تم تحديث حالة الفرع ✓', 'Branch status updated ✓', 'Statut de l’agence mis à jour ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDeleteBranch = async (id: string) => {
    try {
      const res = await api.deleteBranch(id);
      onFullState(res.state);
      onToast(t(lang, 'تم حذف الفرع', 'Branch deleted', 'Agence supprimée'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberForm.fullName.trim() || !memberForm.email.trim()) return;
    try {
      const res = await api.inviteMember(memberForm);
      onFullState(res.state);
      setMemberForm({ fullName: '', email: '', role: 'sales', branchId: branches[0]?.id || '' });
      onToast(
        t(
          lang,
          'تمت دعوة/إضافة العضو وتعيين صلاحيته بنجاح ✓',
          'Team member invited with RBAC role ✓',
          'Membre invité avec rôle RBAC ✓'
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleChangeRole = async (id: string, role: OrgRole) => {
    try {
      const res = await api.updateMember(id, { role });
      onFullState(res.state);
      onToast(t(lang, 'تم تحديث صلاحية العضو RBAC ✓', 'Member RBAC role updated ✓', 'Rôle RBAC mis à jour ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleRemoveMember = async (id: string) => {
    try {
      const res = await api.removeMember(id);
      onFullState(res.state);
      onToast(t(lang, 'تمت إزالة العضو من المؤسسة', 'Member removed from organization', 'Membre retiré'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleRefreshAudit = async () => {
    try {
      const res = await api.getAuditLogs();
      onFullState({ ...state, auditLogs: res.logs });
      onToast(t(lang, 'تم تحديث سجل التدقيق ✓', 'Audit log refreshed ✓', 'Journal d’audit actualisé ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const filteredLogs = (auditLogs || []).filter((log) => {
    if (!auditSearch.trim()) return true;
    const q = auditSearch.toLowerCase();
    return (
      log.summaryAr.toLowerCase().includes(q) ||
      (log.summaryFr || '').toLowerCase().includes(q) ||
      log.summaryEn.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.userName.toLowerCase().includes(q)
    );
  });

  const currentRoleInfo = roleMeta[user.role];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="vip-hero-banner p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border"
            style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border-strong)', color: 'var(--accent-bright)' }}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {t(
                lang,
                'EL GOLEA CLOUD — المرحلة 1: إدارة المؤسسة، الفروع، صلاحيات RBAC، وسجل التدقيق',
                'EL GOLEA CLOUD — Phase 1: Organization, Branches, RBAC Security & Audit Log',
                'EL GOLEA CLOUD — Phase 1 : Organisation, Agences, Sécurité RBAC & Journal d’Audit'
              )}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            {getLocalizedOrgName(org, lang)}
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang,
              `أنت تعمل حالياً بصلاحية (${currentRoleInfo?.labelAr || user.role}) داخل مساحة عمل معزولة تماماً (${org.id}). كل عملية يتم التحقق منها أمنياً في الخادم وتوثيقها في سجل التدقيق.`,
              `You are operating as (${currentRoleInfo?.labelEn || user.role}) inside isolated tenant workspace (${org.id}). Every mutation is RBAC-verified server-side and logged to Audit Trail.`,
              `Vous opérez en tant que (${currentRoleInfo?.labelFr || user.role}) dans l’espace isolé (${org.id}). Chaque action est vérifiée côté serveur et tracée dans le journal d’audit.`
            )}
          </p>
        </div>

        {/* Subscription & Quota Card */}
        {lifecycle && (
          <div
            className="p-4 rounded-2xl border min-w-[260px] space-y-2 text-xs"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold flex items-center gap-1.5">
                <Crown className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                <span>{org.planCode}</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  lifecycle.status === 'active'
                    ? 'theme-pro-badge'
                    : lifecycle.status === 'trial'
                      ? 'theme-gold-badge'
                      : 'bg-rose-500/20 text-rose-400'
                }`}
              >
                {lifecycle.status === 'trial'
                  ? t(lang, `تجريبي (${lifecycle.trialDaysLeft} يوم)`, `Trial (${lifecycle.trialDaysLeft}d)`, `Essai (${lifecycle.trialDaysLeft}j)`)
                  : lifecycle.status}
              </span>
            </div>
            <div className="space-y-1.5 pt-1" style={{ color: 'var(--text-secondary)' }}>
              <div className="flex justify-between">
                <span>{t(lang, 'المستخدمون:', 'Users:', 'Utilisateurs :')}</span>
                <strong className="font-mono">
                  {lifecycle.usage.users} / {lifecycle.limits.maxUsers}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>{t(lang, 'الفروع:', 'Branches:', 'Agences :')}</span>
                <strong className="font-mono">
                  {lifecycle.usage.branches} / {lifecycle.limits.maxBranches}
                </strong>
              </div>
              <div className="text-[10px] pt-1 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                {t(
                  lang,
                  `سياسة التعليق: قراءة فقط بعد ${lifecycle.gracePolicyDays} أيام سماح (حفظ 90 يوماً)`,
                  `Suspend policy: Read-only after ${lifecycle.gracePolicyDays}d grace (90d retention)`,
                  `Suspension : lecture seule après ${lifecycle.gracePolicyDays}j de grâce`
                )}
              </div>
              {lifecycle.classification && (
                <div className="flex justify-between text-[10px]">
                  <span>{t(lang, 'أساس الاستحقاق:', 'Entitlement basis:', 'Base du droit :')}</span>
                  <strong>
                    {(() => {
                      const c = lifecycle.classification;
                      if (c === 'paid') return t(lang, 'دفع موثّق', 'Verified payment', 'Paiement vérifié');
                      if (c === 'trial') return t(lang, 'تجربة مجانية', 'Free trial', 'Essai gratuit');
                      if (c === 'owner_grant') return t(lang, 'منحة مالك المنصة', 'Platform-owner grant', 'Accord du propriétaire');
                      if (c === 'owner') return t(lang, 'مالك المنصة', 'Platform owner', 'Propriétaire');
                      if (c === 'legacy_pending') return t(lang, 'ترخيص قديم موثّق', 'Legacy license', 'Licence héritée');
                      if (c === 'suspended' || c === 'cancelled') return t(lang, 'موقوف من المنصة', 'Suspended by platform', 'Suspendu par la plateforme');
                      return t(lang, 'منتهٍ — يحتاج تجديدًا', 'Expired — renewal needed', 'Expiré — renouvellement requis');
                    })()}
                  </strong>
                </div>
              )}
              {typeof lifecycle.graceDaysRemaining === 'number' && lifecycle.graceDaysRemaining > 0 && lifecycle.status !== 'active' && (
                <div className="flex justify-between text-[10px]">
                  <span>{t(lang, 'أيام السماح المتبقية:', 'Grace days left:', 'Jours de grâce restants :')}</span>
                  <strong className="font-mono">{lifecycle.graceDaysRemaining}</strong>
                </div>
              )}
              {canManageOrg && !isFounder && (
                <div className="text-[10px] pt-1.5" style={{ color: 'var(--text-muted)' }}>
                  {t(
                    lang,
                    'التفعيل والتجديد يتمّان بالدفع الموثّق من قسم الباقات — لا يمكن تعديل حالة الاشتراك من حساب المؤسسة.',
                    'Activation and renewal happen through verified payment in the Billing section — subscription status cannot be edited from the tenant account.',
                    'L’activation et le renouvellement se font par paiement vérifié dans la facturation — le statut ne se modifie pas depuis le compte.'
                  )}
                </div>
              )}
              {canManageOrg && isFounder && (
                <div className="flex items-center gap-1.5 pt-1.5">
                  {lifecycle.status !== 'active' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await api.updateOrgLifecycle({ status: 'active' });
                          onFullState(res.state);
                          onToast(t(lang, 'تم تفعيل الاشتراك النشط ✓', 'Subscription activated ✓', 'Abonnement activé ✓'));
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : 'Error');
                        }
                      }}
                      className="flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold vip-btn-primary flex items-center justify-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{t(lang, 'تفعيل active', 'Activate', 'Activer')}</span>
                    </button>
                  )}
                  {lifecycle.status !== 'suspended' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await api.updateOrgLifecycle({ status: 'suspended' });
                          onFullState(res.state);
                          onToast(
                            t(
                              lang,
                              'تم تفعيل وضع التعليق (402 قراءة فقط — دون حذف البيانات)',
                              'Suspended (402 Read-Only — data preserved)',
                              'Mode suspendu (402 lecture seule — données préservées)'
                            )
                          );
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : 'Error');
                        }
                      }}
                      className="flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold border border-rose-500/40 text-rose-400 hover:bg-rose-500/10"
                    >
                      {t(lang, 'تجربة تعليق 402', 'Test 402 Suspend', 'Tester 402')}
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Suspended Read-Only Alert if applicable */}
      {lifecycle?.isReadOnlySuspended && (
        <div className="p-4 rounded-2xl border bg-rose-500/15 border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>
            {t(
              lang,
              'اشتراك هذه المؤسسة في وضع القراءة فقط (Suspended) — يرجى تجديد الباقة من قسم الباقات والدفع لاستعادة التعديل.',
              'This organization is currently Read-Only Suspended — renew subscription to resume editing.',
              'Cette organisation est en lecture seule — veuillez renouveler l’abonnement.'
            )}
          </span>
        </div>
      )}

      {/* Sub-Navigation */}
      <div
        className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl border"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}
      >
        {[
          { id: 'profile' as const, icon: <Building2 className="w-4 h-4" />, label: t(lang, 'هوية المؤسسة وإعدادات الحساب', 'Company Profile & Account Settings', 'Profil & Paramètres du Compte') },
          { id: 'branches' as const, icon: <GitBranch className="w-4 h-4" />, label: t(lang, `الفروع (${branches.length})`, `Branches (${branches.length})`, `Agences (${branches.length})`) },
          { id: 'team' as const, icon: <Users className="w-4 h-4" />, label: t(lang, `الفريق وصلاحيات RBAC (${members.length})`, `Team & RBAC (${members.length})`, `Équipe & RBAC (${members.length})`) },
          { id: 'audit' as const, icon: <FileClock className="w-4 h-4" />, label: t(lang, `سجل التدقيق (${auditLogs.length})`, `Audit Log (${auditLogs.length})`, `Journal d’Audit (${auditLogs.length})`) },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className="px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all"
            style={{
              background: subTab === tab.id ? 'var(--accent-gradient)' : 'transparent',
              color: subTab === tab.id ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
            }}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: COMPANY PROFILE & LEGAL IDENTITY */}
      {subTab === 'profile' && (
        <div className="space-y-6">
          <form onSubmit={handleChangePassword} className="vip-surface-gold p-5 sm:p-6 space-y-4" aria-labelledby="account-password-title">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
              <div>
                <h3 id="account-password-title" className="text-base font-extrabold flex items-center gap-2">
                  <KeyRound className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  <span>{t(lang, 'إعدادات الحساب — تغيير كلمة السر', 'Account Settings — Change Password', 'Paramètres du Compte — Mot de Passe')}</span>
                </h3>
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                  {t(
                    lang,
                    'بعد التغيير تُلغى كل الجلسات السابقة وتسجّل الدخول مجددًا بكلمة السر الجديدة.',
                    'After changing it, all previous sessions are revoked and you sign in again with the new password.',
                    'Après modification, toutes les sessions précédentes sont révoquées et vous vous reconnectez.'
                  )}
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }} dir="ltr">
                {user.email}
              </span>
            </div>

            {passwordError && (
              <div className="p-3 rounded-xl text-xs font-bold flex items-center gap-2" style={{ background: 'rgba(244,63,94,0.12)', color: '#fb7185' }} role="alert">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}
            {passwordSuccess && (
              <div className="p-3 rounded-xl text-xs font-bold flex items-center gap-2" style={{ background: 'rgba(16,185,129,0.12)', color: '#34d399' }} role="status">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {t(
                    lang,
                    'تم تغيير كلمة السر بنجاح — جارٍ الرجوع لصفحة الدخول…',
                    'Password changed successfully — returning to sign in…',
                    'Mot de passe modifié — retour à la connexion…'
                  )}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="current-password" className="block text-xs font-bold mb-1">
                  {t(lang, 'كلمة السر الحالية', 'Current Password', 'Mot de Passe Actuel')}
                </label>
                <input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                  className="vip-input w-full px-3 py-2 text-sm"
                  dir="ltr"
                />
              </div>
              <div>
                <label htmlFor="new-password" className="block text-xs font-bold mb-1">
                  {t(lang, 'كلمة السر الجديدة (8 أحرف على الأقل)', 'New Password (at least 8 characters)', 'Nouveau Mot de Passe (8 caractères minimum)')}
                </label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                  className="vip-input w-full px-3 py-2 text-sm"
                  dir="ltr"
                />
              </div>
              <div>
                <label htmlFor="confirm-password" className="block text-xs font-bold mb-1">
                  {t(lang, 'تأكيد كلمة السر الجديدة', 'Confirm New Password', 'Confirmer le Nouveau Mot de Passe')}
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                  className="vip-input w-full px-3 py-2 text-sm"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={passwordBusy || passwordSuccess} className="px-5 py-2.5 rounded-xl text-xs vip-btn-primary flex items-center gap-1.5 disabled:opacity-60">
                <KeyRound className="w-4 h-4" />
                <span>
                  {passwordBusy
                    ? t(lang, 'جارٍ تغيير كلمة السر…', 'Changing password…', 'Modification en cours…')
                    : t(lang, 'تغيير كلمة السر', 'Change Password', 'Modifier le Mot de Passe')}
                </span>
              </button>
            </div>
          </form>

          <form onSubmit={handleSaveProfile} className="vip-surface-gold p-5 sm:p-6 space-y-5">
          {!canManageOrg && (
            <div className="p-3 rounded-xl text-xs font-bold flex items-center gap-2" style={{ background: 'var(--bg-surface-elevated)', color: 'var(--warning)' }}>
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                {t(
                  lang,
                  `دورك الحالي (${currentRoleInfo?.labelAr || user.role}) يملك صلاحية قراءة فقط لبيانات المؤسسة — التعديل يتطلب دور المالك Owner أو المؤسس.`,
                  `Your current role (${user.role}) has read-only access to organization legal settings — editing requires Owner role.`,
                  `Votre rôle actuel (${user.role}) est en lecture seule — modification réservée au Propriétaire.`
                )}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">{t(lang, 'الاسم القانوني (عربي)', 'Legal Name (AR)', 'Raison Sociale (AR)')}</label>
              <input
                disabled={!canManageOrg}
                value={profileForm.orgNameAr}
                onChange={(e) => setProfileForm({ ...profileForm, orgNameAr: e.target.value })}
                className="vip-input w-full px-3 py-2 text-sm disabled:opacity-65"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t(lang, 'الاسم بالفرنسية (Français)', 'Legal Name (FR)', 'Raison Sociale (FR)')}</label>
              <input
                disabled={!canManageOrg}
                value={profileForm.orgNameFr}
                onChange={(e) => setProfileForm({ ...profileForm, orgNameFr: e.target.value })}
                className="vip-input w-full px-3 py-2 text-sm disabled:opacity-65"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t(lang, 'الاسم بالإنجليزية (English)', 'Legal Name (EN)', 'Raison Sociale (EN)')}</label>
              <input
                disabled={!canManageOrg}
                value={profileForm.orgNameEn}
                onChange={(e) => setProfileForm({ ...profileForm, orgNameEn: e.target.value })}
                className="vip-input w-full px-3 py-2 text-sm disabled:opacity-65"
                dir="ltr"
              />
            </div>
          </div>

          {/* Global-Ready Country, Timezone, Tax Label & Isolation Tier */}
          <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
            <div className="text-xs font-extrabold" style={{ color: 'var(--accent-bright)' }}>
              🌍 {t(lang, 'التهيئة الإقليمية والعالمية (الجزائر أولاً، جاهز للعالم) وطبقة العزل', 'Regional & Global Readiness (Algeria First, Global Ready) & Isolation Tier', 'Paramètres Pays, Fiscalité & Niveau d’Isolation')}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold mb-1">{t(lang, 'الدولة', 'Country', 'Pays')}</label>
                <select
                  disabled={!canManageOrg}
                  value={profileForm.countryCode}
                  onChange={(e) => setProfileForm({ ...profileForm, countryCode: e.target.value as 'DZ' | 'MA' | 'TN' | 'FR' | 'AE' | 'US' })}
                  className="vip-input w-full px-2.5 py-2 text-xs disabled:opacity-65"
                >
                  <option value="DZ">🇩🇿 الجزائر (DZ)</option>
                  <option value="MA">🇲🇦 المغرب (MA)</option>
                  <option value="TN">🇹🇳 تونس (TN)</option>
                  <option value="FR">🇫🇷 فرنسا (FR)</option>
                  <option value="AE">🇦🇪 الإمارات (AE)</option>
                  <option value="US">🇺🇸 دولي (US)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">{t(lang, 'المنطقة الزمنية', 'Timezone', 'Fuseau Horaire')}</label>
                <select
                  disabled={!canManageOrg}
                  value={profileForm.timezone}
                  onChange={(e) => setProfileForm({ ...profileForm, timezone: e.target.value })}
                  className="vip-input w-full px-2.5 py-2 text-xs font-mono disabled:opacity-65"
                  dir="ltr"
                >
                  <option value="Africa/Algiers">Africa/Algiers (UTC+1)</option>
                  <option value="Africa/Casablanca">Africa/Casablanca (UTC+1)</option>
                  <option value="Africa/Tunis">Africa/Tunis (UTC+1)</option>
                  <option value="Europe/Paris">Europe/Paris (CET)</option>
                  <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">{t(lang, 'تسمية الضريبة', 'Tax Label', 'Libellé Taxe')}</label>
                <input
                  disabled={!canManageOrg}
                  value={profileForm.taxLabel}
                  onChange={(e) => setProfileForm({ ...profileForm, taxLabel: e.target.value })}
                  placeholder="TVA / VAT"
                  className="vip-input w-full px-2.5 py-2 text-xs font-mono disabled:opacity-65"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">{t(lang, 'عزل البيانات', 'Isolation Tier', 'Niveau Isolation')}</label>
                <select
                  disabled={!canManageOrg}
                  value={profileForm.isolationTier}
                  onChange={(e) => setProfileForm({ ...profileForm, isolationTier: e.target.value as IsolationTier })}
                  className="vip-input w-full px-2.5 py-2 text-xs font-mono disabled:opacity-65"
                  dir="ltr"
                >
                  <option value="shared_rls">Shared RLS (PostgreSQL)</option>
                  <option value="dedicated_db">Dedicated DB (Enterprise)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Algerian Legal Identifiers: NIF, RC, NIS, AI, TVA */}
          <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}>
            <div className="text-xs font-extrabold" style={{ color: 'var(--accent-bright)' }}>
              🇩🇿 {t(lang, 'البيانات الجبائية والقانونية الرسمية (الجزائر / شمال إفريقيا)', 'Official Tax & Legal Identifiers (NIF / RC / NIS / AI / TVA)', 'Identifiants Fiscaux & Légaux (Algérie / Maghreb)')}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-bold mb-1">NIF</label>
                <input
                  disabled={!canManageOrg}
                  value={profileForm.nif}
                  onChange={(e) => setProfileForm({ ...profileForm, nif: e.target.value })}
                  placeholder="0019..."
                  className="vip-input w-full px-2.5 py-2 text-xs font-mono disabled:opacity-65"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">RC</label>
                <input
                  disabled={!canManageOrg}
                  value={profileForm.rc}
                  onChange={(e) => setProfileForm({ ...profileForm, rc: e.target.value })}
                  placeholder="16/00-..."
                  className="vip-input w-full px-2.5 py-2 text-xs font-mono disabled:opacity-65"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">NIS</label>
                <input
                  disabled={!canManageOrg}
                  value={profileForm.nis}
                  onChange={(e) => setProfileForm({ ...profileForm, nis: e.target.value })}
                  placeholder="1916..."
                  className="vip-input w-full px-2.5 py-2 text-xs font-mono disabled:opacity-65"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">Article d'Imp. (AI)</label>
                <input
                  disabled={!canManageOrg}
                  value={profileForm.ai}
                  onChange={(e) => setProfileForm({ ...profileForm, ai: e.target.value })}
                  placeholder="1601..."
                  className="vip-input w-full px-2.5 py-2 text-xs font-mono disabled:opacity-65"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">TVA %</label>
                <select
                  disabled={!canManageOrg}
                  value={profileForm.tvaRate}
                  onChange={(e) => setProfileForm({ ...profileForm, tvaRate: Number(e.target.value) })}
                  className="vip-input w-full px-2.5 py-2 text-xs font-mono font-bold disabled:opacity-65"
                >
                  <option value={19}>19% (Normal DZ)</option>
                  <option value={9}>9% (Réduit DZ)</option>
                  <option value={0}>0% (Exonéré)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">{t(lang, 'العملة الافتراضية للمؤسسة', 'Default Currency', 'Devise par Défaut')}</label>
              <select
                disabled={!canManageOrg}
                value={profileForm.defaultCurrency}
                onChange={(e) => setProfileForm({ ...profileForm, defaultCurrency: e.target.value as 'DZD' | 'EUR' | 'USD' })}
                className="vip-input w-full px-3 py-2 text-xs font-bold disabled:opacity-65"
              >
                <option value="DZD">🇩🇿 DZD — دينار جزائري (DA)</option>
                <option value="EUR">🇪🇺 EUR — يورو (€)</option>
                <option value="USD">🇺🇸 USD — دولار أمريكي ($)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t(lang, 'لغة المؤسسة الافتراضية', 'Default Language', 'Langue par Défaut')}</label>
              <select
                disabled={!canManageOrg}
                value={profileForm.defaultLocale}
                onChange={(e) => setProfileForm({ ...profileForm, defaultLocale: e.target.value as Language })}
                className="vip-input w-full px-3 py-2 text-xs font-bold disabled:opacity-65"
              >
                <option value="ar">العربية (RTL)</option>
                <option value="fr">Français (LTR)</option>
                <option value="en">English (LTR)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{t(lang, 'رقم الهاتف والعنوان', 'Phone & Address', 'Téléphone & Adresse')}</label>
              <input
                disabled={!canManageOrg}
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                className="vip-input w-full px-3 py-2 text-xs font-mono disabled:opacity-65"
                dir="ltr"
              />
            </div>
          </div>

          {canManageOrg && (
            <div className="flex justify-end">
              <button type="submit" className="px-5 py-2.5 rounded-xl text-xs vip-btn-primary flex items-center gap-1.5">
                <Save className="w-4 h-4" />
                <span>{t(lang, 'حفظ إعدادات المؤسسة', 'Save Organization Profile', 'Enregistrer le Profil')}</span>
              </button>
            </div>
          )}
          </form>
        </div>
      )}

      {/* SUB-TAB 2: BRANCHES MANAGEMENT */}
      {subTab === 'branches' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <GitBranch className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'إضافة فرع جديد للمؤسسة', 'Add New Branch', 'Ajouter une Agence')}</span>
            </h3>
            {!canManageBranches ? (
              <div className="p-3 rounded-xl text-xs" style={{ background: 'var(--bg-surface-elevated)', color: 'var(--text-muted)' }}>
                {t(lang, 'إدارة الفروع تتطلب صلاحية المدير أو المالك (branches.manage).', 'Branch management requires Admin/Owner role.', 'Gestion des agences réservée au Propriétaire/Admin.')}
              </div>
            ) : (
              <form onSubmit={handleAddBranch} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={branchForm.nameAr}
                    onChange={(e) => setBranchForm({ ...branchForm, nameAr: e.target.value })}
                    placeholder={t(lang, 'اسم الفرع (عربي)', 'Branch Name (AR)', 'Nom Agence (AR)')}
                    required
                    className="vip-input px-3 py-2 text-xs"
                  />
                  <input
                    value={branchForm.code}
                    onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })}
                    placeholder="CODE (ORN-02)"
                    className="vip-input px-3 py-2 text-xs font-mono"
                    dir="ltr"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={branchForm.nameFr}
                    onChange={(e) => setBranchForm({ ...branchForm, nameFr: e.target.value })}
                    placeholder={t(lang, 'الاسم بالفرنسية / الإنجليزية', 'Name (FR / EN)', 'Nom (FR / EN)')}
                    className="vip-input px-3 py-2 text-xs"
                    dir="ltr"
                  />
                  <input
                    value={branchForm.city}
                    onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })}
                    placeholder={t(lang, 'المدينة (غرداية، وهران...)', 'City', 'Ville')}
                    className="vip-input px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={branchForm.address}
                    onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })}
                    placeholder={t(lang, 'العنوان التفصيلي', 'Address', 'Adresse')}
                    className="vip-input px-3 py-2 text-xs"
                  />
                  <input
                    value={branchForm.phone}
                    onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })}
                    placeholder="+213 ..."
                    className="vip-input px-3 py-2 text-xs font-mono"
                    dir="ltr"
                  />
                </div>
                <button type="submit" className="w-full py-2.5 rounded-xl text-xs vip-btn-primary flex items-center justify-center gap-1.5">
                  <Plus className="w-4 h-4" />
                  <span>{t(lang, 'إنشاء الفرع الآن', 'Create Branch', 'Créer l’Agence')}</span>
                </button>
              </form>
            )}
          </div>

          <div className="xl:col-span-7 vip-surface-gold p-5 space-y-3">
            <h3 className="text-base font-extrabold">
              {t(lang, 'فروع المؤسسة المستقلة (معزولة عن بقية الشركات)', 'Organization Branches (Tenant-Isolated)', 'Agences de l’Organisation (Isolées)')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {branches.map((br) => (
                <div
                  key={br.id}
                  className="p-4 rounded-2xl border flex flex-col justify-between gap-2"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: br.isMain ? 'var(--accent-border-strong)' : 'var(--border-subtle)' }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                        {br.code}
                      </span>
                      {br.isMain ? (
                        <span className="text-[10px] font-bold theme-diamond-badge px-2 py-0.5 rounded-full">
                          {t(lang, 'الفرع الرئيسي ★', 'Main HQ ★', 'Siège Principal ★')}
                        </span>
                      ) : (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${br.status === 'active' ? 'theme-pro-badge' : 'theme-platinum-badge'}`}>
                          {br.status === 'active' ? t(lang, 'نشط', 'Active', 'Actif') : t(lang, 'موقوف', 'Inactive', 'Inactif')}
                        </span>
                      )}
                    </div>
                    <div className="font-extrabold text-sm mt-2">
                      {lang === 'ar' ? br.nameAr : lang === 'fr' ? br.nameFr || br.nameEn : br.nameEn}
                    </div>
                    <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                      📍 {br.city} {br.address ? `— ${br.address}` : ''}
                    </div>
                    {br.phone && (
                      <div className="text-xs font-mono mt-0.5" style={{ color: 'var(--text-muted)' }} dir="ltr">
                        📞 {br.phone}
                      </div>
                    )}
                  </div>

                  {canManageBranches && !br.isMain && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                      <button
                        onClick={() => handleToggleBranch(br.id, br.status)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold vip-btn-secondary"
                      >
                        {br.status === 'active' ? t(lang, 'تعطيل', 'Deactivate', 'Désactiver') : t(lang, 'تفعيل', 'Activate', 'Activer')}
                      </button>
                      <button onClick={() => handleDeleteBranch(br.id)} className="p-1 text-rose-400 opacity-75 hover:opacity-100">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: TEAM MEMBERS & RBAC MATRIX */}
      {subTab === 'team' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Invite Member Form */}
            <div className="xl:col-span-5 vip-surface-gold p-5 space-y-4">
              <h3 className="text-base font-extrabold flex items-center gap-2">
                <UserPlus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'دعوة موظف وتعيين الدور (RBAC)', 'Invite Staff & Assign RBAC Role', 'Inviter un Collaborateur (RBAC)')}</span>
              </h3>
              {canManageMembers ? (
                <form onSubmit={handleInviteMember} className="space-y-3">
                  <input
                    required
                    value={memberForm.fullName}
                    onChange={(e) => setMemberForm({ ...memberForm, fullName: e.target.value })}
                    placeholder={t(lang, 'اسم الموظف الكامل', 'Employee Full Name', 'Nom Complet')}
                    className="vip-input w-full px-3 py-2 text-xs"
                  />
                  <input
                    type="email"
                    required
                    value={memberForm.email}
                    onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
                    placeholder="employee@company.dz"
                    className="vip-input w-full px-3 py-2 text-xs"
                    dir="ltr"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={memberForm.role}
                      onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value as OrgRole })}
                      className="vip-input px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="admin">Admin — مدير</option>
                      <option value="accountant">Accountant — محاسب</option>
                      <option value="sales">Sales / POS — مبيعات</option>
                      <option value="stock_mgr">Stock Manager — مخزون</option>
                      <option value="viewer">Viewer — مشاهد فقط</option>
                    </select>
                    <select
                      value={memberForm.branchId}
                      onChange={(e) => setMemberForm({ ...memberForm, branchId: e.target.value })}
                      className="vip-input px-2.5 py-2 text-xs"
                    >
                      <option value="">{t(lang, 'كل الفروع', 'All Branches', 'Toutes agences')}</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.code} — {lang === 'ar' ? b.nameAr : b.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="w-full py-2.5 rounded-xl text-xs vip-btn-primary flex items-center justify-center gap-1.5">
                    <Plus className="w-4 h-4" />
                    <span>{t(lang, 'إرسال الدعوة وتفعيل الصلاحية', 'Send Invite & Assign Role', 'Envoyer l’Invitation')}</span>
                  </button>
                </form>
              ) : (
                <div className="p-3 rounded-xl text-xs" style={{ background: 'var(--bg-surface-elevated)', color: 'var(--text-muted)' }}>
                  {t(lang, 'إدارة الفريق تتطلب صلاحية المدير أو المالك (members.manage).', 'Managing team requires Admin/Owner role.', 'Gestion d’équipe réservée au Propriétaire/Admin.')}
                </div>
              )}
            </div>

            {/* Active Members Directory */}
            <div className="xl:col-span-7 vip-surface-gold p-5">
              <h3 className="text-base font-extrabold mb-3">
                {t(lang, 'فريق العمل والعضويات داخل المؤسسة', 'Organization Team Members', 'Membres de l’Organisation')}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                      <th className="py-2 text-start">{t(lang, 'العضو', 'Member', 'Membre')}</th>
                      <th className="py-2 text-start">{t(lang, 'الدور RBAC', 'RBAC Role', 'Rôle RBAC')}</th>
                      <th className="py-2 text-center">{t(lang, 'الحالة', 'Status', 'Statut')}</th>
                      <th className="py-2 text-end">{t(lang, 'إجراء', 'Action', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((m) => {
                      const rm = roleMeta[m.role];
                      return (
                        <tr key={m.id} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                          <td className="py-2.5">
                            <div className="font-bold">{m.fullName}</div>
                            <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }} dir="ltr">{m.email}</div>
                          </td>
                          <td className="py-2.5">
                            {canManageMembers && m.role !== 'owner' && m.role !== 'founder' ? (
                              <select
                                value={m.role}
                                onChange={(e) => handleChangeRole(m.id, e.target.value as OrgRole)}
                                className="vip-input px-2 py-1 text-xs font-bold"
                              >
                                <option value="admin">Admin</option>
                                <option value="accountant">Accountant</option>
                                <option value="sales">Sales / POS</option>
                                <option value="stock_mgr">Stock Manager</option>
                                <option value="viewer">Viewer</option>
                              </select>
                            ) : (
                              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${rm?.badgeClass || 'theme-pro-badge'}`}>
                                {lang === 'ar' ? rm?.labelAr || m.role : lang === 'fr' ? rm?.labelFr || m.role : rm?.labelEn || m.role}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 text-center">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${m.status === 'active' ? 'theme-pro-badge' : 'theme-gold-badge'}`}>
                              {m.status === 'active' ? t(lang, 'نشط ✓', 'Active ✓', 'Actif ✓') : t(lang, 'مدعو', 'Invited', 'Invité')}
                            </span>
                          </td>
                          <td className="py-2.5 text-end">
                            {canManageMembers && m.role !== 'owner' && m.role !== 'founder' && (
                              <button onClick={() => handleRemoveMember(m.id)} className="p-1 text-rose-400 opacity-75 hover:opacity-100">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* RBAC Roles & Permissions Matrix */}
          <div className="vip-surface-gold p-5">
            <h3 className="text-base font-extrabold mb-3 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'مصفوفة الأدوار والصلاحيات المفعّلة في الخادم (Server-Side RBAC Matrix)', 'Server-Enforced RBAC Roles & Permissions Matrix', 'Matrice des Rôles & Permissions RBAC')}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(['owner', 'admin', 'accountant', 'sales', 'stock_mgr', 'viewer'] as OrgRole[]).map((rKey) => {
                const rm = roleMeta[rKey];
                const perms = rolePermissions[rKey] || [];
                const isYours = user.role === rKey;
                return (
                  <div
                    key={rKey}
                    className="p-3.5 rounded-2xl border space-y-2"
                    style={{
                      background: isYours ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                      borderColor: isYours ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-xs">
                        {lang === 'ar' ? rm?.labelAr || rKey : lang === 'fr' ? rm?.labelFr || rKey : rm?.labelEn || rKey}
                      </span>
                      {isYours && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full theme-diamond-badge">
                          {t(lang, 'دورك الحالي ★', 'Your Role ★', 'Votre Rôle ★')}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? rm?.descAr : lang === 'fr' ? rm?.descFr : rm?.descEn}
                    </p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {perms.map((p) => (
                        <span key={p} className="text-[10px] font-mono px-1.5 py-0.5 rounded-md" style={{ background: 'var(--bg-surface)', color: 'var(--accent-bright)' }}>
                          ✓ {p}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: IMMUTABLE PER-ORGANIZATION AUDIT LOG */}
      {subTab === 'audit' && (
        <div className="vip-surface-gold p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold flex items-center gap-2">
                <FileClock className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'سجل التدقيق الأمني المعزول للمؤسسة (Immutable Audit Log)', 'Isolated Organization Audit Log', 'Journal d’Audit Isolé de l’Organisation')}</span>
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {t(
                  lang,
                  'مفلتر تلقائياً حسب organization_id — لا يمكن لأي مؤسسة الاطلاع على سجلات تدقيق مؤسسة أخرى.',
                  'Automatically scoped by organization_id — zero cross-tenant visibility.',
                  'Filtré automatiquement par organization_id — isolation totale.'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 start-2.5" style={{ color: 'var(--text-muted)' }} />
                <input
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder={t(lang, 'بحث في السجل...', 'Filter logs...', 'Filtrer...')}
                  className="vip-input py-1.5 ps-8 pe-3 text-xs"
                />
              </div>
              <button onClick={handleRefreshAudit} className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t(lang, 'تحديث', 'Refresh', 'Actualiser')}</span>
              </button>
            </div>
          </div>

          {!canReadAudit ? (
            <div className="p-4 rounded-xl text-xs font-bold text-amber-400">
              {t(lang, 'عرض سجل التدقيق يتطلب صلاحية Owner أو Admin أو Accountant (audit.read).', 'Audit log requires Owner, Admin, or Accountant role (audit.read).', 'Journal d’audit réservé aux rôles Owner, Admin ou Accountant.')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="py-2.5 text-start">{t(lang, 'الوقت', 'Timestamp', 'Date')}</th>
                    <th className="py-2.5 text-start">{t(lang, 'المستخدم والدور', 'Actor & Role', 'Utilisateur')}</th>
                    <th className="py-2.5 text-start">{t(lang, 'العملية', 'Event Summary', 'Action')}</th>
                    <th className="py-2.5 text-center">{t(lang, 'الحالة', 'Status', 'Statut')}</th>
                    <th className="py-2.5 text-end">IP</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-2.5 font-mono text-[11px] whitespace-nowrap" style={{ color: 'var(--text-muted)' }} dir="ltr">
                        {log.timestamp.replace('T', ' ').slice(0, 19)}
                      </td>
                      <td className="py-2.5">
                        <div className="font-bold text-xs">{log.userName}</div>
                        <div className="text-[10px] font-mono" style={{ color: 'var(--accent-bright)' }}>{log.userRole}</div>
                      </td>
                      <td className="py-2.5">
                        <div className="font-semibold text-xs">
                          {lang === 'ar' ? log.summaryAr : lang === 'fr' ? log.summaryFr || log.summaryEn : log.summaryEn}
                        </div>
                        <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>{log.action}</div>
                      </td>
                      <td className="py-2.5 text-center">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                            log.status === 'success' ? 'theme-pro-badge' : 'bg-rose-500/20 text-rose-400'
                          }`}
                        >
                          {log.status === 'success' && <CheckCircle2 className="w-3 h-3" />}
                          {log.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-end font-mono text-[11px]" style={{ color: 'var(--text-muted)' }} dir="ltr">
                        {log.ip}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
