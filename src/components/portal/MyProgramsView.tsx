import React, { useCallback, useEffect, useState } from 'react';
import {
  Smartphone,
  ShoppingCart,
  Wrench,
  Stethoscope,
  Sofa,
  Shirt,
  Lock,
  Download,
  FileText,
  MonitorSmartphone,
  ArrowRightLeft,
  X,
  ShieldCheck,
  RefreshCw,
  MessageCircle,
  Phone,
  Headphones,
  Gamepad2,
  KeyRound,
  Copy,
} from 'lucide-react';
import type { AppState, LicenseTier, MyProgramLicense, NavTab, ProgramInvoice, StorefrontPublicSettings } from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface Props {
  state: AppState;
  onToast: (msg: string) => void;
  onNavigate?: (tab: NavTab) => void;
  onRequireAuth?: () => void;
}

const ICONS: Record<string, React.ReactNode> = {
  phone: <Smartphone className="w-7 h-7" />,
  cart: <ShoppingCart className="w-7 h-7" />,
  wrench: <Wrench className="w-7 h-7" />,
  clinic: <Stethoscope className="w-7 h-7" />,
  sofa: <Sofa className="w-7 h-7" />,
  shirt: <Shirt className="w-7 h-7" />,
  gamepad: <Gamepad2 className="w-7 h-7" />,
};

function fmtDate(ts: string | null | undefined, lang: string): string {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-DZ' : 'en-GB', { dateStyle: 'medium' });
}

function fmtDzd(n: number, lang?: string): string {
  const suffix = lang === 'fr' ? 'DA' : lang === 'en' ? 'DZD' : 'دج';
  return `${Math.round(n).toLocaleString('en-US')} ${suffix}`;
}

const badgeCls = (s: string) =>
  s === 'active'
    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
    : s === 'trial'
      ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
      : 'bg-rose-500/15 text-rose-300 border-rose-400/30';

/**
 * Wave 9B — EL GOLEA DEV customer account ("حسابي"): my programs & licenses
 * (from 9A trial records), device binding + capped transfers, invoices and
 * downloads. Purchases (9E) run a real Chargily checkout and flip licenses
 * to 'active' on payment confirmation; desktop activation
 * (9D) binds licenses to device fingerprints with 7-day offline grace and
 * the downloads below carry the installer's SHA-256 fingerprint — stated
 * honestly in the UI, never faked (commercial signing is a later ops step).
 * Born glassy (9A.1): glass-card / glass-panel surfaces.
 */
