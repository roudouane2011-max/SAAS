import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  FlaskConical,
  Banknote,
  BadgeCheck,
  AlarmClock,
  Lock,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  KeyRound,
  CreditCard,
  X,
  Trash2,
  MessageCircle,
  Upload,
} from 'lucide-react';
import type { AppState, EntitlementInventory, OwnerLicensingOverview, OwnerLicenseRow, StoreProgram, StoreTestimonial } from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface Props {
  state: AppState;
  onToast: (msg: string) => void;
  onRequireAuth?: () => void;
}

function fmtDzd(n: number, lang?: string): string {
  const suffix = lang === 'fr' ? 'DA' : lang === 'en' ? 'DZD' : 'دج';
  return `${Math.round(n).toLocaleString('en-US')} ${suffix}`;
}

function fmtDate(ts: string | null | undefined, lang: string): string {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-DZ' : 'en-GB', { dateStyle: 'medium' });
}

const statusCls = (s: string) =>
  s === 'active'
    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
    : s === 'trial'
      ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
      : 'bg-rose-500/15 text-rose-300 border-rose-400/30';

const statusLabel = (lang: string, s: string) =>
  s === 'active'
    ? t(lang as never, 'فعّال', 'Active', 'Actif')
    : s === 'trial'
      ? t(lang as never, 'تجربة', 'Trial', 'Essai')
      : t(lang as never, 'منتهي', 'Expired', 'Expiré');

const entClassLabel = (lang: string, c: string) => {
  if (c === 'paid') return t(lang as never, 'مدفوع موثّق', 'Paid (verified)', 'Payé (vérifié)');
  if (c === 'trial') return t(lang as never, 'تجربة', 'Trial', 'Essai');
  if (c === 'owner_grant') return t(lang as never, 'منحة مالك', 'Owner grant', 'Accord propriétaire');
  if (c === 'owner_grant_lapsed') return t(lang as never, 'منحة مالك منتهية', 'Owner grant lapsed', 'Accord expiré');
  if (c === 'owner') return t(lang as never, 'مالك المنصة', 'Platform owner', 'Propriétaire');
  if (c === 'legacy_pending') return t(lang as never, 'قديم — بانتظار تصنيف', 'Legacy — unclassified', 'Hérité — à classifier');
  if (c === 'suspended') return t(lang as never, 'موقوف', 'Suspended', 'Suspendu');
  if (c === 'cancelled') return t(lang as never, 'ملغي', 'Cancelled', 'Annulé');
  return c;
};

/**
 * Wave 9C — owner licensing console (HQ only). KPIs computed server-side from
 * the same programLicenses the storefront (9A) and customer account (9B) use;
 * program price/version edits reflect on the public storefront immediately;
 * manual issuance covers cash-on-install sales until 9E Chargily (signed
 * webhook) activations exist. Born glassy (9A.1).
 */
