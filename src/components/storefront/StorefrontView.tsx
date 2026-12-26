// Public storefront — approved model (owner, 2026-12-26): borderless
// full-screen Hero showcasing each program with its real screenshot and
// features, light ivory + restrained gold, Almarai, RTL-first. Served on
// apex/www and /store; guests browse with NO account, trial/purchase cross
// to the platform gate. Data: /api/storefront/programs + settings.
import { useEffect, useMemo, useState } from 'react';
import { Crown, Download, KeyRound, ShieldCheck, MessageCircle, Phone, CheckCircle2, MonitorSmartphone } from 'lucide-react';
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
// Real program screenshots shipped in public/store-shots/<id>.png; a program
// without a safe screenshot falls back to a drawn panel, never a fake shot.
const SHOT_IDS = new Set(['phonepro', 'smartstore', 'quincaillerie', 'clinicpro', 'librairie', 'electromeuble']);

const IVORY = '#faf8f3';
const INK = '#10131a';
const GOLD = '#b38720';

export function StorefrontView({ lang, onEnterPlatform, onToast }: Props) {
  const tr = (ar: string, en: string, fr: string) => t(lang, ar, en, fr);
  const [programs, setPrograms] = useState<StoreProgram[]>([]);
  const [trialDays, setTrialDays] = useState(14);
  const [settings, setSettings] = useState<StorefrontPublicSettings | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [activeId, setActiveId] = useState<string>('');
  const [shotOk, setShotOk] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [progRes, setRes] = await Promise.all([
          api.getStorefrontPrograms(),
          api.getStorefrontSettings().catch(() => null),
        ]);
        if (!alive) return;
        const list = progRes.programs || [];
        setPrograms(list);
        setTrialDays(progRes.trialDays || 14);
        if (list.length) setActiveId(list[0].id);
        if (setRes) setSettings(setRes.settings);
      } catch {
        if (alive) setLoadError(true);
      }
    })();
    return () => { alive = false; };
  }, []);

  const active = useMemo(() => programs.find((p) => p.id === activeId) || programs[0], [programs, activeId]);
  const name = (p: StoreProgram) => (lang === 'ar' ? p.nameAr : p.name);
  const desc = (p: StoreProgram) => (lang === 'ar' ? p.descAr : p.descEn);
  const feats = (p: StoreProgram) => (lang === 'ar' ? p.featsAr : p.featsEn);
  const activity = (p: StoreProgram) => (lang === 'ar' ? (p as any).activityAr : (p as any).activityEn) || p.category;

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen" style={{ background: IVORY, color: INK, fontFamily: "'Almarai','Cairo',system-ui,sans-serif" }}>
      {/* ── Full-screen borderless Hero: program showcase ── */}
      <section className="relative w-full flex flex-col" style={{ minHeight: '100dvh' }}>
        <header className="absolute top-0 inset-x-0 z-30">
          <div className="px-4 sm:px-8 py-4 flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl flex items-center justify-center text-white" style={{ background: GOLD }}>
                <Crown className="w-5 h-5" />
              </span>
              <div className="leading-tight">
                <div className="font-black text-[15px]">EL GOLEA DEV</div>
                <div className="text-[11px] opacity-60">{tr('متجر البرامج الرسمي', 'Official Program Store', 'Boutique officielle')}</div>
              </div>
            </div>
            <nav className="hidden md:flex items-center gap-6 text-sm font-bold mx-auto">
              <a href="#programs" className="hover:opacity-70">{tr('البرامج', 'Programs', 'Programmes')}</a>
              <a href="#pricing" className="hover:opacity-70">{tr('الأسعار', 'Pricing', 'Tarifs')}</a>
              <a href="#how" className="hover:opacity-70">{tr('كيف يعمل؟', 'How it works', 'Comment ça marche')}</a>
            </nav>
            <div className="flex items-center gap-2 ms-auto md:ms-0">
              {settings?.whatsappIntl && (
                <a href={`https://wa.me/${settings.whatsappIntl}`} target="_blank" rel="noreferrer" className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-black/15">
                  <MessageCircle className="w-4 h-4" /> {tr('واتساب المبيعات', 'Sales WhatsApp', 'Vente WhatsApp')}
                </a>
              )}
              <button type="button" onClick={onEnterPlatform} className="px-4 py-2 rounded-xl text-xs font-extrabold text-white" style={{ background: INK }}>
                {tr('دخول الزبائن', 'Customer Login', 'Connexion client')}
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1 w-full px-4 sm:px-8 pt-24 pb-6 grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border mb-5" style={{ borderColor: GOLD, color: GOLD }}>
              {tr(`تجربة مجانية ${trialDays} يومًا — بلا بطاقة`, `${trialDays}-day free trial — no card`, `Essai gratuit ${trialDays} jours — sans carte`)}
            </div>
            <h1 className="text-3xl sm:text-5xl font-black leading-tight">
              {tr('برامج عربية تدير محلك من البيع إلى الحساب', 'Arabic programs that run your shop, sale to ledger', 'Des programmes arabes pour gérer votre commerce')}
            </h1>
            {active && (
              <div key={active.id} className="mt-6">
                <div className="text-sm font-bold" style={{ color: GOLD }}>{activity(active)}</div>
                <h2 className="text-2xl sm:text-3xl font-black mt-1">{name(active)}</h2>
                <p className="mt-2 text-base leading-relaxed opacity-75 max-w-xl">{desc(active)}</p>
                <ul className="mt-4 space-y-2">
                  {feats(active).slice(0, 4).map((f, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm font-semibold">
                      <CheckCircle2 className="w-4.5 h-4.5 mt-0.5 shrink-0" style={{ color: GOLD, width: 18, height: 18 }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <button type="button" onClick={onEnterPlatform} className="px-6 py-3 rounded-2xl text-sm font-extrabold text-white inline-flex items-center gap-2" style={{ background: GOLD }}>
                    <Download className="w-4 h-4" />
                    {tr(`جرّب ${name(active)} مجانًا`, `Try ${name(active)} free`, `Essayez ${name(active)}`)}
                  </button>
                  <div className="font-black text-lg">
                    <span dir="ltr">{fmtDzd(active.priceDzd)}</span>{' '}
                    <span className="text-xs font-bold opacity-60">{tr('دج / سنة', 'DZD / year', 'DA / an')}</span>
                  </div>
                </div>
              </div>
            )}
            {loadError && <p className="mt-6 text-sm opacity-70">{tr('تعذّر تحميل البرامج حاليًا — حدّث الصفحة.', 'Programs could not be loaded — refresh.', 'Programmes indisponibles — actualisez.')}</p>}
          </div>

          <div className="relative">
            {active && SHOT_IDS.has(active.id) && shotOk[active.id] !== false ? (
              <img
                key={active.id}
                src={`/store-shots/${active.id}.png`}
                alt={name(active)}
                className="w-full rounded-2xl shadow-2xl border border-black/10 object-cover"
                onError={() => setShotOk((s) => ({ ...s, [active.id]: false }))}
              />
            ) : (
              <div className="w-full aspect-[16/10] rounded-2xl border border-black/10 bg-white shadow-xl flex flex-col items-center justify-center gap-3">
                <MonitorSmartphone className="w-12 h-12" style={{ color: GOLD }} />
                <div className="font-black">{active ? name(active) : 'EL GOLEA DEV'}</div>
                <div className="text-xs opacity-60">{tr('لقطة البرنامج قريبًا', 'Screenshot coming soon', 'Capture bientôt')}</div>
              </div>
            )}
          </div>
        </div>

        {/* Program tabs — full-width strip at hero foot */}
        <div id="programs" className="w-full border-t border-black/10 bg-white/60 backdrop-blur">
          <div className="flex overflow-x-auto">
            {programs.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActiveId(p.id)}
                className="flex-1 min-w-[130px] px-3 py-4 text-center border-b-4 transition"
                style={{ borderColor: active?.id === p.id ? GOLD : 'transparent', background: active?.id === p.id ? '#fff' : 'transparent' }}
              >
                <div className="font-black text-sm">{name(p)}</div>
                <div className="text-[11px] opacity-60 mt-0.5">{activity(p)}</div>
                <div className="text-[11px] font-bold mt-1" style={{ color: GOLD }}><span dir="ltr">{fmtDzd(p.priceDzd)}</span> {tr('دج/سنة', 'DZD/yr', 'DA/an')}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="how" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 scroll-mt-20">
        <h2 className="text-2xl font-black text-center mb-8">{tr('كيف يعمل؟', 'How it works', 'Comment ça marche')}</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {[
            { icon: <Download className="w-6 h-6" />, title: tr('1 — نزّل وجرّب', '1 — Download & trial', '1 — Téléchargez & essayez'), body: tr(`تجربة مجانية ${trialDays} يومًا بعد إنشاء حسابك — بلا بطاقة.`, `${trialDays}-day free trial after signup — no card.`, `Essai gratuit ${trialDays} jours — sans carte.`) },
            { icon: <KeyRound className="w-6 h-6" />, title: tr('2 — فعّل ترخيصك', '2 — Activate', '2 — Activez'), body: tr('بعد الشراء يصلك مفتاح تفعيل يُربط بجهازك في ثوانٍ.', 'After purchase, an activation key links your device in seconds.', 'Après achat, une clé lie votre appareil en secondes.') },
            { icon: <ShieldCheck className="w-6 h-6" />, title: tr('3 — اعمل بأمان', '3 — Work safely', '3 — En sécurité'), body: tr('بياناتك معزولة لكل مؤسسة، مع نسخ احتياطي ومزامنة.', 'Isolated data per organization, backups and sync.', 'Données isolées, sauvegardes et synchro.') },
          ].map((s, i) => (
            <div key={i} className="rounded-3xl border border-black/10 bg-white p-6 text-center">
              <div className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center mb-3" style={{ background: '#f3ead3', color: GOLD }}>{s.icon}</div>
              <h3 className="font-black mb-1.5">{s.title}</h3>
              <p className="text-[13px] leading-relaxed opacity-75">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="pricing" className="max-w-6xl mx-auto px-4 sm:px-6 py-10 scroll-mt-20">
        <h2 className="text-2xl font-black text-center mb-6">{tr('الأسعار والعروض', 'Pricing & Plans', 'Tarifs & offres')}</h2>
        <PricingView lang={lang} onToast={onToast} onRequireAuth={onEnterPlatform} />
      </section>

      {!!settings?.testimonials?.length && (
        <section id="testimonials" className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <h2 className="text-2xl font-black text-center mb-8">{tr('ماذا يقول زبائننا؟', 'What customers say', 'Ce que disent nos clients')}</h2>
          <div className="grid md:grid-cols-3 gap-4">
            {settings.testimonials.slice(0, 6).map((tm) => (
              <figure key={tm.id} className="rounded-3xl border border-black/10 bg-white p-6">
                <blockquote className="text-[13px] leading-relaxed mb-3 opacity-80">{lang === 'ar' ? tm.textAr : lang === 'fr' ? tm.textFr : tm.textEn}</blockquote>
                <figcaption className="text-[12px] font-bold">{tm.name} <span className="opacity-60">· {tm.shop} — {tm.wilaya}</span></figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <footer className="border-t border-black/10 mt-8 bg-white/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center gap-4 justify-between">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Crown className="w-4 h-4" style={{ color: GOLD }} />
            EL GOLEA DEV <span className="opacity-60">© {new Date().getFullYear()}</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {settings?.salesPhone && (
              <span className="inline-flex items-center gap-1.5" dir="ltr"><Phone className="w-3.5 h-3.5" /> {settings.salesPhone}</span>
            )}
            <button type="button" onClick={onEnterPlatform} className="font-extrabold text-white px-4 py-2 rounded-xl text-xs" style={{ background: INK }}>
              {tr('دخول المنصة', 'Platform login', 'Accès plateforme')}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