export const MyProgramsView: React.FC<Props> = ({ state, onToast, onNavigate, onRequireAuth }) => {
  const lang = state.settings.language;
  const isAuthed = Boolean(state.auth?.isAuthenticated);
  const orgName = lang === 'ar' ? state.auth?.tenant?.orgNameAr || state.auth?.tenant?.orgNameEn : state.auth?.tenant?.orgNameEn || state.auth?.tenant?.orgNameAr;
  const [licenses, setLicenses] = useState<MyProgramLicense[]>([]);
  const [transferLimit, setTransferLimit] = useState(3);
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(!isAuthed);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<ProgramInvoice[]>([]);
  const [sales, setSales] = useState<StorefrontPublicSettings | null>(null);
  const [deviceTarget, setDeviceTarget] = useState<MyProgramLicense | null>(null);
  const [deviceName, setDeviceName] = useState('');
  const [tierChoice, setTierChoice] = useState<Record<string, LicenseTier>>({});

  const load = useCallback(async () => {
    if (!isAuthed) { setNeedsAuth(true); setLoading(false); return; }
    setLoading(true);
    try {
      const [r, inv, salesRes] = await Promise.all([
        api.getMyLicenses(),
        api.getMyInvoices().catch(() => ({ ok: true, invoices: [] as ProgramInvoice[] })),
        api.getStorefrontSettings().catch(() => null),
      ]);
      setLicenses(r.licenses || []);
      setTransferLimit(r.transferLimit || 3);
      setInvoices(inv.invoices || []);
      setSales(salesRes?.settings || null);
      setNeedsAuth(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/401|403/.test(msg)) setNeedsAuth(true);
      else onToast(msg || t(lang, 'تعذّر تحميل تراخيصك', 'Failed to load your licenses', 'Échec du chargement de vos licences'));
    } finally {
      setLoading(false);
    }
  }, [isAuthed, lang, onToast]);

  useEffect(() => { void load(); }, [load]);

  // Wave 9E: buy/renew runs the real Chargily checkout for this license's
  // program (12 months). Instant sandbox settlement flips it active right
  // away; live keys redirect to the gateway and the signed webhook
  // activates on confirmation — the account then reloads into truth.
  const handleBuyLicense = async (l: MyProgramLicense, tier: LicenseTier = 'base') => {
    setBusyId(l.id);
    try {
      const res = await api.purchaseProgram(l.programId, 12, tier);
      if (res.status === 'paid') {
        onToast(t(lang, `تم الشراء — الترخيص فعّال الآن (فاتورة ${res.invoiceNo})`, `Purchased — license is now active (invoice ${res.invoiceNo})`, `Acheté — licence active (facture ${res.invoiceNo})`));
        await load();
      } else if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      } else {
        onToast(t(lang, 'جارٍ تأكيد الدفع — سيُفعَّل ترخيصك فور التأكيد', 'Confirming payment — your license activates on confirmation', 'Confirmation en cours — activation dès confirmation'));
      }
    } catch (e) {
      onToast(e instanceof Error ? e.message : t(lang, 'تعذّر بدء الشراء', 'Failed to start purchase', 'Échec de l’achat'));
    } finally {
      setBusyId(null);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDeviceTarget(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const openDeviceSheet = (lic: MyProgramLicense) => {
    setDeviceTarget(lic);
    setDeviceName('');
  };

  const handleDeviceConfirm = async () => {
    const lic = deviceTarget;
    if (!lic) return;
    const label = deviceName.trim();
    if (!label) {
      onToast(t(lang, 'أدخل اسم الجهاز أولًا', 'Enter a device name first', 'Saisissez d’abord un nom d’appareil'));
      return;
    }
    const isTransfer = Boolean(lic.deviceLabel);
    setBusyId(lic.id);
    try {
      if (isTransfer) await api.transferLicenseDevice(lic.id, label);
      else await api.linkLicenseDevice(lic.id, label);
      onToast(t(
        lang,
        isTransfer ? `نُقل الترخيص إلى «${label}»` : `رُبط الترخيص بالجهاز «${label}»`,
        isTransfer ? `License transferred to "${label}"` : `License bound to "${label}"`,
        isTransfer ? `Licence transférée vers « ${label} »` : `Licence liée à « ${label} »`
      ));
      setDeviceTarget(null);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/409/.test(msg) && /نقل|transfer/i.test(msg)) {
        onToast(t(lang, 'بلغت حد نقل الترخيص المسموح — تواصل معنا للمساعدة', 'You reached the transfer limit — contact us for help', 'Limite de transfert atteinte — contactez-nous'));
      } else {
        onToast(msg || t(lang, 'تعذّر حفظ الجهاز', 'Failed to save device', 'Échec de l’enregistrement de l’appareil'));
      }
    } finally {
      setBusyId(null);
    }
  };

  const installerComingToast = () => {
    onToast(t(
      lang,
      'مثبّت سطح المكتب قيد النشر — ستظهر هنا بصمة SHA-256 للتحقق فور جاهزيته. ترخيصك مسجّل في حسابك الآن',
      'The desktop installer is being published — its SHA-256 fingerprint will appear here once ready. Your license is already recorded in your account',
      'L’installateur desktop est en cours de publication — son empreinte SHA-256 apparaîtra ici. Votre licence est déjà enregistrée'
    ));
  };

  // Wave 14B: download goes through the permanent license-gated link with
  // the session header; the server re-checks the license and audits it.
  const handleDownload = async (l: MyProgramLicense) => {
    setBusyId(`dl-${l.id}`);
    try {
      const { blob, fileName } = await api.downloadProgramInstaller(l.programId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      onToast(t(lang, 'بدأ تنزيل المثبّت — تحقق من بصمة SHA-256 قبل التسطيب', 'Installer download started — verify the SHA-256 fingerprint before installing', 'Téléchargement démarré — vérifiez l’empreinte SHA-256'));
    } catch (e) {
      onToast(e instanceof Error ? e.message : t(lang, 'تعذّر التنزيل', 'Download failed', 'Échec du téléchargement'));
    } finally {
      setBusyId(null);
    }
  };

  if (needsAuth) {
    return (
      <div className="glass-panel rounded-2xl p-8 text-center space-y-3">
        <Lock className="w-10 h-10 mx-auto" style={{ color: 'var(--accent-primary)' }} />
        <h3 className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>
          {t(lang, 'سجّل الدخول لعرض برامجك وتراخيصك', 'Sign in to view your programs & licenses', 'Connectez-vous pour voir vos programmes & licences')}
        </h3>
        <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
          {t(lang, 'حسابك يجمع برامجك وتجريبياتك وأجهزتك وفواتيرك في مكان واحد.', 'Your account gathers your programs, trials, devices and invoices in one place.', 'Votre compte regroupe programmes, essais, appareils et factures au même endroit.')}
        </p>
        <button type="button" onClick={() => onRequireAuth?.()} className="vip-btn-primary px-5 py-2.5 rounded-xl text-sm font-bold">
          {t(lang, 'تسجيل الدخول', 'Sign In', 'Se connecter')}
        </button>
      </div>
    );
  }

  const expiringSoon = licenses
    .filter((l) => l.effectiveStatus === 'trial' && l.daysRemaining <= 6)
    .sort((a, b) => a.daysRemaining - b.daysRemaining)[0];
  const boundDevices = licenses.filter((l) => l.deviceLabel);

  const statusLabel = (l: MyProgramLicense) => {
    if (l.effectiveStatus === 'active') return t(lang, 'فعال', 'Active', 'Active');
    if (l.effectiveStatus === 'trial') return `${t(lang, 'تجريبي', 'Trial', 'Essai')} — ${t(lang, 'متبقٍ', 'left', 'restants')} ${l.daysRemaining} ${t(lang, 'أيام', 'days', 'jours')}`;
    return t(lang, 'منتهٍ', 'Expired', 'Expirée');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-black" style={{ color: 'var(--text-primary)' }}>
          {t(lang, 'حسابي', 'My Account', 'Mon compte')}
          {orgName ? <span className="text-base font-bold" style={{ color: 'var(--text-secondary)' }}> — {orgName}</span> : null}
        </h2>
        <p className="text-[13.5px] mt-1" style={{ color: 'var(--text-secondary)' }}>
          {t(lang, 'برامجك وتراخيصك وأجهزتك وفواتيرك في مكان واحد.', 'Your programs, licenses, devices and invoices in one place.', 'Vos programmes, licences, appareils et factures au même endroit.')}
        </p>
      </div>

      {expiringSoon?.program && (
        <section
          className="rounded-2xl p-6 flex flex-wrap items-center gap-4 text-white shadow-lg"
          style={{ background: 'linear-gradient(135deg,#1E40AF,#1D4ED8 55%,#2563EB)' }}
        >
          <div className="flex-1 min-w-[220px]">
            <h3 className="font-black text-lg">
              {t(lang, 'تجريب', 'Trial', 'Essai')} <span dir="ltr">{expiringSoon.program.name}</span> {t(lang, 'ينتهي بعد', 'ends in', 'se termine dans')} <span dir="ltr">{expiringSoon.daysRemaining}</span> {t(lang, 'أيام', 'days', 'jours')}
            </h3>
            <p className="text-[13px] opacity-95 mt-1">
              {t(lang, 'أعجبك البرنامج أثناء التجريب؟ اشترِ الآن من المتجر ويتحول الترخيص إلى فعال دون إعادة تسطيب ودون فقدان بياناتك.', 'Liked the program during the trial? Buy now from the store and the license turns active with no reinstall and no data loss.', 'Le programme vous plaît ? Achetez depuis la boutique et la licence devient active sans réinstallation ni perte de données.')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('dev_store')}
            className="px-6 min-h-[52px] rounded-xl font-black text-[15px] transition hover:brightness-110"
            style={{ background: 'var(--amber,#F59E0B)', color: '#1A1200' }}
          >
            {t(lang, 'اشترِ بعد التجريب', 'Buy after trial', 'Acheter après l’essai')}
          </button>
        </section>
      )}

      <div>
        <h3 className="text-lg font-black mb-3" style={{ color: 'var(--text-primary)' }}>
          {t(lang, 'برامجي', 'My Programs', 'Mes programmes')}
        </h3>
        {loading ? (
          <p className="text-center py-8 text-sm" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'جارٍ تحميل برامجك…', 'Loading your programs…', 'Chargement de vos programmes…')}
          </p>
        ) : licenses.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t(lang, 'لا برامج بعد في حسابك. تصفّح المتجر وابدأ تجريبًا مجانيًا لمدة 7 أيام لأي برنامج.', 'No programs in your account yet. Browse the store and start a free 7-day trial of any program.', 'Aucun programme pour le moment. Parcourez la boutique et démarrez un essai gratuit de 7 jours.')}
            </p>
            <button type="button" onClick={() => onNavigate?.('dev_store')} className="vip-btn-primary px-5 py-2.5 rounded-xl text-sm font-bold">
              {t(lang, 'فتح المتجر', 'Open the store', 'Ouvrir la boutique')}
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {licenses.map((l) => {
              const p = l.program;
              const chosenTier: LicenseTier = tierChoice[l.id] || (l.tier === 'premium' ? 'premium' : 'base');
              const chosenPrice = p?.tiers?.[chosenTier]?.annualPriceDzd ?? p?.priceDzd;
              const transfersUsed = Number(l.transferCount || 0);
              const atLimit = transfersUsed >= transferLimit;
              return (
                <article key={l.id} className="glass-card rounded-2xl border p-5 flex flex-col gap-2.5" style={{ borderColor: 'var(--glass-border-soft)' }}>
                  <div className="flex items-center gap-3">
                    <span className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'rgba(29,78,216,0.10)', color: '#1D4ED8' }}>
                      {p ? ICONS[p.icon] || <ShieldCheck className="w-7 h-7" /> : <ShieldCheck className="w-7 h-7" />}
                    </span>
                    <div className="min-w-0">
                      <h4 className="font-black text-[16px] leading-tight" dir="ltr" style={{ color: 'var(--text-primary)', textAlign: 'start' }}>{p?.name || l.programId}</h4>
                      <p className="text-[12px] font-bold" style={{ color: 'var(--text-muted)' }}>{p ? (lang === 'ar' ? p.activityAr : p.activityEn) : '—'}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`inline-block text-[11px] font-extrabold px-2.5 py-1 rounded-full border ${badgeCls(l.effectiveStatus)}`}>{statusLabel(l)}</span>
                    {l.entitlement?.state === 'grace' && (
                      <span className="inline-block text-[11px] font-extrabold px-2.5 py-1 rounded-full border bg-amber-500/15 text-amber-300 border-amber-400/30">
                        {t(lang, `مهلة سماح: ${l.entitlement.graceDaysRemaining} أيام`, `Grace: ${l.entitlement.graceDaysRemaining} days`, `Grâce : ${l.entitlement.graceDaysRemaining} jours`)}
                      </span>
                    )}
                    {l.entitlement?.sectorKey && (
                      <span className="inline-block text-[11px] font-bold px-2.5 py-1 rounded-full border" style={{ borderColor: 'var(--glass-border-soft)', color: 'var(--text-muted)' }} dir="ltr">
                        {l.entitlement.sectorKey}
                      </span>
                    )}
                  </div>
                  <p className="text-[12.5px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {l.effectiveStatus === 'expired'
                      ? `${t(lang, 'انتهى في', 'Ended on', 'Terminée le')} ${fmtDate(l.endsAt, lang)}`
                      : `${t(lang, 'حتى', 'Until', 'Jusqu’au')} ${fmtDate(l.endsAt, lang)}`}
                    {' · '}
                    {l.deviceLabel
                      ? `${t(lang, 'الجهاز:', 'Device:', 'Appareil :')} ${l.deviceLabel}`
                      : t(lang, 'غير مرتبط بجهاز بعد', 'Not bound to a device yet', 'Pas encore lié à un appareil')}
                    {p ? ` · ${t(lang, 'الإصدار', 'Version', 'Version')} ${p.version}` : ''}
                    {l.deviceFingerprintHint ? ` · ${t(lang, 'بصمة الجهاز', 'Device fingerprint', 'Empreinte')} ${l.deviceFingerprintHint}` : ''}
                    {l.lastActivatedAt ? ` · ${t(lang, 'آخر تفعيل', 'Last activated', 'Dernière activation')} ${fmtDate(l.lastActivatedAt, lang)}` : ''}
                  </p>
                  {l.localActivation?.key && (
                    <div className="rounded-xl border px-3 py-2.5" style={{ borderColor: 'var(--glass-border-soft)', background: 'rgba(29,78,216,0.06)' }}>
                      <p className="text-[11.5px] font-bold flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                        <KeyRound className="w-3.5 h-3.5" />
                        {t(lang, 'مفتاح التفعيل المحلي — صدر تلقائيًا مع ترخيص السحابة، بلا خطوة ثانية', 'Local activation key — issued automatically with your cloud licence, no second step', 'Clé d’activation locale — émise automatiquement avec votre licence cloud')}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <code dir="ltr" className="text-[12.5px] font-black tracking-wide break-all" style={{ color: 'var(--text-primary)', textAlign: 'start' }}>{l.localActivation.key}</code>
                        <button
                          type="button"
                          className="vip-btn-secondary shrink-0 min-h-[36px] px-2.5 rounded-lg font-bold text-[12px] flex items-center gap-1"
                          onClick={() => { void navigator.clipboard?.writeText(l.localActivation!.key); onToast(t(lang, 'نُسخ مفتاح التفعيل المحلي', 'Local activation key copied', 'Clé copiée')); }}
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {t(lang, 'نسخ', 'Copy', 'Copier')}
                        </button>
                      </div>
                      <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                        {t(lang, 'صلاحيته تتبع ترخيص السحابة: التجديد يمدّده تلقائيًا بنفس المفتاح.', 'Its validity follows the cloud licence: renewal extends it automatically with the same key.', 'Sa validité suit la licence cloud : le renouvellement la prolonge avec la même clé.')}
                      </p>
                    </div>
                  )}
                  {l.effectiveStatus === 'trial' && (
                    <div>
                      <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--glass-bg-soft)' }} aria-hidden="true">
                        <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.round((l.daysRemaining / 14) * 100))}%`, background: 'var(--amber,#F59E0B)' }} />
                      </div>
                      <p className="text-[11.5px] mt-1.5" style={{ color: 'var(--text-muted)' }}>
                        {t(lang, `متبقٍ ${l.daysRemaining} أيام من 14 — الشراء يحوّله إلى فعال دون إعادة تسطيب.`, `${l.daysRemaining} of 14 days left — buying turns it active with no reinstall.`, `${l.daysRemaining} jours restants sur 14 — l’achat l’active sans réinstallation.`)}
                      </p>
                    </div>
                  )}
                  <div className="grid gap-2.5 mt-auto pt-2">
                    <div className="grid grid-cols-2 gap-2" role="group" aria-label={t(lang, 'اختر نسخة التفعيل', 'Choose activation tier', 'Choisissez le niveau')}>
                      {(['base', 'premium'] as LicenseTier[]).map((tk) => (
                        <button key={tk} type="button" aria-pressed={chosenTier === tk}
                          onClick={() => setTierChoice((prev) => ({ ...prev, [l.id]: tk }))}
                          className="min-h-[40px] rounded-xl font-black text-[12.5px] border transition"
                          style={chosenTier === tk
                            ? { borderColor: '#1D4ED8', color: '#1D4ED8', background: 'rgba(29,78,216,0.08)' }
                            : { borderColor: 'var(--glass-border-soft)', color: 'var(--text-secondary)' }}>
                          {tk === 'premium' ? t(lang, 'المميزة', 'Premium', 'Premium') : t(lang, 'الأساسية', 'Base', 'Base')}
                          {p?.tiers ? ` · ${fmtDzd(p.tiers[tk].annualPriceDzd, lang)}` : ''}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={busyId === l.id}
                      onClick={() => void handleBuyLicense(l, chosenTier)}
                      className="min-h-[48px] rounded-xl font-black text-[14px] text-white transition hover:brightness-110 disabled:opacity-60 flex items-center justify-center gap-2"
                      style={{ background: '#1D4ED8' }}
                    >
                      {busyId === l.id ? <RefreshCw className="w-4 h-4 animate-spin" /> : null}
                      {l.effectiveStatus === 'trial'
                        ? `${t(lang, 'اشترِ الآن — ', 'Buy now — ', 'Acheter — ')}${chosenPrice ? fmtDzd(chosenPrice, lang) : ''} / ${t(lang, 'سنة', 'year', 'an')}`
                        : l.effectiveStatus === 'expired'
                          ? `${t(lang, 'تجديد الترخيص', 'Renew license', 'Renouveler la licence')}${chosenPrice ? ` — ${fmtDzd(chosenPrice, lang)}` : ''}`
                          : `${t(lang, 'تجديد مبكر', 'Renew early', 'Renouveler tôt')}${chosenPrice ? ` — ${fmtDzd(chosenPrice, lang)}` : ''}`}
                    </button>
                    <div className="grid grid-cols-2 gap-2.5">
                      {p?.installerAvailable && l.entitlement?.licenseValid ? (
                        <button type="button" disabled={busyId === `dl-${l.id}`} onClick={() => void handleDownload(l)} className="vip-btn-secondary min-h-[44px] rounded-xl font-bold text-[13px] flex items-center justify-center gap-1.5 disabled:opacity-60">
                          <Download className="w-4 h-4" />
                          {busyId === `dl-${l.id}` ? t(lang, 'جارٍ التنزيل…', 'Downloading…', 'Téléchargement…') : t(lang, 'تحميل المثبّت', 'Download installer', 'Télécharger')}
                        </button>
                      ) : (
                        <button type="button" onClick={installerComingToast} className="vip-btn-secondary min-h-[44px] rounded-xl font-bold text-[13px] flex items-center justify-center gap-1.5">
                          <Download className="w-4 h-4" />
                          {t(lang, 'تحميل المثبّت', 'Download installer', 'Télécharger')}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === l.id}
                        onClick={() => openDeviceSheet(l)}
                        className="vip-btn-secondary min-h-[44px] rounded-xl font-bold text-[13px] disabled:opacity-60 flex items-center justify-center gap-1.5"
                      >
                        <ArrowRightLeft className="w-4 h-4" />
                        {l.deviceLabel
                          ? `${t(lang, 'نقل الترخيص', 'Transfer license', 'Transférer')} (${transfersUsed}/${transferLimit})`
                          : t(lang, 'ربط جهاز', 'Bind device', 'Lier un appareil')}
                      </button>
                    </div>
                    {l.deviceLabel && atLimit && (
                      <p className="text-[11.5px]" style={{ color: 'var(--warning)' }}>
                        {t(lang, 'بلغت حد نقل الترخيص المسموح — تواصل معنا لأي تغيير آخر.', 'Transfer limit reached — contact us for any further change.', 'Limite de transfert atteinte — contactez-nous.')}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        {/* Devices */}
        <section className="glass-panel rounded-2xl p-5">
          <h4 className="font-black text-[15px] mb-1 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <MonitorSmartphone className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
            {t(lang, 'أجهزتي', 'My Devices', 'Mes appareils')}
          </h4>
          <p className="text-[12px] mb-3" style={{ color: 'var(--text-secondary)' }}>
            {t(lang, 'كل ترخيص مرتبط بجهاز واحد، ويمكن نقله إلى جهاز جديد عند تغيير الحاسوب.', 'Each license is bound to one device and can move to a new machine when you change computers.', 'Chaque licence est liée à un appareil et peut migrer vers une nouvelle machine.')}
          </p>
          {boundDevices.length === 0 ? (
            <p className="text-[13px] py-3" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا أجهزة مرتبطة بعد — اربط جهازًا من بطاقة البرنامج.', 'No bound devices yet — bind one from a program card.', 'Aucun appareil lié — liez-en un depuis une carte programme.')}
            </p>
          ) : (
            <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {boundDevices.map((l) => (
                <li key={l.id} className="py-3 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <p className="font-black text-[14px]" style={{ color: 'var(--text-primary)' }}>{l.deviceLabel}</p>
                    <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                      <span dir="ltr">{l.program?.name || l.programId}</span>
                      {l.deviceBoundAt ? ` · ${t(lang, 'رُبط في', 'bound on', 'lié le')} ${fmtDate(l.deviceBoundAt, lang)}` : ''}
                    </p>
                  </div>
                  <button type="button" disabled={busyId === l.id} onClick={() => openDeviceSheet(l)} className="vip-btn-secondary px-3 py-1.5 rounded-lg text-[12px] font-bold disabled:opacity-60">
                    {t(lang, 'نقل الترخيص', 'Transfer', 'Transférer')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Invoices */}
        <section className="glass-panel rounded-2xl p-5">
          <h4 className="font-black text-[15px] mb-1 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <FileText className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
            {t(lang, 'فواتيري', 'My Invoices', 'Mes factures')}
          </h4>
          <p className="text-[12px] mb-3" style={{ color: 'var(--text-secondary)' }}>
            {t(lang, 'فواتير الشراء والتجديد الخاصة ببرامجك.', 'Purchase & renewal invoices for your programs.', 'Factures d’achat & de renouvellement de vos programmes.')}
          </p>
          {invoices.length === 0 ? (
            <p className="text-[13px] py-3" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا فواتير بعد — ستظهر فواتير شراءاتك وتجديداتك هنا فور إتمام أول عملية شراء.', 'No invoices yet — your purchase & renewal invoices will appear here after your first purchase.', 'Aucune facture pour le moment — elles apparaîtront ici après votre premier achat.')}
            </p>
          ) : (
            <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {invoices.map((inv) => (
                <li key={inv.id} className="py-3 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <p className="font-black text-[14px]" dir="ltr" style={{ color: 'var(--text-primary)', textAlign: 'start' }}>{inv.programName || inv.programId || '—'}{inv.invoiceNo ? <span className="text-[12px] font-bold" style={{ color: 'var(--text-muted)' }}> · {inv.invoiceNo}</span> : null}</p>
                    <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                      {inv.months} {t(lang, 'شهرًا', 'months', 'mois')} · {inv.gateway || ''} · {fmtDate(inv.date ? inv.date.replace(' ', 'T') : inv.date, lang)}
                    </p>
                  </div>
                  <span className="font-black text-[14px]" style={{ color: 'var(--text-primary)' }}>{fmtDzd(inv.amountDzd, lang)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Human help (9F) — only when the owner published a sales channel */}
      {sales?.hasSalesChannel && (
        <section className="glass-panel rounded-2xl p-5 flex flex-wrap items-center gap-4">
          <div className="min-w-[220px] flex-1">
            <h4 className="font-black text-[15px] flex items-center gap-2">
              <Headphones className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
              {t(lang, 'تحتاج مساعدة بشرية؟', 'Need a human?', 'Besoin d’un humain ?')}
            </h4>
            <p className="text-[12.5px] mt-1" style={{ color: 'var(--text-secondary)' }}>
              {(lang === 'fr' ? sales.notes.fr : lang === 'en' ? sales.notes.en : sales.notes.ar) || sales.notes.ar || t(lang, 'فريقنا يرافقك في الشراء والتفعيل ونقل الجهاز.', 'Our team helps with buying, activation and device transfers.', 'Notre équipe vous aide : achat, activation et transferts.')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {sales.whatsappIntl && (
              <a href={`https://wa.me/${sales.whatsappIntl}?text=${encodeURIComponent(t(lang, 'مرحبًا، أحتاج مساعدة بخصوص ترخيصي في EL GOLEA DEV', 'Hello, I need help with my EL GOLEA DEV license', 'Bonjour, j’ai besoin d’aide pour ma licence EL GOLEA DEV'))}`} target="_blank" rel="noreferrer" className="min-h-[44px] px-4 rounded-xl font-black text-[13px] text-white flex items-center gap-2 transition hover:brightness-110" style={{ background: '#1FA855' }}>
                <MessageCircle className="w-4.5 h-4.5" />
                {t(lang, 'واتساب', 'WhatsApp', 'WhatsApp')}
              </a>
            )}
            {sales.salesPhone && (
              <a href={`tel:${sales.salesPhone.replace(/[^\d+]/g, '')}`} className="vip-btn-secondary min-h-[44px] px-4 rounded-xl font-black text-[13px] flex items-center gap-2">
                <Phone className="w-4.5 h-4.5" />
                <span dir="ltr">{sales.salesPhone}</span>
              </a>
            )}
          </div>
        </section>
      )}

      {/* Downloads */}
      <section className="glass-panel rounded-2xl p-5">
        <h4 className="font-black text-[15px] mb-1 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <Download className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          {t(lang, 'التحميل والتحديثات', 'Downloads & Updates', 'Téléchargements & mises à jour')}
        </h4>
        <p className="text-[12px] mb-3" style={{ color: 'var(--text-secondary)' }}>
          {t(lang, 'رابط تنزيل دائم لكل برنامج: يتحقق من دخولك وصلاحية ترخيصك عند كل تنزيل (مع مهلة سماح 7 أيام بعد الانتهاء) ويُسجَّل في التدقيق. بصمة SHA-256 للتحقق من سلامة الملف قبل التسطيب.', 'Desktop installers with a SHA-256 fingerprint to verify download integrity, and the latest version of each program you own or trial. Activate your license from the desktop app after installing.', 'Installateurs desktop avec empreinte SHA-256 de vérification, et dernière version de chaque programme. Activez votre licence depuis l’application desktop après l’installation.')}
        </p>
        {licenses.length === 0 ? (
          <p className="text-[13px] py-2" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'ابدأ تجريبًا من المتجر ليظهر المثبّت هنا.', 'Start a trial from the store to see installers here.', 'Démarrez un essai depuis la boutique pour voir les installateurs ici.')}
          </p>
        ) : (
          <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {licenses.map((l) => (
              <li key={l.id} className="py-3 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="font-black text-[14px]" dir="ltr" style={{ color: 'var(--text-primary)', textAlign: 'start' }}>{l.program?.name || l.programId}</p>
                  <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                    {t(lang, 'إصدار', 'Version', 'Version')} <span dir="ltr">{l.program?.version || '—'}</span> · <span dir="ltr">Windows</span>
                    {l.program?.installerSha256 ? (
                      <> · {t(lang, 'بصمة SHA-256', 'SHA-256 fingerprint', 'Empreinte SHA-256')} <span dir="ltr">{`${l.program.installerSha256.slice(0, 12)}…${l.program.installerSha256.slice(-8)}`}</span>{l.program.installerSizeMb ? ` · ${l.program.installerSizeMb} MB` : ''}</>
                    ) : (
                      <> · {t(lang, 'المثبّت قيد النشر', 'Installer being published', 'Installateur en publication')}</>
                    )}
                  </p>
                </div>
                {l.program?.installerAvailable && l.entitlement?.licenseValid ? (
                  <button type="button" disabled={busyId === `dl-${l.id}`} onClick={() => void handleDownload(l)} className="vip-btn-secondary px-3.5 py-2 rounded-lg text-[12.5px] font-bold flex items-center gap-1.5 disabled:opacity-60">
                    <Download className="w-4 h-4" />
                    {busyId === `dl-${l.id}` ? t(lang, 'جارٍ التنزيل…', 'Downloading…', 'Téléchargement…') : t(lang, 'تحميل', 'Download', 'Télécharger')}
                  </button>
                ) : (
                  <button type="button" onClick={installerComingToast} className="vip-btn-secondary px-3.5 py-2 rounded-lg text-[12.5px] font-bold flex items-center gap-1.5">
                    <Download className="w-4 h-4" />
                    {t(lang, 'قريبًا', 'Soon', 'Bientôt')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Device sheet */}
      {deviceTarget && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-5" style={{ background: 'rgba(8,18,38,0.55)' }} role="dialog" aria-modal="true" onClick={() => setDeviceTarget(null)}>
          <div
            className="glass-panel w-full sm:max-w-[520px] max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-6"
            style={{ color: 'var(--text-primary)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 mb-2">
              <h3 className="font-black text-lg flex-1">
                {deviceTarget.deviceLabel
                  ? t(lang, 'نقل الترخيص', 'Transfer license', 'Transférer la licence')
                  : t(lang, 'ربط جهاز بالترخيص', 'Bind a device to the license', 'Lier un appareil à la licence')}
              </h3>
              <button type="button" onClick={() => setDeviceTarget(null)} aria-label={t(lang, 'إغلاق', 'Close', 'Fermer')} className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0" style={{ borderColor: 'var(--border-subtle)' }}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[13.5px] leading-relaxed mb-4" style={{ color: 'var(--text-secondary)' }}>
              {deviceTarget.deviceLabel
                ? t(
                    lang,
                    `نقل ترخيص ${deviceTarget.program?.name || deviceTarget.programId} من «${deviceTarget.deviceLabel}» إلى جهاز جديد: يُلغى الارتباط بالجهاز القديم ويُفعَّل الجديد. عدد مرات النقل مضبوط لحماية الترخيص (المستخدمة: ${Number(deviceTarget.transferCount || 0)}/${transferLimit}).`,
                    `Transfer the ${deviceTarget.program?.name || deviceTarget.programId} license from "${deviceTarget.deviceLabel}" to a new device: the old binding is released and the new one activated. Transfers are capped to protect the license (used: ${Number(deviceTarget.transferCount || 0)}/${transferLimit}).`,
                    `Transférez la licence ${deviceTarget.program?.name || deviceTarget.programId} de « ${deviceTarget.deviceLabel} » vers un nouvel appareil. Transferts limités (utilisés : ${Number(deviceTarget.transferCount || 0)}/${transferLimit}).`
                  )
                : t(
                    lang,
                    `اربط ترخيص ${deviceTarget.program?.name || deviceTarget.programId} بهذا الجهاز: سيظهر مرتبطًا به في حسابك، ويمكنك نقله لاحقًا ضمن حد النقل (${transferLimit} مرات).`,
                    `Bind the ${deviceTarget.program?.name || deviceTarget.programId} license to this device: it will show as bound here, and you can transfer it later within the transfer limit (${transferLimit}).`,
                    `Liez la licence ${deviceTarget.program?.name || deviceTarget.programId} à cet appareil (limite de transfert : ${transferLimit}).`
                  )}
            </p>
            <label className="block font-black text-[13px] mb-2" htmlFor="device-name-input">
              {deviceTarget.deviceLabel
                ? t(lang, 'اسم الجهاز الجديد', 'New device name', 'Nom du nouvel appareil')
                : t(lang, 'اسم الجهاز', 'Device name', 'Nom de l’appareil')}
            </label>
            <input
              id="device-name-input"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder={t(lang, 'مثال: حاسوب المحل الجديد', 'e.g. New shop computer', 'ex. Nouvel ordinateur de la boutique')}
              className="vip-input w-full h-[52px] rounded-xl px-4 text-[14px] mb-4"
            />
            <div className="grid gap-2.5">
              <button
                type="button"
                disabled={busyId === deviceTarget.id}
                onClick={() => void handleDeviceConfirm()}
                className="min-h-[52px] rounded-xl font-black text-[15px] text-white transition hover:brightness-110 disabled:opacity-60 flex items-center justify-center gap-2"
                style={{ background: '#1D4ED8' }}
              >
                <ArrowRightLeft className="w-5 h-5" />
                {busyId === deviceTarget.id
                  ? t(lang, 'جارٍ الحفظ…', 'Saving…', 'Enregistrement…')
                  : deviceTarget.deviceLabel
                    ? t(lang, 'تأكيد النقل', 'Confirm transfer', 'Confirmer le transfert')
                    : t(lang, 'تأكيد الربط', 'Confirm binding', 'Confirmer la liaison')}
              </button>
              <button type="button" onClick={() => setDeviceTarget(null)} className="vip-btn-secondary min-h-[48px] rounded-xl font-bold text-[14px]">
                {t(lang, 'إلغاء', 'Cancel', 'Annuler')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
