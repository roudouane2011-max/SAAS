import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Smartphone,
  ShoppingCart,
  Wrench,
  Stethoscope,
  Sofa,
  Shirt,
  Search,
  Check,
  X,
  WifiOff,
  ShieldCheck,
  RefreshCw,
  MessageCircle,
  Phone,
  CreditCard,
  HardDrive,
  Headphones,
  Star,
  ChevronDown,
} from 'lucide-react';
import type { AppState, NavTab, StoreProgram, StorefrontPublicSettings } from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';
import { collectDeviceFingerprint } from '../../lib/desktopActivation';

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
};

function fmtDzd(n: number, lang?: string): string {
  const suffix = lang === 'fr' ? 'DA' : lang === 'en' ? 'DZD' : 'دج';
  return `${Math.round(n).toLocaleString('en-US')} ${suffix}`;
}

const ALL_CAT = 'الكل';

/**
 * Wave 9A — EL GOLEA DEV storefront (public program catalog).
 * Browsing needs no account (like pricing); starting a trial or buying
 * opens the existing sign-in gate. Trials create a real programLicenses
 * record server-side (9B customer account reads it). Buying (9E) runs a
 * real Chargily checkout: sandbox-instant in dev, live CIB/Edahabia with a
 * signed webhook flipping the license active once keys are configured —
 * keyless production answers 503, never a free "paid".
 */