export function OwnerLicensingView({ state, onToast, onRequireAuth }: Props) {
  const lang = state.settings.language;
  const [overview, setOverview] = useState<OwnerLicensingOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [filter, setFilter] = useState<'all' | 'trial' | 'active' | 'expired'>('all');
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { price?: string; version?: string; sha?: string; url?: string; sizeMb?: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [issueFor, setIssueFor] = useState<OwnerLicenseRow | null>(null);
  const [issueMonths, setIssueMonths] = useState(12);
  const [issueTier, setIssueTier] = useState<'base' | 'premium'>('base');
  const [issueDevice, setIssueDevice] = useState('');
  const [issuing, setIssuing] = useState(false);
  const [salesPhoneDraft, setSalesPhoneDraft] = useState('');
  const [whatsappDraft, setWhatsappDraft] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<{ ar: string; en: string; fr: string }>({ ar: '', en: '', fr: '' });
  const [salesSaving, setSalesSaving] = useState(false);
  const [whatsappIntl, setWhatsappIntl] = useState<string | null>(null);
  const [testimonials, setTestimonials] = useState<StoreTestimonial[]>([]);
  const [tDraft, setTDraft] = useState({ name: '', shop: '', wilaya: '', textAr: '', textEn: '', textFr: '' });
  const [tBusy, setTBusy] = useState(false);
  // Wave 10 — entitlement administration (inventory / owner grants / enforce / trial exceptions)
  const [inventory, setInventory] = useState<EntitlementInventory | null>(null);
  const [grantTenantId, setGrantTenantId] = useState('');
  const [grantDays, setGrantDays] = useState(30);
  const [grantReason, setGrantReason] = useState('');
  const [entBusy, setEntBusy] = useState(false);
  const [rgProgramId, setRgProgramId] = useState('');
  const [rgEmail, setRgEmail] = useState('');
  const [rgPhone, setRgPhone] = useState('');
  const [rgDevice, setRgDevice] = useState('');
  const [rgReason, setRgReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getOwnerLicensingOverview();
      setOverview(res.overview);
      setDenied(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (/401|403/.test(msg)) setDenied(true);
      else onToast(msg || t(lang as never, 'تعذّر تحميل لوحة المالك', 'Failed to load owner console', 'Échec du chargement'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const loadInventory = useCallback(async () => {
    try {
      const res = await api.getEntitlementInventory();
      setInventory(res.inventory);
    } catch {
      /* panel stays hidden on non-HQ sessions */
    }
  }, []);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  async function submitGrant() {
    if (!grantTenantId || grantReason.trim().length < 8) {
      onToast(t(lang as never, 'اختر مؤسسة واكتب سببًا واضحًا (8 أحرف على الأقل) — يُسجّل في التدقيق', 'Pick a tenant and write a clear reason (8+ chars) — audited', 'Choisissez un locataire et une raison claire (8+ car.) — audité'));
      return;
    }
    setEntBusy(true);
    try {
      await api.grantEntitlement({ tenantId: grantTenantId, days: grantDays, reason: grantReason.trim() });
      onToast(t(lang as never, 'سُجّلت منحة المالك ✓', 'Owner grant recorded ✓', 'Dérogation enregistrée ✓'));
      setGrantReason('');
      await loadInventory();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Error');
    } finally {
      setEntBusy(false);
    }
  }

  async function submitEnforce() {
    setEntBusy(true);
    try {
      await api.enforceEntitlement(7);
      onToast(t(lang as never, 'فُعّل تطبيق الاستحقاق: 7 أيام سماح ثم قراءة فقط ✓', 'Entitlement enforcement on: 7d grace then read-only ✓', 'Application activée : 7 j de grâce puis lecture seule ✓'));
      await loadInventory();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Error');
    } finally {
      setEntBusy(false);
    }
  }

  async function submitRegrant() {
    if (!rgProgramId || rgReason.trim().length < 8) {
      onToast(t(lang as never, 'اختر برنامجًا واكتب سبب الاستثناء (8 أحرف على الأقل)', 'Pick a program and write the exception reason (8+ chars)', 'Choisissez un programme et la raison (8+ car.)'));
      return;
    }
    setEntBusy(true);
    try {
      await api.regrantTrial({
        programId: rgProgramId,
        userEmail: rgEmail.trim() || undefined,
        phone: rgPhone.trim() || undefined,
        deviceFingerprint: rgDevice.trim() || undefined,
        reason: rgReason.trim(),
      });
      onToast(t(lang as never, 'سُجّل استثناء التجربة — يمكن للعميل البدء مرة واحدة ✓', 'Trial exception recorded — customer may start once ✓', 'Exception enregistrée — un essai autorisé ✓'));
      setRgReason('');
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Error');
    } finally {
      setEntBusy(false);
    }
  }

  const filtered = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    return overview.customers.filter((r) => {
      if (filter !== 'all' && r.effectiveStatus !== filter) return false;
      if (!q) return true;
      return (
        r.orgName.toLowerCase().includes(q) ||
        r.programName.toLowerCase().includes(q) ||
        r.userEmail.toLowerCase().includes(q)
      );
    });
  }, [overview, filter, search]);

  async function saveProgram(p: StoreProgram) {
    const draft = drafts[p.id] || {};
    const patch: { priceDzd?: number; version?: string; installerSha256?: string; installerUrl?: string; installerSizeMb?: string } = {};
    if (draft.price !== undefined && draft.price !== '') {
      const n = Number(draft.price);
      if (!Number.isFinite(n) || n <= 0) {
        onToast(t(lang as never, 'السعر يجب أن يكون رقمًا موجبًا', 'Price must be a positive number', 'Prix invalide'));
        return;
      }
      patch.priceDzd = n;
    }
    if (draft.version !== undefined && draft.version.trim() !== '') patch.version = draft.version.trim();
    if (draft.sha !== undefined) patch.installerSha256 = draft.sha.trim();
    if (draft.url !== undefined) patch.installerUrl = draft.url.trim();
    if (draft.sizeMb !== undefined && draft.sizeMb.trim() !== '') patch.installerSizeMb = draft.sizeMb.trim();
    if (Object.keys(patch).length === 0) return;
    setSavingId(p.id);
    try {
      await api.updateOwnerProgram(p.id, patch);
      onToast(t(lang as never, 'حُفظ — يظهر في المتجر فورًا', 'Saved — visible on the storefront now', 'Enregistré — visible en boutique'));
      await load();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'error');
    } finally {
      setSavingId(null);
    }
  }

  // Wave 14B: upload the installer to the server (512 MB ceiling,
  // .exe/.msi/.zip/.7z); SHA-256 is computed server-side and customers
  // download only through the license-gated permanent link.
  async function uploadRelease(p: StoreProgram, file: File | undefined) {
    if (!file) return;
    if (file.size > 512 * 1024 * 1024) {
      onToast(t(lang as never, 'الملف يتجاوز حد 512 MB', 'File exceeds the 512 MB limit', 'Fichier trop volumineux (512 Mo max)'));
      return;
    }
    setUploadingId(p.id);
    try {
      const version = drafts[p.id]?.version?.trim() || undefined;
      await api.uploadOwnerRelease(p.id, file, version);
      onToast(t(lang as never, `نُشر إصدار ${p.name} على السيرفر — التنزيل مشروط بالترخيص`, `${p.name} release published on the server — downloads are license-gated`, `Version ${p.name} publiée — téléchargement sous licence`));
      await load();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'error');
    } finally {
      setUploadingId(null);
    }
  }

  async function deleteRelease(p: StoreProgram) {
    setUploadingId(p.id);
    try {
      await api.deleteOwnerRelease(p.id);
      onToast(t(lang as never, `أُلغي نشر مثبّت ${p.name} من السيرفر`, `${p.name} server installer unpublished`, `Installateur ${p.name} retiré`));
      await load();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'error');
    } finally {
      setUploadingId(null);
    }
  }

  const loadSales = useCallback(async () => {
    try {
      const r = await api.getStorefrontSettings();
      setTestimonials(r.settings.testimonials || []);
      setWhatsappIntl(r.settings.whatsappIntl || null);
      setSalesPhoneDraft(r.settings.salesPhone || '');
      setNoteDrafts({ ar: r.settings.notes?.ar || '', en: r.settings.notes?.en || '', fr: r.settings.notes?.fr || '' });
    } catch { /* owner panels stay empty until settings load succeeds */ }
  }, []);

  useEffect(() => { void loadSales(); }, [loadSales]);

  async function saveSales() {
    setSalesSaving(true);
    try {
      const patch: { whatsappNumber?: string; salesPhone: string; noteAr: string; noteEn: string; noteFr: string } = {
        salesPhone: salesPhoneDraft,
        noteAr: noteDrafts.ar,
        noteEn: noteDrafts.en,
        noteFr: noteDrafts.fr,
      };
      if (whatsappDraft !== null) patch.whatsappNumber = whatsappDraft;
      const r = await api.updateOwnerStoreSettings(patch);
      setWhatsappIntl(r.settings.whatsappIntl || null);
      setWhatsappDraft(null);
      onToast(t(lang as never, 'حُفظت قناة البيع — تظهر في المتجر فورًا', 'Sales channel saved — live on the storefront now', 'Canal de vente enregistré — visible en boutique'));
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'error');
    } finally {
      setSalesSaving(false);
    }
  }

  async function addTestimonial() {
    if (!tDraft.name.trim() || !tDraft.textAr.trim()) {
      onToast(t(lang as never, 'الاسم والنص العربي مطلوبان', 'Name and Arabic text are required', 'Nom et texte arabe requis'));
      return;
    }
    setTBusy(true);
    try {
      await api.addOwnerTestimonial({ name: tDraft.name.trim(), shop: tDraft.shop.trim() || undefined, wilaya: tDraft.wilaya.trim() || undefined, textAr: tDraft.textAr.trim(), textEn: tDraft.textEn.trim() || undefined, textFr: tDraft.textFr.trim() || undefined });
      setTDraft({ name: '', shop: '', wilaya: '', textAr: '', textEn: '', textFr: '' });
      onToast(t(lang as never, 'أُضيفت الشهادة للمتجر', 'Testimonial published', 'Témoignage publié'));
      await loadSales();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'error');
    } finally {
      setTBusy(false);
    }
  }

  async function removeTestimonial(id: string) {
    try {
      await api.removeOwnerTestimonial(id);
      await loadSales();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'error');
    }
  }

  async function confirmIssue() {
    if (!issueFor) return;
    setIssuing(true);
    try {
      const res = await api.issueOwnerLicense({
        programId: issueFor.programId,
        tenantId: issueFor.tenantId,
        months: issueMonths,
        deviceLabel: issueDevice.trim() || undefined,
        tier: issueTier,
      });
      const modeAr = res.mode === 'created' ? 'أُصدر ترخيص جديد' : res.mode === 'converted' ? 'حُوّلت التجربة إلى ترخيص فعّال' : 'مُدّد الترخيص الفعّال';
      onToast(modeAr);
      setIssueFor(null);
      setIssueDevice('');
      setIssueMonths(12);
      await load();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'error');
    } finally {
      setIssuing(false);
    }
  }

  if (!state.auth.isAuthenticated) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center">
        <Lock className="w-10 h-10 mx-auto mb-3 opacity-70" />
        <p className="text-lg font-bold">{t(lang as never, 'لوحة المالك للمشرف العام فقط', 'Owner console is HQ-only', 'Console réservée au propriétaire')}</p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-4 px-5 py-2.5 rounded-full font-bold text-sm"
          style={{ background: 'var(--accent-gold)', color: 'var(--text-inverse)' }}
        >
          {t(lang as never, 'تسجيل الدخول', 'Sign in', 'Se connecter')}
        </button>
      </div>
    );
  }

  if (denied) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center">
        <ShieldAlert className="w-10 h-10 mx-auto mb-3 opacity-70" />
        <p className="text-lg font-bold">{t(lang as never, 'هذه اللوحة للمشرف العام (HQ)', 'This console is HQ-only', 'Console réservée au HQ')}</p>
        <p className="text-sm opacity-70 mt-1">
          {t(lang as never, 'حسابك الحالي لا يملك صلاحية لوحة المالك. التراخيص تُدار من المؤسس فقط.', 'Your account cannot access the owner console. Licenses are managed by the founder only.', 'Accès réservé au fondateur.')}
        </p>
      </div>
    );
  }

  const k = overview?.kpis;
  const Kpi = ({
    icon, label, value, sub, active,
  }: {
    icon: React.ReactNode; label: string; value: string; sub?: string; active?: boolean;
  }) => (
    <div
      className="glass-card rounded-2xl p-4"
      style={active ? { outline: '2px solid var(--accent-gold)', outlineOffset: '-2px' } : undefined}
    >
      <div className="flex items-center gap-2 text-sm opacity-80">
        {icon}
        <span>{label}</span>
      </div>
      <div className="text-2xl font-black mt-1">{value}</div>
      {sub ? <div className="text-xs opacity-60 mt-0.5">{sub}</div> : null}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-black flex items-center gap-2">
          <LayoutDashboard className="w-5 h-5" />
          {t(lang as never, 'مؤشرات التراخيص', 'Licensing KPIs', 'Indicateurs licences')}
        </h2>
        <button
          type="button"
          onClick={() => void load()}
          className="glass-chip flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {t(lang as never, 'تحديث', 'Refresh', 'Actualiser')}
        </button>
        <span className="text-xs opacity-50">
          {t(lang as never, 'بيانات حقيقية من سجلات التراخيص والدفعات — بلا أرقام وهمية', 'Real data from license & payment records — no fake numbers', 'Données réelles — aucun chiffre inventé')}
        </span>
      </div>

      {loading && !overview ? (
        <p className="opacity-60 text-sm">{t(lang as never, 'جارٍ التحميل…', 'Loading…', 'Chargement…')}</p>
      ) : k ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi
              icon={<Users className="w-4 h-4" />}
              label={t(lang as never, 'العملاء (تراخيص)', 'Customers (licenses)', 'Clients (licences)')}
              value={String(k.customers)}
            />
            <Kpi
              icon={<FlaskConical className="w-4 h-4" />}
              label={t(lang as never, 'تجارب نشطة', 'Active trials', 'Essais actifs')}
              value={String(k.activeTrials)}
              sub={overview && overview.expiringTrials.length > 0 ? t(lang as never, `منها ${overview.expiringTrials.length} تنتهي خلال 3 أيام`, `${overview.expiringTrials.length} expire within 3 days`, `${overview.expiringTrials.length} expirent sous 3 jours`) : undefined}
              active={overview !== null && overview.expiringTrials.length > 0}
            />
            <Kpi
              icon={<Banknote className="w-4 h-4" />}
              label={t(lang as never, 'مبيعات هذا الشهر', 'This-month sales', 'Ventes ce mois')}
              value={fmtDzd(k.monthSalesDzd, lang)}
              sub={`${k.monthSalesCount} × ${t(lang as never, 'دفعة مؤكدة (DZD)', 'paid DZD payments', 'paiements DZD confirmés')}`}
            />
            <Kpi
              icon={<BadgeCheck className="w-4 h-4" />}
              label={t(lang as never, 'تراخيص فعّالة', 'Active licenses', 'Licences actives')}
              value={String(k.activeLicenses)}
              sub={`${k.expiredLicenses} ${t(lang as never, 'منتهية', 'expired', 'expirées')}`}
            />
          </div>

          {overview.expiringTrials.length > 0 && (
            <div className="glass-panel rounded-2xl p-4" style={{ outline: '1px solid rgba(245,158,11,.45)' }}>
              <h3 className="font-black flex items-center gap-2 text-amber-300">
                <AlarmClock className="w-5 h-5" />
                {t(lang as never, 'تنبيه: تجارب تنتهي خلال 3 أيام', 'Alert: trials expiring within 3 days', 'Alerte : essais expirant sous 3 jours')}
              </h3>
              <div className="mt-3 space-y-2">
                {overview.expiringTrials.map((r) => (
                  <div key={r.licenseId} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-bold">{r.orgName}</span>
                    <span className="opacity-70">{r.programName}</span>
                    <span className="glass-chip px-2 py-0.5 rounded-full text-xs font-bold text-amber-300">
                      {r.daysRemaining <= 0
                        ? t(lang as never, 'تنتهي اليوم', 'Ends today', 'Se termine aujourd’hui')
                        : `${r.daysRemaining} ${t(lang as never, 'يوم متبقي', 'days left', 'jours restants')}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIssueFor(r)}
                      className="ms-auto px-3 py-1 rounded-full text-xs font-bold"
                      style={{ background: 'var(--accent-gold)', color: 'var(--text-inverse)' }}
                    >
                      <KeyRound className="w-3.5 h-3.5 inline -mt-0.5" /> {t(lang as never, 'إصدار ترخيص', 'Issue license', 'Émettre')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="glass-panel rounded-3xl p-5">
            <h3 className="font-black mb-3">{t(lang as never, 'برامجي — السعر والإصدار (ينعكس على المتجر فورًا)', 'My programs — price & version (reflects on the store instantly)', 'Programmes — prix & version (effet immédiat)')}</h3>
            <div className="space-y-2">
              {overview.programs.map((p) => {
                const draft = drafts[p.id] || {};
                return (
                  <div key={p.id} className="glass-card rounded-2xl p-3 flex flex-wrap items-center gap-3">
                    <span className="font-bold min-w-[170px]">{p.name}</span>
                    {p.sample ? (
                      <span className="glass-chip px-2 py-0.5 rounded-full text-[11px] font-bold opacity-80">
                        {t(lang as never, 'سعر تجريبي — عدّله ليصبح نهائيًا', 'Sample price — edit to finalize', 'Prix d’essai')}
                      </span>
                    ) : null}
                    <label className="flex items-center gap-1.5 text-xs">
                      {t(lang as never, 'السعر (دج)', 'Price (DZD)', 'Prix (DA)')}
                      <input
                        type="number"
                        min={1}
                        defaultValue={p.priceDzd}
                        onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: { ...d[p.id], price: e.target.value } }))}
                        className="vip-input w-24 rounded-lg px-2 py-1.5 text-sm"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-xs">
                      {t(lang as never, 'الإصدار', 'Version', 'Version')}
                      <input
                        type="text"
                        defaultValue={p.version || ''}
                        onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: { ...d[p.id], version: e.target.value } }))}
                        className="vip-input w-20 rounded-lg px-2 py-1.5 text-sm"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-xs">
                      {t(lang as never, 'رابط المثبّت (https)', 'Installer URL (https)', 'URL installateur (https)')}
                      <input
                        type="text"
                        dir="ltr"
                        placeholder="https://…"
                        defaultValue={p.installerUrl || ''}
                        onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: { ...d[p.id], url: e.target.value } }))}
                        className="vip-input w-52 rounded-lg px-2 py-1.5 text-sm"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-xs">
                      {t(lang as never, 'بصمة SHA-256', 'SHA-256 fingerprint', 'Empreinte SHA-256')}
                      <input
                        type="text"
                        dir="ltr"
                        placeholder="64 hex…"
                        defaultValue={p.installerSha256 || ''}
                        onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: { ...d[p.id], sha: e.target.value } }))}
                        className="vip-input w-52 rounded-lg px-2 py-1.5 text-sm font-mono"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-xs">
                      {t(lang as never, 'الحجم (MB)', 'Size (MB)', 'Taille (Mo)')}
                      <input
                        type="number"
                        min={0}
                        step="0.1"
                        defaultValue={p.installerSizeMb ?? ''}
                        onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: { ...d[p.id], sizeMb: e.target.value } }))}
                        className="vip-input w-20 rounded-lg px-2 py-1.5 text-sm"
                      />
                    </label>
                    {p.installerAvailable ? (
                      <span className="glass-chip px-2 py-0.5 rounded-full text-[11px] font-bold text-emerald-300">
                        {p.releaseFile
                          ? t(lang as never, `مثبّت على السيرفر: ${p.releaseFile.fileName}`, `Server installer: ${p.releaseFile.fileName}`, `Installateur serveur : ${p.releaseFile.fileName}`)
                          : t(lang as never, 'مثبّت منشور (رابط خارجي يُبث عبر البوابة)', 'Installer published (external, streamed via gate)', 'Installateur publié (externe, via la passerelle)')}
                      </span>
                    ) : null}
                    <label className="glass-chip px-2.5 py-1.5 rounded-full text-[11px] font-bold cursor-pointer inline-flex items-center gap-1.5" title={t(lang as never, 'رفع ملف إصدار إلى السيرفر (حد 512 MB: exe/msi/zip/7z)', 'Upload a release file to the server (512 MB max: exe/msi/zip/7z)', 'Téléverser une version (512 Mo max)')}>
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingId === p.id
                        ? t(lang as never, 'جارٍ الرفع…', 'Uploading…', 'Téléversement…')
                        : t(lang as never, 'رفع إصدار للسيرفر', 'Upload release', 'Téléverser')}
                      <input
                        type="file"
                        accept=".exe,.msi,.zip,.7z"
                        className="hidden"
                        disabled={uploadingId === p.id}
                        onChange={(e) => { void uploadRelease(p, e.target.files?.[0]); e.target.value = ''; }}
                      />
                    </label>
                    {p.releaseFile ? (
                      <button type="button" disabled={uploadingId === p.id} onClick={() => void deleteRelease(p)} className="glass-chip px-2.5 py-1.5 rounded-full text-[11px] font-bold text-rose-300 disabled:opacity-50">
                        {t(lang as never, 'إلغاء نشر المثبّت', 'Unpublish installer', 'Retirer l’installateur')}
                      </button>
                    ) : null}
                    {p.downloadPath ? (
                      <span className="text-[11px] opacity-60" dir="ltr">{p.downloadPath}</span>
                    ) : null}
                    <button
                      type="button"
                      disabled={savingId === p.id}
                      onClick={() => void saveProgram(p)}
                      className="px-4 py-1.5 rounded-full text-xs font-bold disabled:opacity-50"
                      style={{ background: 'var(--accent-gold)', color: 'var(--text-inverse)' }}
                    >
                      {savingId === p.id ? t(lang as never, 'جارٍ الحفظ…', 'Saving…', 'Enregistrement…') : t(lang as never, 'حفظ', 'Save', 'Enregistrer')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-5">
            <h3 className="font-black mb-1 flex items-center gap-2">
              <MessageCircle className="w-5 h-5" />
              {t(lang as never, 'قناة البيع البشرية (واتساب / هاتف)', 'Human sales channel (WhatsApp / phone)', 'Canal de vente humain (WhatsApp / téléphone)')}
            </h3>
            <p className="text-xs opacity-60 mb-3">
              {t(lang as never, 'تظهر أزرار التواصل في المتجر وحساب الزبون فور الحفظ. اترك الرقم فارغًا لإخفاء القناة — لا تُنشر أرقام وهمية أبدًا.', 'Contact buttons appear on the storefront and customer account as soon as you save. Leave the number empty to hide the channel — fake numbers are never published.', 'Les boutons de contact apparaissent dès l’enregistrement. Laissez vide pour masquer — aucun faux numéro publié.')}
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs">
                {t(lang as never, 'رقم واتساب', 'WhatsApp number', 'Numéro WhatsApp')}
                {whatsappIntl ? <span className="block opacity-60" dir="ltr">wa.me/{whatsappIntl}</span> : null}
                <input
                  type="text"
                  dir="ltr"
                  value={whatsappDraft ?? ''}
                  placeholder="0550 12 34 56"
                  onChange={(e) => setWhatsappDraft(e.target.value)}
                  className="vip-input w-44 rounded-lg px-2 py-1.5 text-sm mt-1 block"
                />
              </label>
              <label className="text-xs">
                {t(lang as never, 'هاتف العرض', 'Display phone', 'Téléphone affiché')}
                <input
                  type="text"
                  dir="ltr"
                  value={salesPhoneDraft}
                  onChange={(e) => setSalesPhoneDraft(e.target.value)}
                  className="vip-input w-40 rounded-lg px-2 py-1.5 text-sm mt-1 block"
                />
              </label>
              <label className="text-xs">
                {t(lang as never, 'ملاحظة (عربية)', 'Note (Arabic)', 'Note (arabe)')}
                <input
                  type="text"
                  value={noteDrafts.ar}
                  onChange={(e) => setNoteDrafts((d) => ({ ...d, ar: e.target.value }))}
                  className="vip-input w-56 rounded-lg px-2 py-1.5 text-sm mt-1 block"
                />
              </label>
              <label className="text-xs">
                {t(lang as never, 'ملاحظة (Français)', 'Note (French)', 'Note (français)')}
                <input
                  type="text"
                  value={noteDrafts.fr}
                  onChange={(e) => setNoteDrafts((d) => ({ ...d, fr: e.target.value }))}
                  className="vip-input w-56 rounded-lg px-2 py-1.5 text-sm mt-1 block"
                />
              </label>
              <button
                type="button"
                disabled={salesSaving}
                onClick={() => void saveSales()}
                className="px-4 py-1.5 rounded-full text-xs font-bold disabled:opacity-50"
                style={{ background: 'var(--accent-gold)', color: 'var(--text-inverse)' }}
              >
                {salesSaving ? t(lang as never, 'جارٍ الحفظ…', 'Saving…', 'Enregistrement…') : t(lang as never, 'حفظ قناة البيع', 'Save sales channel', 'Enregistrer')}
              </button>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-5">
            <h3 className="font-black mb-1">{t(lang as never, 'شهادات الزبائن', 'Customer testimonials', 'Témoignages clients')}</h3>
            <p className="text-xs opacity-60 mb-3">
              {t(lang as never, 'تظهر في المتجر كما كُتبت هنا — كلمات زبائن حقيقية فقط، تُدار منك وحدك.', 'Shown on the storefront exactly as written here — real customer words only, managed by you alone.', 'Affichés tels quels — paroles de vrais clients uniquement, gérées par vous.')}
            </p>
            {testimonials.length === 0 ? (
              <p className="text-sm opacity-60 mb-3">{t(lang as never, 'لا شهادات منشورة بعد — قسم الشهادات مخفي من المتجر حتى تضيف أول شهادة حقيقية.', 'No testimonials published yet — the section stays hidden until you add the first real one.', 'Aucun témoignage publié — la section reste masquée.')}</p>
            ) : (
              <div className="space-y-2 mb-4">
                {testimonials.map((tm) => (
                  <div key={tm.id} className="glass-card rounded-2xl px-3.5 py-2.5 flex items-center gap-3 text-sm">
                    <span className="font-bold">{tm.name}</span>
                    <span className="opacity-60 truncate">“{tm.textAr}”</span>
                    <button type="button" onClick={() => void removeTestimonial(tm.id)} aria-label="delete testimonial" className="ms-auto opacity-70 hover:opacity-100 shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2 items-end">
              <label className="text-xs">{t(lang as never, 'الاسم', 'Name', 'Nom')}
                <input type="text" value={tDraft.name} onChange={(e) => setTDraft((d) => ({ ...d, name: e.target.value }))} className="vip-input w-36 rounded-lg px-2 py-1.5 text-sm mt-1 block" />
              </label>
              <label className="text-xs">{t(lang as never, 'المحل', 'Shop', 'Boutique')}
                <input type="text" value={tDraft.shop} onChange={(e) => setTDraft((d) => ({ ...d, shop: e.target.value }))} className="vip-input w-36 rounded-lg px-2 py-1.5 text-sm mt-1 block" />
              </label>
              <label className="text-xs">{t(lang as never, 'الولاية', 'Wilaya', 'Wilaya')}
                <input type="text" value={tDraft.wilaya} onChange={(e) => setTDraft((d) => ({ ...d, wilaya: e.target.value }))} className="vip-input w-28 rounded-lg px-2 py-1.5 text-sm mt-1 block" />
              </label>
              <label className="text-xs flex-1 min-w-[220px]">{t(lang as never, 'النص (عربية — مطلوب)', 'Text (Arabic — required)', 'Texte (arabe — requis)')}
                <input type="text" value={tDraft.textAr} onChange={(e) => setTDraft((d) => ({ ...d, textAr: e.target.value }))} className="vip-input w-full rounded-lg px-2 py-1.5 text-sm mt-1 block" />
              </label>
              <label className="text-xs flex-1 min-w-[180px]">{t(lang as never, 'النص (Français)', 'Text (French)', 'Texte (français)')}
                <input type="text" value={tDraft.textFr} onChange={(e) => setTDraft((d) => ({ ...d, textFr: e.target.value }))} className="vip-input w-full rounded-lg px-2 py-1.5 text-sm mt-1 block" />
              </label>
              <button
                type="button"
                disabled={tBusy}
                onClick={() => void addTestimonial()}
                className="px-4 py-1.5 rounded-full text-xs font-bold disabled:opacity-50"
                style={{ background: 'var(--accent-gold)', color: 'var(--text-inverse)' }}
              >
                {t(lang as never, 'نشر الشهادة', 'Publish testimonial', 'Publier')}
              </button>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-5">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <h3 className="font-black">{t(lang as never, 'العملاء والتراخيص', 'Customers & licenses', 'Clients & licences')}</h3>
              <span className="text-xs opacity-60">({filtered.length}/{overview.customers.length})</span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(lang as never, 'بحث بالمحل، البرنامج، البريد…', 'Search shop, program, email…', 'Rechercher…')}
                className="vip-input ms-auto w-64 rounded-full px-3 py-1.5 text-sm"
              />
              <div className="flex gap-1">
                {(['all', 'trial', 'active', 'expired'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className="glass-chip px-3 py-1 rounded-full text-xs font-bold"
                    style={filter === f ? { background: 'var(--accent-gold)', color: 'var(--text-inverse)' } : undefined}
                  >
                    {f === 'all' ? t(lang as never, 'الكل', 'All', 'Tous') : statusLabel(lang, f)}
                  </button>
                ))}
              </div>
            </div>
            {filtered.length === 0 ? (
              <p className="text-sm opacity-60">
                {t(lang as never, 'لا توجد تراخيص مطابقة بعد. التجارب من المتجر (9A) تظهر هنا فور إنشائها.', 'No matching licenses yet. Store trials (9A) appear here as soon as they start.', 'Aucune licence. Les essais (9A) apparaîtront ici.')}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-start opacity-60 text-xs">
                      <th className="py-2 pe-3">{t(lang as never, 'المحل', 'Shop', 'Boutique')}</th>
                      <th className="py-2 pe-3">{t(lang as never, 'البرنامج', 'Program', 'Programme')}</th>
                      <th className="py-2 pe-3">{t(lang as never, 'الحالة', 'Status', 'Statut')}</th>
                      <th className="py-2 pe-3">{t(lang as never, 'المتبقي', 'Remaining', 'Restant')}</th>
                      <th className="py-2 pe-3">{t(lang as never, 'الجهاز', 'Device', 'Appareil')}</th>
                      <th className="py-2 pe-3">{t(lang as never, 'المصدر', 'Source', 'Source')}</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => (
                      <tr key={r.licenseId} className="border-t border-white/5">
                        <td className="py-2 pe-3 font-bold">
                          {r.orgName}
                          {r.userEmail ? <div className="text-[11px] font-normal opacity-50">{r.userEmail}</div> : null}
                        </td>
                        <td className="py-2 pe-3">{r.programName}</td>
                        <td className="py-2 pe-3">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${statusCls(r.effectiveStatus)}`}>
                            {statusLabel(lang, r.effectiveStatus)}
                          </span>
                        </td>
                        <td className="py-2 pe-3">{r.daysRemaining > 0 ? `${r.daysRemaining} ${t(lang as never, 'يوم', 'days', 'jours')}` : '—'}</td>
                        <td className="py-2 pe-3">
                          {r.deviceLabel ? (
                            <span className="flex items-center gap-1"><Smartphone className="w-3.5 h-3.5 opacity-70" />{r.deviceLabel}</span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-2 pe-3 text-xs opacity-70">{r.source}</td>
                        <td className="py-2 text-end">
                          <button
                            type="button"
                            onClick={() => setIssueFor(r)}
                            className="glass-chip px-3 py-1 rounded-full text-[11px] font-bold"
                          >
                            <KeyRound className="w-3.5 h-3.5 inline -mt-0.5" /> {t(lang as never, 'إصدار / تمديد', 'Issue / extend', 'Émettre / prolonger')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="glass-panel rounded-3xl p-5">
            <h3 className="font-black mb-2 flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              {t(lang as never, 'أحدث الدفعات المؤكدة (DZD)', 'Latest confirmed payments (DZD)', 'Derniers paiements confirmés (DZD)')}
            </h3>
            {overview.recentPayments.length === 0 ? (
              <p className="text-sm opacity-60">
                {t(lang as never, 'لا دفعات DZD مؤكدة بعد — الدفع الإلكتروني الحقيقي Chargily يصل في 9E. حتى ذلك الحين، الإصدار اليدوي أعلاه يغطي البيع نقدًا عند التسطيب.', 'No confirmed DZD payments yet — real Chargily activation arrives in 9E. Until then, manual issuance above covers cash-on-install sales.', 'Aucun paiement DZD confirmé — Chargily arrive en 9E.')}
              </p>
            ) : (
              <div className="space-y-1.5 text-sm">
                {overview.recentPayments.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{p.orgName}</span>
                    <span className="opacity-60">{p.programName || p.planCode || ''}</span>
                    <span className="glass-chip px-2 py-0.5 rounded-full text-[11px]">{p.gateway || ''}</span>
                    <span className="ms-auto font-black">{fmtDzd(p.amountDzd, lang)}</span>
                    <span className="text-xs opacity-50">{fmtDate(p.date, lang)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}

      {inventory && (
        <div className="glass-panel rounded-3xl p-5 mt-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-black text-base flex items-center gap-2">
              <ShieldAlert className="w-5 h-5" />
              {t(lang as never, 'استحقاق المؤسسات — مشتق من الخادم (Wave 10)', 'Organization entitlement — server-derived (Wave 10)', 'Droits des organisations — dérivés serveur (Wave 10)')}
            </h3>
            <span className="glass-chip px-2 py-0.5 rounded-full text-[11px]">
              {inventory.policy.enforcedAt
                ? t(lang as never, `مُطبَّق · سماح ${inventory.policy.graceDays ?? 7} أيام ثم قراءة فقط`, `Enforced · ${inventory.policy.graceDays ?? 7}d grace then read-only`, `Appliqué · ${inventory.policy.graceDays ?? 7} j puis lecture seule`)
                : t(lang as never, 'غير مُطبَّق بعد — التراخيص القديمة كاملة الوصول', 'Not yet enforced — legacy licenses keep full access', 'Pas encore appliqué — accès complet hérité')}
            </span>
            {!inventory.policy.enforcedAt && (
              <button type="button" disabled={entBusy} onClick={() => void submitEnforce()} className="glass-chip px-3 py-1 rounded-full text-xs font-bold disabled:opacity-50">
                {t(lang as never, 'تفعيل التطبيق (7 أيام سماح)', 'Enable enforcement (7d grace)', 'Activer l’application (7 j)')}
              </button>
            )}
            <button type="button" onClick={() => void loadInventory()} className="glass-chip px-3 py-1 rounded-full text-xs font-bold">
              <RefreshCw className="w-3.5 h-3.5 inline" /> {t(lang as never, 'تحديث الجرد', 'Refresh inventory', 'Actualiser')}
            </button>
          </div>
          <p className="text-xs opacity-70">
            {t(lang as never, 'لا تُوقَف أي مؤسسة مفاجأة: قبل التفعيل تُصنّف المؤسسات (مدفوع/تجربة/قديم) وتبقى كاملة الوصول. بعد التفعيل، من بلا إثبات دفع ولا منحة مالك يصبح قراءة فقط بعد مهلة السماح — دون حذف أي بيانات.', 'No surprise suspension: before enforcement every org is classified (paid/trial/legacy) with full access. After enforcement, orgs without payment proof or an owner grant go read-only after grace — no data is deleted.', 'Aucune suspension surprise : avant l’application, chaque org est classée avec accès complet. Ensuite, sans preuve de paiement ni accord, lecture seule après grâce — sans suppression.')}
          </p>
          <div className="space-y-1.5 text-sm max-h-64 overflow-y-auto">
            {inventory.tenants.map((row) => (
              <div key={row.tenantId} className="flex flex-wrap items-center gap-2">
                <span className="font-bold">{lang === 'ar' ? row.orgNameAr || row.tenantId : row.orgNameEn || row.tenantId}</span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${row.access === 'full' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-rose-500/15 text-rose-300 border-rose-400/30'}`}>
                  {entClassLabel(lang, row.classification)}
                </span>
                <span className="text-xs opacity-60">{row.access === 'full' ? t(lang as never, 'وصول كامل', 'Full access', 'Accès complet') : t(lang as never, 'قراءة فقط', 'Read-only', 'Lecture seule')}</span>
                <span className="ms-auto text-xs opacity-50">{fmtDate(row.endsAt || null, lang)}</span>
                <button type="button" onClick={() => setGrantTenantId(row.tenantId)} className="glass-chip px-2 py-0.5 rounded-full text-[11px] font-bold">
                  {t(lang as never, 'منحة لهذه المؤسسة', 'Grant to this org', 'Accorder à cette org')}
                </button>
              </div>
            ))}
          </div>
          <div className="grid md:grid-cols-2 gap-4 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="space-y-2">
              <h4 className="font-bold text-sm">{t(lang as never, 'منحة مالك بسبب مكتوب', 'Owner grant with written reason', 'Accord propriétaire motivé')}</h4>
              <select value={grantTenantId} onChange={(e) => setGrantTenantId(e.target.value)} className="vip-input w-full rounded-xl px-3 py-2">
                <option value="">{t(lang as never, '— اختر مؤسسة —', '— pick an org —', '— org —')}</option>
                {inventory.tenants.map((row) => (
                  <option key={row.tenantId} value={row.tenantId}>{row.orgNameAr || row.tenantId} ({row.tenantId})</option>
                ))}
              </select>
              <input type="number" min={1} max={3660} value={grantDays} onChange={(e) => setGrantDays(Number(e.target.value))} className="vip-input w-full rounded-xl px-3 py-2" placeholder={t(lang as never, 'الأيام', 'Days', 'Jours')} />
              <input value={grantReason} onChange={(e) => setGrantReason(e.target.value)} className="vip-input w-full rounded-xl px-3 py-2" placeholder={t(lang as never, 'السبب المكتوب (يُسجّل في التدقيق)', 'Written reason (audited)', 'Raison écrite (auditée)')} />
              <button type="button" disabled={entBusy} onClick={() => void submitGrant()} className="py-2 px-4 rounded-full font-bold text-sm disabled:opacity-50" style={{ background: 'var(--accent-gold)', color: 'var(--text-inverse)' }}>
                {t(lang as never, 'تسجيل المنحة', 'Record grant', 'Enregistrer l’accord')}
              </button>
            </div>
            <div className="space-y-2">
              <h4 className="font-bold text-sm">{t(lang as never, 'استثناء تجربة واحدة (للهاتف/البريد/الجهاز)', 'One-trial exception (email/phone/device)', 'Exception essai unique (email/tél/appareil)')}</h4>
              <select value={rgProgramId} onChange={(e) => setRgProgramId(e.target.value)} className="vip-input w-full rounded-xl px-3 py-2">
                <option value="">{t(lang as never, '— اختر برنامجًا —', '— pick a program —', '— programme —')}</option>
                {(overview?.programs || []).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <input value={rgEmail} onChange={(e) => setRgEmail(e.target.value)} className="vip-input w-full rounded-xl px-3 py-2" placeholder={t(lang as never, 'بريد العميل', 'Customer email', 'Email client')} dir="ltr" />
              <input value={rgPhone} onChange={(e) => setRgPhone(e.target.value)} className="vip-input w-full rounded-xl px-3 py-2" placeholder={t(lang as never, 'هاتف العميل (اختياري)', 'Customer phone (optional)', 'Téléphone (optionnel)')} dir="ltr" />
              <input value={rgDevice} onChange={(e) => setRgDevice(e.target.value)} className="vip-input w-full rounded-xl px-3 py-2" placeholder={t(lang as never, 'بصمة الجهاز (اختياري)', 'Device fingerprint (optional)', 'Empreinte appareil (optionnel)')} dir="ltr" />
              <input value={rgReason} onChange={(e) => setRgReason(e.target.value)} className="vip-input w-full rounded-xl px-3 py-2" placeholder={t(lang as never, 'سبب الاستثناء (يُسجّل في التدقيق)', 'Exception reason (audited)', 'Raison de l’exception (auditée)')} />
              <button type="button" disabled={entBusy} onClick={() => void submitRegrant()} className="py-2 px-4 rounded-full font-bold text-sm disabled:opacity-50" style={{ background: 'var(--accent-gold)', color: 'var(--text-inverse)' }}>
                {t(lang as never, 'تسجيل الاستثناء', 'Record exception', 'Enregistrer l’exception')}
              </button>
            </div>
          </div>
        </div>
      )}

      {issueFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,.55)' }}>
          <div className="glass-panel rounded-3xl p-6 w-full max-w-md" role="dialog" aria-modal="true">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-black text-lg flex items-center gap-2">
                <KeyRound className="w-5 h-5" />
                {t(lang as never, 'إصدار ترخيص يدوي (دفع نقدي عند التسطيب)', 'Manual license issuance (cash on install)', 'Émission manuelle (espèces à l’installation)')}
              </h3>
              <button type="button" onClick={() => setIssueFor(null)} aria-label="close" className="opacity-70 hover:opacity-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm opacity-80 mt-2">
              {issueFor.orgName} — {issueFor.programName}
            </p>
            <div className="mt-4 space-y-3">
              <label className="block text-sm">
                {t(lang as never, 'المدة (أشهر)', 'Duration (months)', 'Durée (mois)')}
                <select
                  value={issueMonths}
                  onChange={(e) => setIssueMonths(Number(e.target.value))}
                  className="vip-input w-full rounded-xl px-3 py-2 mt-1"
                >
                  {[1, 3, 6, 12, 24, 36].map((m) => (
                    <option key={m} value={m}>
                      {m} {t(lang as never, 'شهر', 'months', 'mois')}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                {t(lang as never, 'نسخة التفعيل', 'Activation tier', "Niveau d'activation")}
                <select
                  value={issueTier}
                  onChange={(e) => setIssueTier(e.target.value as 'base' | 'premium')}
                  className="vip-input w-full rounded-xl px-3 py-2 mt-1"
                >
                  <option value="base">{t(lang as never, 'الأساسية — جهاز واحد', 'Base — one device', 'Base — un appareil')}</option>
                  <option value="premium">{t(lang as never, 'المميزة — أجهزة غير محدودة ومزامنة', 'Premium — unlimited devices & sync', 'Premium — appareils illimités et synchro')}</option>
                </select>
              </label>
              <label className="block text-sm">
                {t(lang as never, 'جهاز العميل (اختياري)', 'Customer device (optional)', 'Appareil du client (optionnel)')}
                <input
                  value={issueDevice}
                  onChange={(e) => setIssueDevice(e.target.value)}
                  placeholder={t(lang as never, 'مثال: PC المحل — المنيعة', 'e.g. Shop PC — El Meniaa', 'ex. PC boutique')}
                  className="vip-input w-full rounded-xl px-3 py-2 mt-1"
                />
              </label>
            </div>
            <p className="text-xs opacity-60 mt-3">
              {t(lang as never, 'يحوّل التجربة الحية إلى فعّالة بنفس السجل، أو يمدّد ترخيصًا فعّالًا، أو ينشئ ترخيصًا جديدًا. يُسجّل في سجل التدقيق.', 'Converts a live trial in place, extends an active license, or creates a new one. Audited.', 'Convertit l’essai, prolonge ou crée. Journalisé.')}
            </p>
            <div className="flex gap-2 mt-5">
              <button
                type="button"
                disabled={issuing}
                onClick={() => void confirmIssue()}
                className="flex-1 py-2.5 rounded-full font-bold text-sm disabled:opacity-50"
                style={{ background: 'var(--accent-gold)', color: 'var(--text-inverse)' }}
              >
                {issuing ? t(lang as never, 'جارٍ الإصدار…', 'Issuing…', 'Émission…') : t(lang as never, 'تأكيد الإصدار', 'Confirm issuance', 'Confirmer')}
              </button>
              <button type="button" onClick={() => setIssueFor(null)} className="glass-chip px-5 py-2.5 rounded-full font-bold text-sm">
                {t(lang as never, 'إلغاء', 'Cancel', 'Annuler')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
