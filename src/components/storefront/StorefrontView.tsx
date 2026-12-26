// Wave 14A — public storefront interface (ADR-049).
// Served on the apex domains (elgoleadevl.com / www) and on /store paths:
// guests browse programs, pricing and testimonials with NO account, then
// "enter" crosses to the platform gate (login / customer portal) where
// trials, purchases, activations and downloads live. Data comes from the
// already-public endpoints: /api/storefront/programs, /api/storefront/settings
// and the public pricing engine embedded below (PricingView, Phase 8K).
import { useEffect, useState } from 'react';
import {
  Crown,
  ShoppingBag,
  Download,
  KeyRound,
  ShieldCheck,
  Sparkles,
  MessageCircle,
  Phone,
  CheckCircle2,
} from 'lucide-react';
import type { Language, StoreProgram, StorefrontPublicSettings } from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';
import { PricingView } from '../organization/PricingView';

interface Props {
  lang: Language;
  onEnterPlatform: () => void;
  onToast: (msg: string) => void;
}

const fmtDzd = (n: number) => Number(n || 0).toLocaleString('en-US');

export function StorefrontView({ lang, onEnterPlatform, onToast }: Props) {
  const tr = (ar: string, en: string, fr: string) => t(lang, ar, en, fr);
  const [programs, setPrograms] = useState<StoreProgram[]>([]);
  const [trialDays, setTrialDays] = useState(14);
  const [settings, setSettings] = useState<StorefrontPublicSettings | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [progRes, setRes] = await Promise.all([
          api.getStorefrontPrograms(),
          api.getStorefrontSettings().catch(() => null),
        ]);
        if (!alive) return;
        setPrograms(progRes.programs || []);
        setTrialDays(progRes.trialDays || 14);
        if (setRes) setSettings(setRes.settings);
      } catch {
        if (alive) setLoadError(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const programName = (p: StoreProgram) => (lang === 'ar' ? p.nameAr : p.name);
  const programDesc = (p: StoreProgram) => (lang === 'ar' ? p.descAr : p.descEn);
  const programFeats = (p: StoreProgram) => (lang === 'ar' ? p.featsAr : p.featsEn);

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-canvas)', color: 'var(--text-primary)' }}>
      {/* ── Public header ── */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md border-b"
        style={{ background: 'color-mix(in srgb, var(--bg-canvas) 82%, transparent)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'var(--accent-gradient)', color: '#fff' }}>
              <Crown className="w-5 h-5" />
            </span>
            <div className="leading-tight">
              <div className="font-black text-[15px]">EL GOLEA CLOUD</div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {tr('متجر البرامج الرسمي', 'Official Program Store', 'Boutique officielle')}
              </div>
            </div>
          </div>
          <nav className="hidden md:flex items-center gap-5 text-sm font-bold mx-auto" style={{ color: 'var(--text-secondary)' }}>
            <a href="#programs" className="hover:opacity-80">{tr('البرامج', 'Programs', 'Programmes')}</a>
            <a href="#pricing" className="hover:opacity-80">{tr('الأسعار', 'Pricing', 'Tarifs')}</a>
            <a href="#how" className="hover:opacity-80">{tr('كيف يعمل؟', 'How it works', 'Comment ça marche')}</a>
            <a href="#testimonials" className="hover:opacity-80">{tr('آراء الزبائن', 'Testimonials', 'Témoignages')}</a>
          </nav>
          <div className="flex items-center gap-2 ms-auto md:ms-0">
            {settings?.whatsappIntl && (
              <a
                href={`https://wa.me/${settings.whatsappIntl}`}
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <MessageCircle className="w-4 h-4" />
                {tr('واتساب المبيعات', 'Sales WhatsApp', 'Vente WhatsApp')}
              </a>
            )}
            <button type="button" onClick={onEnterPlatform} className="px-4 py-2 rounded-xl text-xs font-extrabold vip-btn-primary">
              {tr('دخول الزبائن / المنصة', 'Customer / Platform Login', 'Connexion client / plateforme')}
            </button>
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-10 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border mb-5" style={{ borderColor: 'var(--accent-border-strong)', background: 'var(--accent-soft)' }}>
          <Sparkles className="w-3.5 h-3.5" />
          {tr(`تجربة مجانية ${trialDays} يومًا لكل برنامج — بلا بطاقة`, `${trialDays}-day free trial for every program — no card`, `Essai gratuit ${trialDays} jours pour chaque programme — sans carte`)}
        </div>
        <h1 className="text-3xl sm:text-5xl font-black leading-tight max-w-3xl mx-auto">
          {tr('منظومة برامج متكاملة لمحلك ومؤسستك', 'One suite for your shop & organization', 'Une suite complète pour votre commerce et organisation')}
        </h1>
        <p className="mt-4 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {tr(
            'نقطة بيع ومحاسبة ومدارس وعيادات وتوصيل وقطع غيار — برامج عربية جاهزة للعمل في الجزائر، بتفعيل فوري وتنزيل مباشر بعد الشراء.',
            'POS, accounting, schools, clinics, delivery and auto parts — Arabic-ready programs built for Algeria, instant activation and download after purchase.',
            'Caisse, comptabilité, écoles, cliniques, livraison et pièces auto — des programmes prêts pour l’Algérie, activation instantanée et téléchargement après achat.'
          )}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <a href="#programs" className="px-6 py-3 rounded-2xl text-sm font-extrabold vip-btn-primary inline-flex items-center gap-2">
            <ShoppingBag className="w-4 h-4" />
            {tr('تصفح البرامج', 'Browse programs', 'Voir les programmes')}
          </a>
          <a href="#pricing" className="px-6 py-3 rounded-2xl text-sm font-bold border inline-flex items-center gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
            {tr('قارن الأسعار', 'Compare pricing', 'Comparer les tarifs')}
          </a>
        </div>
      </section>

      {/* ── Programs ── */}
      <section id="programs" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 scroll-mt-20">
        <h2 className="text-2xl font-black text-center mb-1">{tr('برامجنا', 'Our Programs', 'Nos programmes')}</h2>
        <p className="text-center text-sm mb-7" style={{ color: 'var(--text-muted)' }}>
          {tr('جرّب أي برنامج مجانًا، واشترِ عندما تناسبك النتيجة.', 'Trial any program free — buy when it fits.', 'Essayez gratuitement, achetez quand c’est prêt.')}
        </p>
        {loadError ? (
          <div className="text-center text-sm py-10" style={{ color: 'var(--text-muted)' }}>
            {tr('تعذّر تحميل البرامج حاليًا — حدّث الصفحة أو تواصل معنا.', 'Programs could not be loaded — refresh or contact us.', 'Programmes indisponibles — actualisez ou contactez-nous.')}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {programs.map((p) => (
              <article key={p.id} className="rounded-3xl border p-5 surface-card flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl" style={{ background: 'var(--accent-soft)' }}>
                      {p.icon && p.icon.length <= 4 ? p.icon : <ShoppingBag className="w-5 h-5" />}
                    </span>
                    <div>
                      <h3 className="font-black text-[15px] leading-snug">{programName(p)}</h3>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{p.category}{p.version ? ` · v${p.version}` : ''}</div>
                    </div>
                  </div>
                  <span className="px-2 py-1 rounded-full text-[10px] font-bold whitespace-nowrap" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                    {tr(`تجربة ${trialDays} يوم`, `${trialDays}-day trial`, `Essai ${trialDays} jours`)}
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{programDesc(p)}</p>
                <ul className="space-y-1.5">
                  {programFeats(p).slice(0, 4).map((f, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                      <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: 'var(--accent-bright)' }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-2 flex items-center justify-between gap-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="font-black">
                    {fmtDzd(p.priceDzd)} <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>{tr('دج / سنة', 'DZD / year', 'DA / an')}</span>
                  </div>
                  <button type="button" onClick={onEnterPlatform} className="px-4 py-2 rounded-xl text-xs font-extrabold vip-btn-primary inline-flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5" />
                    {tr('جرّب مجانًا', 'Try free', 'Essai gratuit')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* ── How it works ── */}
      <section id="how" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 scroll-mt-20">
        <h2 className="text-2xl font-black text-center mb-7">{tr('كيف يعمل؟', 'How it works', 'Comment ça marche')}</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {[
            {
              icon: <Download className="w-6 h-6" />,
              title: tr('1 — نزّل وجرّب', '1 — Download & trial', '1 — Téléchargez & essayez'),
              body: tr('ابدأ تجربة مجانية لكل برنامج بعد إنشاء حسابك — بلا بطاقة بنكية.', 'Start a free trial for any program after signup — no bank card.', 'Démarrez un essai gratuit après inscription — sans carte.'),
            },
            {
              icon: <KeyRound className="w-6 h-6" />,
              title: tr('2 — فعّل ترخيصك', '2 — Activate your license', '2 — Activez votre licence'),
              body: tr('بعد الشراء يصلك مفتاح تفعيل يُربط بجهازك في ثوانٍ.', 'After purchase you get an activation key linked to your device in seconds.', 'Après achat, une clé lie votre appareil en quelques secondes.'),
            },
            {
              icon: <ShieldCheck className="w-6 h-6" />,
              title: tr('3 — اعمل بأمان', '3 — Work safely', '3 — Travaillez en sécurité'),
              body: tr('بياناتك معزولة لكل مؤسسة، مع نسخ احتياطي ومزامنة عند عودة الاتصال.', 'Your data is isolated per organization, with backups and offline sync.', 'Données isolées par organisation, sauvegardes et synchro hors-ligne.'),
            },
          ].map((s, i) => (
            <div key={i} className="rounded-3xl border p-5 surface-card text-center">
              <div className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center mb-3" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>{s.icon}</div>
              <h3 className="font-black mb-1.5">{s.title}</h3>
              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Public pricing (embedded Phase-8K engine) ── */}
      <section id="pricing" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 scroll-mt-20">
        <h2 className="text-2xl font-black text-center mb-1">{tr('الأسعار والعروض', 'Pricing & Plans', 'Tarifs & offres')}</h2>
        <p className="text-center text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
          {tr('قارن بين الباقات، أضف الإضافات، وجرّب كود الخصم — السعر النهائي قبل أي دفع.', 'Compare plans, add extras, try a promo code — the final price before any payment.', 'Comparez les offres, ajoutez des options, testez un code promo — prix final avant paiement.')}
        </p>
        <PricingView lang={lang} onToast={onToast} onRequireAuth={onEnterPlatform} />
      </section>

      {/* ── Testimonials ── */}
      {!!settings?.testimonials?.length && (
        <section id="testimonials" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 scroll-mt-20">
          <h2 className="text-2xl font-black text-center mb-7">{tr('ماذا يقول زبائننا؟', 'What customers say', 'Ce que disent nos clients')}</h2>
          <div className="grid md:grid-cols-3 gap-4">
            {settings.testimonials.slice(0, 6).map((tm) => (
              <figure key={tm.id} className="rounded-3xl border p-5 surface-card">
                <blockquote className="text-[13px] leading-relaxed mb-3" style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'ar' ? tm.textAr : lang === 'fr' ? tm.textFr : tm.textEn}
                </blockquote>
                <figcaption className="text-[12px] font-bold">
                  {tm.name} <span style={{ color: 'var(--text-muted)' }}>· {tm.shop} — {tm.wilaya}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* ── Footer ── */}
      <footer className="border-t mt-8" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center gap-4 justify-between">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Crown className="w-4 h-4" />
            EL GOLEA CLOUD <span style={{ color: 'var(--text-muted)' }}>© {new Date().getFullYear()}</span>
          </div>
          <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
            {settings?.salesPhone && (
              <span className="inline-flex items-center gap-1.5" dir="ltr">
                <Phone className="w-3.5 h-3.5" /> {settings.salesPhone}
              </span>
            )}
            <button type="button" onClick={onEnterPlatform} className="font-extrabold vip-btn-primary px-4 py-2 rounded-xl text-xs">
              {tr('دخول المنصة', 'Platform login', 'Accès plateforme')}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