export const DevStoreView: React.FC<Props> = ({ state, onToast, onRequireAuth }) => {
  const lang = state.settings.language;
  const isAuthed = Boolean(state.auth?.isAuthenticated);
  const [programs, setPrograms] = useState<StoreProgram[]>([]);
  const [categories, setCategories] = useState<string[]>([ALL_CAT]);
  const [trialDays, setTrialDays] = useState(14);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [activeCat, setActiveCat] = useState(ALL_CAT);
  const [selected, setSelected] = useState<StoreProgram | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [buyingMonths, setBuyingMonths] = useState<12 | 24 | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [sales, setSales] = useState<StorefrontPublicSettings | null>(null);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const waLink = (text: string): string | null =>
    sales?.whatsappIntl ? `https://wa.me/${sales.whatsappIntl}?text=${encodeURIComponent(text)}` : null;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await api.getStorefrontPrograms();
        if (cancelled) return;
        setPrograms(r.programs || []);
        // Storefront trial context: open the program the guest picked.
        try {
          const wanted = sessionStorage.getItem('elgolea-store-program');
          if (wanted) {
            sessionStorage.removeItem('elgolea-store-program');
            const match = (r.programs || []).find((p) => p.id === wanted);
            if (match) setSelected(match);
          }
        } catch { /* storage unavailable */ }
        setCategories([ALL_CAT, ...(r.categories || [])]);
        setTrialDays(r.trialDays || 14);
        api.getStorefrontSettings().then((settingsRes) => { if (!cancelled) setSales(settingsRes.settings || null); }).catch(() => undefined);
      } catch (err) {
        if (!cancelled) onToast(err instanceof Error ? err.message : t(lang, 'تعذّر تحميل البرامج', 'Failed to load programs', 'Échec du chargement des programmes'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [lang, onToast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelected(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return programs.filter((p) => {
      const okCat = activeCat === ALL_CAT || p.category === activeCat;
      if (!okCat) return false;
      if (!needle) return true;
      const hay = `${p.name} ${p.activityAr} ${p.activityEn} ${p.descAr} ${p.descEn} ${p.featsAr.join(' ')} ${p.featsEn.join(' ')}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [programs, q, activeCat]);

  const hasSample = programs.some((p) => p.sample);

  const nameOf = (p: StoreProgram) => p.name;
  const activityOf = (p: StoreProgram) => (lang === 'ar' ? p.activityAr : p.activityEn);
  const descOf = (p: StoreProgram) => (lang === 'ar' ? p.descAr : p.descEn);
  const featsOf = (p: StoreProgram) => (lang === 'ar' ? p.featsAr : p.featsEn);

  const handleTrial = async (p: StoreProgram) => {
    if (!isAuthed) { onRequireAuth?.(); return; }
    setBusyId(p.id);
    try {
      // Wave 10: one trial per identity (account + phone + device). Send the
      // hashed device fingerprint; the server falls back to the account phone.
      const deviceFingerprint = await collectDeviceFingerprint().catch(() => undefined);
      const r = await api.startProgramTrial(p.id, deviceFingerprint ? { deviceFingerprint } : undefined);
      onToast(t(
        lang,
        `تم تفعيل تجريب ${p.name} لمدة ${trialDays} يومًا — ستجده في حسابك قريبًا`,
        `Trial activated for ${p.name} for ${trialDays} days`,
        `Essai activé pour ${p.name} pour ${trialDays} jours`
      ));
      void r;
      setSelected(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/استُهلكت|already used/.test(msg)) {
        // Wave 10: the single free trial for this identity is spent — surface
        // the buy CTA instead of a dead-end error.
        onToast(t(lang, `تجربتك المجانية لـ ${p.name} استُهلكت سابقًا — الشراء متاح الآن`, `Your free ${p.name} trial was already used — you can buy now`, `Votre essai gratuit ${p.name} a déjà été utilisé — achetez maintenant`));
        setSelected(p);
      } else if (/409|نشط/.test(msg)) {
        onToast(t(lang, `لديك تجريب نشط لـ ${p.name} — لا حاجة لبدء آخر`, `You already have an active ${p.name} trial`, `Vous avez déjà un essai actif pour ${p.name}`));
      } else {
        onToast(msg || t(lang, 'تعذّر بدء التجريب', 'Failed to start trial', 'Échec du démarrage de l’essai'));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleBuy = (p: StoreProgram) => {
    if (!isAuthed) { onRequireAuth?.(); return; }
    setSelected(p);
  };

  // Wave 9E: real Chargily purchase (12 or 24 months). Sandbox dev settles
  // instantly (status paid → license flipped active server-side); live keys
  // redirect to the gateway and the signed webhook activates on return.
  const handlePurchase = async (p: StoreProgram, months: 12 | 24) => {
    if (!isAuthed) { onRequireAuth?.(); return; }
    setBuyingMonths(months);
    try {
      const res = await api.purchaseProgram(p.id, months);
      if (res.status === 'paid') {
        onToast(t(lang, `تم الشراء — ترخيص ${p.name} فعّال الآن (فاتورة ${res.invoiceNo})`, `${p.name} license is now active (invoice ${res.invoiceNo})`, `Licence ${p.name} activée (facture ${res.invoiceNo})`));
        setSelected(null);
      } else if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      } else {
        onToast(t(lang, 'جارٍ تأكيد الدفع — سيُفعَّل ترخيصك فور التأكيد', 'Confirming payment — your license activates on confirmation', 'Confirmation en cours — activation dès confirmation'));
      }
    } catch (e) {
      onToast(e instanceof Error ? e.message : t(lang, 'تعذّر بدء الشراء', 'Failed to start purchase', 'Échec de l’achat'));
    } finally {
      setBuyingMonths(null);
    }
  };

  const scrollToPrograms = () => {
    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const steps = [
    { ar: 'اختر البرنامج', en: 'Choose a program', fr: 'Choisissez un programme', dAr: 'قارن الخصائص والباقات والأسعار بحرية، دون إنشاء حساب.', dEn: 'Compare features, plans and prices freely, without an account.', dFr: 'Comparez fonctions, formules et prix librement, sans compte.' },
    { ar: 'جرّب أو اشترِ', en: 'Try or buy', fr: 'Essayez ou achetez', dAr: `ابدأ تجريبًا مجانيًا ${trialDays} يومًا، أو اشترِ مباشرة إن كنت واثقًا. هنا فقط يُطلب التسجيل.`, dEn: `Start a free ${trialDays}-day trial, or buy right away. Sign-in is only asked here.`, dFr: `Démarrez un essai gratuit de ${trialDays} jours, ou achetez directement. La connexion n’est demandée qu’ici.` },
    { ar: 'سطّب على جهازك', en: 'Install on your machine', fr: 'Installez sur votre machine', dAr: 'حمّل مثبّت البرنامج من حسابك (مع بصمة SHA-256 للتحقق) وسلّمه على حاسوب المحل. بياناتك تبقى عندك.', dEn: 'Download the program installer from your account (with its SHA-256 fingerprint to verify) onto your shop computer. Your data stays with you.', dFr: 'Téléchargez l’installateur depuis votre compte (avec son empreinte SHA-256) sur l’ordinateur de votre boutique. Vos données restent chez vous.' },
    { ar: 'فعّل بحسابك', en: 'Activate with your account', fr: 'Activez avec votre compte', dAr: 'سجّل الدخول داخل البرنامج فيرتبط الترخيص بجهازك، وتشتري أو تجدّد لاحقًا من نفس الحساب.', dEn: 'Sign in inside the program to bind the license to your device; buy or renew later from the same account.', dFr: 'Connectez-vous dans le programme pour lier la licence à votre appareil.' },
  ];

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section
        className="rounded-3xl p-7 sm:p-10 text-white shadow-lg"
        style={{ background: 'linear-gradient(135deg,#1E40AF,#1D4ED8 55%,#2563EB)' }}
      >
        <h2 className="text-2xl sm:text-3xl font-black leading-snug max-w-2xl">
          {t(lang, 'برامج جزائرية لتسيير محلك، تُسطَّب على جهازك وتعمل حتى بلا إنترنت', 'Algerian programs to run your shop, installed on your machine and working even offline', 'Des logiciels algériens pour gérer votre commerce, installés chez vous, fonctionnant même hors-ligne')}
        </h2>
        <p className="mt-3 text-[15px] opacity-95 max-w-2xl leading-relaxed">
          {t(
            lang,
            'تصفّح البرامج وأسعارها وخصائصها بلا تسجيل. جرّب مجانًا أولًا أو اشترِ مباشرة — التسجيل يُطلب فقط عند التجريب أو الشراء أو التحميل، وحساب واحد يجمع كل برامجك وتراخيصك وأجهزتك.',
            'Browse programs, prices and features without signing up. Try free first or buy directly — sign-in is only asked at trial, purchase or download, and one account holds all your programs, licenses and devices.',
            'Parcourez programmes, prix et fonctions sans inscription. Essayez gratuitement ou achetez directement — la connexion n’est demandée qu’à l’essai, l’achat ou le téléchargement.'
          )}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={scrollToPrograms}
            className="px-6 py-3 rounded-xl font-black text-[15px] transition hover:brightness-110"
            style={{ background: 'var(--amber,#F59E0B)', color: '#1A1200' }}
          >
            {t(lang, 'تصفّح البرامج وجرّب مجانًا', 'Browse programs & try free', 'Voir les programmes & essayer')}
          </button>
          <span className="text-sm opacity-90">
            {t(lang, `تجريب ${trialDays} يومًا · شراء قبل التسطيب أو بعده`, `Free ${trialDays}-day trial · buy before or after install`, `Essai gratuit ${trialDays} jours · achat avant ou après installation`)}
          </span>
        </div>
      </section>

      {/* Trust badges (9F) — only claims the platform already keeps */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: <ShieldCheck className="w-5 h-5" />, ar: 'تجربة كاملة — بلا بطاقة بنكية', en: 'Full trial — no card required', fr: 'Essai complet — sans carte bancaire' },
          { icon: <CreditCard className="w-5 h-5" />, ar: 'دفع آمن CIB/الذهبية عبر Chargily', en: 'Secure CIB/Edahabia payment via Chargily', fr: 'Paiement CIB/Edahabia sécurisé via Chargily' },
          { icon: <HardDrive className="w-5 h-5" />, ar: 'بياناتك على جهازك — تعمل حتى بلا إنترنت', en: 'Your data stays on your machine — works offline', fr: 'Vos données restent chez vous — fonctionne hors-ligne' },
          { icon: <Headphones className="w-5 h-5" />, ar: 'فريق محلي يردّ بالعربية والفرنسية', en: 'A local team answering in Arabic & French', fr: 'Une équipe locale répond en arabe et en français' },
        ].map((b, i) => (
          <div key={i} className="glass-card rounded-2xl px-3.5 py-3 flex items-center gap-2.5 text-[13px] font-bold">
            <span style={{ color: 'var(--accent-gold)' }}>{b.icon}</span>
            <span>{t(lang, b.ar, b.en, b.fr)}</span>
          </div>
        ))}
      </div>

      {/* Human sales channel (9F) — rendered only when the owner set a contact */}
      {sales?.hasSalesChannel && (
        <section className="glass-panel rounded-3xl p-5 flex flex-wrap items-center gap-4">
          <div className="min-w-[220px] flex-1">
            <h3 className="font-black text-[16px] flex items-center gap-2">
              <Headphones className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
              {t(lang, 'تفضّل تتحدث مع إنسان؟', 'Prefer talking to a human?', 'Vous préférez un humain ?')}
            </h3>
            <p className="text-[13px] mt-1" style={{ color: 'var(--text-secondary)' }}>
              {(lang === 'fr' ? sales.notes.fr : lang === 'en' ? sales.notes.en : sales.notes.ar) || sales.notes.ar || t(lang, 'فريق المبيعات يردّ عليك ويرافقك في الاختيار والتسطيب والتفعيل.', 'Our sales team replies and walks you through choosing, installing and activating.', 'Notre équipe vous répond et vous accompagne : choix, installation, activation.')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {waLink(t(lang, 'مرحبًا، أريد الاستفسار عن برامج EL GOLEA DEV', 'Hello, I would like to ask about EL GOLEA DEV programs', 'Bonjour, je souhaite des informations sur les programmes EL GOLEA DEV')) && (
              <a href={waLink(t(lang, 'مرحبًا، أريد الاستفسار عن برامج EL GOLEA DEV', 'Hello, I would like to ask about EL GOLEA DEV programs', 'Bonjour, je souhaite des informations sur les programmes EL GOLEA DEV')) || '#'} target="_blank" rel="noreferrer" className="min-h-[48px] px-5 rounded-xl font-black text-[14px] text-white flex items-center gap-2 transition hover:brightness-110" style={{ background: '#1FA855' }}>
                <MessageCircle className="w-5 h-5" />
                {t(lang, 'واتساب', 'WhatsApp', 'WhatsApp')}
              </a>
            )}
            {sales.salesPhone && (
              <a href={`tel:${sales.salesPhone.replace(/[^\d+]/g, '')}`} className="vip-btn-secondary min-h-[48px] px-5 rounded-xl font-black text-[14px] flex items-center gap-2">
                <Phone className="w-5 h-5" />
                <span dir="ltr">{sales.salesPhone}</span>
              </a>
            )}
          </div>
        </section>
      )}

      {/* Search + categories */}
      <div ref={gridRef} className="flex flex-wrap items-center gap-3 scroll-mt-24">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-5 h-5 absolute top-1/2 -translate-y-1/2 start-3.5" style={{ color: 'var(--text-muted)' }} />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t(lang, 'ابحث عن برنامج أو نشاط… مثال: هواتف، عيادة، سوبرماركت', 'Search a program or activity… e.g. phones, clinic, supermarket', 'Recherchez un programme ou une activité…')}
            aria-label={t(lang, 'بحث في البرامج', 'Search programs', 'Rechercher un programme')}
            className="vip-input w-full h-[52px] rounded-xl ps-11 pe-4 text-[14px]"
          />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t(lang, 'تصنيفات البرامج', 'Program categories', 'Catégories')}>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={c === activeCat}
              onClick={() => setActiveCat(c)}
              className="min-h-[44px] px-4 rounded-full border-2 text-[13px] font-bold transition"
              style={{
                borderColor: c === activeCat ? '#1D4ED8' : 'var(--border-subtle)',
                background: c === activeCat ? '#1D4ED8' : 'var(--glass-bg-soft)',
                color: c === activeCat ? '#fff' : 'var(--text-primary)',
              }}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xl font-black" style={{ color: 'var(--text-primary)' }}>
          {t(lang, 'البرامج المتاحة', 'Available programs', 'Programmes disponibles')}
        </h3>
        {hasSample && (
          <p className="text-[13px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {t(lang, 'الأسعار المعروضة نموذجية لغرض العرض، وتُثبَّت الأسعار النهائية قبل الإطلاق التجاري.', 'Displayed prices are samples for preview; final prices are fixed before commercial launch.', 'Les prix affichés sont des exemples ; les prix finaux seront fixés avant le lancement commercial.')}
          </p>
        )}
      </div>

      {/* Program cards */}
      {loading ? (
        <p className="text-center py-10 text-sm" style={{ color: 'var(--text-muted)' }}>
          {t(lang, 'جارٍ تحميل البرامج…', 'Loading programs…', 'Chargement des programmes…')}
        </p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-10 px-4 rounded-2xl border-2 border-dashed" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
          {t(lang, 'لا توجد برامج مطابقة لبحثك. جرّب كلمة أخرى أو اختر «الكل».', 'No programs match your search. Try another word or pick “All”.', 'Aucun programme ne correspond. Essayez un autre mot ou « Tous ».')}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <article key={p.id} className="rounded-2xl border p-5 flex flex-col gap-2.5 glass-card" style={{ borderColor: 'var(--glass-border-soft)' }}>
              <div className="flex items-center gap-3">
                <span className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'rgba(29,78,216,0.10)', color: '#1D4ED8' }}>
                  {ICONS[p.icon] || <ShieldCheck className="w-7 h-7" />}
                </span>
                <div className="min-w-0">
                  <h4 className="font-black text-[16px] leading-tight" dir="ltr" style={{ color: 'var(--text-primary)', textAlign: 'start' }}>{nameOf(p)}</h4>
                  <p className="text-[12px] font-bold" style={{ color: 'var(--text-muted)' }}>{activityOf(p)}</p>
                </div>
              </div>
              <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{descOf(p)}</p>
              <ul className="space-y-1.5">
                {featsOf(p).map((f) => (
                  <li key={f} className="flex items-start gap-2 text-[13px]" style={{ color: 'var(--text-primary)' }}>
                    <Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--success)' }} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-3 flex items-baseline gap-2 flex-wrap" style={{ borderTop: '1px dashed var(--border-subtle)' }}>
                <span className="text-xl font-black" style={{ color: '#1D4ED8' }} dir="ltr">{fmtDzd(p.priceDzd, lang)}</span>
                <span className="text-[13px]" style={{ color: 'var(--text-muted)' }}>/ {t(lang, 'سنة', 'year', 'an')}</span>
                {p.sample && (
                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    {t(lang, 'سعر نموذجي', 'Sample price', 'Prix exemple')}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busyId === p.id}
                  onClick={() => void handleTrial(p)}
                  className="min-h-[48px] rounded-xl font-black text-[14px] text-white transition hover:brightness-110 disabled:opacity-60"
                  style={{ background: '#1D4ED8' }}
                >
                  {busyId === p.id ? t(lang, 'جارٍ التفعيل…', 'Activating…', 'Activation…') : t(lang, 'جرّب مجانًا', 'Try free', 'Essai gratuit')}
                </button>
                <button
                  type="button"
                  onClick={() => handleBuy(p)}
                  className="vip-btn-secondary min-h-[48px] rounded-xl font-black text-[14px]"
                >
                  {t(lang, 'اشترِ الآن', 'Buy now', 'Acheter')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSelected(p)}
                className="min-h-[44px] font-black text-[13.5px] rounded-lg transition hover:underline"
                style={{ color: '#1D4ED8' }}
              >
                {t(lang, 'كل الخصائص والباقات ←', 'All features & plans ←', 'Fonctions & formules ←')}
              </button>
            </article>
          ))}
        </div>
      )}

      {/* How it works */}
      <div className="pt-2">
        <h3 className="text-xl font-black" style={{ color: 'var(--text-primary)' }}>
          {t(lang, 'كيف يعمل؟', 'How does it work?', 'Comment ça marche ?')}
        </h3>
        <p className="text-[13px] mt-1 mb-4" style={{ color: 'var(--text-secondary)' }}>
          {t(lang, 'أربع خطوات من الاختيار إلى التشغيل على جهازك.', 'Four steps from choosing to running on your machine.', 'Quatre étapes du choix à l’exécution sur votre machine.')}
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {steps.map((s, i) => (
            <div key={s.ar} className="rounded-2xl border p-5 glass-card" style={{ borderColor: 'var(--glass-border-soft)' }}>
              <div className="w-11 h-11 rounded-full flex items-center justify-center font-black text-lg text-white mb-3" style={{ background: '#1D4ED8' }} dir="ltr">{i + 1}</div>
              <h4 className="font-black text-[15px] mb-1.5" style={{ color: 'var(--text-primary)' }}>{t(lang, s.ar, s.en, s.fr)}</h4>
              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t(lang, s.dAr, s.dEn, s.dFr)}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-2xl border p-5 flex items-start gap-3" style={{ borderColor: 'var(--border-subtle)', background: 'rgba(29,78,216,0.07)' }}>
          <WifiOff className="w-6 h-6 shrink-0 mt-0.5" style={{ color: '#1D4ED8' }} />
          <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-primary)' }}>
            <strong>
              {t(lang, 'يعمل محليًا حتى بلا إنترنت:', 'Works locally, even offline:', 'Fonctionne localement, même hors-ligne :')}
            </strong>{' '}
            {t(
              lang,
              'البرنامج يتحقق من ترخيصه عند الاتصال، ويواصل العمل دون اتصال طوال مهلة سماح مريحة، فلا يتعطل محلك بسبب انقطاع الشبكة.',
              'The program checks its license when connected and keeps working offline through a comfortable grace period, so your shop never stops because of a network outage.',
              'Le programme vérifie sa licence en ligne et continue de fonctionner hors-ligne pendant un délai de grâce confortable.'
            )}
          </p>
        </div>
      {/* FAQ (9F) */}
      <section className="glass-panel rounded-3xl p-5">
        <h3 className="font-black text-[17px] mb-3">{t(lang, 'أسئلة شائعة', 'Frequently asked questions', 'Questions fréquentes')}</h3>
        <div className="space-y-2">
          {[
            { q: { ar: 'هل التجربة مجانية فعلًا؟', en: 'Is the trial really free?', fr: 'L’essai est-il vraiment gratuit ?' }, a: { ar: 'نعم — 14 يومًا كاملة دون بطاقة بنكية ودون التزام. جرّب على جهازك الحقيقي، وبياناتك تبقى عندك.', en: 'Yes — a full 14 days with no card and no commitment. Try on your real machine; your data stays yours.', fr: 'Oui — 14 jours complets, sans carte ni engagement. Essayez sur votre machine réelle ; vos données restent les vôtres.' } },
            { q: { ar: 'كيف أدفع بعد التجربة؟', en: 'How do I pay after the trial?', fr: 'Comment payer après l’essai ?' }, a: { ar: 'بـCIB أو الذهبية عبر Chargily، أو نقدًا عند التسطيب مع فريقنا (يُفعَّل ترخيصك يدويًّا فور الدفع).', en: 'By CIB or Edahabia via Chargily, or cash on installation with our team (your license is activated manually on payment).', fr: 'Par CIB ou Edahabia via Chargily, ou en espèces à l’installation avec notre équipe (licence activée manuellement au paiement).' } },
            { q: { ar: 'ماذا لو غيّرت الحاسوب؟', en: 'What if I change computers?', fr: 'Et si je change d’ordinateur ?' }, a: { ar: 'انقل ترخيصك من حسابك إلى الجهاز الجديد حتى 3 مرات، ثم فعّله من تطبيق سطح المكتب — دون فقدان بياناتك.', en: 'Move your license from your account to the new machine up to 3 times, then activate it in the desktop app — no data loss.', fr: 'Transférez votre licence depuis votre compte vers la nouvelle machine jusqu’à 3 fois, puis activez-la dans l’application desktop — sans perte de données.' } },
            { q: { ar: 'هل يعمل البرنامج دون إنترنت؟', en: 'Does the program work offline?', fr: 'Le programme fonctionne-t-il hors-ligne ?' }, a: { ar: 'نعم. بعد التفعيل يعمل محليًّا بسماح 7 أيام دون اتصال، ويتجدد الترخيص عند عودة الاتصال.', en: 'Yes. After activation it runs locally with a 7-day offline grace, renewed when you reconnect.', fr: 'Oui. Après activation, il fonctionne localement avec 7 jours de grâce hors-ligne, renouvelés à la reconnexion.' } },
            { q: { ar: 'هل يمكنني الشراء قبل التسطيب؟', en: 'Can I buy before installing?', fr: 'Puis-je acheter avant l’installation ?' }, a: { ar: 'نعم — اشترِ الآن وسيُفعَّل ترخيصك فور تأكيد الدفع، وسلّمه على حاسوب المحل وقتما تشاء.', en: 'Yes — buy now and your license activates as soon as payment is confirmed; install it on the shop computer whenever you like.', fr: 'Oui — achetez maintenant et votre licence s’active dès la confirmation ; installez-la quand vous voulez sur l’ordinateur de la boutique.' } },
          ].map((item, i) => (
            <div key={i} className="glass-card rounded-2xl overflow-hidden">
              <button type="button" onClick={() => setFaqOpen(faqOpen === i ? null : i)} aria-expanded={faqOpen === i} className="w-full flex items-center justify-between gap-3 px-4 py-3.5 font-black text-[14.5px] text-start">
                <span>{t(lang, item.q.ar, item.q.en, item.q.fr)}</span>
                <ChevronDown className="w-5 h-5 shrink-0 transition-transform" style={{ transform: faqOpen === i ? 'rotate(180deg)' : 'none', color: 'var(--accent-gold)' }} />
              </button>
              {faqOpen === i && (
                <p className="px-4 pb-4 text-[13.5px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t(lang, item.a.ar, item.a.en, item.a.fr)}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials (9F) — owner-curated real words only; section hides when empty */}
      {sales && sales.testimonials.length > 0 && (
        <section>
          <h3 className="font-black text-[17px] mb-3">{t(lang, 'ماذا يقول زبائننا؟', 'What our customers say', 'Ce que disent nos clients')}</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sales.testimonials.map((tm) => (
              <figure key={tm.id} className="glass-card rounded-3xl p-5">
                <div className="flex gap-0.5 mb-2" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((s) => (
                    <Star key={s} className="w-4 h-4" style={{ color: 'var(--accent-gold)', fill: 'var(--accent-gold)' }} />
                  ))}
                </div>
                <blockquote className="text-[14px] leading-relaxed font-bold">“{lang === 'fr' ? tm.textFr || tm.textAr : lang === 'en' ? tm.textEn || tm.textAr : tm.textAr}”</blockquote>
                <figcaption className="text-[12.5px] mt-3" style={{ color: 'var(--text-muted)' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>{tm.name}</strong>
                  {tm.shop ? ` — ${tm.shop}` : ''}
                  {tm.wilaya ? ` · ${tm.wilaya}` : ''}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

        <p className="mt-5 text-center text-[12.5px]" style={{ color: 'var(--text-muted)' }}>
          <span dir="ltr">EL GOLEA DEV</span> — {t(lang, 'متجر برامج سطح مكتب بتراخيص تُفعَّل من حسابك وتعمل على جهازك.', 'Desktop program store with licenses activated from your account, running on your machine.', 'Boutique de logiciels desktop avec licences activées depuis votre compte.')}
        </p>
      </div>

      {/* Details sheet */}
      {selected && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-5" style={{ background: 'rgba(8,18,38,0.55)' }} role="dialog" aria-modal="true" onClick={() => setSelected(null)}>
          <div
            className="w-full sm:max-w-[640px] max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-6 glass-panel"
            style={{ color: 'var(--text-primary)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 mb-2">
              <h3 className="font-black text-xl flex-1">
                <span dir="ltr">{selected.name}</span> — {activityOf(selected)}
              </h3>
              <button type="button" onClick={() => setSelected(null)} aria-label={t(lang, 'إغلاق', 'Close', 'Fermer')} className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0" style={{ borderColor: 'var(--border-subtle)' }}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[14px] leading-relaxed mb-3" style={{ color: 'var(--text-secondary)' }}>{descOf(selected)}</p>
            <ul className="space-y-1.5 mb-4">
              {featsOf(selected).map((f) => (
                <li key={f} className="flex items-start gap-2 text-[13.5px]">
                  <Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--success)' }} />
                  <span>{f}</span>
                </li>
              ))}
              <li className="flex items-start gap-2 text-[13.5px]">
                <Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--success)' }} />
                <span>{t(lang, 'يعمل محليًا على جهازك حتى بلا إنترنت مع مهلة سماح', 'Runs locally on your machine even offline, with a grace period', 'Fonctionne localement même hors-ligne, avec délai de grâce')}</span>
              </li>
              <li className="flex items-start gap-2 text-[13.5px]">
                <Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--success)' }} />
                <span>{t(lang, 'تحديثات من داخل البرنامج ومثبّت ببصمة SHA-256 للتحقق', 'In-app updates and a SHA-256-fingerprinted installer', 'Mises à jour intégrées et installateur avec empreinte SHA-256')}</span>
              </li>
              <li className="flex items-start gap-2 text-[13.5px]">
                <Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--success)' }} />
                <span>{t(lang, 'دعم بالعربية من فريق EL GOLEA DEV', 'Arabic support from the EL GOLEA DEV team', 'Support en arabe par l’équipe EL GOLEA DEV')}</span>
              </li>
            </ul>

            <h4 className="font-black text-[15px] mb-2">
              {t(lang, 'الباقات', 'Plans', 'Formules')}
              {selected.sample && (
                <span className="ms-2 text-[11px] font-extrabold px-2 py-0.5 rounded-full border align-middle" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  {t(lang, 'أسعار نموذجية', 'Sample prices', 'Prix exemples')}
                </span>
              )}
            </h4>
            <div className="rounded-xl overflow-hidden border mb-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-[13.5px]">
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td className="py-3 px-3.5 font-bold">{t(lang, 'تجريب مجاني', 'Free trial', 'Essai gratuit')}</td>
                    <td className="py-3 px-3.5"><span dir="ltr">{trialDays}</span> {t(lang, 'يومًا — كل الخصائص', 'days — all features', 'jours — toutes les fonctions')}</td>
                    <td className="py-3 px-3.5 font-black">{t(lang, 'مجانًا', 'Free', 'Gratuit')}</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td className="py-3 px-3.5 font-bold">{t(lang, 'سنة واحدة', 'One year', 'Un an')}</td>
                    <td className="py-3 px-3.5">{t(lang, 'جهاز واحد + تحديثات', 'One device + updates', 'Un appareil + mises à jour')}</td>
                    <td className="py-3 px-3.5 font-black">{fmtDzd(selected.priceDzd, lang)}</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-3.5 font-bold">{t(lang, 'سنتان', 'Two years', 'Deux ans')}</td>
                    <td className="py-3 px-3.5">{t(lang, 'جهاز واحد + تحديثات', 'One device + updates', 'Un appareil + mises à jour')} <span style={{ color: 'var(--text-muted)' }}>({t(lang, 'وفّر', 'save', 'économisez')} <span dir="ltr">15%</span>)</span></td>
                    <td className="py-3 px-3.5 font-black">{fmtDzd(Math.round(selected.priceDzd * 2 * 0.85), lang)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-[12.5px] mb-4" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'متطلبات التشغيل:', 'System requirements:', 'Configuration requise :')}{' '}
              <span dir="ltr">{selected.requirements?.os || 'Windows 10+'}</span> · <span dir="ltr">{selected.requirements?.ram || '4 GB'}</span> · <span dir="ltr">{selected.requirements?.disk || '500 MB'}</span>{' · '}
              {t(lang, 'الإصدار الحالي', 'Current version', 'Version actuelle')} <span dir="ltr">{selected.version}</span>
            </p>
            <div className="grid gap-2.5">
              <button
                type="button"
                disabled={busyId === selected.id}
                onClick={() => void handleTrial(selected)}
                className="min-h-[52px] rounded-xl font-black text-[15px] text-white transition hover:brightness-110 disabled:opacity-60 flex items-center justify-center gap-2"
                style={{ background: '#1D4ED8' }}
              >
                {busyId === selected.id ? <RefreshCw className="w-5 h-5 animate-spin" /> : null}
                {t(lang, 'ابدأ التجريب المجاني', 'Start free trial', 'Démarrer l’essai gratuit')}
              </button>
              <button
                type="button"
                disabled={buyingMonths !== null}
                onClick={() => void handlePurchase(selected, 12)}
                className="vip-btn-secondary min-h-[52px] rounded-xl font-black text-[15px] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {buyingMonths === 12 ? <RefreshCw className="w-5 h-5 animate-spin" /> : null}
                {t(lang, 'اشترِ الآن — ', 'Buy now — ', 'Acheter — ')}{fmtDzd(selected.priceDzd, lang)} / {t(lang, 'سنة', 'year', 'an')}
              </button>
              <button
                type="button"
                disabled={buyingMonths !== null}
                onClick={() => void handlePurchase(selected, 24)}
                className="vip-btn-secondary min-h-[52px] rounded-xl font-black text-[15px] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {buyingMonths === 24 ? <RefreshCw className="w-5 h-5 animate-spin" /> : null}
                {t(lang, `اشترِ سنتين — `, `Buy 2 years — `, `2 ans — `)}{fmtDzd(Math.round(selected.priceDzd * 2 * 0.85), lang)} <span className="text-[11px] opacity-70">({t(lang, 'وفّر 15%', 'save 15%', '−15%')})</span>
              </button>
              {sales?.whatsappIntl && (
                <a href={waLink(t(lang, `مرحبًا، أريد الاستفسار عن برنامج ${selected.name}`, `Hello, I would like to ask about ${selected.name}`, `Bonjour, je souhaite des informations sur ${selected.name}`)) || '#'} target="_blank" rel="noreferrer" className="min-h-[52px] rounded-xl font-black text-[15px] flex items-center justify-center gap-2 text-white transition hover:brightness-110" style={{ background: '#1FA855' }}>
                  <MessageCircle className="w-5 h-5" />
                  {t(lang, 'اسألنا على واتساب عن هذا البرنامج', 'Ask us on WhatsApp about this program', 'Demandez-nous sur WhatsApp')}
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
