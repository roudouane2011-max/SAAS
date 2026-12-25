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
} from 'lucide-react';
import type { AppState, OwnerLicensingOverview, OwnerLicenseRow, StoreProgram } from '../types';
import { t } from '../lib/i18n';
import { api } from '../lib/api';

interface Props {
  state: AppState;
  onToast: (msg: string) => void;
  onRequireAuth?: () => void;
}

function fmtDzd(n: number): string {
  return `${Math.round(n).toLocaleString('en-US')} دج`;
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
  const [issueFor, setIssueFor] = useState<OwnerLicenseRow | null>(null);
  const [issueMonths, setIssueMonths] = useState(12);
  const [issueDevice, setIssueDevice] = useState('');
  const [issuing, setIssuing] = useState(false);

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

  async function confirmIssue() {
    if (!issueFor) return;
    setIssuing(true);
    try {
      const res = await api.issueOwnerLicense({
        programId: issueFor.programId,
        tenantId: issueFor.tenantId,
        months: issueMonths,
        deviceLabel: issueDevice.trim() || undefined,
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
              value={fmtDzd(k.monthSalesDzd)}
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
                    {p.installerUrl && p.installerSha256 ? (
                      <span className="glass-chip px-2 py-0.5 rounded-full text-[11px] font-bold text-emerald-300">
                        {t(lang as never, 'مثبّت منشور', 'Installer published', 'Installateur publié')}
                      </span>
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
                    <span className="ms-auto font-black">{fmtDzd(p.amountDzd)}</span>
                    <span className="text-xs opacity-50">{fmtDate(p.date, lang)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}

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
